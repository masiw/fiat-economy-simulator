import { CommercialBank } from '../models/CommercialBank';
import { Ledger } from '../simulation/Ledger';

describe('CommercialBank', () => {
  let ledger: Ledger;
  let bank: CommercialBank;
  let depositor: string;

  beforeEach(() => {
    ledger = new Ledger();
    bank = new CommercialBank('Test Bank', 100_000, 0.07, 0.02, ledger);
    depositor = ledger.openAccount('depositor', 1_000_000);
  });

  test('should initialize with correct values', () => {
    const state = bank.getState();
    expect(state.name).toBe('Test Bank');
    expect(state.deposits).toBe(0);
    expect(state.lendingRate).toBe(0.07);
    expect(state.reserves).toBe(100_000);
  });

  test('should accept deposit', () => {
    bank.acceptDeposit(depositor, 10_000);
    expect(bank.deposits).toBe(10_000);
    expect(bank.reserves).toBe(110_000);
    expect(ledger.balance(depositor)).toBe(990_000);
  });

  test('should issue loan', () => {
    bank.acceptDeposit(depositor, 50_000);
    const borrower = ledger.openAccount('borrower');
    const loan = bank.issueLoan(borrower, 10_000, 12);
    expect(loan.borrowerId).toBe(borrower);
    expect(loan.principal).toBe(10_000);
    // Principal should have been disbursed to the borrower.
    expect(ledger.balance(borrower)).toBe(10_000);
  });

  test('should process loan payment', () => {
    bank.acceptDeposit(depositor, 50_000);
    const borrower = ledger.openAccount('borrower');
    const loan = bank.issueLoan(borrower, 10_000, 12);
    bank.processLoanPayment(loan.id, borrower, 1000);
    expect(loan.remainingBalance).toBeLessThan(10_000);
    // Borrower paid 1000 out of their disbursed 10_000.
    expect(ledger.balance(borrower)).toBe(9_000);
  });

  test('should throw when insufficient reserves for loan', () => {
    const borrower = ledger.openAccount('borrower');
    expect(() => bank.issueLoan(borrower, 1_000_000, 12)).toThrow();
  });
});
