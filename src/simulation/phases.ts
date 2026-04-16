import { Phase, SimulationContext } from './Phase';
import { Person } from '../models/Person';
import { Firm } from '../models/Firm';
import { Government } from '../models/Government';

/**
 * Default phases that together reproduce the original `Economy.step` cycle:
 *
 *   1. Reset period counters on every agent
 *   2. Firms produce goods and add them to market inventory
 *   3. Firms pay wages to their employees
 *   4. People pay income tax on wages earned this period
 *   5. People consume products from firms that have inventory
 *   6. Firms pay corporate tax on this period's profit
 *   7. Government spends a fraction of tax revenue on people (UBI-style)
 *   8. Market adjusts prices and resets per-period flows
 *
 * Any of these can be replaced, reordered, removed or augmented by passing a
 * custom `phases` array to the `Economy` constructor.
 */

export class ResetPeriodCountersPhase implements Phase {
  readonly name = 'reset_period_counters';

  execute(ctx: SimulationContext): void {
    for (const agent of ctx.agents.all()) {
      agent.resetPeriodCounters();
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
      // Budget is bounded by savings, so this strict transfer cannot fail.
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

export class MarketAdjustmentPhase implements Phase {
  readonly name = 'market_adjustment';

  execute(ctx: SimulationContext): void {
    ctx.market.advancePeriod();
  }
}

/**
 * The default ordered phase list. Factory returns a fresh array each call so
 * callers can safely `[...defaultPhases(), myPhase]` without affecting other
 * consumers.
 */
export function defaultPhases(): Phase[] {
  return [
    new ResetPeriodCountersPhase(),
    new ProductionPhase(),
    new WagePaymentPhase(),
    new IncomeTaxPhase(),
    new ConsumptionPhase(),
    new CorporateTaxPhase(),
    new GovernmentSpendingPhase(),
    new MarketAdjustmentPhase(),
  ];
}
