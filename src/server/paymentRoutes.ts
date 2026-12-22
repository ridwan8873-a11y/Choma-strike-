import { Router, Request, Response } from 'express';
import { getProduct } from './catalog';
import { orderStore } from './orderStore';
import { paymentService } from './paymentService';
import {
  CreateOrderRequest,
  CreateOrderResponse,
  PaymentMethod,
  PaymentOrder,
  PaymentStatus,
} from './types';

export const paymentRouter = Router();

/**
 * Public configuration endpoint for client app
 */
paymentRouter.get('/config', (_req: Request, res: Response) => {
  res.json({
    environment: paymentService.getEnvironment(),
    isLive: paymentService.isLiveMode(),
    supportedMethods: ['dana', 'qris', 'card', 'paypal'],
    indonesianMethods: ['dana', 'qris'],
    internationalMethods: ['card', 'paypal'],
    danaConfig: {
      accountNumber: '083822338448',
      merchantName: 'CHROMA STRIKE 3D OFFICIAL',
    },
  });
});

/**
 * CREATE PAYMENT ORDER
 * Authoritatively validates item, price, currency, and creates pending order.
 */
paymentRouter.post('/create-order', async (req: Request, res: Response) => {
  try {
    const { playerId, productId, paymentMethod } = req.body as CreateOrderRequest;

    if (!playerId || typeof playerId !== 'string') {
      res.status(400).json({ ok: false, error: 'INVALID_PLAYER_ID' } as CreateOrderResponse);
      return;
    }

    if (!productId || typeof productId !== 'string') {
      res.status(400).json({ ok: false, error: 'INVALID_PRODUCT_ID' } as CreateOrderResponse);
      return;
    }

    const validMethods: PaymentMethod[] = ['dana', 'qris', 'card', 'paypal'];
    if (!validMethods.includes(paymentMethod)) {
      res.status(400).json({ ok: false, error: 'INVALID_PAYMENT_METHOD' } as CreateOrderResponse);
      return;
    }

    const product = getProduct(productId);
    if (!product) {
      res.status(404).json({ ok: false, error: 'PRODUCT_NOT_FOUND' } as CreateOrderResponse);
      return;
    }

    // Check if player already owns this permanent item from previous orders
    if (product.type !== 'coins') {
      const restorable = orderStore.getRestorablePurchases(playerId);
      if (restorable.unlockedItems.includes(product.rewardPayload.itemId || product.id)) {
        res.status(409).json({
          ok: false,
          error: 'ITEM_ALREADY_OWNED',
        } as CreateOrderResponse);
        return;
      }
    }

    // Determine currency & authoritative price
    const isIndo = paymentMethod === 'dana' || paymentMethod === 'qris';
    const currency = isIndo ? 'IDR' : 'USD';
    const amount = isIndo ? product.priceIdr : product.priceUsd;

    const orderId = paymentService.generateOrderId();
    const provider = paymentService.resolveProvider(paymentMethod);
    const environment = paymentService.getEnvironment();

    // Create pending order
    const orderDraft: Omit<PaymentOrder, 'createdAt' | 'updatedAt' | 'auditLog'> = {
      orderId,
      playerId,
      productId: product.id,
      productType: product.type,
      productName: product.name,
      amount,
      currency,
      paymentMethod,
      environment,
      provider,
      status: 'pending',
      idempotencyKey: `${playerId}:${product.id}:${Date.now()}`,
      rewardPayload: product.rewardPayload,
    };

    const order = orderStore.createOrder(orderDraft);
    const session = await paymentService.createCheckoutSession(order);

    order.checkoutUrl = session.checkoutUrl;
    order.qrCodeUrl = session.qrCodeUrl;

    const response: CreateOrderResponse = {
      ok: true,
      orderId: order.orderId,
      status: order.status,
      amount: order.amount,
      currency: order.currency,
      productName: order.productName,
      checkoutUrl: order.checkoutUrl,
      environment: order.environment,
      provider: order.provider,
      paymentMethod: order.paymentMethod,
    };

    res.status(201).json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'INTERNAL_SERVER_ERROR';
    res.status(500).json({ ok: false, error: message });
  }
});

/**
 * GET ORDER STATUS
 */
