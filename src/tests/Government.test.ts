import { Government } from '../models/Government';
import { Ledger } from '../simulation/Ledger';

describe('Government', () => {
  let ledger: Ledger;
  let gov: Government;
  let taxpayer: string;

  beforeEach(() => {
    ledger = new Ledger();
    gov = new Government('Test Government', 100_000, 0.2, 0.25, ledger);
    taxpayer = ledger.openAccount('taxpayer', 1_000_000);
  });

  test('should initialize with correct values', () => {
    const state = gov.getState();
    expect(state.name).toBe('Test Government');
    expect(state.treasury).toBe(100_000);
    expect(state.incomeTaxRate).toBe(0.2);
    expect(state.corporateTaxRate).toBe(0.25);
  });

  test('should collect income tax', () => {
    const tax = gov.collectIncomeTax(taxpayer, 50_000);
    expect(tax).toBe(10_000);
    expect(gov.treasury).toBe(110_000);
    expect(gov.taxRevenue).toBe(10_000);
    // Taxpayer account should have lost exactly the tax amount.
    expect(ledger.balance(taxpayer)).toBe(990_000);
  });

  test('should collect corporate tax', () => {
    const tax = gov.collectCorporateTax(taxpayer, 100_000);
    expect(tax).toBe(25_000);
    expect(gov.treasury).toBe(125_000);
  });

  test('should spend from treasury', () => {
    const beneficiary = ledger.openAccount('beneficiary');
    gov.spend(beneficiary, 20_000);
    expect(gov.treasury).toBe(80_000);
    expect(gov.spending).toBe(20_000);
    expect(ledger.balance(beneficiary)).toBe(20_000);
  });

  test('should calculate deficit', () => {
    gov.collectIncomeTax(taxpayer, 50_000); // tax = 10_000
    const beneficiary = ledger.openAccount('beneficiary');
    gov.spend(beneficiary, 30_000);
    // taxRevenue = 10_000, spending = 30_000, deficit = 20_000
    expect(gov.getDeficit()).toBe(20_000);
  });

  test('should issue bond and mint money into the treasury', () => {
    const totalBefore = ledger.totalBalance();
    const bond = gov.issueBond(50_000, 0.03, 10);
    expect(bond.faceValue).toBe(50_000);
    expect(gov.treasury).toBe(150_000);
    expect(gov.cumulativeDebt).toBe(50_000);
    // Bond issuance mints money — ledger total grows by the face value.
    expect(ledger.totalBalance()).toBe(totalBefore + 50_000);
  });
});
