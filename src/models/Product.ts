import { v4 as uuidv4 } from 'uuid';

export type ProductCategory =
  | 'food'
  | 'housing'
  | 'transportation'
  | 'electronics'
  | 'services'
  | 'raw_materials';

export interface ProductState {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  basePrice: number;
  inventory: number;
  /** Alias for `inventory` — kept for backwards compatibility. */
  supply: number;
  periodDemand: number;
  periodSupply: number;
}

/**
 * A tradeable product. `inventory` is the persistent stock on hand;
 * `periodDemand` and `periodSupply` are flow counters that track demand
 * and production during the current period and drive per-period price
 * adjustment. Price moves are bounded relative to `basePrice` to prevent
 * runaway behaviour.
 */
export class Product {
  public readonly id: string;
  public name: string;
  public category: ProductCategory;
  public price: number;
  public inventory: number;
  public periodDemand: number;
  public periodSupply: number;
  public readonly basePrice: number;

  constructor(
    name: string,
    category: ProductCategory,
    basePrice: number,
    initialInventory: number = 0
  ) {
    this.id = uuidv4();
    this.name = name;
    this.category = category;
    this.price = basePrice;
    this.basePrice = basePrice;
    this.inventory = initialInventory;
    this.periodDemand = 0;
    this.periodSupply = 0;
  }

  /** Backwards-compat alias for inventory. */
  get supply(): number {
    return this.inventory;
  }

  /** Backwards-compat alias for the per-period demand flow. */
  get demand(): number {
    return this.periodDemand;
  }

  /**
   * Adjust the price based on the period's supply/demand flow. Bounded within
   * [0.2x, 5x] of basePrice so a single stock-out cannot send prices to
   * infinity.
   */
  adjustPrice(): void {
    if (this.periodSupply === 0 && this.periodDemand > 0 && this.inventory === 0) {
      this.price *= 1.1;
    } else if (this.periodDemand === 0) {
      this.price *= 0.98;
    } else {
      const ratio = this.periodDemand / Math.max(1, this.periodSupply);
      if (ratio > 1.2) this.price *= 1.05;
      else if (ratio < 0.8) this.price *= 0.95;
    }

    const floor = this.basePrice * 0.2;
    const ceiling = this.basePrice * 5;
    if (this.price < floor) this.price = floor;
    if (this.price > ceiling) this.price = ceiling;
  }

  addSupply(amount: number): void {
    if (amount < 0) throw new Error('Supply amount cannot be negative');
    this.inventory += amount;
    this.periodSupply += amount;
  }

  addDemand(amount: number): void {
    if (amount < 0) throw new Error('Demand amount cannot be negative');
    this.periodDemand += amount;
  }

  consume(amount: number): void {
    if (amount > this.inventory) throw new Error('Insufficient inventory');
    this.inventory -= amount;
  }

  resetPeriodFlows(): void {
    this.periodDemand = 0;
    this.periodSupply = 0;
  }

  getState(): ProductState {
    return {
      id: this.id,
      name: this.name,
      category: this.category,
      price: this.price,
      basePrice: this.basePrice,
      inventory: this.inventory,
      supply: this.inventory,
      periodDemand: this.periodDemand,
      periodSupply: this.periodSupply,
    };
  }
}
