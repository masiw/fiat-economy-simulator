import { v4 as uuidv4 } from 'uuid';
import { Ledger } from '../simulation/Ledger';
import { Agent } from '../simulation/Agent';

export interface Bond {
  id: string;
  faceValue: number;
  interestRate: number;
  periodsRemaining: number;
}

export interface GovernmentState {
  id: string;
  name: string;
  accountId: string;
  treasury: number;
  taxRevenue: number;
  spending: number;
  deficit: number;
  cumulativeDebt: number;
  incomeTaxRate: number;
  corporateTaxRate: number;
  bonds: Bond[];
}

/**
 * The government. Treasury funds are held in a ledger account; tax collection,
 * spending and bond issuance all go through the ledger so money is conserved
 * (except for bond issuance, which mints new money into the treasury and
 * records it as debt).
 */
export class Government implements Agent {
  static readonly KIND = 'government';
  public readonly kind = Government.KIND;
  public readonly id: string;
  public readonly accountId: string;
  public name: string;
  public taxRevenue: number;
  public spending: number;
  public cumulativeDebt: number;
  public incomeTaxRate: number;
  public corporateTaxRate: number;
  private bonds: Bond[];
  private ledger: Ledger;

  constructor(
    name: string,
    initialTreasury: number,
    incomeTaxRate: number,
    corporateTaxRate: number,
    ledger?: Ledger
  ) {
    this.id = uuidv4();
    this.ledger = ledger ?? new Ledger();
    this.accountId = this.ledger.openAccount(`Government:${name}`, initialTreasury);
    this.name = name;
    this.taxRevenue = 0;
    this.spending = 0;
    this.cumulativeDebt = 0;
    this.incomeTaxRate = incomeTaxRate;
    this.corporateTaxRate = corporateTaxRate;
    this.bonds = [];
  }

  get treasury(): number {
    return this.ledger.balance(this.accountId);
  }

  /**
   * Collects income tax from `sourceAccountId`. The nominal tax is
   * `income * incomeTaxRate`; the amount actually transferred may be less if
   * the source cannot afford it. Returns the amount actually collected.
   */
  collectIncomeTax(sourceAccountId: string, income: number): number {
    if (income <= 0) return 0;
    const tax = income * this.incomeTaxRate;
    const actual = this.ledger.transferUpTo(
      sourceAccountId,
      this.accountId,
      tax,
      'income_tax'
    );
    this.taxRevenue += actual;
    return actual;
  }

  /** Same semantics as `collectIncomeTax` for corporate profits. */
  collectCorporateTax(sourceAccountId: string, profit: number): number {
    if (profit <= 0) return 0;
    const tax = profit * this.corporateTaxRate;
    const actual = this.ledger.transferUpTo(
      sourceAccountId,
      this.accountId,
      tax,
      'corporate_tax'
    );
    this.taxRevenue += actual;
    return actual;
  }

  /**
   * Spends `amount` from the treasury to `destinationAccountId`. Returns the
   * amount actually spent. The amount is capped by the treasury balance, so
   * this alone cannot produce deficit spending; to run a deficit, issue bonds
   * first.
   */
  spend(destinationAccountId: string, amount: number): number {
    if (amount <= 0) throw new Error('Spending amount must be positive');
    const actual = this.ledger.transferUpTo(
      this.accountId,
      destinationAccountId,
      amount,
      'government_spending'
    );
    this.spending += actual;
    return actual;
  }

  /**
   * Issues a bond, minting new money into the treasury and adding the face
   * value to cumulative debt.
   */
  issueBond(faceValue: number, interestRate: number, periods: number): Bond {
    if (faceValue <= 0) throw new Error('Face value must be positive');
    const bond: Bond = {
      id: uuidv4(),
      faceValue,
      interestRate,
      periodsRemaining: periods,
    };
    this.bonds.push(bond);
    this.ledger.mint(this.accountId, faceValue, 'bond_issuance');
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
      accountId: this.accountId,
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
