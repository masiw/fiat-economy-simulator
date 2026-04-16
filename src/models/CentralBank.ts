import { v4 as uuidv4 } from 'uuid';
import { Ledger } from '../simulation/Ledger';
import { Agent } from '../simulation/Agent';

export interface CentralBankState {
  id: string;
  name: string;
  accountId: string;
  baseInterestRate: number;
  moneySupply: number;
  reserves: number;
  assets: number;
  liabilities: number;
}

/**
 * The central bank. It tracks an abstract `moneySupply` counter that
 * represents the total outstanding base money. Its own reserve account on the
 * ledger holds whatever share of base money has not yet been disbursed to
 * other sectors of the economy.
 *
 * `issueCurrency` / `withdrawCurrency` are the only normal-path operations
 * that can change the total ledger balance, via `Ledger.mint` / `Ledger.burn`.
 */
export class CentralBank implements Agent {
  static readonly KIND = 'central_bank';
  public readonly kind = CentralBank.KIND;
  public readonly id: string;
  public readonly accountId: string;
  public name: string;
  public baseInterestRate: number;
  public moneySupply: number;
  private assets: number;
  private liabilities: number;
  private ledger: Ledger;

  constructor(
    name: string,
    initialMoneySupply: number,
    baseInterestRate: number,
    ledger?: Ledger
  ) {
    this.id = uuidv4();
    this.ledger = ledger ?? new Ledger();
    // Hold 10% of initial money supply as central-bank reserves. The rest is
    // conceptually out in the economy (and will be created on the ledger by
    // the other actors' initial endowments).
    this.accountId = this.ledger.openAccount(
      `CentralBank:${name}`,
      initialMoneySupply * 0.1
    );
    this.name = name;
    this.baseInterestRate = baseInterestRate;
    this.moneySupply = initialMoneySupply;
    this.assets = initialMoneySupply;
    this.liabilities = initialMoneySupply;
  }

  get reserves(): number {
    return this.ledger.balance(this.accountId);
  }

  setInterestRate(rate: number): void {
    if (rate < 0) throw new Error('Interest rate cannot be negative');
    this.baseInterestRate = rate;
  }

  issueCurrency(amount: number): void {
    if (amount <= 0) throw new Error('Amount must be positive');
    this.ledger.mint(this.accountId, amount, 'currency_issue');
    this.moneySupply += amount;
    this.liabilities += amount;
  }

  withdrawCurrency(amount: number): void {
    if (amount <= 0) throw new Error('Amount must be positive');
    if (amount > this.reserves) throw new Error('Insufficient reserves');
    this.ledger.burn(this.accountId, amount, 'currency_withdraw');
    this.moneySupply -= amount;
    this.liabilities -= amount;
  }

  /** The central bank carries no per-period flow counters of its own. */
  resetPeriodCounters(): void {
    // no-op; wired up so CentralBank satisfies the Agent interface and
    // participates in the ResetPeriodCountersPhase uniformly.
  }

  /** Lend reserves to a commercial bank's account on the ledger. */
  lendToCommercialBank(targetAccountId: string, amount: number): void {
    if (amount <= 0) throw new Error('Amount must be positive');
    this.ledger.transfer(
      this.accountId,
      targetAccountId,
      amount,
      'central_bank_lending'
    );
    this.assets += amount;
  }

  getState(): CentralBankState {
    return {
      id: this.id,
      name: this.name,
      accountId: this.accountId,
      baseInterestRate: this.baseInterestRate,
      moneySupply: this.moneySupply,
      reserves: this.reserves,
      assets: this.assets,
      liabilities: this.liabilities,
    };
  }
}
