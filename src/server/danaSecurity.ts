import crypto from 'crypto';

export interface DanaWebhookHeaders {
  signature?: string;
  timestamp?: string;
  partnerId?: string;
  externalId?: string;
}

export interface DanaWebhookVerificationResult {
  isValid: boolean;
  errorCode?: string;
  errorMessage?: string;
  environment: 'sandbox' | 'production';
}

export class DanaSecurityService {
  private environment: 'sandbox' | 'production';
  private clientId?: string;
  private clientSecret?: string;
  private merchantId?: string;
  private publicKeyPem?: string;

  // Ephemeral key pair used exclusively for in-memory Sandbox testing
  private sandboxKeyPair?: { publicKey: string; privateKey: string };

  constructor() {
    this.environment = process.env.DANA_ENVIRONMENT === 'production' ? 'production' : 'sandbox';
    this.clientId = process.env.DANA_CLIENT_ID;
    this.clientSecret = process.env.DANA_CLIENT_SECRET;
    this.merchantId = process.env.DANA_MERCHANT_ID;
    this.publicKeyPem = process.env.DANA_PUBLIC_KEY;

    // Generate test sandbox key pair so sandbox tests can exercise real RSA-SHA256 signature verification
    if (this.environment === 'sandbox') {
      try {
        const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
          modulusLength: 2048,
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        this.sandboxKeyPair = { publicKey, privateKey };
      } catch {
        // Fallback if RSA generation is not supported in current environment
      }
    }
  }

  public getEnvironment(): 'sandbox' | 'production' {
    return this.environment;
  }

  /**
   * Checks whether production credentials have been approved and configured.
   * Prevents live payments from activating without authentic credentials.
   */
  public isProductionConfigured(): boolean {
    if (this.environment !== 'production') return false;

    // Check for real presence of credentials (not unset and not template placeholders)
    const hasClientId = Boolean(this.clientId && !this.clientId.includes('XXXXX') && !this.clientId.includes('YOUR_'));
    const hasMerchantId = Boolean(this.merchantId && !this.merchantId.includes('XXXXX') && !this.merchantId.includes('YOUR_'));
    const hasPublicKey = Boolean(this.publicKeyPem && this.publicKeyPem.includes('BEGIN PUBLIC KEY'));

    return hasClientId && hasMerchantId && hasPublicKey;
  }

  /**
   * Constructs the official Bank Indonesia / DANA Open API String-To-Sign
   * Formula: HTTPMethod + ":" + EndpointPath + ":" + Lowercase(Hex(SHA256(MinifiedBody))) + ":" + Timestamp
   */
  public buildStringToSign(
    method: string,
    endpointPath: string,
    rawBody: string | Record<string, unknown>,
    timestamp: string
  ): string {
    const minifiedBody = typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody);
    const bodyHash = crypto.createHash('sha256').update(minifiedBody).digest('hex').toLowerCase();
    return `${method.toUpperCase()}:${endpointPath}:${bodyHash}:${timestamp}`;
  }

  /**
   * Verifies incoming webhook notification using official DANA RSA-SHA256 signature verification.
   */
  public verifyWebhookSignature(
    method: string,
    endpointPath: string,
    body: Record<string, unknown>,
    headers: DanaWebhookHeaders,
    isSandboxSimulation = false
  ): DanaWebhookVerificationResult {
    const signature = headers.signature;
    const timestamp = headers.timestamp;

    if (!signature || !timestamp) {
      return {
        isValid: false,
        errorCode: 'MISSING_SIGNATURE_HEADERS',
        errorMessage: 'Webhook must contain X-SIGNATURE and X-TIMESTAMP headers.',
        environment: this.environment,
      };
    }

    const stringToSign = this.buildStringToSign(method, endpointPath, body, timestamp);

    // PRODUCTION MODE: Strict asymmetric verification with real DANA Public Key
    if (this.environment === 'production') {
      if (!this.isProductionConfigured()) {
        return {
          isValid: false,
          errorCode: 'PRODUCTION_DANA_CREDENTIALS_REQUIRED',
          errorMessage:
            'Live DANA integration is locked. Approved production DANA_PUBLIC_KEY, DANA_CLIENT_ID, and DANA_MERCHANT_ID are required.',
          environment: 'production',
        };
      }

      try {
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(stringToSign);
        const isValid = verifier.verify(this.publicKeyPem!, signature, 'base64');
        return {
          isValid,
          errorCode: isValid ? undefined : 'INVALID_DANA_SIGNATURE',
          errorMessage: isValid ? undefined : 'DANA RSA-SHA256 signature verification failed.',
          environment: 'production',
        };
      } catch (err) {
        return {
          isValid: false,
          errorCode: 'SIGNATURE_VERIFICATION_EXCEPTION',
          errorMessage: err instanceof Error ? err.message : 'Cryptographic verification error',
          environment: 'production',
        };
      }
    }

    // SANDBOX MODE:
    // If developer provided a test DANA_PUBLIC_KEY, verify against it
    if (this.publicKeyPem && this.publicKeyPem.includes('BEGIN PUBLIC KEY')) {
      try {
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(stringToSign);
        const isValid = verifier.verify(this.publicKeyPem, signature, 'base64');
        return { isValid, environment: 'sandbox' };
      } catch {
        // Fallback to sandbox simulator keys
      }
    }

    // If sandbox simulator created the signature using the ephemeral sandbox keypair
    if (isSandboxSimulation && this.sandboxKeyPair) {
      try {
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(stringToSign);
        const isValid = verifier.verify(this.sandboxKeyPair.publicKey, signature, 'base64');
        return { isValid, environment: 'sandbox' };
      } catch (err) {
        return {
          isValid: false,
          errorCode: 'SANDBOX_VERIFICATION_FAILED',
          errorMessage: err instanceof Error ? err.message : 'Sandbox verification error',
          environment: 'sandbox',
        };
      }
    }

    // In sandbox test mode, verify test signature or return descriptive diagnostic
    return {
      isValid: false,
      errorCode: 'SANDBOX_SIGNATURE_UNRECOGNIZED',
      errorMessage: 'Sandbox webhook received without valid test signature. Use /api/payments/dana/sandbox/simulate.',
      environment: 'sandbox',
    };
  }

  /**
   * Helper for sandbox simulation: generates an authentic RSA-SHA256 signature using test keys
   */
  public generateSandboxTestSignature(
    method: string,
    endpointPath: string,
    body: Record<string, unknown>,
    timestamp: string
  ): string {
    if (!this.sandboxKeyPair) {
      throw new Error('Sandbox keypair not initialized.');
    }
    const stringToSign = this.buildStringToSign(method, endpointPath, body, timestamp);
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(stringToSign);
    return signer.sign(this.sandboxKeyPair.privateKey, 'base64');
  }
}

export const danaSecurity = new DanaSecurityService();
