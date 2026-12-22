import fs from 'fs';
import path from 'path';
import {
  PaymentAuditEntry,
  PaymentOrder,
  PaymentStatus,
} from './types';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.resolve(DATA_DIR, 'payments.json');

class OrderStore {
  private orders: Map<string, PaymentOrder> = new Map();
  private isInitialized = false;

  constructor() {
    this.init();
  }

  private init() {
    if (this.isInitialized) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const list = JSON.parse(raw) as PaymentOrder[];
        for (const order of list) {
          this.orders.set(order.orderId, order);
        }
      }
    } catch {
      // In-memory fallback if filesystem access is restricted
    }
    this.isInitialized = true;
  }

  private persist() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const list = Array.from(this.orders.values());
      fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf-8');
    } catch {
      // Fallback silently if filesystem cannot write
    }
  }

  public createOrder(
    orderData: Omit<PaymentOrder, 'createdAt' | 'updatedAt' | 'auditLog'>
  ): PaymentOrder {
    const now = Date.now();
    const audit: PaymentAuditEntry = {
      timestamp: now,
      event: 'ORDER_CREATED',
      details: {
        amount: orderData.amount,
        currency: orderData.currency,
        provider: orderData.provider,
        method: orderData.paymentMethod,
        environment: orderData.environment,
      },
    };

    const order: PaymentOrder = {
      ...orderData,
      createdAt: now,
      updatedAt: now,
      auditLog: [audit],
    };

    this.orders.set(order.orderId, order);
    this.persist();
    return order;
  }

  public getOrder(orderId: string): PaymentOrder | undefined {
    return this.orders.get(orderId);
  }

  public getOrdersByPlayer(playerId: string): PaymentOrder[] {
    const all = Array.from(this.orders.values());
    return all
      .filter((o) => o.playerId === playerId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  public updateOrderStatus(
    orderId: string,
    status: PaymentStatus,
    providerTransactionId?: string,
    note?: string
  ): PaymentOrder | undefined {
    const order = this.orders.get(orderId);
    if (!order) return undefined;

    // Prevent moving backward from final completed or refunded state without cause
    if (order.status === 'completed' && status === 'pending') {
      return order;
    }

    const now = Date.now();
    order.status = status;
    order.updatedAt = now;
    if (providerTransactionId) {
      order.providerTransactionId = providerTransactionId;
    }
    if (status === 'completed' && !order.completedAt) {
      order.completedAt = now;
    }

    order.auditLog.push({
      timestamp: now,
      event: `STATUS_${status.toUpperCase()}`,
      details: {
        providerTransactionId,
        note,
      },
    });

    this.persist();
    return order;
  }

  /**
   * Idempotently deliver goods. Guarantees that items/coins are only credited once.
   */
  public deliverOrder(orderId: string): {
    success: boolean;
    order?: PaymentOrder;
    alreadyDelivered?: boolean;
    error?: string;
  } {
    const order = this.orders.get(orderId);
    if (!order) {
      return { success: false, error: 'ORDER_NOT_FOUND' };
    }

    if (order.status !== 'completed') {
      return {
        success: false,
        error: `CANNOT_DELIVER_UNCOMPLETED_ORDER: current status is ${order.status}`,
      };
    }

    if (order.deliveredAt) {
      return { success: true, order, alreadyDelivered: true };
    }

    const now = Date.now();
    order.deliveredAt = now;
    order.auditLog.push({
      timestamp: now,
      event: 'ITEMS_DELIVERED',
      details: {
        rewardPayload: order.rewardPayload,
      },
    });

    this.persist();
    return { success: true, order, alreadyDelivered: false };
  }

  /**
   * Queries all completed and delivered orders for a player so they can restore items.
   */
  public getRestorablePurchases(playerId: string): {
    unlockedItems: string[];
    totalCoinsPurchased: number;
    orders: PaymentOrder[];
  } {
    const playerOrders = this.getOrdersByPlayer(playerId).filter(
      (o) => o.status === 'completed'
    );

    const unlockedItems = new Set<string>();
    let totalCoins = 0;

    for (const order of playerOrders) {
      if (order.rewardPayload.itemId) {
        unlockedItems.add(order.rewardPayload.itemId);
      }
      if (order.rewardPayload.coins) {
        totalCoins += order.rewardPayload.coins;
      }
    }

    return {
      unlockedItems: Array.from(unlockedItems),
      totalCoinsPurchased: totalCoins,
      orders: playerOrders,
    };
  }
}

export const orderStore = new OrderStore();
