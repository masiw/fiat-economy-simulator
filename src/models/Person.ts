import { v4 as uuidv4 } from 'uuid';
import { Ledger } from '../simulation/Ledger';
import { Agent } from '../simulation/Agent';

export interface PersonState {
  id: string;
  name: string;
  accountId: string;
  income: number;
  savings: number;
  deposits: number;
  debt: number;
  employerId: string | null;
  bankId: string | null;
  taxesPaid: number;
  consumptionSpent: number;
  consumptionBudget: number;
  consumptionRate: number;
}

/**
 * An individual person. Money is held in a ledger account; all monetary state
 * (`savings`) is a view into that account. Per-period flow counters (`income`,
 * `taxesPaid`, `consumptionSpent`) are updated by the Economy after it moves
 * money on the ledger.
 */
export class Person implements Agent {
  static readonly KIND = 'person';
  public readonly kind = Person.KIND;
  public readonly id: string;
  public readonly accountId: string;
  public name: string;
  public income: number;
  public deposits: number;
  public debt: number;
  public employerId: string | null;
  public bankId: string | null;
  public taxesPaid: number;
  public consumptionSpent: number;
  public consumptionRate: number;
  private ledger: Ledger;

  constructor(
    name: string,
    initialSavings: number,
    consumptionRate: number = 0.7,
    ledger?: Ledger
  ) {
    this.id = uuidv4();
    this.ledger = ledger ?? new Ledger();
    this.accountId = this.ledger.openAccount(`Person:${name}`, initialSavings);
    this.name = name;
    this.income = 0;
    this.deposits = 0;
    this.debt = 0;
    this.employerId = null;
    this.bankId = null;
    this.taxesPaid = 0;
    this.consumptionSpent = 0;
    this.consumptionRate = consumptionRate;
  }

  get savings(): number {
    return this.ledger.balance(this.accountId);
  }

  /** Called by the Economy after a wage transfer has landed in this account. */
  recordIncome(amount: number): void {
    if (amount < 0) throw new Error('Wage cannot be negative');
    this.income += amount;
  }

  /** Called by the Economy after a tax transfer has left this account. */
  recordTaxPaid(amount: number): void {
    if (amount < 0) throw new Error('Tax cannot be negative');
    this.taxesPaid += amount;
  }

  /** Called by the Economy after a consumption transfer has left this account. */
  recordConsumption(amount: number): void {
    if (amount < 0) throw new Error('Consumption cannot be negative');
    this.consumptionSpent += amount;
  }

  getConsumptionBudget(): number {
    return this.savings * this.consumptionRate;
  }

  resetPeriodCounters(): void {
    this.income = 0;
    this.taxesPaid = 0;
    this.consumptionSpent = 0;
  }

  getState(): PersonState {
    return {
      id: this.id,
      name: this.name,
      accountId: this.accountId,
      income: this.income,
      savings: this.savings,
      deposits: this.deposits,
      debt: this.debt,
      employerId: this.employerId,
      bankId: this.bankId,
      taxesPaid: this.taxesPaid,
      consumptionSpent: this.consumptionSpent,
      consumptionBudget: this.getConsumptionBudget(),
      consumptionRate: this.consumptionRate,
    };
  }
}
