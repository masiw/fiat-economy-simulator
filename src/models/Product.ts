import { v4 as uuidv4 } from 'uuid';

export type ProductCategory = 'food' | 'housing' | 'transportation' | 'electronics' | 'services' | 'raw_materials';

export interface ProductState {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  supply: number;
  demand: number;
}

export class Product {
  public readonly id: string;
  public name: string;
  public category: ProductCategory;
  public price: number;
  public supply: number;
  public demand: number;
  private basePrice: number;

  constructor(name: string, category: ProductCategory, basePrice: number, initialSupply: number) {
    this.id = uuidv4();
    this.name = name;
    this.category = category;
    this.price = basePrice;
    this.basePrice = basePrice;
    this.supply = initialSupply;
    this.demand = initialSupply;
  }

  adjustPrice(): void {
    if (this.supply === 0) {
      this.price *= 2;
      return;
    }
    const ratio = this.demand / this.supply;
    if (ratio > 1.2) {
      this.price *= 1.05; // price rises when demand exceeds supply
    } else if (ratio < 0.8) {
      this.price *= 0.95; // price falls when supply exceeds demand
    }
  }

  addSupply(amount: number): void {
    if (amount < 0) throw new Error('Supply amount cannot be negative');
    this.supply += amount;
  }

  addDemand(amount: number): void {
    if (amount < 0) throw new Error('Demand amount cannot be negative');
    this.demand += amount;
  }

  consume(amount: number): void {
    if (amount > this.supply) throw new Error('Insufficient supply');
    this.supply -= amount;
    this.demand = Math.max(0, this.demand - amount);
  }

  getState(): ProductState {
    return {
      id: this.id,
      name: this.name,
      category: this.category,
      price: this.price,
      supply: this.supply,
      demand: this.demand,
    };
  }
}
