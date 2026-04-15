import { v4 as uuidv4 } from 'uuid';
import { Product, ProductCategory } from './Product';

export interface Transaction {
  id: string;
  productId: string;
  buyerId: string;
  sellerId: string;
  quantity: number;
  price: number;
  period: number;
}

export interface MarketState {
  products: ReturnType<Product['getState']>[];
  recentTransactions: Transaction[];
  totalVolume: number;
  period: number;
}

export class Market {
  private products: Map<string, Product>;
  private transactions: Transaction[];
  private period: number;

  constructor() {
    this.products = new Map();
    this.transactions = [];
    this.period = 0;
  }

  addProduct(product: Product): void {
    this.products.set(product.id, product);
  }

  getProduct(productId: string): Product | undefined {
    return this.products.get(productId);
  }

  getProductByName(name: string): Product | undefined {
    for (const product of this.products.values()) {
      if (product.name === name) return product;
    }
    return undefined;
  }

  getAllProducts(): Product[] {
    return Array.from(this.products.values());
  }

  getProductsByCategory(category: ProductCategory): Product[] {
    return Array.from(this.products.values()).filter(p => p.category === category);
  }

  trade(buyerId: string, sellerId: string, productId: string, quantity: number): Transaction {
    const product = this.products.get(productId);
    if (!product) throw new Error('Product not found');
    if (product.supply < quantity) throw new Error('Insufficient product supply');

    product.consume(quantity);
    const transaction: Transaction = {
      id: uuidv4(),
      productId,
      buyerId,
      sellerId,
      quantity,
      price: product.price,
      period: this.period,
    };
    this.transactions.push(transaction);
    return transaction;
  }

  advancePeriod(): void {
    this.period++;
    for (const product of this.products.values()) {
      product.adjustPrice();
    }
  }

  getTotalVolume(): number {
    return this.transactions.reduce((sum, t) => sum + t.quantity * t.price, 0);
  }

  getRecentTransactions(count: number = 20): Transaction[] {
    return this.transactions.slice(-count);
  }

  getState(): MarketState {
    return {
      products: Array.from(this.products.values()).map(p => p.getState()),
      recentTransactions: this.getRecentTransactions(),
      totalVolume: this.getTotalVolume(),
      period: this.period,
    };
  }
}
