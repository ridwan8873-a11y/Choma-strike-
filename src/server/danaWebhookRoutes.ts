import { Router, Request, Response } from 'express';
import { paymentDb } from './database';
import { danaSecurity, DanaWebhookHeaders } from './danaSecurity';
import { PaymentStatus } from './types';

export const danaWebhookRouter = Router();

/**
 * Normalizes DANA status string to internal PaymentStatus
 */
function normalizeDanaStatus(rawStatus?: string): PaymentStatus {
  if (!rawStatus) return 'failed';
  const s = rawStatus.toUpperCase();
  if (s === 'SUCCESS' || s === 'PAID' || s === 'COMPLETED' || s === '00') {
    return 'completed';
  }
  if (s === 'REFUNDED' || s === 'REFUND' || s === '04') {
    return 'refunded';
  }
  if (s === 'CANCELLED' || s === 'CANCELED' || s === 'CANCEL' || s === '03') {
    return 'cancelled';
  }
  if (s === 'PENDING' || s === '01') {
    return 'pending';
  }
  return 'failed';
}

/**
 * Extract headers in case-insensitive manner
 */
function extractHeaders(req: Request): DanaWebhookHeaders {
  const h = req.headers;
  return {
    signature: (h['x-signature'] || h['X-SIGNATURE']) as string | undefined,
    timestamp: (h['x-timestamp'] || h['X-TIMESTAMP']) as string | undefined,
    partnerId: (h['x-partner-id'] || h['X-PARTNER-ID']) as string | undefined,
    externalId: (h['x-external-id'] || h['X-EXTERNAL-ID']) as string | undefined,
  };
}

/**
 * 1. DEDICATED OFFICIAL DANA PAYMENT WEBHOOK ENDPOINT
 * POST /api/payments/dana/webhook
 */
danaWebhookRouter.post('/webhook', (req: Request, res: Response) => {
  const headers = extractHeaders(req);
  const body = req.body || {};
  const isSandboxSim = req.headers['x-dana-sandbox-test'] === 'true';

  // 1. Verify DANA signature using official cryptographic rules
  const verification = danaSecurity.verifyWebhookSignature(
    'POST',
    '/api/payments/dana/webhook',
    body,
    headers,
    isSandboxSim
  );

  if (!verification.isValid) {
    console.warn(`[DANA Webhook Rejected] ${verification.errorCode}: ${verification.errorMessage}`);
    res.status(401).json({
      responseCode: '4015400',
      responseMessage: verification.errorMessage || 'Invalid DANA Webhook Signature',
      errorCode: verification.errorCode,
    });
    return;
  }

  // 2. Extract orderId and DANA transaction identifier
  const orderId =
    (body.partnerReferenceNo as string) ||
    (body.orderId as string) ||
    body.additionalInfo?.orderId;

  const danaReferenceNo =
    (body.originalReferenceNo as string) ||
    (body.referenceNo as string) ||
    (body.danaReferenceNo as string) ||
    headers.externalId ||
    `DANA-${Date.now()}`;

  const eventId =
    headers.externalId ||
    `${orderId}:${danaReferenceNo}:${body.latestTransactionStatus || body.status}`;

  if (!orderId) {
    res.status(400).json({
      responseCode: '4005400',
      responseMessage: 'Missing partnerReferenceNo / orderId in notification body',
    });
    return;
  }

  // 3. IDEMPOTENCY CHECK: Prevent duplicate webhook processing
  if (paymentDb.isWebhookProcessed(eventId)) {
    console.log(`[DANA Webhook Idempotency] Duplicate event ${eventId} safely ignored.`);
    res.status(200).json({
      responseCode: '2005400',
      responseMessage: 'Duplicate notification acknowledged (Already Processed)',
      orderId,
    });
    return;
  }

  // 4. Retrieve order from database
  const order = paymentDb.getOrder(orderId);
  if (!order) {
    res.status(404).json({
      responseCode: '4045400',
      responseMessage: `Order ${orderId} not found in database`,
    });
    return;
  }

  // 5. Parse status & handle state transitions
  const rawStatus = (body.latestTransactionStatus || body.status) as string;
  const targetStatus = normalizeDanaStatus(rawStatus);

  // Update order status in database
  paymentDb.updateOrderStatus(
    orderId,
    targetStatus,
    danaReferenceNo,
    `DANA official webhook: ${rawStatus}`,
    body
  );

  // 6. GRANT GOODS ONLY AFTER CONFIRMED SUCCESSFUL PAYMENT
  let deliveryResult: { success: boolean; alreadyDelivered?: boolean; error?: string } = {
    success: false,
    alreadyDelivered: false,
  };
  if (targetStatus === 'completed') {
    deliveryResult = paymentDb.deliverOrder(orderId);
  } else if (targetStatus === 'refunded') {
    paymentDb.processRefund(orderId, 'Refund notification from DANA');
  }

  // 7. Record webhook event to prevent future replay attacks
  paymentDb.recordWebhookEvent({
    eventId,
    orderId,
    provider: 'dana',
    status: targetStatus,
    processedAt: Date.now(),
    signature: headers.signature,
    rawPayload: body,
  });

  // 8. Return official Bank Indonesia SNAP / DANA response
  res.status(200).json({
    responseCode: '2005400',
    responseMessage: 'Successful',
    orderId,
    status: targetStatus,
    delivered: deliveryResult.success,
    alreadyDelivered: deliveryResult.alreadyDelivered,
    rewardPayload: order.rewardPayload,
  });
});

