import { DecryptCommand, KMSClient } from '@aws-sdk/client-kms';
import { PutSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { mockClient } from 'aws-sdk-client-mock';
import { type EncryptedSecretEvent, handler } from '../../src/lambda/index';

const SECRET = 'This is a secret';
const RESPONSE_URL = 'https://cloudformation.example.com/presigned';
const PROPERTIES = {
  SecretArn: 'arn:aws:secretsmanager:us-west-2:012345678901:secret:my-secret',
  KeyId: 'arn:aws:kms:eu-west-1:012345678901:key/483291fd-92ad-4dde-af8b-e4203b013258',
  CiphertextBlob: 'Y2lwaGVydGV4dA==',
};

const kmsMock = mockClient(KMSClient);
const secretsMock = mockClient(SecretsManagerClient);
let fetchMock: jest.SpyInstance;
let logs: jest.SpyInstance[];

beforeEach(() => {
  kmsMock.reset();
  secretsMock.reset();
  kmsMock.on(DecryptCommand).resolves({ Plaintext: Buffer.from(SECRET) });
  secretsMock.on(PutSecretValueCommand).resolves({});
  fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response());
  logs = [jest.spyOn(console, 'log').mockImplementation(), jest.spyOn(console, 'error').mockImplementation()];
  // Run retry delays immediately.
  jest.spyOn(globalThis, 'setTimeout').mockImplementation(((callback: () => void) => {
    setImmediate(callback);
  }) as any);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function event(overrides: Partial<EncryptedSecretEvent> = {}): EncryptedSecretEvent {
  return {
    RequestType: 'Create',
    ResponseURL: RESPONSE_URL,
    StackId: 'stack-id',
    RequestId: 'request-id',
    LogicalResourceId: 'logical-id',
    ResourceProperties: PROPERTIES,
    ...overrides,
  };
}

function sentResponse(): any {
  return JSON.parse(fetchMock.mock.lastCall[1].body);
}

function accessDenied(): Error {
  return Object.assign(new Error('not authorized'), { name: 'AccessDeniedException' });
}

it('decrypts and stores the secret, then reports success', async () => {
  await handler(event());

  expect(kmsMock.commandCalls(DecryptCommand)[0].args[0].input).toEqual({
    CiphertextBlob: Buffer.from('ciphertext'),
    KeyId: PROPERTIES.KeyId,
    EncryptionContext: undefined,
  });
  expect(secretsMock.commandCalls(PutSecretValueCommand)[0].args[0].input).toEqual({
    SecretId: PROPERTIES.SecretArn,
    SecretString: SECRET,
  });
  expect(fetchMock).toHaveBeenCalledWith(RESPONSE_URL, expect.objectContaining({ method: 'PUT' }));
  expect(sentResponse()).toEqual({
    Status: 'SUCCESS',
    PhysicalResourceId: 'request-id',
    StackId: 'stack-id',
    RequestId: 'request-id',
    LogicalResourceId: 'logical-id',
  });
});

it('removes a leading byte order mark', async () => {
  kmsMock.on(DecryptCommand).resolves({ Plaintext: Buffer.from(`\uFEFF${SECRET}`) });
  await handler(event());

  expect(secretsMock.commandCalls(PutSecretValueCommand)[0].args[0].input.SecretString).toBe(SECRET);
});

it("calls KMS in the key's region", async () => {
  await handler(event());

  const client = kmsMock.commandCalls(DecryptCommand)[0].thisValue as KMSClient;
  expect(await client.config.region()).toBe('eu-west-1');
});

it('passes the encryption context to KMS', async () => {
  const EncryptionContext = { stage: 'prod' };
  await handler(event({ ResourceProperties: { ...PROPERTIES, EncryptionContext } }));

  expect(kmsMock.commandCalls(DecryptCommand)[0].args[0].input.EncryptionContext).toEqual(EncryptionContext);
});

it('keeps the physical resource ID on update', async () => {
  await handler(event({ RequestType: 'Update', PhysicalResourceId: 'existing-id' }));

  expect(secretsMock.commandCalls(PutSecretValueCommand)).toHaveLength(1);
  expect(sentResponse()).toMatchObject({ Status: 'SUCCESS', PhysicalResourceId: 'existing-id' });
});

it('leaves the secret alone on delete', async () => {
  await handler(event({ RequestType: 'Delete', PhysicalResourceId: 'existing-id' }));

  expect(kmsMock.calls()).toHaveLength(0);
  expect(secretsMock.calls()).toHaveLength(0);
  expect(sentResponse()).toMatchObject({ Status: 'SUCCESS', PhysicalResourceId: 'existing-id' });
});

it('reports a KMS error as a failure without retrying', async () => {
  kmsMock.on(DecryptCommand).rejects(Object.assign(new Error('UnknownError'), { name: 'InvalidCiphertextException' }));
  await handler(event());

  expect(kmsMock.calls()).toHaveLength(1);
  expect(secretsMock.calls()).toHaveLength(0);
  expect(sentResponse().Status).toBe('FAILED');
  expect(sentResponse().Reason).toMatch(/^InvalidCiphertextException: .*encryptionContext doesn't match/);
});

it('reports a Secrets Manager error as a failure', async () => {
  secretsMock.on(PutSecretValueCommand).rejects('Error putting secret');
  await handler(event());

  expect(sentResponse()).toMatchObject({ Status: 'FAILED', Reason: 'Error: Error putting secret' });
});

it('retries while new permissions take effect', async () => {
  kmsMock
    .on(DecryptCommand)
    .rejectsOnce(accessDenied())
    .resolves({ Plaintext: Buffer.from(SECRET) });
  await handler(event());

  expect(kmsMock.calls()).toHaveLength(2);
  expect(sentResponse().Status).toBe('SUCCESS');
});

it('reports a failure when access stays denied', async () => {
  kmsMock.on(DecryptCommand).rejects(accessDenied());
  await handler(event());

  expect(kmsMock.calls()).toHaveLength(7);
  expect(sentResponse()).toMatchObject({ Status: 'FAILED', Reason: 'AccessDeniedException: not authorized' });
});

it.each([
  ['missing', undefined, 'The decrypted value is empty.'],
  ['empty', new Uint8Array(), 'The decrypted value is empty.'],
  ['not UTF-8', new Uint8Array([0xff, 0xfe, 0x00, 0x80]), 'The decrypted value is not UTF-8 text.'],
])('fails instead of storing a value that is %s', async (_, Plaintext, reason) => {
  kmsMock.on(DecryptCommand).resolves({ Plaintext });
  await handler(event());

  expect(secretsMock.calls()).toHaveLength(0);
  expect(sentResponse().Status).toBe('FAILED');
  expect(sentResponse().Reason).toContain(reason);
});

it('retries when CloudFormation does not accept the response', async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await handler(event());

  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('throws when the response can never be sent', async () => {
  fetchMock.mockRejectedValue(new Error('network down'));

  await expect(handler(event())).rejects.toThrow('network down');
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

it('never logs the secret or the presigned URL', async () => {
  await handler(event());
  secretsMock.on(PutSecretValueCommand).rejects('Error putting secret');
  await handler(event());

  const output = JSON.stringify(logs.map((log) => log.mock.calls));
  expect(output).toContain('Error putting secret');
  expect(output).not.toContain(SECRET);
  expect(output).not.toContain(RESPONSE_URL);
});
