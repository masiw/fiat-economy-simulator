import { Economy } from '../simulation/Economy';
import { defaultPhases } from '../simulation/phases';
import { Phase, SimulationContext } from '../simulation/Phase';
import { Government } from '../models/Government';
import { Person } from '../models/Person';
import { Firm } from '../models/Firm';

describe('Phase pluggability', () => {
  test('default phase list drives a normal step', () => {
    const eco = new Economy({ numPeople: 5, numFirms: 2, numBanks: 1 });
    expect(eco.phases.length).toBeGreaterThan(0);
    expect(eco.phases.every(p => typeof p.name === 'string' && p.name.length > 0)).toBe(true);
    eco.step();
    expect(eco.getPeriod()).toBe(1);
  });

  test('can append a custom phase that runs every step', () => {
    const calls: number[] = [];
    const tracker: Phase = {
      name: 'tracker',
      execute: (ctx: SimulationContext) => calls.push(ctx.period),
    };
    const eco = new Economy({
      numPeople: 5,
      numFirms: 2,
      numBanks: 1,
      phases: [...defaultPhases(), tracker],
    });
    eco.step();
    eco.step();
    eco.step();
    expect(calls).toEqual([1, 2, 3]);
  });

  test('can replace the phase list with an empty one for a no-op step', () => {
    const eco = new Economy({
      numPeople: 3,
      numFirms: 1,
      numBanks: 1,
      phases: [],
    });
    const before = eco.ledger.totalBalance();
    eco.step();
    expect(eco.getPeriod()).toBe(1);
    expect(eco.ledger.totalBalance()).toBe(before);
    // No wages, no revenue, no taxes — everything stays at zero.
    expect(eco.getHistory()[0].gdp).toBe(0);
    expect(eco.getHistory()[0].averageWage).toBe(0);
  });

  test('conservation holds when a UBI phase is added', () => {
    const ubiPhase: Phase = {
      name: 'ubi',
      execute: (ctx: SimulationContext) => {
        const gov = ctx.agents.first<Government>(Government.KIND);
        if (!gov) return;
        const people = ctx.agents.byKind<Person>(Person.KIND);
        for (const p of people) {
          gov.spend(p.accountId, 5);
        }
      },
    };
    const eco = new Economy({
      numPeople: 5,
      numFirms: 2,
      numBanks: 1,
      phases: [...defaultPhases(), ubiPhase],
    });
    const before = eco.ledger.totalBalance();
    for (let i = 0; i < 5; i++) eco.step();
    expect(eco.ledger.totalBalance()).toBeCloseTo(before, 6);
  });

  test('phases can look up agents by kind', () => {
    let firmCount = 0;
    let personCount = 0;
    const inspectorPhase: Phase = {
      name: 'inspector',
      execute: (ctx: SimulationContext) => {
        firmCount = ctx.agents.byKind<Firm>(Firm.KIND).length;
        personCount = ctx.agents.byKind<Person>(Person.KIND).length;
      },
    };
    const eco = new Economy({
      numPeople: 7,
      numFirms: 4,
      numBanks: 1,
      phases: [inspectorPhase],
    });
    eco.step();
    expect(firmCount).toBe(4);
    expect(personCount).toBe(7);
  });

  test('phases can look up agents by id', () => {
    let foundPerson = false;
    const lookupPhase: Phase = {
      name: 'lookup',
      execute: (ctx: SimulationContext) => {
        const people = ctx.agents.byKind<Person>(Person.KIND);
        if (people.length > 0) {
          const found = ctx.agents.byId<Person>(people[0].id);
          foundPerson = found !== undefined && found.kind === Person.KIND;
        }
      },
    };
    const eco = new Economy({
      numPeople: 3,
      numFirms: 1,
      numBanks: 1,
      phases: [lookupPhase],
    });
    eco.step();
    expect(foundPerson).toBe(true);
  });

  test('accepts a custom RNG for deterministic runs', () => {
    const makeEco = () =>
      new Economy({
        numPeople: 5,
        numFirms: 2,
        numBanks: 1,
        rng: () => 0.42,
      });
    const eco1 = makeEco();
    const eco2 = makeEco();
    for (let i = 0; i < 3; i++) {
      eco1.step();
      eco2.step();
    }
    // With the same fixed RNG, histories should be identical.
    expect(eco1.getHistory()).toEqual(eco2.getHistory());
  });

  test('phases have access to the ledger and market', () => {
    let hasLedger = false;
    let hasMarket = false;
    const checkPhase: Phase = {
      name: 'check_context',
      execute: (ctx: SimulationContext) => {
        hasLedger = ctx.ledger.totalBalance() > 0;
        hasMarket = ctx.market.getAllProducts().length > 0;
      },
    };
    const eco = new Economy({
      numPeople: 3,
      numFirms: 1,
      numBanks: 1,
      phases: [checkPhase],
    });
    eco.step();
    expect(hasLedger).toBe(true);
    expect(hasMarket).toBe(true);
  });
});
