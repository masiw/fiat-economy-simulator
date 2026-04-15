import { CentralBank } from '../models/CentralBank';
import { CommercialBank } from '../models/CommercialBank';
import { Government } from '../models/Government';
import { Market } from '../models/Market';
import { Product, ProductCategory } from '../models/Product';
import { Person } from '../models/Person';
import { Firm } from '../models/Firm';
import { Ledger } from './Ledger';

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
  totalLedgerBalance: number;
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
  ledger: ReturnType<Ledger['getState']>;
  stats: EconomicStats;
}

interface ProductSeed {
  name: string;
  category: ProductCategory;
  basePrice: number;
}

export class Economy {
  public readonly ledger: Ledger;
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

    this.ledger = new Ledger();
    this.period = 0;
    this.statsHistory = [];
    this.previousPriceLevel = 1;

    this.centralBank = new CentralBank(
      centralBankName,
      initialMoneySupply,
      baseInterestRate,
      this.ledger
    );
    this.government = new Government(
      governmentName,
      initialTreasury,
      incomeTaxRate,
      corporateTaxRate,
      this.ledger
    );

    this.banks = [];
    for (let i = 0; i < numBanks; i++) {
      const bank = new CommercialBank(
        `Commercial Bank ${i + 1}`,
        50_000 + i * 10_000,
        baseInterestRate + 0.02,
        baseInterestRate - 0.01,
        this.ledger
      );
      this.banks.push(bank);
    }

    this.market = new Market();
    const productSeeds: ProductSeed[] = [
      { name: 'Bread', category: 'food', basePrice: 2.5 },
      { name: 'Housing', category: 'housing', basePrice: 800 },
      { name: 'Transport Pass', category: 'transportation', basePrice: 50 },
      { name: 'Electronics', category: 'electronics', basePrice: 500 },
      { name: 'Healthcare', category: 'services', basePrice: 100 },
    ];
    productSeeds.forEach(seed => {
      // Start with zero inventory — firms build supply via `produce()`.
      this.market.addProduct(new Product(seed.name, seed.category, seed.basePrice, 0));
    });

    this.people = [];
    for (let i = 0; i < numPeople; i++) {
      const person = new Person(
        `Person ${i + 1}`,
        1000 + Math.random() * 2000,
        0.6 + Math.random() * 0.3,
        this.ledger
      );
      person.bankId = this.banks[i % this.banks.length].id;
      this.people.push(person);
    }

    this.firms = [];
    const industries = ['Manufacturing', 'Retail', 'Technology'];
    const marketProducts = this.market.getAllProducts();
    for (let i = 0; i < numFirms; i++) {
      const firm = new Firm(
        `Firm ${i + 1}`,
        industries[i % industries.length],
        20_000 + i * 5_000,
        500 + i * 100,
        10,
        this.ledger
      );
      firm.bankId = this.banks[i % this.banks.length].id;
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
    this.ledger.advancePeriod();

    this.government.resetPeriodCounters();
    this.people.forEach(p => p.resetPeriodCounters());
    this.firms.forEach(f => f.resetPeriodCounters());

    // 1. Firms produce goods and add to market inventory.
    for (const firm of this.firms) {
      const units = firm.produce();
      if (firm.productId && units > 0) {
        const product = this.market.getProduct(firm.productId);
        if (product) product.addSupply(units);
      }
    }

    // 2. Firms pay wages. Actual transfer is capped by the firm's cash so
    //    an under-capitalised firm simply pays a partial wage.
    for (const firm of this.firms) {
      if (firm.employees.length === 0) continue;
      const desired = firm.desiredWageBill();
      const affordable = Math.min(desired, firm.cash);
      if (affordable <= 0) continue;
      const perEmployee = affordable / firm.employees.length;
      for (const personId of firm.employees) {
        const person = this.people.find(p => p.id === personId);
        if (!person) continue;
        const moved = this.ledger.transferUpTo(
          firm.accountId,
          person.accountId,
          perEmployee,
          'wage'
        );
        if (moved > 0) {
          person.recordIncome(moved);
          firm.recordWagePayment(moved);
        }
      }
    }

    // 3. People pay income tax on wages earned this period.
    for (const person of this.people) {
      if (person.income <= 0) continue;
      const actual = this.government.collectIncomeTax(
        person.accountId,
        person.income
      );
      person.recordTaxPaid(actual);
    }

    // 4. People consume products from firms that have inventory.
    for (const person of this.people) {
      const budget = person.getConsumptionBudget();
      if (budget <= 0) continue;
      const candidateFirms = this.firms.filter(f => {
        if (!f.productId) return false;
        const product = this.market.getProduct(f.productId);
        return product !== undefined && product.inventory > 0 && product.price > 0;
      });
      if (candidateFirms.length === 0) continue;
      const firm = candidateFirms[Math.floor(Math.random() * candidateFirms.length)];
      const product = this.market.getProduct(firm.productId!);
      if (!product) continue;
      const maxQty = Math.floor(budget / product.price);
      const qty = Math.min(maxQty, product.inventory);
      if (qty <= 0) continue;
      const cost = qty * product.price;
      // Budget is bounded by savings, so this strict transfer cannot fail.
      this.ledger.transfer(person.accountId, firm.accountId, cost, 'consumption');
      this.market.trade(person.accountId, firm.accountId, product.id, qty);
      firm.recordRevenue(cost);
      person.recordConsumption(cost);
    }

    // 5. Firms pay corporate tax on this period's profit.
    for (const firm of this.firms) {
      const profit = firm.getProfit();
      if (profit > 0) {
        const actual = this.government.collectCorporateTax(firm.accountId, profit);
        firm.recordTaxPaid(actual);
      }
    }

    // 6. Government spends 90% of this period's tax revenue evenly across
    //    people (modelled as transfers, e.g. social spending). Bounded by
    //    whatever the treasury actually holds.
    const govSpending = this.government.taxRevenue * 0.9;
    if (govSpending > 0 && this.people.length > 0) {
      const perPerson = govSpending / this.people.length;
      if (perPerson > 0) {
        for (const person of this.people) {
          this.government.spend(person.accountId, perPerson);
        }
      }
    }

    // 7. Advance market period: adjust prices and reset per-period flows.
    this.market.advancePeriod();

    // 8. Collect statistics.
    this.statsHistory.push(this.collectStats());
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
        this.people.length > 0
          ? (this.people.length - totalEmployed) / this.people.length
          : 0,
      averageWage,
      inflation,
      moneySupply: this.centralBank.moneySupply,
      totalLedgerBalance: this.ledger.totalBalance(),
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
      ledger: this.ledger.getState(),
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