paymentRouter.get('/order/:orderId', (req: Request, res: Response) => {
  const { orderId } = req.params;
  const order = orderStore.getOrder(orderId);

  if (!order) {
    res.status(404).json({ ok: false, error: 'ORDER_NOT_FOUND' });
    return;
  }

  res.json({
    ok: true,
    order: {
      orderId: order.orderId,
      status: order.status,
      amount: order.amount,
      currency: order.currency,
      productName: order.productName,
      productType: order.productType,
      rewardPayload: order.rewardPayload,
      paymentMethod: order.paymentMethod,
      provider: order.provider,
      environment: order.environment,
      createdAt: order.createdAt,
      completedAt: order.completedAt,
      deliveredAt: order.deliveredAt,
      checkoutUrl: order.checkoutUrl,
      qrCodeUrl: order.qrCodeUrl,
    },
  });
});

/**
 * OFFICIAL PAYMENT WEBHOOK
 * Server-to-server webhook endpoint verifying cryptographical signatures.
 */
paymentRouter.post('/webhook', (req: Request, res: Response) => {
  try {
    const { orderId, status, providerTransactionId, signature } = req.body;

    if (!orderId || !status || !signature) {
      res.status(400).json({ ok: false, error: 'MISSING_REQUIRED_WEBHOOK_FIELDS' });
      return;
    }

    const order = orderStore.getOrder(orderId);
    if (!order) {
      res.status(404).json({ ok: false, error: 'ORDER_NOT_FOUND' });
      return;
    }

    // Verify cryptographic signature
    const isValid = paymentService.verifyWebhookSignature(order, status as PaymentStatus, signature);
    if (!isValid) {
      res.status(401).json({ ok: false, error: 'INVALID_SIGNATURE' });
      return;
    }

    // Transition order state
    const updated = orderStore.updateOrderStatus(
      orderId,
      status as PaymentStatus,
      providerTransactionId,
      'Webhook notification verified'
    );

    // If payment completed, trigger idempotent goods delivery
    if (status === 'completed') {
      const delivery = orderStore.deliverOrder(orderId);
      res.json({
        ok: true,
        orderId,
        status: updated?.status,
        delivered: delivery.success,
        alreadyDelivered: delivery.alreadyDelivered,
        rewardPayload: order.rewardPayload,
      });
      return;
    }

    res.json({ ok: true, orderId, status: updated?.status });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'WEBHOOK_PROCESSING_FAILED';
    res.status(500).json({ ok: false, error: message });
  }
});

/**
 * SANDBOX PAYMENT SIMULATOR
 * Strictly available in sandbox mode to safely test the end-to-end payment flow.
 */
paymentRouter.post('/sandbox-simulate', (req: Request, res: Response) => {
  if (paymentService.isLiveMode()) {
    res.status(403).json({ ok: false, error: 'FORBIDDEN_IN_PRODUCTION' });
    return;
  }

  const { orderId, action } = req.body as {
    orderId: string;
    action: 'pay' | 'fail' | 'cancel';
  };

  const order = orderStore.getOrder(orderId);
  if (!order) {
    res.status(404).json({ ok: false, error: 'ORDER_NOT_FOUND' });
    return;
  }

  let targetStatus: PaymentStatus = 'completed';
  if (action === 'fail') targetStatus = 'failed';
  if (action === 'cancel') targetStatus = 'cancelled';

  // Compute valid cryptographic signature for testing
  const signature = paymentService.generateWebhookSignature(
    order.orderId,
    targetStatus,
    order.amount
  );

  const txId = `SIM-TX-${Date.now()}`;

  // Execute internal webhook verification flow
  const updated = orderStore.updateOrderStatus(
    order.orderId,
    targetStatus,
    txId,
    `Simulated in sandbox: ${action.toUpperCase()}`
  );

  let deliveryResult: { success: boolean; alreadyDelivered?: boolean; error?: string } = {
    success: false,
    alreadyDelivered: false,
  };
  if (targetStatus === 'completed') {
    deliveryResult = orderStore.deliverOrder(order.orderId);
  }

  res.json({
    ok: true,
    orderId: order.orderId,
    status: updated?.status,
    signature,
    providerTransactionId: txId,
    delivered: deliveryResult.success,
    rewardPayload: order.rewardPayload,
  });
});

/**
 * TRANSACTION HISTORY FOR PLAYER
 */
paymentRouter.get('/history', (req: Request, res: Response) => {
  const playerId = req.query.playerId as string;
  if (!playerId) {
    res.status(400).json({ ok: false, error: 'PLAYER_ID_REQUIRED' });
    return;
  }

  const orders = orderStore.getOrdersByPlayer(playerId);
  res.json({
    ok: true,
    orders: orders.map((o) => ({
      orderId: o.orderId,
      productName: o.productName,
      productType: o.productType,
      amount: o.amount,
      currency: o.currency,
      paymentMethod: o.paymentMethod,
      status: o.status,
      createdAt: o.createdAt,
      completedAt: o.completedAt,
      deliveredAt: o.deliveredAt,
      rewardPayload: o.rewardPayload,
    })),
  });
});

