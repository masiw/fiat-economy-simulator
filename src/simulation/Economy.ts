import { CentralBank } from '../models/CentralBank';
import { CommercialBank } from '../models/CommercialBank';
import { Government } from '../models/Government';
import { Market } from '../models/Market';
import { Product } from '../models/Product';
import { Person } from '../models/Person';
import { Firm } from '../models/Firm';

export interface EconomyConfig {
  centralBankName?: string;
  initialMoneySupply?: number;
  baseInterestRate?: number;
  governmentName?: string;
  initialTreasury?: number;
  incomeTaxRate?: number;
  corporateTaxRate?: number;
  numPeople?: number;
  numFirms?: number;
  numBanks?: number;
}

export interface EconomicStats {
  period: number;
  gdp: number;
  totalEmployed: number;
  unemploymentRate: number;
  averageWage: number;
  inflation: number;
  moneySupply: number;
  governmentDeficit: number;
  totalBankDeposits: number;
  totalBankLoans: number;
}

export interface EconomyState {
  period: number;
  centralBank: ReturnType<CentralBank['getState']>;
  government: ReturnType<Government['getState']>;
  banks: ReturnType<CommercialBank['getState']>[];
  people: ReturnType<Person['getState']>[];
  firms: ReturnType<Firm['getState']>[];
  market: ReturnType<Market['getState']>;
  stats: EconomicStats;
}

export class Economy {
  public centralBank: CentralBank;
  public government: Government;
  public banks: CommercialBank[];
  public people: Person[];
  public firms: Firm[];
  public market: Market;
  private period: number;
  private statsHistory: EconomicStats[];
  private previousPriceLevel: number;

  constructor(config: EconomyConfig = {}) {
    const {
      centralBankName = 'Central Bank',
      initialMoneySupply = 1_000_000,
      baseInterestRate = 0.05,
      governmentName = 'Federal Government',
      initialTreasury = 100_000,
      incomeTaxRate = 0.2,
      corporateTaxRate = 0.25,
      numPeople = 10,
      numFirms = 3,
      numBanks = 2,
    } = config;

    this.period = 0;
    this.statsHistory = [];
    this.previousPriceLevel = 1;

    this.centralBank = new CentralBank(centralBankName, initialMoneySupply, baseInterestRate);
    this.government = new Government(governmentName, initialTreasury, incomeTaxRate, corporateTaxRate);

    this.banks = [];
    for (let i = 0; i < numBanks; i++) {
      const bank = new CommercialBank(
        `Commercial Bank ${i + 1}`,
        50_000 + i * 10_000,
        baseInterestRate + 0.02,
        baseInterestRate - 0.01
      );
      this.banks.push(bank);
    }

    this.market = new Market();
    const products = [
      new Product('Bread', 'food', 2.5, 1000),
      new Product('Housing', 'housing', 800, 200),
      new Product('Transport Pass', 'transportation', 50, 500),
      new Product('Electronics', 'electronics', 500, 100),
      new Product('Healthcare', 'services', 100, 300),
    ];
    products.forEach(p => this.market.addProduct(p));

    this.people = [];
    for (let i = 0; i < numPeople; i++) {
      const person = new Person(`Person ${i + 1}`, 1000 + Math.random() * 2000, 0.6 + Math.random() * 0.3);
      person.bankId = this.banks[i % this.banks.length].id;
      this.people.push(person);
    }

    this.firms = [];
    const industries = ['Manufacturing', 'Retail', 'Technology'];
    for (let i = 0; i < numFirms; i++) {
      const firm = new Firm(
        `Firm ${i + 1}`,
        industries[i % industries.length],
        20_000 + i * 5_000,
        500 + i * 100,
        10
      );
      firm.bankId = this.banks[i % this.banks.length].id;
      const marketProducts = this.market.getAllProducts();
      if (marketProducts.length > 0) {
        firm.productId = marketProducts[i % marketProducts.length].id;
      }
      this.firms.push(firm);
    }

    this.people.forEach((person, i) => {
      const firm = this.firms[i % this.firms.length];
      firm.hireEmployee(person.id);
      person.employerId = firm.id;
    });
  }

