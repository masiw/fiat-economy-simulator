import { v4 as uuidv4 } from 'uuid';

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
  deposits: number;
  loans: number;
  reserves: number;
  equity: number;
  lendingRate: number;
  depositRate: number;
  outstandingLoans: Loan[];
}

export class CommercialBank {
  public readonly id: string;
  public name: string;
  public deposits: number;
  public reserves: number;
  public lendingRate: number;
  public depositRate: number;
  private outstandingLoans: Loan[];
  private equity: number;

  constructor(name: string, initialCapital: number, lendingRate: number, depositRate: number) {
    this.id = uuidv4();
    this.name = name;
    this.deposits = 0;
    this.reserves = initialCapital;
    this.equity = initialCapital;
    this.lendingRate = lendingRate;
    this.depositRate = depositRate;
    this.outstandingLoans = [];
  }

  acceptDeposit(_agentId: string, amount: number): void {
    if (amount <= 0) throw new Error('Deposit amount must be positive');
    this.deposits += amount;
    this.reserves += amount;
  }

  withdraw(_agentId: string, amount: number): void {
    if (amount <= 0) throw new Error('Withdrawal amount must be positive');
    if (amount > this.reserves) throw new Error('Insufficient bank reserves');
    this.deposits -= amount;
    this.reserves -= amount;
  }

  issueLoan(borrowerId: string, principal: number, periods: number): Loan {
    const requiredReserves = this.deposits * 0.1;
    if (this.reserves - principal < requiredReserves) {
      throw new Error('Insufficient reserves to issue loan');
    }
    const loan: Loan = {
      id: uuidv4(),
      borrowerId,
      principal,
      interestRate: this.lendingRate,
      remainingBalance: principal,
      periodsRemaining: periods,
    };
    this.outstandingLoans.push(loan);
    this.reserves -= principal;
    return loan;
  }

  processLoanPayment(loanId: string, payment: number): void {
    const loan = this.outstandingLoans.find(l => l.id === loanId);
    if (!loan) throw new Error('Loan not found');
    const interest = loan.remainingBalance * loan.interestRate;
    const principal = payment - interest;
    loan.remainingBalance = Math.max(0, loan.remainingBalance - principal);
    loan.periodsRemaining--;
    this.reserves += payment;
    this.equity += interest;
    if (loan.remainingBalance <= 0) {
      this.outstandingLoans = this.outstandingLoans.filter(l => l.id !== loanId);
    }
  }

  getTotalLoans(): number {
    return this.outstandingLoans.reduce((sum, l) => sum + l.remainingBalance, 0);
  }

  getState(): CommercialBankState {
    return {
      id: this.id,
      name: this.name,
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