/**
 * 2. SANDBOX TESTING SUITE
 * Available strictly when DANA_ENVIRONMENT === 'sandbox'
 */
danaWebhookRouter.post('/sandbox/simulate', (req: Request, res: Response) => {
  if (danaSecurity.getEnvironment() === 'production') {
    res.status(403).json({
      error: 'FORBIDDEN_IN_PRODUCTION',
      message: 'Sandbox testing is strictly disabled in production mode.',
    });
    return;
  }

  const { orderId, action } = req.body as {
    orderId: string;
    action: 'pay' | 'fail' | 'cancel' | 'refund';
  };

  const order = paymentDb.getOrder(orderId);
  if (!order) {
    res.status(404).json({ error: 'ORDER_NOT_FOUND' });
    return;
  }

  let danaStatus = 'SUCCESS';
  if (action === 'fail') danaStatus = 'FAILED';
  if (action === 'cancel') danaStatus = 'CANCELLED';
  if (action === 'refund') danaStatus = 'REFUNDED';

  const timestamp = new Date().toISOString();
  const externalId = `EXT-${Date.now()}`;
  const danaRefNo = `DANA-REF-${Date.now()}`;

  const payload = {
    merchantId: 'DANA-SANDBOX-MERCHANT-01',
    partnerReferenceNo: order.orderId,
    originalReferenceNo: danaRefNo,
    amount: {
      value: order.amount.toFixed(2),
      currency: order.currency,
    },
    latestTransactionStatus: danaStatus,
    transactionStatusDesc: `Simulated ${action} via Sandbox`,
    additionalInfo: {
      orderId: order.orderId,
      playerId: order.playerId,
    },
  };

  // Generate authentic RSA-SHA256 signature using test keys
  let signature: string;
  try {
    signature = danaSecurity.generateSandboxTestSignature(
      'POST',
      '/api/payments/dana/webhook',
      payload,
      timestamp
    );
  } catch {
    signature = 'SANDBOX_FALLBACK_SIG';
  }

  // Execute the exact same webhook logic
  const verification = danaSecurity.verifyWebhookSignature(
    'POST',
    '/api/payments/dana/webhook',
    payload,
    { signature, timestamp, externalId },
    true
  );

  if (!verification.isValid) {
    res.status(500).json({ error: 'SANDBOX_SIGNATURE_GEN_ERROR', details: verification });
    return;
  }

  const normalized = normalizeDanaStatus(danaStatus);
  paymentDb.updateOrderStatus(order.orderId, normalized, danaRefNo, `Sandbox Simulation ${action}`);

  let delivered = false;
  if (normalized === 'completed') {
    delivered = paymentDb.deliverOrder(order.orderId).success;
  } else if (normalized === 'refunded') {
    paymentDb.processRefund(order.orderId, 'Sandbox refund simulation');
  }

  paymentDb.recordWebhookEvent({
    eventId: externalId,
    orderId: order.orderId,
    provider: 'dana-sandbox',
    status: normalized,
    processedAt: Date.now(),
    signature,
    rawPayload: payload,
  });

  res.json({
    ok: true,
    orderId: order.orderId,
    simulatedStatus: normalized,
    delivered,
    signatureVerified: true,
    testSignature: signature,
    timestamp,
    rewardPayload: order.rewardPayload,
  });
});

/**
 * 3. TEST IDEMPOTENCY / DUPLICATE REPLAY ENDPOINT
 * Demonstrates that re-sending the same webhook does not grant items twice.
 */
danaWebhookRouter.post('/sandbox/test-duplicate', (req: Request, res: Response) => {
  if (danaSecurity.getEnvironment() === 'production') {
    res.status(403).json({ error: 'FORBIDDEN_IN_PRODUCTION' });
    return;
  }

  const { externalId } = req.body;
  if (!externalId) {
    res.status(400).json({ error: 'EXTERNAL_ID_REQUIRED' });
    return;
  }

  const isDuplicate = paymentDb.isWebhookProcessed(externalId);
  res.json({
    ok: true,
    externalId,
    isAlreadyProcessed: isDuplicate,
    protectionActive: true,
  });
});

/**
 * 4. PUBLIC DANA STATUS & INTEGRATION READINESS
 */
danaWebhookRouter.get('/status', (_req: Request, res: Response) => {
  const env = danaSecurity.getEnvironment();
  const isProdConfigured = danaSecurity.isProductionConfigured();

  res.json({
    gateway: 'DANA Official Open API / SNAP BI',
    environment: env,
    isProductionReady: isProdConfigured,
    webhookEndpoint: '/api/payments/dana/webhook',
    supportedStatuses: ['pending', 'completed', 'failed', 'cancelled', 'refunded'],
    signatureStandard: 'RSA-SHA256 (Bank Indonesia SNAP)',
    message: isProdConfigured
      ? 'DANA Production integration is configured and ready.'
      : 'DANA Sandbox mode active. To activate live payments, configure approved production credentials in .env.',
  });
});
