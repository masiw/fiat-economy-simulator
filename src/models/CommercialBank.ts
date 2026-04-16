import { v4 as uuidv4 } from 'uuid';
import { Ledger } from '../simulation/Ledger';
import { Agent } from '../simulation/Agent';

export interface Loan {
  id: string;
  borrowerId: string;
  principal: number;
  interestRate: number;
  remainingBalance: number;
  periodsRemaining: number;
}

export interface CommercialBankState {
  id: string;
  name: string;
  accountId: string;
  deposits: number;
  loans: number;
  reserves: number;
  equity: number;
  lendingRate: number;
  depositRate: number;
  outstandingLoans: Loan[];
}

/**
 * A commercial bank. Its reserves are held in a ledger account; deposits,
 * withdrawals, loan disbursements and loan repayments all go through the
 * ledger. The `deposits` counter tracks the aggregate customer-facing deposit
 * liability; in this simplified model it follows reserves one-for-one.
 */
export class CommercialBank implements Agent {
  static readonly KIND = 'commercial_bank';
  public readonly kind = CommercialBank.KIND;
  public readonly id: string;
  public readonly accountId: string;
  public name: string;
  public deposits: number;
  public lendingRate: number;
  public depositRate: number;
  private outstandingLoans: Loan[];
  private equity: number;
  private ledger: Ledger;

  constructor(
    name: string,
    initialCapital: number,
    lendingRate: number,
    depositRate: number,
    ledger?: Ledger
  ) {
    this.id = uuidv4();
    this.ledger = ledger ?? new Ledger();
    this.accountId = this.ledger.openAccount(`CommercialBank:${name}`, initialCapital);
    this.name = name;
    this.deposits = 0;
    this.equity = initialCapital;
    this.lendingRate = lendingRate;
    this.depositRate = depositRate;
    this.outstandingLoans = [];
  }

  get reserves(): number {
    return this.ledger.balance(this.accountId);
  }

  acceptDeposit(fromAccountId: string, amount: number): void {
    if (amount <= 0) throw new Error('Deposit amount must be positive');
    this.ledger.transfer(fromAccountId, this.accountId, amount, 'deposit');
    this.deposits += amount;
  }

  withdraw(toAccountId: string, amount: number): void {
    if (amount <= 0) throw new Error('Withdrawal amount must be positive');
    if (amount > this.reserves) throw new Error('Insufficient bank reserves');
    this.ledger.transfer(this.accountId, toAccountId, amount, 'withdraw');
    this.deposits -= amount;
  }

  issueLoan(borrowerAccountId: string, principal: number, periods: number): Loan {
    const requiredReserves = this.deposits * 0.1;
    if (this.reserves - principal < requiredReserves) {
      throw new Error('Insufficient reserves to issue loan');
    }
    const loan: Loan = {
      id: uuidv4(),
      borrowerId: borrowerAccountId,
      principal,
      interestRate: this.lendingRate,
      remainingBalance: principal,
      periodsRemaining: periods,
    };
    this.outstandingLoans.push(loan);
    this.ledger.transfer(
      this.accountId,
      borrowerAccountId,
      principal,
      'loan_disbursement'
    );
    return loan;
  }

  processLoanPayment(loanId: string, payerAccountId: string, payment: number): void {
    const loan = this.outstandingLoans.find(l => l.id === loanId);
    if (!loan) throw new Error('Loan not found');
    const interest = loan.remainingBalance * loan.interestRate;
    const principalPortion = payment - interest;
    loan.remainingBalance = Math.max(0, loan.remainingBalance - principalPortion);
    loan.periodsRemaining--;
    this.ledger.transfer(payerAccountId, this.accountId, payment, 'loan_payment');
    this.equity += interest;
    if (loan.remainingBalance <= 0) {
      this.outstandingLoans = this.outstandingLoans.filter(l => l.id !== loanId);
    }
  }

  getTotalLoans(): number {
    return this.outstandingLoans.reduce((sum, l) => sum + l.remainingBalance, 0);
  }

  /** Commercial banks do not currently carry per-period flow counters. */
  resetPeriodCounters(): void {
    // no-op; wired up so CommercialBank satisfies the Agent interface and
    // participates in the ResetPeriodCountersPhase uniformly.
  }

  getState(): CommercialBankState {
    return {
      id: this.id,
      name: this.name,
      accountId: this.accountId,
      deposits: this.deposits,
      loans: this.getTotalLoans(),
      reserves: this.reserves,
      equity: this.equity,
      lendingRate: this.lendingRate,
      depositRate: this.depositRate,
      outstandingLoans: [...this.outstandingLoans],
    };
  }
}
