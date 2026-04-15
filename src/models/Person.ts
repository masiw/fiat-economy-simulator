import { v4 as uuidv4 } from 'uuid';

export interface PersonState {
  id: string;
  name: string;
  income: number;
  savings: number;
  deposits: number;
  debt: number;
  employerId: string | null;
  bankId: string | null;
  taxesPaid: number;
  consumptionBudget: number;
}

export class Person {
  public readonly id: string;
  public name: string;
  public income: number;
  public savings: number;
  public deposits: number;
  public debt: number;
  public employerId: string | null;
  public bankId: string | null;
  public taxesPaid: number;
  private consumptionRate: number;

  constructor(name: string, initialSavings: number, consumptionRate: number = 0.7) {
    this.id = uuidv4();
    this.name = name;
    this.income = 0;
    this.savings = initialSavings;
    this.deposits = 0;
    this.debt = 0;
    this.employerId = null;
    this.bankId = null;
    this.taxesPaid = 0;
    this.consumptionRate = consumptionRate;
  }

  receiveWage(amount: number): void {
    if (amount < 0) throw new Error('Wage cannot be negative');
    this.income += amount;
    this.savings += amount;
  }

  payTax(amount: number): void {
    if (amount < 0) throw new Error('Tax cannot be negative');
    if (amount > this.savings) amount = this.savings;
    this.savings -= amount;
    this.taxesPaid += amount;
  }

  deposit(amount: number): void {
    if (amount <= 0) throw new Error('Deposit amount must be positive');
    if (amount > this.savings) throw new Error('Insufficient savings to deposit');
    this.savings -= amount;
    this.deposits += amount;
  }

  withdraw(amount: number): void {
    if (amount <= 0) throw new Error('Withdrawal amount must be positive');
    if (amount > this.deposits) throw new Error('Insufficient deposits');
    this.deposits -= amount;
    this.savings += amount;
  }

  consume(amount: number): number {
    const budget = this.savings * this.consumptionRate;
    const actual = Math.min(amount, budget);
    this.savings -= actual;
    return actual;
  }

  getConsumptionBudget(): number {
    return this.savings * this.consumptionRate;
  }

  takeLoan(amount: number): void {
    this.debt += amount;
    this.savings += amount;
  }

  repayLoan(amount: number): void {
    if (amount > this.savings) amount = this.savings;
    this.savings -= amount;
    this.debt = Math.max(0, this.debt - amount);
  }

  resetPeriodCounters(): void {
    this.income = 0;
    this.taxesPaid = 0;
  }

  getState(): PersonState {
    return {
      id: this.id,
      name: this.name,
      income: this.income,
      savings: this.savings,
      deposits: this.deposits,
      debt: this.debt,
      employerId: this.employerId,
      bankId: this.bankId,
      taxesPaid: this.taxesPaid,
      consumptionBudget: this.getConsumptionBudget(),
    };
  }
}
