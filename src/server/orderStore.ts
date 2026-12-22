import { paymentDb } from './database';
import { PaymentOrder, PaymentStatus } from './types';

/**
 * OrderStore acts as an accessor over paymentDb to preserve API compatibility
 */
class OrderStore {
  public createOrder(
    orderData: Omit<PaymentOrder, 'createdAt' | 'updatedAt' | 'auditLog'>
  ): PaymentOrder {
    return paymentDb.createOrder(orderData);
  }

  public getOrder(orderId: string): PaymentOrder | undefined {
    return paymentDb.getOrder(orderId);
  }

  public getOrdersByPlayer(playerId: string): PaymentOrder[] {
    return paymentDb.getOrdersByPlayer(playerId);
  }

  public updateOrderStatus(
    orderId: string,
    status: PaymentStatus,
    providerTransactionId?: string,
    note?: string
  ): PaymentOrder | undefined {
    return paymentDb.updateOrderStatus(orderId, status, providerTransactionId, note);
  }

  public deliverOrder(orderId: string) {
    return paymentDb.deliverOrder(orderId);
  }

  public getRestorablePurchases(playerId: string) {
    return paymentDb.getRestorablePurchases(playerId);
  }

  public processRefund(orderId: string, reason?: string) {
    return paymentDb.processRefund(orderId, reason);
  }
}

export const orderStore = new OrderStore();
