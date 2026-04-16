import { v4 as uuidv4 } from 'uuid';
import { Ledger } from '../simulation/Ledger';
import { Agent } from '../simulation/Agent';

export interface FirmState {
  id: string;
  name: string;
  accountId: string;
  industry: string;
  revenue: number;
  costs: number;
  profit: number;
  cash: number;
  debt: number;
  employees: string[];
  wageBill: number;
  productId: string | null;
  bankId: string | null;
  taxesPaid: number;
  wagePerEmployee: number;
  productionPerEmployee: number;
}

/**
 * A firm. Its cash is held in a ledger account; all actual money movements
 * (wages paid, revenue received, taxes paid) are performed on the ledger by
 * the Economy, which then calls `recordWagePayment`, `recordRevenue` and
 * `recordTaxPaid` on this firm so per-period flow stats stay in sync.
 */
export class Firm implements Agent {
  static readonly KIND = 'firm';
  public readonly kind = Firm.KIND;
  public readonly id: string;
  public readonly accountId: string;
  public name: string;
  public industry: string;
  public revenue: number;
  public costs: number;
  public debt: number;
  public employees: string[];
  public wageBill: number;
  public productId: string | null;
  public bankId: string | null;
  public taxesPaid: number;
  public wagePerEmployee: number;
  public productionPerEmployee: number;
  private ledger: Ledger;

  constructor(
    name: string,
    industry: string,
    initialCash: number,
    wagePerEmployee: number,
    productionPerEmployee: number,
    ledger?: Ledger
  ) {
    this.id = uuidv4();
    this.ledger = ledger ?? new Ledger();
    this.accountId = this.ledger.openAccount(`Firm:${name}`, initialCash);
    this.name = name;
    this.industry = industry;
    this.revenue = 0;
    this.costs = 0;
    this.debt = 0;
    this.employees = [];
    this.wageBill = 0;
    this.productId = null;
    this.bankId = null;
    this.taxesPaid = 0;
    this.wagePerEmployee = wagePerEmployee;
    this.productionPerEmployee = productionPerEmployee;
  }

  get cash(): number {
    return this.ledger.balance(this.accountId);
  }

  hireEmployee(personId: string): void {
    if (!this.employees.includes(personId)) {
      this.employees.push(personId);
    }
  }

  fireEmployee(personId: string): void {
    this.employees = this.employees.filter(id => id !== personId);
  }

  produce(): number {
    return this.employees.length * this.productionPerEmployee;
  }

  /** Maximum total wages the firm would like to pay this period. */
  desiredWageBill(): number {
    return this.employees.length * this.wagePerEmployee;
  }

  /** Called by the Economy after a wage transfer has left this firm's account. */
  recordWagePayment(amount: number): void {
    if (amount < 0) throw new Error('Amount cannot be negative');
    this.wageBill += amount;
    this.costs += amount;
  }

  /** Called by the Economy after a sale has landed in this firm's account. */
  recordRevenue(amount: number): void {
    if (amount < 0) throw new Error('Amount cannot be negative');
    this.revenue += amount;
  }

  /** Called by the Economy after a tax transfer has left this firm's account. */
  recordTaxPaid(amount: number): void {
    if (amount < 0) throw new Error('Tax cannot be negative');
    this.taxesPaid += amount;
    this.costs += amount;
  }

  getProfit(): number {
    return this.revenue - this.costs;
  }

  resetPeriodCounters(): void {
    this.revenue = 0;
    this.costs = 0;
    this.wageBill = 0;
    this.taxesPaid = 0;
  }

  getState(): FirmState {
    return {
      id: this.id,
      name: this.name,
      accountId: this.accountId,
      industry: this.industry,
      revenue: this.revenue,
      costs: this.costs,
      profit: this.getProfit(),
      cash: this.cash,
      debt: this.debt,
      employees: [...this.employees],
      wageBill: this.wageBill,
      productId: this.productId,
      bankId: this.bankId,
      taxesPaid: this.taxesPaid,
      wagePerEmployee: this.wagePerEmployee,
      productionPerEmployee: this.productionPerEmployee,
    };
  }
}
