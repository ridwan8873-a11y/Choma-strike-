import fs from 'fs';
import path from 'path';
import {
  PaymentAuditEntry,
  PaymentOrder,
  PaymentStatus,
} from './types';

export interface WebhookEventRecord {
  eventId: string;
  orderId: string;
  provider: string;
  status: PaymentStatus;
  processedAt: number;
  signature?: string;
  rawPayload?: Record<string, unknown>;
}

export interface PlayerInventoryRecord {
  playerId: string;
  ownedItems: string[];
  totalCoinsPurchased: number;
  lastUpdated: number;
}

export interface DatabaseSchema {
  version: number;
  orders: Record<string, PaymentOrder>;
  webhookEvents: Record<string, WebhookEventRecord>;
  playerInventories: Record<string, PlayerInventoryRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'payment_database.json');

export class PaymentDatabase {
  private schema: DatabaseSchema = {
    version: 1,
    orders: {},
    webhookEvents: {},
    playerInventories: {},
  };
  private isLoaded = false;

  constructor() {
    this.init();
  }

  private init() {
    if (this.isLoaded) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.schema = {
            version: parsed.version || 1,
            orders: parsed.orders || {},
            webhookEvents: parsed.webhookEvents || {},
            playerInventories: parsed.playerInventories || {},
          };
        }
      }
    } catch (err) {
      console.warn('[Database] In-memory fallback mode due to read error:', err);
    }
    this.isLoaded = true;
  }

  private persist() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      // Atomic write pattern: write to tmp then rename
      const tmpFile = `${DB_FILE}.tmp.${Date.now()}`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.schema, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (err) {
      console.warn('[Database] Failed to persist database to disk:', err);
    }
  }

  /**
   * Create a new payment order record
   */
  public createOrder(
    data: Omit<PaymentOrder, 'createdAt' | 'updatedAt' | 'auditLog'>
  ): PaymentOrder {
    const now = Date.now();
    const audit: PaymentAuditEntry = {
      timestamp: now,
      event: 'ORDER_CREATED',
      details: {
        amount: data.amount,
        currency: data.currency,
        provider: data.provider,
        method: data.paymentMethod,
        environment: data.environment,
      },
    };

    const order: PaymentOrder = {
      ...data,
      createdAt: now,
      updatedAt: now,
      auditLog: [audit],
    };

    this.schema.orders[order.orderId] = order;
    this.persist();
    return order;
  }

  /**
   * Retrieve order by ID
   */
  public getOrder(orderId: string): PaymentOrder | undefined {
    return this.schema.orders[orderId];
  }

  /**
   * Retrieve all orders for a player
   */
  public getOrdersByPlayer(playerId: string): PaymentOrder[] {
    return Object.values(this.schema.orders)
      .filter((o) => o.playerId === playerId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Check if a webhook event ID has already been processed to prevent duplicates
   */
  public isWebhookProcessed(eventId: string): boolean {
    return Boolean(this.schema.webhookEvents[eventId]);
  }

  /**
   * Record processed webhook event for idempotency
   */
  public recordWebhookEvent(record: WebhookEventRecord): void {
    this.schema.webhookEvents[record.eventId] = record;
    this.persist();
  }

  /**
   * Transition order state (pending -> completed | failed | cancelled | refunded)
   */
  public updateOrderStatus(
    orderId: string,
    status: PaymentStatus,
    providerTransactionId?: string,
    note?: string,
    rawPayload?: Record<string, unknown>
  ): PaymentOrder | undefined {
    const order = this.schema.orders[orderId];
    if (!order) return undefined;

    // Reject invalid transition from terminal states (e.g., refunded back to pending)
    if (order.status === 'refunded' && status !== 'refunded') {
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

    if (status === 'refunded' && !order.completedAt) {
      // Record refund timestamp
      order.auditLog.push({
        timestamp: now,
        event: 'TRANSACTION_REFUNDED',
        details: { note, rawPayload },
      });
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
   * Idempotent delivery of purchased items/coins into player database records
   */
  public deliverOrder(orderId: string): {
    success: boolean;
    order?: PaymentOrder;
    alreadyDelivered?: boolean;
    error?: string;
  } {
    const order = this.schema.orders[orderId];
    if (!order) {
      return { success: false, error: 'ORDER_NOT_FOUND' };
    }

    if (order.status !== 'completed') {
      return {
        success: false,
        error: `CANNOT_DELIVER_UNCOMPLETED_ORDER: status is ${order.status}`,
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
      details: { rewardPayload: order.rewardPayload },
    });

    // Record into player's database inventory
    let inventory = this.schema.playerInventories[order.playerId];
    if (!inventory) {
      inventory = {
        playerId: order.playerId,
        ownedItems: [],
        totalCoinsPurchased: 0,
        lastUpdated: now,
      };
      this.schema.playerInventories[order.playerId] = inventory;
    }

    if (order.rewardPayload.itemId && !inventory.ownedItems.includes(order.rewardPayload.itemId)) {
      inventory.ownedItems.push(order.rewardPayload.itemId);
    }
    if (order.rewardPayload.coins) {
      inventory.totalCoinsPurchased += order.rewardPayload.coins;
    }
    inventory.lastUpdated = now;

    this.persist();
    return { success: true, order, alreadyDelivered: false };
  }

  /**
   * Handle transaction refund and inventory adjustments
   */
  public processRefund(orderId: string, reason?: string): { success: boolean; order?: PaymentOrder } {
    const order = this.schema.orders[orderId];
    if (!order) return { success: false };

    const now = Date.now();
    order.status = 'refunded';
    order.updatedAt = now;
    order.auditLog.push({
      timestamp: now,
      event: 'REFUND_PROCESSED',
      details: { reason, refundedAt: now },
    });

    // Update player inventory if previously delivered
    const inventory = this.schema.playerInventories[order.playerId];
    if (inventory && order.deliveredAt) {
      if (order.rewardPayload.itemId) {
        inventory.ownedItems = inventory.ownedItems.filter((i) => i !== order.rewardPayload.itemId);
      }
      if (order.rewardPayload.coins) {
        inventory.totalCoinsPurchased = Math.max(0, inventory.totalCoinsPurchased - order.rewardPayload.coins);
      }
      inventory.lastUpdated = now;
    }

    this.persist();
    return { success: true, order };
  }

  /**
   * Queries verified purchases from database for account restoration
   */
  public getRestorablePurchases(playerId: string): {
    unlockedItems: string[];
    totalCoinsPurchased: number;
    orders: PaymentOrder[];
  } {
    const playerOrders = this.getOrdersByPlayer(playerId).filter(
      (o) => o.status === 'completed'
    );

    const inventory = this.schema.playerInventories[playerId];
    const unlockedItems = inventory?.ownedItems || [];
    const totalCoins = inventory?.totalCoinsPurchased || 0;

    return {
      unlockedItems,
      totalCoinsPurchased: totalCoins,
      orders: playerOrders,
    };
  }
}

export const paymentDb = new PaymentDatabase();
