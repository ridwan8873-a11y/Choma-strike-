export type PaymentMethod = 'dana' | 'qris' | 'card' | 'paypal';

export type PaymentStatus =
  | 'pending'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export type PaymentEnvironment = 'sandbox' | 'live';

export type ProductType = 'coins' | 'skin' | 'weapon' | 'bundle';

export interface PaymentAuditEntry {
  timestamp: number;
  event: string;
  details?: Record<string, unknown>;
}

export interface PaymentOrder {
  orderId: string;
  playerId: string;
  productId: string;
  productType: ProductType;
  productName: string;
  amount: number;
  currency: 'IDR' | 'USD';
  paymentMethod: PaymentMethod;
  environment: PaymentEnvironment;
  provider: 'midtrans' | 'stripe' | 'paypal' | 'sandbox';
  status: PaymentStatus;
  checkoutUrl?: string;
  qrCodeUrl?: string;
  providerTransactionId?: string;
  idempotencyKey: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  deliveredAt?: number;
  rewardPayload: {
    coins?: number;
    itemId?: string;
    itemType?: 'skin' | 'weapon';
  };
  auditLog: PaymentAuditEntry[];
}

export interface CreateOrderRequest {
  playerId: string;
  productId: string;
  paymentMethod: PaymentMethod;
  playerName?: string;
}

export interface CreateOrderResponse {
  ok: boolean;
  orderId?: string;
  status?: PaymentStatus;
  amount?: number;
  currency?: 'IDR' | 'USD';
  productName?: string;
  checkoutUrl?: string;
  environment: PaymentEnvironment;
  provider: string;
  paymentMethod: PaymentMethod;
  error?: string;
}

export interface WebhookPayload {
  orderId: string;
  provider: string;
  status: PaymentStatus;
  providerTransactionId?: string;
  signature: string;
  timestamp: number;
}
