import { CentralBank } from '../models/CentralBank';

describe('CentralBank', () => {
  let bank: CentralBank;

  beforeEach(() => {
    bank = new CentralBank('Test Central Bank', 1_000_000, 0.05);
  });

  test('should initialize with correct values', () => {
    const state = bank.getState();
    expect(state.name).toBe('Test Central Bank');
    expect(state.moneySupply).toBe(1_000_000);
    expect(state.baseInterestRate).toBe(0.05);
  });

  test('should issue currency and increase money supply', () => {
    bank.issueCurrency(50_000);
    expect(bank.moneySupply).toBe(1_050_000);
  });

  test('should withdraw currency and decrease money supply', () => {
    bank.withdrawCurrency(50_000);
    expect(bank.moneySupply).toBe(950_000);
  });

  test('should set interest rate', () => {
    bank.setInterestRate(0.03);
    expect(bank.baseInterestRate).toBe(0.03);
  });

  test('should throw on negative interest rate', () => {
    expect(() => bank.setInterestRate(-0.01)).toThrow();
  });

  test('should throw when withdrawing more than reserves', () => {
    expect(() => bank.withdrawCurrency(bank.reserves + 1)).toThrow();
  });
});
