import { DecryptCommand, KMSClient } from '@aws-sdk/client-kms';
import { PutSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

const ACCESS_DENIED_RETRIES = 6;
const RESPONSE_RETRIES = 3;
const RETRY_DELAY_MS = 5_000;

export interface EncryptedSecretEvent {
  RequestType: 'Create' | 'Update' | 'Delete';
  ResponseURL: string;
  StackId: string;
  RequestId: string;
  LogicalResourceId: string;
  PhysicalResourceId?: string;
  ResourceProperties: {
    SecretArn: string;
    KeyId: string;
    CiphertextBlob: string;
    EncryptionContext?: Record<string, string>;
  };
}

/**
 * CloudFormation custom resource handler. It always reports the outcome to CloudFormation, so that a failure
 * fails the deployment. Never log the event: ResponseURL is a presigned URL.
 */
export async function handler(event: EncryptedSecretEvent): Promise<void> {
  let failure: string | undefined;

  // Deleting the resource leaves the value alone: the Secret has its own lifecycle.
  if (event.RequestType !== 'Delete') {
    try {
      await retry(() => decryptAndStore(event.ResourceProperties), ACCESS_DENIED_RETRIES, isAccessDenied);
      console.log('Secret decrypted and stored');
    } catch (error) {
      failure = describe(error);
      console.error('Failed to decrypt and store the secret:', failure);
    }
  }

  await respond(event, failure);
}

async function decryptAndStore(props: EncryptedSecretEvent['ResourceProperties']): Promise<void> {
  const kms = new KMSClient({ region: props.KeyId.split(':')[3] });
  const { Plaintext } = await kms.send(
    new DecryptCommand({
      CiphertextBlob: Buffer.from(props.CiphertextBlob, 'base64'),
      KeyId: props.KeyId,
      EncryptionContext: props.EncryptionContext,
    }),
  );

  await new SecretsManagerClient({}).send(
    new PutSecretValueCommand({ SecretId: props.SecretArn, SecretString: decodeText(Plaintext) }),
  );
}

function decodeText(plaintext: Uint8Array | undefined): string {
  if (!plaintext?.length) {
    throw new Error('The decrypted value is empty.');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
  } catch {
    throw new Error('The decrypted value is not UTF-8 text. Base64-encode binary values before encrypting them.');
  }
}

async function retry(
  operation: () => Promise<void>,
  retries: number,
  isRetryable: (error: unknown) => boolean,
): Promise<void> {
  try {
    return await operation();
  } catch (error) {
    if (retries === 0 || !isRetryable(error)) {
      throw error;
    }
  }
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return retry(operation, retries - 1, isRetryable);
}

/** A new role's permissions can take several seconds to take effect, so a denied request may succeed shortly after. */
function isAccessDenied(error: unknown): boolean {
  return (error as Error).name === 'AccessDeniedException';
}

async function respond(event: EncryptedSecretEvent, failure: string | undefined): Promise<void> {
  const body = JSON.stringify({
    Status: failure ? 'FAILED' : 'SUCCESS',
    Reason: failure,
    PhysicalResourceId: event.PhysicalResourceId ?? event.RequestId,
    StackId: event.StackId,
    RequestId: event.RequestId,
    LogicalResourceId: event.LogicalResourceId,
  });

  const upload = async () => {
    // The presigned URL is signed for an empty content type.
    const response = await fetch(event.ResponseURL, { method: 'PUT', headers: { 'content-type': '' }, body });
    if (!response.ok) {
      throw new Error(`CloudFormation response upload failed with HTTP ${response.status}`);
    }
  };
  await retry(upload, RESPONSE_RETRIES, () => true);
}

function describe(error: unknown): string {
  const { name, message } = error as Error;
  // KMS sends no message with this error.
  if (name === 'InvalidCiphertextException') {
    return `${name}: The ciphertext is corrupted, or encryptionContext doesn't match the one used to encrypt it.`;
  }
  // CloudFormation limits the whole response to 4 KB.
  return `${name}: ${message}`.slice(0, 1000);
}
