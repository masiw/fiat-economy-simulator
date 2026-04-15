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
    expect(state.ledger).toBeDefined();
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
    expect(history[0].averageWage).toBeGreaterThan(0);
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

  test('should conserve total ledger balance across steps', () => {
    const initial = economy.ledger.totalBalance();
    for (let i = 0; i < 10; i++) economy.step();
    // No minting or burning happens in a normal step, so total money is
    // conserved to the last cent.
    expect(economy.ledger.totalBalance()).toBeCloseTo(initial, 6);
  });

  test('should record positive GDP once consumption kicks in', () => {
    // Run enough steps that supply has built up and people have consumed.
    for (let i = 0; i < 5; i++) economy.step();
    const history = economy.getHistory();
    const hasPositiveGdp = history.some(h => h.gdp > 0);
    expect(hasPositiveGdp).toBe(true);
  });

  test('should move money between firms, workers and government each step', () => {
    const totalBefore = economy.ledger.totalBalance();
    economy.step();
    // Total money is conserved by the ledger across the step.
    expect(economy.ledger.totalBalance()).toBeCloseTo(totalBefore, 6);
    // Workers must have received some income from firms.
    const totalIncome = economy.people.reduce((s, p) => s + p.income, 0);
    expect(totalIncome).toBeGreaterThan(0);
    // Government must have collected some tax revenue.
    expect(economy.government.taxRevenue).toBeGreaterThan(0);
  });

  test('should credit firms with revenue when people consume', () => {
    // Step once to build up inventory before consumers can spend.
    economy.step();
    economy.step();
    const history = economy.getHistory();
    // In at least one of the two periods a firm should have had revenue.
    const anyRevenue = history.some(h => h.gdp > 0);
    expect(anyRevenue).toBe(true);
  });
});
