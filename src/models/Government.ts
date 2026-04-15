import { v4 as uuidv4 } from 'uuid';

export interface Bond {
  id: string;
  faceValue: number;
  interestRate: number;
  periodsRemaining: number;
}

export interface GovernmentState {
  id: string;
  name: string;
  treasury: number;
  taxRevenue: number;
  spending: number;
  deficit: number;
  cumulativeDebt: number;
  incomeTaxRate: number;
  corporateTaxRate: number;
  bonds: Bond[];
}

export class Government {
  public readonly id: string;
  public name: string;
  public treasury: number;
  public taxRevenue: number;
  public spending: number;
  public cumulativeDebt: number;
  public incomeTaxRate: number;
  public corporateTaxRate: number;
  private bonds: Bond[];

  constructor(name: string, initialTreasury: number, incomeTaxRate: number, corporateTaxRate: number) {
    this.id = uuidv4();
    this.name = name;
    this.treasury = initialTreasury;
    this.taxRevenue = 0;
    this.spending = 0;
    this.cumulativeDebt = 0;
    this.incomeTaxRate = incomeTaxRate;
    this.corporateTaxRate = corporateTaxRate;
    this.bonds = [];
  }

  collectIncomeTax(income: number): number {
    const tax = income * this.incomeTaxRate;
    this.treasury += tax;
    this.taxRevenue += tax;
    return tax;
  }

  collectCorporateTax(profit: number): number {
    const tax = profit * this.corporateTaxRate;
    this.treasury += tax;
    this.taxRevenue += tax;
    return tax;
  }

  spend(amount: number): void {
    if (amount <= 0) throw new Error('Spending amount must be positive');
    this.treasury -= amount;
    this.spending += amount;
    if (this.treasury < 0) {
      this.cumulativeDebt += Math.abs(this.treasury);
    }
  }

  issueBond(faceValue: number, interestRate: number, periods: number): Bond {
    const bond: Bond = {
      id: uuidv4(),
      faceValue,
      interestRate,
      periodsRemaining: periods,
    };
    this.bonds.push(bond);
    this.treasury += faceValue;
    this.cumulativeDebt += faceValue;
    return bond;
  }

  getDeficit(): number {
    return this.spending - this.taxRevenue;
  }

  resetPeriodCounters(): void {
    this.taxRevenue = 0;
    this.spending = 0;
  }

  getState(): GovernmentState {
    return {
      id: this.id,
      name: this.name,
      treasury: this.treasury,
      taxRevenue: this.taxRevenue,
      spending: this.spending,
      deficit: this.getDeficit(),
      cumulativeDebt: this.cumulativeDebt,
      incomeTaxRate: this.incomeTaxRate,
      corporateTaxRate: this.corporateTaxRate,
      bonds: [...this.bonds],
    };
  }
}
