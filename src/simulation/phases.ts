import { Phase, SimulationContext } from './Phase';
import { Person } from '../models/Person';
import { Firm } from '../models/Firm';
import { Government } from '../models/Government';
import { CentralBank } from '../models/CentralBank';
import { CommercialBank } from '../models/CommercialBank';

/**
 * Default phases that together drive the full economic cycle:
 *
 *    1. Reset period counters on every agent
 *    2. Central bank adjusts interest rate (simplified Taylor rule)
 *    3. Firms produce goods and add them to market inventory
 *    4. Firms pay wages to their employees
 *    5. People pay income tax on wages earned this period
 *    6. People consume products from firms that have inventory
 *    7. Firms pay corporate tax on this period's profit
 *    8. Government spends a fraction of tax revenue on people
 *    9. People deposit excess savings at their bank
 *   10. Banks pay interest on deposits
 *   11. Firms hire / fire based on profitability and cash runway
 *   12. Market adjusts prices and resets per-period flows
 *
 * Any of these can be replaced, reordered, removed or augmented by passing a
 * custom `phases` array to the `Economy` constructor.
 */

// ── core phases ─────────────────────────────────────────────────────────────

export class ResetPeriodCountersPhase implements Phase {
  readonly name = 'reset_period_counters';

  execute(ctx: SimulationContext): void {
    for (const agent of ctx.agents.all()) {
      agent.resetPeriodCounters();
    }
  }
}

/**
 * Simplified Taylor-rule monetary policy. The central bank nudges the base
 * interest rate up when inflation exceeds the target and down when it
 * undershoots. Commercial banks' lending and deposit rates follow.
 */
export class MonetaryPolicyPhase implements Phase {
  readonly name = 'monetary_policy';
  private previousPriceLevel = -1;

  constructor(
    private readonly targetInflation: number = 0.02,
    private readonly adjustmentStep: number = 0.005,
    private readonly rateFloor: number = 0.001,
    private readonly rateCeiling: number = 0.20
  ) {}

  execute(ctx: SimulationContext): void {
    const cb = ctx.agents.first<CentralBank>(CentralBank.KIND);
    if (!cb) return;
    const products = ctx.market.getAllProducts();
    if (products.length === 0) return;
    const currentLevel =
      products.reduce((sum, p) => sum + p.price, 0) / products.length;

    if (this.previousPriceLevel < 0) {
      this.previousPriceLevel = currentLevel;
      return;
    }

    const inflation =
      (currentLevel - this.previousPriceLevel) / this.previousPriceLevel;
    this.previousPriceLevel = currentLevel;

    if (inflation > this.targetInflation) {
      cb.setInterestRate(
        Math.min(cb.baseInterestRate + this.adjustmentStep, this.rateCeiling)
      );
    } else if (inflation < this.targetInflation - 0.01) {
      cb.setInterestRate(
        Math.max(cb.baseInterestRate - this.adjustmentStep, this.rateFloor)
      );
    }

    const banks = ctx.agents.byKind<CommercialBank>(CommercialBank.KIND);
    for (const bank of banks) {
      bank.lendingRate = cb.baseInterestRate + 0.02;
      bank.depositRate = Math.max(0, cb.baseInterestRate - 0.01);
    }
  }
}

export class ProductionPhase implements Phase {
  readonly name = 'production';

  execute(ctx: SimulationContext): void {
    const firms = ctx.agents.byKind<Firm>(Firm.KIND);
    for (const firm of firms) {
      const units = firm.produce();
      if (firm.productId && units > 0) {
        const product = ctx.market.getProduct(firm.productId);
        if (product) product.addSupply(units);
      }
    }
  }
}

export class WagePaymentPhase implements Phase {
  readonly name = 'wage_payment';

