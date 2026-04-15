import { v4 as uuidv4 } from 'uuid';

export interface LedgerTransfer {
  id: string;
  from: string;
  to: string;
  amount: number;
  reason: string;
  period: number;
}

export interface LedgerAccountSnapshot {
  id: string;
  label: string;
  balance: number;
}

export interface LedgerState {
  accounts: LedgerAccountSnapshot[];
  totalBalance: number;
  recentTransfers: LedgerTransfer[];
  period: number;
}

/**
 * A simple double-entry ledger. Every actor in the simulation holds its money
 * in an account on the ledger; every movement of money between actors goes
 * through `transfer` (or `transferUpTo` for partial transfers).
 *
 * Total money in the system is conserved across ordinary transfers — the only
 * operations that change the total are `mint` and `burn`, which are reserved
 * for central-bank operations. This makes it easy to assert conservation of
 * money in tests.
 */
export class Ledger {
  /** Sentinel account ids representing the outside of the monetary system. */
  static readonly MINT_SOURCE = '__mint__';
  static readonly BURN_SINK = '__burn__';

  private balances: Map<string, number> = new Map();
  private labels: Map<string, string> = new Map();
  private transfers: LedgerTransfer[] = [];
  private period: number = 0;

  openAccount(label: string, initialBalance: number = 0): string {
    if (initialBalance < 0) {
      throw new Error('Initial balance cannot be negative');
    }
    const id = uuidv4();
    this.balances.set(id, initialBalance);
    this.labels.set(id, label);
    return id;
  }

  balance(accountId: string): number {
    const b = this.balances.get(accountId);
    if (b === undefined) throw new Error(`Unknown account: ${accountId}`);
    return b;
  }

  label(accountId: string): string {
    return this.labels.get(accountId) ?? 'unknown';
  }

  /** Strict transfer: throws if `from` has insufficient funds. */
  transfer(from: string, to: string, amount: number, reason: string): void {
    if (amount < 0) throw new Error('Transfer amount must be non-negative');
    if (amount === 0) return;
    const fromBal = this.balance(from);
    if (fromBal < amount) {
      throw new Error(
        `Insufficient funds in account ${this.label(from)}: ${fromBal} < ${amount}`
      );
    }
    this.balances.set(from, fromBal - amount);
    this.balances.set(to, this.balance(to) + amount);
    this.transfers.push({
      id: uuidv4(),
      from,
      to,
      amount,
      reason,
      period: this.period,
    });
  }

  /**
   * Transfers at most `amount` from `from` to `to`. Returns the amount actually
   * moved. Useful for wage, tax and consumption flows where the payer may only
   * be able to afford part of the nominal amount.
   */
  transferUpTo(from: string, to: string, amount: number, reason: string): number {
    if (amount < 0) throw new Error('Transfer amount must be non-negative');
    if (amount === 0) return 0;
    const actual = Math.min(amount, this.balance(from));
    if (actual <= 0) return 0;
    this.transfer(from, to, actual, reason);
    return actual;
  }

  /** Creates new money in the target account. Reserved for the central bank. */
  mint(to: string, amount: number, reason: string = 'mint'): void {
    if (amount <= 0) throw new Error('Mint amount must be positive');
    this.balances.set(to, this.balance(to) + amount);
    this.transfers.push({
      id: uuidv4(),
      from: Ledger.MINT_SOURCE,
      to,
      amount,
      reason,
      period: this.period,
    });
  }

  /** Destroys money in the source account. Reserved for the central bank. */
  burn(from: string, amount: number, reason: string = 'burn'): void {
    if (amount <= 0) throw new Error('Burn amount must be positive');
    const bal = this.balance(from);
    if (bal < amount) {
      throw new Error(`Insufficient funds to burn: ${bal} < ${amount}`);
    }
    this.balances.set(from, bal - amount);
    this.transfers.push({
      id: uuidv4(),
      from,
      to: Ledger.BURN_SINK,
      amount,
      reason,
      period: this.period,
    });
  }

  totalBalance(): number {
    let sum = 0;
    for (const b of this.balances.values()) sum += b;
    return sum;
  }

  advancePeriod(): void {
    this.period++;
  }

  getPeriod(): number {
    return this.period;
  }

  recentTransfers(count: number = 50): LedgerTransfer[] {
    return this.transfers.slice(-count);
  }

  getState(): LedgerState {
    return {
      accounts: Array.from(this.balances.entries()).map(([id, bal]) => ({
        id,
        label: this.labels.get(id) ?? 'unknown',
        balance: bal,
      })),
      totalBalance: this.totalBalance(),
      recentTransfers: this.recentTransfers(),
      period: this.period,
    };
  }
}
