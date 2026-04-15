import { Government } from '../models/Government';

describe('Government', () => {
  let gov: Government;

  beforeEach(() => {
    gov = new Government('Test Government', 100_000, 0.2, 0.25);
  });

  test('should initialize with correct values', () => {
    const state = gov.getState();
    expect(state.name).toBe('Test Government');
    expect(state.treasury).toBe(100_000);
    expect(state.incomeTaxRate).toBe(0.2);
    expect(state.corporateTaxRate).toBe(0.25);
  });

  test('should collect income tax', () => {
    const tax = gov.collectIncomeTax(50_000);
    expect(tax).toBe(10_000);
    expect(gov.treasury).toBe(110_000);
    expect(gov.taxRevenue).toBe(10_000);
  });

  test('should collect corporate tax', () => {
    const tax = gov.collectCorporateTax(100_000);
    expect(tax).toBe(25_000);
    expect(gov.treasury).toBe(125_000);
  });

  test('should spend from treasury', () => {
    gov.spend(20_000);
    expect(gov.treasury).toBe(80_000);
    expect(gov.spending).toBe(20_000);
  });

  test('should calculate deficit', () => {
    gov.collectIncomeTax(50_000); // tax = 10_000
    gov.spend(30_000);
    // taxRevenue = 10_000, spending = 30_000, deficit = 20_000
    expect(gov.getDeficit()).toBe(20_000);
  });

  test('should issue bond', () => {
    const bond = gov.issueBond(50_000, 0.03, 10);
    expect(bond.faceValue).toBe(50_000);
    expect(gov.treasury).toBe(150_000);
  });
});
