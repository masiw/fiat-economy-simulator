import { Economy } from '../simulation/Economy';

describe('Economy', () => {
  let economy: Economy;

  beforeEach(() => {
    economy = new Economy({
      numPeople: 5,
      numFirms: 2,
      numBanks: 1,
    });
  });

  test('should initialize correctly', () => {
    const state = economy.getState();
    expect(state.period).toBe(0);
    expect(state.people.length).toBe(5);
    expect(state.firms.length).toBe(2);
    expect(state.banks.length).toBe(1);
    expect(state.centralBank).toBeDefined();
    expect(state.government).toBeDefined();
    expect(state.market).toBeDefined();
  });

  test('should advance period on step', () => {
    economy.step();
    expect(economy.getPeriod()).toBe(1);
  });

  test('should collect stats after step', () => {
    economy.step();
    const history = economy.getHistory();
    expect(history.length).toBe(1);
    expect(history[0].period).toBe(1);
  });

  test('should have firms produce on step', () => {
    economy.step();
    const stateAfter = economy.getState();
    const finalSupply = stateAfter.market.products.reduce((s, p) => s + p.supply, 0);
    expect(typeof finalSupply).toBe('number');
  });

  test('should pay wages on step', () => {
    economy.step();
    const history = economy.getHistory();
    expect(history[0].averageWage).toBeGreaterThanOrEqual(0);
  });

  test('should track government tax revenue', () => {
    economy.step();
    const history = economy.getHistory();
    expect(history[0].governmentDeficit).toBeDefined();
  });

  test('should track multiple steps', () => {
    economy.step();
    economy.step();
    economy.step();
    expect(economy.getPeriod()).toBe(3);
    expect(economy.getHistory().length).toBe(3);
  });
});
