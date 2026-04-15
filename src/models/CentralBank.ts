import { v4 as uuidv4 } from 'uuid';

export interface CentralBankState {
  id: string;
  name: string;
  baseInterestRate: number;
  moneySupply: number;
  reserves: number;
  assets: number;
  liabilities: number;
}

export class CentralBank {
  public readonly id: string;
  public name: string;
  public baseInterestRate: number;
  public moneySupply: number;
  public reserves: number;
  private assets: number;
  private liabilities: number;

  constructor(name: string, initialMoneySupply: number, baseInterestRate: number) {
    this.id = uuidv4();
    this.name = name;
    this.moneySupply = initialMoneySupply;
    this.baseInterestRate = baseInterestRate;
    this.reserves = initialMoneySupply * 0.1;
    this.assets = initialMoneySupply;
    this.liabilities = initialMoneySupply;
  }

  setInterestRate(rate: number): void {
    if (rate < 0) throw new Error('Interest rate cannot be negative');
    this.baseInterestRate = rate;
  }

  issueCurrency(amount: number): void {
    if (amount <= 0) throw new Error('Amount must be positive');
    this.moneySupply += amount;
    this.liabilities += amount;
    this.reserves += amount;
  }

  withdrawCurrency(amount: number): void {
    if (amount <= 0) throw new Error('Amount must be positive');
    if (amount > this.reserves) throw new Error('Insufficient reserves');
    this.moneySupply -= amount;
    this.liabilities -= amount;
    this.reserves -= amount;
  }

  lendToCommercialBank(amount: number): void {
    if (amount <= 0) throw new Error('Amount must be positive');
    this.reserves -= amount;
    this.assets += amount * this.baseInterestRate; // interest receivable
  }

  getState(): CentralBankState {
    return {
      id: this.id,
      name: this.name,
      baseInterestRate: this.baseInterestRate,
      moneySupply: this.moneySupply,
      reserves: this.reserves,
      assets: this.assets,
      liabilities: this.liabilities,
    };
  }
}
