import { Ledger } from '../simulation/Ledger';

describe('Ledger', () => {
  let ledger: Ledger;

  beforeEach(() => {
    ledger = new Ledger();
  });

  test('should open an account with an initial balance', () => {
    const a = ledger.openAccount('alice', 100);
    expect(ledger.balance(a)).toBe(100);
    expect(ledger.label(a)).toBe('alice');
    expect(ledger.totalBalance()).toBe(100);
  });

  test('should reject negative initial balance', () => {
    expect(() => ledger.openAccount('bad', -1)).toThrow();
  });

  test('should transfer money between accounts', () => {
    const a = ledger.openAccount('alice', 100);
    const b = ledger.openAccount('bob', 0);
    ledger.transfer(a, b, 40, 'gift');
    expect(ledger.balance(a)).toBe(60);
    expect(ledger.balance(b)).toBe(40);
  });

  test('strict transfer should throw on insufficient funds', () => {
    const a = ledger.openAccount('alice', 10);
    const b = ledger.openAccount('bob', 0);
    expect(() => ledger.transfer(a, b, 100, 'too much')).toThrow();
  });

  test('transferUpTo should move only what is available', () => {
    const a = ledger.openAccount('alice', 30);
    const b = ledger.openAccount('bob', 0);
    const moved = ledger.transferUpTo(a, b, 100, 'partial');
    expect(moved).toBe(30);
    expect(ledger.balance(a)).toBe(0);
    expect(ledger.balance(b)).toBe(30);
  });

  test('transfers should conserve total balance', () => {
    const a = ledger.openAccount('a', 100);
    const b = ledger.openAccount('b', 200);
    const c = ledger.openAccount('c', 50);
    const total = ledger.totalBalance();
    ledger.transfer(a, b, 30, 't1');
    ledger.transfer(b, c, 75, 't2');
    ledger.transferUpTo(c, a, 1000, 't3');
    expect(ledger.totalBalance()).toBe(total);
  });

  test('mint should increase total balance', () => {
    const a = ledger.openAccount('a', 100);
    ledger.mint(a, 50);
    expect(ledger.balance(a)).toBe(150);
    expect(ledger.totalBalance()).toBe(150);
  });

  test('burn should decrease total balance', () => {
    const a = ledger.openAccount('a', 100);
    ledger.burn(a, 25);
    expect(ledger.balance(a)).toBe(75);
    expect(ledger.totalBalance()).toBe(75);
  });

  test('burn should throw on insufficient funds', () => {
    const a = ledger.openAccount('a', 10);
    expect(() => ledger.burn(a, 100)).toThrow();
  });

  test('should record recent transfers with reasons and periods', () => {
    const a = ledger.openAccount('a', 100);
    const b = ledger.openAccount('b', 0);
    ledger.transfer(a, b, 10, 'first');
    ledger.advancePeriod();
    ledger.transfer(a, b, 20, 'second');
    const recent = ledger.recentTransfers();
    expect(recent.length).toBe(2);
    expect(recent[0].reason).toBe('first');
    expect(recent[0].period).toBe(0);
    expect(recent[1].reason).toBe('second');
    expect(recent[1].period).toBe(1);
  });

  test('strict transfer with zero amount is a no-op', () => {
    const a = ledger.openAccount('a', 100);
    const b = ledger.openAccount('b', 0);
    ledger.transfer(a, b, 0, 'nothing');
    expect(ledger.balance(a)).toBe(100);
    expect(ledger.balance(b)).toBe(0);
    expect(ledger.recentTransfers().length).toBe(0);
  });
});
