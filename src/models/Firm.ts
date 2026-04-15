import { v4 as uuidv4 } from 'uuid';

export interface FirmState {
  id: string;
  name: string;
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
}

export class Firm {
  public readonly id: string;
  public name: string;
  public industry: string;
  public revenue: number;
  public costs: number;
  public cash: number;
  public debt: number;
  public employees: string[];
  public wageBill: number;
  public productId: string | null;
  public bankId: string | null;
  public taxesPaid: number;
  private wagePerEmployee: number;
  private productionPerEmployee: number;

  constructor(
    name: string,
    industry: string,
    initialCash: number,
    wagePerEmployee: number,
    productionPerEmployee: number
  ) {
    this.id = uuidv4();
    this.name = name;
    this.industry = industry;
    this.revenue = 0;
    this.costs = 0;
    this.cash = initialCash;
    this.debt = 0;
    this.employees = [];
    this.wageBill = 0;
    this.productId = null;
    this.bankId = null;
    this.taxesPaid = 0;
    this.wagePerEmployee = wagePerEmployee;
    this.productionPerEmployee = productionPerEmployee;
  }

  hireEmployee(personId: string): void {
    if (!this.employees.includes(personId)) {
      this.employees.push(personId);
    }
  }

  fireEmployee(personId: string): void {
    this.employees = this.employees.filter(id => id !== personId);
  }

  payWages(): number {
    const totalWages = this.employees.length * this.wagePerEmployee;
    if (totalWages > this.cash) {
      const actualWages = this.cash;
      this.cash = 0;
      this.costs += actualWages;
      this.wageBill += actualWages;
      return actualWages / Math.max(1, this.employees.length);
    }
    this.cash -= totalWages;
    this.costs += totalWages;
    this.wageBill += totalWages;
    return this.wagePerEmployee;
  }

  produce(): number {
    return this.employees.length * this.productionPerEmployee;
  }

  sellProduct(quantity: number, price: number): void {
    const saleRevenue = quantity * price;
    this.revenue += saleRevenue;
    this.cash += saleRevenue;
  }

  payTax(amount: number): void {
    if (amount < 0) throw new Error('Tax cannot be negative');
    if (amount > this.cash) amount = this.cash;
    this.cash -= amount;
    this.costs += amount;
    this.taxesPaid += amount;
  }

  getProfit(): number {
    return this.revenue - this.costs;
  }

  takeLoan(amount: number): void {
    this.debt += amount;
    this.cash += amount;
  }

  repayLoan(amount: number): void {
    if (amount > this.cash) amount = this.cash;
    this.cash -= amount;
    this.debt = Math.max(0, this.debt - amount);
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
    };
  }
}
