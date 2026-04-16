import { CentralBank } from '../models/CentralBank';
import { CommercialBank } from '../models/CommercialBank';
import { Government } from '../models/Government';
import { Market } from '../models/Market';
import { Product, ProductCategory } from '../models/Product';
import { Person } from '../models/Person';
import { Firm } from '../models/Firm';
import { Ledger } from './Ledger';
import { AgentRegistry } from './AgentRegistry';
import { Phase, SimulationContext } from './Phase';
import { defaultPhases } from './phases';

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
  /** Custom phase list — overrides the default economic cycle. */
  phases?: Phase[];
  /** Inject a deterministic RNG for reproducible runs. Defaults to Math.random. */
  rng?: () => number;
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
  public readonly market: Market;
  public readonly agents: AgentRegistry;
  /** The ordered phase pipeline executed on each call to `step()`. */
  public phases: Phase[];
  private rng: () => number;
  private period: number;
  private statsHistory: EconomicStats[];
  private previousPriceLevel: number;

  // ── convenience getters (backwards-compatible with pre-registry API) ──

  get centralBank(): CentralBank {
    const cb = this.agents.first<CentralBank>(CentralBank.KIND);
    if (!cb) throw new Error('No central bank registered');
    return cb;
  }

  get government(): Government {
    const gov = this.agents.first<Government>(Government.KIND);
    if (!gov) throw new Error('No government registered');
    return gov;
  }

  get banks(): CommercialBank[] {
    return this.agents.byKind<CommercialBank>(CommercialBank.KIND);
  }

  get people(): Person[] {
    return this.agents.byKind<Person>(Person.KIND);
  }

  get firms(): Firm[] {
    return this.agents.byKind<Firm>(Firm.KIND);
  }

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
      phases,
      rng = Math.random,
    } = config;

    this.ledger = new Ledger();
    this.market = new Market();
    this.agents = new AgentRegistry();
    this.phases = phases ?? defaultPhases();
    this.rng = rng;
    this.period = 0;
    this.statsHistory = [];
    this.previousPriceLevel = 1;

    // ── build actors and register them ──

    this.agents.add(
      new CentralBank(centralBankName, initialMoneySupply, baseInterestRate, this.ledger)
    );

    this.agents.add(
      new Government(governmentName, initialTreasury, incomeTaxRate, corporateTaxRate, this.ledger)
    );

    const banks: CommercialBank[] = [];
    for (let i = 0; i < numBanks; i++) {
      const bank = new CommercialBank(
        `Commercial Bank ${i + 1}`,
        50_000 + i * 10_000,
        baseInterestRate + 0.02,
        baseInterestRate - 0.01,
        this.ledger
      );
      banks.push(bank);
      this.agents.add(bank);
    }

    const productSeeds: ProductSeed[] = [
      { name: 'Bread', category: 'food', basePrice: 2.5 },
      { name: 'Housing', category: 'housing', basePrice: 800 },
      { name: 'Transport Pass', category: 'transportation', basePrice: 50 },
      { name: 'Electronics', category: 'electronics', basePrice: 500 },
      { name: 'Healthcare', category: 'services', basePrice: 100 },
    ];
    productSeeds.forEach(seed => {
      this.market.addProduct(new Product(seed.name, seed.category, seed.basePrice, 0));
    });

    const people: Person[] = [];
    for (let i = 0; i < numPeople; i++) {
      const person = new Person(
        `Person ${i + 1}`,
        1000 + rng() * 2000,
        0.6 + rng() * 0.3,
        this.ledger
      );
      person.bankId = banks[i % banks.length].id;
      people.push(person);
      this.agents.add(person);
    }

    const marketProducts = this.market.getAllProducts();
    const industries = ['Manufacturing', 'Retail', 'Technology'];
    const firms: Firm[] = [];
    for (let i = 0; i < numFirms; i++) {
      const firm = new Firm(
        `Firm ${i + 1}`,
        industries[i % industries.length],
        20_000 + i * 5_000,
        500 + i * 100,
        10,
        this.ledger
      );
      firm.bankId = banks[i % banks.length].id;
      if (marketProducts.length > 0) {
        firm.productId = marketProducts[i % marketProducts.length].id;
      }
      firms.push(firm);
      this.agents.add(firm);
    }

    people.forEach((person, i) => {
      const firm = firms[i % firms.length];
      firm.hireEmployee(person.id);
      person.employerId = firm.id;
    });
  }

  /**
   * Advance the simulation by one period. Runs each registered phase in order,
   * then collects statistics.
   */
  step(): void {
    this.period++;
    this.ledger.advancePeriod();

    const ctx: SimulationContext = {
      period: this.period,
      ledger: this.ledger,
      market: this.market,
      agents: this.agents,
      rng: this.rng,
    };

    for (const phase of this.phases) {
      phase.execute(ctx);
    }

    this.statsHistory.push(this.collectStats());
  }

  private collectStats(): EconomicStats {
    const people = this.people;
    const firms = this.firms;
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

    const totalEmployed = people.filter(p => p.employerId !== null).length;
    const totalWages = people.reduce((sum, p) => sum + p.income, 0);
    const averageWage = people.length > 0 ? totalWages / people.length : 0;
    const gdp = firms.reduce((sum, f) => sum + f.revenue, 0);

    return {
      period: this.period,
      gdp,
      totalEmployed,
      unemploymentRate:
        people.length > 0
          ? (people.length - totalEmployed) / people.length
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