  execute(ctx: SimulationContext): void {
    const firms = ctx.agents.byKind<Firm>(Firm.KIND);
    for (const firm of firms) {
      if (firm.employees.length === 0) continue;
      const desired = firm.desiredWageBill();
      const affordable = Math.min(desired, firm.cash);
      if (affordable <= 0) continue;
      const perEmployee = affordable / firm.employees.length;
      for (const personId of firm.employees) {
        const person = ctx.agents.byId<Person>(personId);
        if (!person) continue;
        const moved = ctx.ledger.transferUpTo(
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
  }
}

export class IncomeTaxPhase implements Phase {
  readonly name = 'income_tax';

  execute(ctx: SimulationContext): void {
    const gov = ctx.agents.first<Government>(Government.KIND);
    if (!gov) return;
    const people = ctx.agents.byKind<Person>(Person.KIND);
    for (const person of people) {
      if (person.income <= 0) continue;
      const actual = gov.collectIncomeTax(person.accountId, person.income);
      person.recordTaxPaid(actual);
    }
  }
}

export class ConsumptionPhase implements Phase {
  readonly name = 'consumption';

  execute(ctx: SimulationContext): void {
    const people = ctx.agents.byKind<Person>(Person.KIND);
    const firms = ctx.agents.byKind<Firm>(Firm.KIND);
    for (const person of people) {
      const budget = person.getConsumptionBudget();
      if (budget <= 0) continue;
      const candidates = firms.filter(f => {
        if (!f.productId) return false;
        const product = ctx.market.getProduct(f.productId);
        return product !== undefined && product.inventory > 0 && product.price > 0;
      });
      if (candidates.length === 0) continue;
      const firm = candidates[Math.floor(ctx.rng() * candidates.length)];
      const product = ctx.market.getProduct(firm.productId!);
      if (!product) continue;
      const maxQty = Math.floor(budget / product.price);
      const qty = Math.min(maxQty, product.inventory);
      if (qty <= 0) continue;
      const cost = qty * product.price;
      ctx.ledger.transfer(person.accountId, firm.accountId, cost, 'consumption');
      ctx.market.trade(person.accountId, firm.accountId, product.id, qty);
      firm.recordRevenue(cost);
      person.recordConsumption(cost);
    }
  }
}

export class CorporateTaxPhase implements Phase {
  readonly name = 'corporate_tax';

  execute(ctx: SimulationContext): void {
    const gov = ctx.agents.first<Government>(Government.KIND);
    if (!gov) return;
    const firms = ctx.agents.byKind<Firm>(Firm.KIND);
    for (const firm of firms) {
      const profit = firm.getProfit();
      if (profit > 0) {
        const actual = gov.collectCorporateTax(firm.accountId, profit);
        firm.recordTaxPaid(actual);
      }
    }
  }
}

/**
 * Redistributes a configurable fraction of tax revenue evenly across people
 * (a simple stand-in for social spending).
 */
export class GovernmentSpendingPhase implements Phase {
  readonly name = 'government_spending';

  constructor(private readonly spendingRatio: number = 0.9) {}

  execute(ctx: SimulationContext): void {
    const gov = ctx.agents.first<Government>(Government.KIND);
    if (!gov) return;
    const people = ctx.agents.byKind<Person>(Person.KIND);
    const spending = gov.taxRevenue * this.spendingRatio;
    if (spending <= 0 || people.length === 0) return;
    const perPerson = spending / people.length;
    if (perPerson <= 0) return;
    for (const person of people) {
      gov.spend(person.accountId, perPerson);
    }
  }
}

// ── banking phases ──────────────────────────────────────────────────────────

/**
 * People deposit a fraction of cash holdings above a safety threshold into
 * their assigned commercial bank. This keeps cash on hand for consumption
 * while building up bank reserves and earning deposit interest.
 */
export class BankDepositPhase implements Phase {
  readonly name = 'bank_deposit';

  constructor(
    private readonly cashThreshold: number = 500,
    private readonly depositFraction: number = 0.3
  ) {}

  execute(ctx: SimulationContext): void {
    const people = ctx.agents.byKind<Person>(Person.KIND);
    for (const person of people) {
      if (!person.bankId) continue;
      const excess = person.savings - this.cashThreshold;
      if (excess <= 100) continue;
      const bank = ctx.agents.byId<CommercialBank>(person.bankId);
      if (!bank) continue;
      const amount = excess * this.depositFraction;
      bank.acceptDeposit(person.accountId, amount);
      person.deposits += amount;
    }
  }
}

/**
 * Commercial banks pay interest on deposits. The interest is transferred from
 * bank reserves to each depositor's account proportional to their deposit
 * balance.
 */
export class BankInterestPhase implements Phase {
  readonly name = 'bank_interest';

  execute(ctx: SimulationContext): void {
    const banks = ctx.agents.byKind<CommercialBank>(CommercialBank.KIND);
    const people = ctx.agents.byKind<Person>(Person.KIND);
    for (const bank of banks) {
      if (bank.deposits <= 0) continue;
      const depositors = people.filter(
        p => p.bankId === bank.id && p.deposits > 0
      );
      for (const person of depositors) {
        const interest = person.deposits * bank.depositRate;
        if (interest <= 0) continue;
        const paid = ctx.ledger.transferUpTo(
          bank.accountId,
          person.accountId,
          interest,
          'deposit_interest'
        );
        if (paid > 0) {
          person.deposits += paid;
        }
      }
    }
  }
}

// ── employment dynamics ─────────────────────────────────────────────────────

/**
 * Firms adjust their workforce based on profitability and cash reserves:
 *   - Profitable firms with cash runway > 2x wage bill hire one unemployed
 *     person (if any are available).
 *   - Loss-making firms with cash below 50% of wage bill fire one employee
 *     (keeping at least one to maintain production).
 */
export class EmploymentPhase implements Phase {
  readonly name = 'employment';

  execute(ctx: SimulationContext): void {
    const firms = ctx.agents.byKind<Firm>(Firm.KIND);
    const people = ctx.agents.byKind<Person>(Person.KIND);
    const unemployed = people.filter(p => p.employerId === null);

    for (const firm of firms) {
      const wageBill = firm.desiredWageBill();

      if (
        firm.getProfit() >= 0 &&
        firm.cash > wageBill * 2 &&
        unemployed.length > 0
      ) {
        const hire = unemployed.shift()!;
        firm.hireEmployee(hire.id);
        hire.employerId = firm.id;
      } else if (
        firm.getProfit() < 0 &&
        firm.cash < wageBill * 0.5 &&
        firm.employees.length > 1
      ) {
        const fireId = firm.employees[firm.employees.length - 1];
        firm.fireEmployee(fireId);
        const fired = ctx.agents.byId<Person>(fireId);
        if (fired) fired.employerId = null;
      }
    }
  }
}

// ── market phase ────────────────────────────────────────────────────────────

export class MarketAdjustmentPhase implements Phase {
  readonly name = 'market_adjustment';

  execute(ctx: SimulationContext): void {
    ctx.market.advancePeriod();
  }
}

// ── default pipeline ────────────────────────────────────────────────────────

/**
 * The default ordered phase list. Factory returns a fresh array each call so
 * callers can safely `[...defaultPhases(), myPhase]` without affecting other
 * consumers.
 */
export function defaultPhases(): Phase[] {
  return [
    new ResetPeriodCountersPhase(),
    new MonetaryPolicyPhase(),
    new ProductionPhase(),
    new WagePaymentPhase(),
    new IncomeTaxPhase(),
    new ConsumptionPhase(),
    new CorporateTaxPhase(),
    new GovernmentSpendingPhase(),
    new BankDepositPhase(),
    new BankInterestPhase(),
    new EmploymentPhase(),
    new MarketAdjustmentPhase(),
  ];
}
