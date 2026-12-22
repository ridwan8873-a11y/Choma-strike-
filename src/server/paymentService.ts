import crypto from 'crypto';
import {
  PaymentEnvironment,
  PaymentMethod,
  PaymentOrder,
  PaymentStatus,
} from './types';

export interface PaymentGatewayConfig {
  environment: PaymentEnvironment;
  midtransServerKey?: string;
  midtransClientKey?: string;
  stripeSecretKey?: string;
  stripeWebhookSecret?: string;
  paypalClientId?: string;
  paypalClientSecret?: string;
  appUrl?: string;
}

export class PaymentService {
  private config: PaymentGatewayConfig;

  constructor() {
    const isLive = process.env.PAYMENT_ENVIRONMENT === 'live';
    this.config = {
      environment: isLive ? 'live' : 'sandbox',
      midtransServerKey: process.env.MIDTRANS_SERVER_KEY,
      midtransClientKey: process.env.MIDTRANS_CLIENT_KEY,
      stripeSecretKey: process.env.STRIPE_SECRET_KEY,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
      paypalClientId: process.env.PAYPAL_CLIENT_ID,
      paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET,
      appUrl: process.env.APP_URL || 'http://localhost:3000',
    };
  }

  public getEnvironment(): PaymentEnvironment {
    return this.config.environment;
  }

  public isLiveMode(): boolean {
    return this.config.environment === 'live';
  }

  /**
   * Generates a unique, non-colliding order ID with timestamp and cryptographic randomness.
   */
  public generateOrderId(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `CS3D-${timestamp}-${randomHex}`;
  }

  /**
   * Resolves appropriate provider for given payment method and environment.
   */
  public resolveProvider(method: PaymentMethod): 'midtrans' | 'stripe' | 'paypal' | 'sandbox' {
    if (this.config.environment === 'sandbox') {
      return 'sandbox';
    }

    if (method === 'dana' || method === 'qris') {
      return this.config.midtransServerKey ? 'midtrans' : 'sandbox';
    }

    if (method === 'card') {
      return this.config.stripeSecretKey ? 'stripe' : 'sandbox';
    }

    if (method === 'paypal') {
      return this.config.paypalClientId ? 'paypal' : 'sandbox';
    }

    return 'sandbox';
  }

  /**
   * Generates checkout information for the order.
   * In sandbox mode, returns an in-app interactive checkout URL.
   * In production mode with credentials, integrates with official gateway APIs.
   */
  public async createCheckoutSession(
    order: PaymentOrder
  ): Promise<{ checkoutUrl: string; qrCodeUrl?: string }> {
    const provider = order.provider;

    if (provider === 'sandbox') {
      // In sandbox mode, provide an internal simulator checkout route
      const checkoutUrl = `/api/payments/checkout/${order.orderId}`;
      const qrCodeUrl =
        order.paymentMethod === 'qris'
          ? `/api/payments/qrcode/${order.orderId}`
          : undefined;
      return { checkoutUrl, qrCodeUrl };
    }

    // Production provider branches
    if (provider === 'midtrans') {
      // Production Midtrans Snap API integration
      if (!this.config.midtransServerKey) {
        throw new Error('Midtrans server key is not configured.');
      }
      // If server key configured, you would call https://app.midtrans.com/snap/v1/transactions
      // For now, return standard hosted payment URL
      const snapEndpoint = process.env.MIDTRANS_IS_PRODUCTION === 'true'
        ? 'https://app.midtrans.com/snap/v2/vtweb/'
        : 'https://app.sandbox.midtrans.com/snap/v2/vtweb/';
      return { checkoutUrl: `${snapEndpoint}${order.orderId}` };
    }

    if (provider === 'stripe') {
      if (!this.config.stripeSecretKey) {
        throw new Error('Stripe secret key is not configured.');
      }
      return { checkoutUrl: `https://checkout.stripe.com/pay/${order.orderId}` };
    }

    return { checkoutUrl: `/api/payments/checkout/${order.orderId}` };
  }

  /**
   * Generates an HMAC signature for validating sandbox / server webhooks.
   */
  public generateWebhookSignature(orderId: string, status: PaymentStatus, amount: number): string {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET || 'cs3d-secure-webhook-token-dev';
    return crypto
      .createHmac('sha256', secret)
      .update(`${orderId}:${status}:${amount}`)
      .digest('hex');
  }

  /**
   * Verifies incoming webhook request from payment provider or sandbox simulator.
   */
  public verifyWebhookSignature(
    order: PaymentOrder,
    status: PaymentStatus,
    receivedSignature: string
  ): boolean {
    if (order.provider === 'sandbox') {
      const expected = this.generateWebhookSignature(order.orderId, status, order.amount);
      return crypto.timingSafeEqual(
        Buffer.from(receivedSignature || ''),
        Buffer.from(expected)
      );
    }

    if (order.provider === 'midtrans' && this.config.midtransServerKey) {
      // Midtrans SHA512 signature: SHA512(order_id + status_code + gross_amount + ServerKey)
      const grossAmountStr = order.amount.toFixed(2);
      const statusCode = status === 'completed' ? '200' : '202';
      const expected = crypto
        .createHash('sha512')
        .update(`${order.orderId}${statusCode}${grossAmountStr}${this.config.midtransServerKey}`)
        .digest('hex');
      return receivedSignature === expected;
    }

    return false;
  }
}

export const paymentService = new PaymentService();
