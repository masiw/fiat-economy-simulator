import { CommercialBank } from '../models/CommercialBank';

describe('CommercialBank', () => {
  let bank: CommercialBank;

  beforeEach(() => {
    bank = new CommercialBank('Test Bank', 100_000, 0.07, 0.02);
  });

  test('should initialize with correct values', () => {
    const state = bank.getState();
    expect(state.name).toBe('Test Bank');
    expect(state.deposits).toBe(0);
    expect(state.lendingRate).toBe(0.07);
  });

  test('should accept deposit', () => {
    bank.acceptDeposit('agent1', 10_000);
    expect(bank.deposits).toBe(10_000);
    expect(bank.reserves).toBe(110_000);
  });

  test('should issue loan', () => {
    bank.acceptDeposit('agent1', 50_000);
    const loan = bank.issueLoan('borrower1', 10_000, 12);
    expect(loan.borrowerId).toBe('borrower1');
    expect(loan.principal).toBe(10_000);
  });

  test('should process loan payment', () => {
    bank.acceptDeposit('agent1', 50_000);
    const loan = bank.issueLoan('borrower1', 10_000, 12);
    bank.processLoanPayment(loan.id, 1000);
    expect(loan.remainingBalance).toBeLessThan(10_000);
  });

  test('should throw when insufficient reserves for loan', () => {
    expect(() => bank.issueLoan('borrower1', 1_000_000, 12)).toThrow();
  });
});
