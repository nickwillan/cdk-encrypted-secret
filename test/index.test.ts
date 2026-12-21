import { CfnParameter, CfnResource, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { Key } from 'aws-cdk-lib/aws-kms';
import { RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';
import { EncryptedSecret } from '../src/index';

const KEY_ID = 'arn:aws:kms:us-west-2:012345678901:key/483291fd-92ad-4dde-af8b-e4203b013258';
const OTHER_KEY_ID = 'arn:aws:kms:eu-west-1:012345678901:key/11111111-92ad-4dde-af8b-e4203b013258';
const CIPHERTEXT = 'Zm9vYmFy';

let stack: Stack;

beforeEach(() => {
  stack = new Stack();
});

/** The policy statements of each decrypt function's role, one entry per role. */
function rolePolicies(): any[][] {
  return Object.values(Template.fromStack(stack).findResources('AWS::IAM::Policy')).map(
    (policy) => policy.Properties.PolicyDocument.Statement,
  );
}

it('creates a secret and a custom resource that is handled by the decrypt function', () => {
  new EncryptedSecret(stack, 'MyConstruct', {
    ciphertextBlob: CIPHERTEXT,
    keyId: KEY_ID,
    secretProps: { description: 'ABCD' },
  });

  const template = Template.fromStack(stack);
  template.hasResourceProperties('AWS::SecretsManager::Secret', { Description: 'ABCD' });
  template.hasResourceProperties('AWS::Lambda::Function', { Handler: 'index.handler', Runtime: 'nodejs26.x' });
  template.hasResourceProperties('AWS::Logs::LogGroup', { RetentionInDays: 7 });

  const [functionId] = Object.keys(template.findResources('AWS::Lambda::Function'));
  const [secretId] = Object.keys(template.findResources('AWS::SecretsManager::Secret'));
  template.hasResourceProperties('Custom::EncryptedSecret', {
    ServiceToken: { 'Fn::GetAtt': [functionId, 'Arn'] },
    ServiceTimeout: '300',
    SecretArn: { Ref: secretId },
    KeyId: KEY_ID,
    CiphertextBlob: CIPHERTEXT,
    EncryptionContext: Match.absent(),
  });
});

it('deploys no function other than the decrypt function', () => {
  new EncryptedSecret(stack, 'MyConstruct', { ciphertextBlob: CIPHERTEXT, keyId: KEY_ID });

  Template.fromStack(stack).resourceCountIs('AWS::Lambda::Function', 1);
});

it('uses an existing secret', () => {
  const existingSecretObj = new Secret(stack, 'MyExistingSecret');
  const encryptedSecret = new EncryptedSecret(stack, 'MyConstruct', {
    ciphertextBlob: CIPHERTEXT,
    keyId: KEY_ID,
    existingSecretObj,
  });

  expect(encryptedSecret.secret).toBe(existingSecretObj);
  Template.fromStack(stack).resourceCountIs('AWS::SecretsManager::Secret', 1);
});

it('passes the encryption context to the decrypt function', () => {
  new EncryptedSecret(stack, 'MyConstruct', {
    ciphertextBlob: CIPHERTEXT,
    keyId: KEY_ID,
    encryptionContext: { app: 'web', stage: 'prod' },
  });

  Template.fromStack(stack).hasResourceProperties('Custom::EncryptedSecret', {
    EncryptionContext: { app: 'web', stage: 'prod' },
  });
});

it('sets the log retention', () => {
  new EncryptedSecret(stack, 'MyConstruct', {
    ciphertextBlob: CIPHERTEXT,
    keyId: KEY_ID,
    logRetentionDays: RetentionDays.TWO_WEEKS,
  });

  Template.fromStack(stack).hasResourceProperties('AWS::Logs::LogGroup', { RetentionInDays: 14 });
});

it('gives each role access to only its own key and secret', () => {
  const first = new EncryptedSecret(stack, 'First', { ciphertextBlob: CIPHERTEXT, keyId: KEY_ID });
  const second = new EncryptedSecret(stack, 'Second', { ciphertextBlob: CIPHERTEXT, keyId: OTHER_KEY_ID });

  const expected = (secret: Secret, keyId: string) => [
    { Action: 'kms:Decrypt', Effect: 'Allow', Resource: keyId },
    { Action: 'secretsmanager:PutSecretValue', Effect: 'Allow', Resource: stack.resolve(secret.secretArn) },
  ];
  expect(rolePolicies()).toEqual([expected(first.secret, KEY_ID), expected(second.secret, OTHER_KEY_ID)]);
});

it.each([
  ['created in the stack', () => new Key(stack, 'MyKey')],
  ['imported', () => Key.fromKeyArn(stack, 'MyKey', OTHER_KEY_ID)],
])("grants use of the secret's encryption key when it is %s", (_, createKey) => {
  const encryptionKey = createKey();
  new EncryptedSecret(stack, 'MyConstruct', {
    ciphertextBlob: CIPHERTEXT,
    keyId: KEY_ID,
    secretProps: { encryptionKey },
  });

  expect(rolePolicies()[0]).toContainEqual({
    Action: ['kms:Decrypt', 'kms:GenerateDataKey'],
    Effect: 'Allow',
    Resource: stack.resolve(encryptionKey.keyArn),
  });
});

it('makes resources that depend on the construct wait for the decrypted value', () => {
  const encryptedSecret = new EncryptedSecret(stack, 'MyConstruct', { ciphertextBlob: CIPHERTEXT, keyId: KEY_ID });
  const dependent = new CfnResource(stack, 'Dependent', { type: 'AWS::SNS::Topic' });
  dependent.node.addDependency(encryptedSecret);

  const template = Template.fromStack(stack);
  const [customResourceId] = Object.keys(template.findResources('Custom::EncryptedSecret'));
  template.hasResource('AWS::SNS::Topic', { DependsOn: Match.arrayWith([customResourceId]) });
});

it.each([
  ['a value that is not an ARN', 'asdfasdf'],
  ['an ARN of another service', 'arn:aws:s3:::my-bucket'],
  ['an alias ARN', 'arn:aws:kms:us-west-2:012345678901:alias/my-key'],
])('rejects %s as keyId', (_, keyId) => {
  expect(() => new EncryptedSecret(stack, 'MyConstruct', { ciphertextBlob: CIPHERTEXT, keyId })).toThrow(
    'Invalid keyId',
  );
});

it('accepts a keyId that is known only at deployment', () => {
  const keyId = new CfnParameter(stack, 'KeyArn').valueAsString;
  new EncryptedSecret(stack, 'MyConstruct', { ciphertextBlob: CIPHERTEXT, keyId });

  Template.fromStack(stack).hasResourceProperties('Custom::EncryptedSecret', { KeyId: { Ref: 'KeyArn' } });
});

it('rejects an empty ciphertext', () => {
  expect(() => new EncryptedSecret(stack, 'MyConstruct', { ciphertextBlob: ' ', keyId: KEY_ID })).toThrow(
    'ciphertextBlob cannot be empty',
  );
});