  step(): void {
    this.period++;

    this.government.resetPeriodCounters();
    this.people.forEach(p => p.resetPeriodCounters());
    this.firms.forEach(f => f.resetPeriodCounters());

    // 1. Firms produce goods
    for (const firm of this.firms) {
      const units = firm.produce();
      if (firm.productId) {
        const product = this.market.getProduct(firm.productId);
        if (product) {
          product.addSupply(units);
        }
      }
    }

    // 2. Firms pay wages
    for (const firm of this.firms) {
      const wagePerEmployee = firm.payWages();
      for (const personId of firm.employees) {
        const person = this.people.find(p => p.id === personId);
        if (person) {
          person.receiveWage(wagePerEmployee);
        }
      }
    }

    // 3. People pay income taxes
    for (const person of this.people) {
      const tax = this.government.collectIncomeTax(person.income);
      person.payTax(tax);
    }

    // 4. People consume products
    const allProducts = this.market.getAllProducts();
    for (const person of this.people) {
      const budget = person.getConsumptionBudget();
      if (allProducts.length > 0 && budget > 0) {
        const product = allProducts[Math.floor(Math.random() * allProducts.length)];
        const affordableQuantity = Math.floor(budget / product.price);
        if (affordableQuantity > 0 && product.supply >= affordableQuantity) {
          product.addDemand(affordableQuantity);
          try {
            this.market.trade(person.id, 'market', product.id, affordableQuantity);
            person.consume(affordableQuantity * product.price);
          } catch {
            // Not enough supply, skip
          }
        }
      }
    }

    // 5. Firms pay corporate taxes
    for (const firm of this.firms) {
      const profit = firm.getProfit();
      if (profit > 0) {
        const tax = this.government.collectCorporateTax(profit);
        firm.payTax(tax);
      }
    }

    // 6. Government spends
    const govSpending = this.government.taxRevenue * 0.9;
    if (govSpending > 0) {
      this.government.spend(govSpending);
    }

    // 7. Advance market period (price adjustments)
    this.market.advancePeriod();

    // 8. Collect statistics
    const stats = this.collectStats();
    this.statsHistory.push(stats);
  }

  private collectStats(): EconomicStats {
    const allProducts = this.market.getAllProducts();
    const currentPriceLevel =
      allProducts.length > 0
        ? allProducts.reduce((sum, p) => sum + p.price, 0) / allProducts.length
        : 1;
    const inflation =
      this.previousPriceLevel > 0
        ? (currentPriceLevel - this.previousPriceLevel) / this.previousPriceLevel
        : 0;
    this.previousPriceLevel = currentPriceLevel;

    const totalEmployed = this.people.filter(p => p.employerId !== null).length;
    const totalWages = this.people.reduce((sum, p) => sum + p.income, 0);
    const averageWage = this.people.length > 0 ? totalWages / this.people.length : 0;
    const gdp = this.firms.reduce((sum, f) => sum + f.revenue, 0);

    return {
      period: this.period,
      gdp,
      totalEmployed,
      unemploymentRate:
        this.people.length > 0 ? (this.people.length - totalEmployed) / this.people.length : 0,
      averageWage,
      inflation,
      moneySupply: this.centralBank.moneySupply,
      governmentDeficit: this.government.getDeficit(),
      totalBankDeposits: this.banks.reduce((sum, b) => sum + b.deposits, 0),
      totalBankLoans: this.banks.reduce((sum, b) => sum + b.getTotalLoans(), 0),
    };
  }

  getState(): EconomyState {
    return {
      period: this.period,
      centralBank: this.centralBank.getState(),
      government: this.government.getState(),
      banks: this.banks.map(b => b.getState()),
      people: this.people.map(p => p.getState()),
      firms: this.firms.map(f => f.getState()),
      market: this.market.getState(),
      stats: this.collectStats(),
    };
  }

  getHistory(): EconomicStats[] {
    return [...this.statsHistory];
  }

  getPeriod(): number {
    return this.period;
  }
}
