import {
  CreateOrderResponse,
  PaymentEnvironment,
  PaymentMethod,
  PaymentOrder,
  PaymentStatus,
} from '../server/types';

const PLAYER_ID_KEY = 'chroma_strike_player_id_v1';

export function getOrCreatePlayerId(): string {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      const rand = Math.random().toString(36).substring(2, 9).toUpperCase();
      id = `CS3D-PLY-${rand}`;
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return 'CS3D-PLY-GUEST';
  }
}

export interface PaymentPublicConfig {
  environment: PaymentEnvironment;
  isLive: boolean;
  supportedMethods: PaymentMethod[];
  indonesianMethods: PaymentMethod[];
  internationalMethods: PaymentMethod[];
  danaConfig?: {
    accountNumber: string;
    merchantName: string;
  };
}

export async function fetchPaymentConfig(): Promise<PaymentPublicConfig> {
  try {
    const res = await fetch('/api/payments/config');
    if (!res.ok) throw new Error('Failed to fetch payment config');
    return await res.json();
  } catch {
    return {
      environment: 'sandbox',
      isLive: false,
      supportedMethods: ['dana', 'qris', 'card', 'paypal'],
      indonesianMethods: ['dana', 'qris'],
      internationalMethods: ['card', 'paypal'],
      danaConfig: {
        accountNumber: '083822338448',
        merchantName: 'CHROMA STRIKE 3D OFFICIAL',
      },
    };
  }
}

export async function createPaymentOrder(
  productId: string,
  paymentMethod: PaymentMethod
): Promise<CreateOrderResponse> {
  const playerId = getOrCreatePlayerId();

  const res = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerId,
      productId,
      paymentMethod,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to create payment order');
  }

  return data;
}

export async function fetchOrderStatus(orderId: string): Promise<PaymentOrder | null> {
  try {
    const res = await fetch(`/api/payments/order/${orderId}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.order || null;
  } catch {
    return null;
  }
}

export async function simulateSandboxPayment(
  orderId: string,
  action: 'pay' | 'fail' | 'cancel'
): Promise<{ ok: boolean; status?: PaymentStatus; error?: string }> {
  const res = await fetch('/api/payments/sandbox-simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, action }),
  });

  return await res.json();
}

export async function simulateDanaSandboxPayment(
  orderId: string,
  action: 'pay' | 'fail' | 'cancel' | 'refund'
): Promise<{ ok: boolean; simulatedStatus?: PaymentStatus; signatureVerified?: boolean; error?: string }> {
  const res = await fetch('/api/payments/dana/sandbox/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, action }),
  });

  return await res.json();
}

export async function fetchTransactionHistory(): Promise<PaymentOrder[]> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch(`/api/payments/history?playerId=${encodeURIComponent(playerId)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.orders || [];
  } catch {
    return [];
  }
}

export async function restorePurchases(): Promise<{
  ok: boolean;
  unlockedItems: string[];
  totalCoinsPurchased: number;
  ordersCount: number;
  error?: string;
}> {
  const playerId = getOrCreatePlayerId();
  try {
    const res = await fetch('/api/payments/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId }),
    });
    return await res.json();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Restore request failed';
    return { ok: false, unlockedItems: [], totalCoinsPurchased: 0, ordersCount: 0, error: message };
  }
}