/**
 * RESTORE PURCHASES
 * Restores permanent items and total purchased coins from server-verified ledger.
 */
paymentRouter.post('/restore', (req: Request, res: Response) => {
  const { playerId } = req.body as { playerId: string };
  if (!playerId) {
    res.status(400).json({ ok: false, error: 'PLAYER_ID_REQUIRED' });
    return;
  }

  const result = orderStore.getRestorablePurchases(playerId);
  res.json({
    ok: true,
    playerId,
    unlockedItems: result.unlockedItems,
    totalCoinsPurchased: result.totalCoinsPurchased,
    ordersCount: result.orders.length,
  });
});

/**
 * INTERACTIVE CHECKOUT SIMULATOR PAGE (For browser/webview sandbox testing)
 */
paymentRouter.get('/checkout/:orderId', (req: Request, res: Response) => {
  const { orderId } = req.params;
  const order = orderStore.getOrder(orderId);

  if (!order) {
    res.status(404).send('<h1>Order Not Found</h1>');
    return;
  }

  const priceFormatted =
    order.currency === 'IDR'
      ? `Rp ${order.amount.toLocaleString('id-ID')}`
      : `$${order.amount.toFixed(2)}`;

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payment Checkout - CHROMA STRIKE 3D</title>
  <style>
    body {
      background: #060d1f;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 16px;
      box-sizing: border-box;
    }
    .card {
      background: #0f1f42;
      border: 2px solid #2563eb;
      border-radius: 20px;
      padding: 28px;
      max-width: 440px;
      width: 100%;
      box-shadow: 0 10px 40px rgba(0,0,0,0.6);
      text-align: center;
    }
    .badge {
      display: inline-block;
      background: #eab308;
      color: #000;
      font-weight: 800;
      font-size: 11px;
      padding: 4px 10px;
      border-radius: 999px;
      letter-spacing: 1px;
      margin-bottom: 12px;
    }
    h2 { margin: 0 0 8px; font-size: 22px; }
    .amount { font-size: 32px; font-weight: 900; color: #38bdf8; margin: 16px 0; }
    .details {
      background: #09132b;
      border-radius: 12px;
      padding: 14px;
      margin-bottom: 20px;
      text-align: left;
      font-size: 13px;
    }
    .details div { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .details div:last-child { margin-bottom: 0; }
    .btn {
      display: block;
      width: 100%;
      padding: 14px;
      margin-top: 10px;
      border-radius: 12px;
      border: none;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
      transition: transform 0.1s;
    }
    .btn:active { transform: scale(0.98); }
    .btn-pay { background: #10b981; color: #fff; }
    .btn-fail { background: #ef4444; color: #fff; }
    .btn-cancel { background: #475569; color: #cbd5e1; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">SANDBOX TEST GATEWAY</div>
    <h2>CHROMA STRIKE 3D</h2>
    <div style="color: #94a3b8; font-size: 13px;">Official In-Game Purchase</div>
    <div class="amount">${priceFormatted}</div>
    <div class="details">
      <div><span style="color:#64748b;">Item</span><b>${order.productName}</b></div>
      <div><span style="color:#64748b;">Method</span><b>${order.paymentMethod.toUpperCase()}</b></div>
      <div><span style="color:#64748b;">Order ID</span><span style="font-family:monospace;font-size:11px;">${order.orderId}</span></div>
      <div><span style="color:#64748b;">Player ID</span><span style="font-family:monospace;font-size:11px;">${order.playerId}</span></div>
    </div>
    <button class="btn btn-pay" onclick="simulate('pay')">✔ Complete Payment (Simulate Success)</button>
    <button class="btn btn-fail" onclick="simulate('fail')">✖ Simulate Payment Failure</button>
    <button class="btn btn-cancel" onclick="simulate('cancel')">Cancel & Return</button>
  </div>
  <script>
    async function simulate(action) {
      try {
        const res = await fetch('/api/payments/sandbox-simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: '${order.orderId}', action })
        });
        const data = await res.json();
        if (data.ok) {
          alert('Simulator Result: ' + (data.status || 'Done'));
          window.close();
        } else {
          alert('Error: ' + data.error);
        }
      } catch (err) {
        alert('Network error: ' + err.message);
      }
    }
  </script>
</body>
</html>`);
});
