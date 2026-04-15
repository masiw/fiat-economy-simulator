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

/**
 * The market is a catalogue of products and a log of transactions. It is
 * responsible for inventory bookkeeping and price adjustment between periods,
 * but not for moving money — money flow is handled on the ledger by the
 * Economy, which calls `Market.trade` to update inventory and record a
 * transaction after the corresponding ledger transfer has succeeded.
 */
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

  /**
   * Record a trade: decrement product inventory, increment period demand,
   * and append a transaction. The caller is responsible for moving money on
   * the ledger before calling this.
   */
  trade(
    buyerId: string,
    sellerId: string,
    productId: string,
    quantity: number
  ): Transaction {
    const product = this.products.get(productId);
    if (!product) throw new Error('Product not found');
    if (product.inventory < quantity) {
      throw new Error('Insufficient product supply');
    }

    product.consume(quantity);
    product.addDemand(quantity);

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
      product.resetPeriodFlows();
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
