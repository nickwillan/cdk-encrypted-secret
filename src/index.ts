import * as crypto from 'node:crypto';
import * as path from 'node:path';
import { RemovalPolicy, Stack } from 'aws-cdk-lib';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, Code, Runtime, SingletonFunction } from 'aws-cdk-lib/aws-lambda';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Secret, type SecretProps } from 'aws-cdk-lib/aws-secretsmanager';
import { AwsCustomResource, AwsCustomResourcePolicy, PhysicalResourceId } from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';

/**
 * EncryptedSecretProps defines the properties for the EncryptedSecret construct.
 *
 * @interface EncryptedSecretProps
 * @property {SecretProps} [secretProps] - The SecretProps for the Secret to be created and set the decrypted value in.
 * @property {Secret} [existingSecretObj] - The existing Secret to be used to set the decrypted value in.
 * @property {string} ciphertextBlob - The ciphertext to be decrypted and stored in the Secret.
 * @property {string} keyId - The KMS Key ARN to be used to decrypt the ciphertext.
 * @property {RetentionDays} [logRetentionDays] - The retention days for the log group (optional, default is ONE_WEEK).
 */
export interface EncryptedSecretProps {
  readonly secretProps?: SecretProps;
  readonly existingSecretObj?: Secret;
  readonly ciphertextBlob: string;
  readonly keyId: string;
  readonly logRetentionDays?: RetentionDays;
}

/**
 * EncryptedSecret is a custom construct that creates a Secret in Secrets Manager and decrypts the ciphertext
 * using the KMS Key ARN provided and stores the decrypted value in the Secret.
 *
 * @class EncryptedSecret
 * @extends {Construct}
 * @param {Construct} scope - The scope of the construct.
 * @param {string} id - The id of the construct.
 * @param {EncryptedSecretProps} props - The EncryptedSecretProps for the EncryptedSecret construct.
 */
export class EncryptedSecret extends Construct {
  public secret: Secret;
  constructor(scope: Construct, id: string, props: EncryptedSecretProps) {
    super(scope, id);

    // Ensure keyId is a well-formed ARN (arn:partition:service:region:account:resource) and read its region
    const [arnPrefix, partition, service, kmsKeyRegion, , ...resource] = props.keyId.split(':');
    if (arnPrefix !== 'arn' || !partition || !service || !resource.join(':')) {
      throw new Error('Invalid keyId.');
    }

    // Ensure ciphertextBlob is non-empty
    if (!props.ciphertextBlob.length) {
      throw new Error('ciphertextBlob cannot be empty');
    }

    if (props.existingSecretObj) {
      // If existingSecretObj is provided, use it
      this.secret = props.existingSecretObj;
    } else {
      // create a secret with the secretProps provided
      this.secret = new Secret(this, 'Secrets', props.secretProps);
    }

    // Create the Lambda Function to decrypt the ciphertext and store the value in the Secret
    const decryptSecretFunction = new SingletonFunction(this, 'DecryptSecretFunction', {
      lambdaPurpose: 'DecryptSecret',
      uuid: crypto.createHash('md5').update(Stack.of(this).environment).digest('hex'),
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      code: Code.fromAsset(path.join(__dirname, 'lambda')),
      handler: 'index.handler',
      memorySize: 128,
      environment: {
        KMS_KEY_REGION: kmsKeyRegion,
      },
      logGroup: new LogGroup(this, 'DecryptSecretFunctionLogGroup', {
        removalPolicy: RemovalPolicy.DESTROY,
        retention: props.logRetentionDays ?? RetentionDays.ONE_WEEK,
      }),
    });

    // Add to the Policy Statement the ability to decrypt the cipherText with KMS against the kmsKeyArn in the props
    decryptSecretFunction.addToRolePolicy(
      new PolicyStatement({
        actions: ['kms:Decrypt'],
        resources: [props.keyId],
      }),
    );

    // Add to the Policy Statement the ability to put the secret value into Secrets Manager
    decryptSecretFunction.addToRolePolicy(
      new PolicyStatement({
        actions: ['secretsmanager:PutSecretValue'],
        resources: [this.secret.secretArn],
      }),
    );

    if (this.secret.encryptionKey) {
      // Add to the Lambda Function Policy Statement the ability to encrypt using the encryption key of the secret
      decryptSecretFunction.addToRolePolicy(
        new PolicyStatement({
          actions: ['kms:Encrypt'],
          resources: [this.secret.encryptionKey.keyArn],
        }),
      );

      // Modify Key Policy to allow the Lambda to use the KMS Key to encrypt the Secret
      this.secret.encryptionKey.grantEncrypt(decryptSecretFunction);
    }

    // Create the custom resource
    const lambdaInvokeAwsCustomResource = new AwsCustomResource(this, 'CustomResourceSecretLambdaInvoke', {
      onCreate: {
        service: 'Lambda',
        action: 'invoke',
        parameters: {
          FunctionName: decryptSecretFunction.functionName,
          Payload:
            '{"secretArn": "' +
            this.secret.secretArn +
            '","keyId": "' +
            props.keyId +
            '", "cipherText": "' +
            props.ciphertextBlob +
            '"}',
        },
        physicalResourceId: PhysicalResourceId.of('CustomResourceSecretLambdaInvoke'),
      },
      onUpdate: {
        service: 'Lambda',
        action: 'invoke',
        parameters: {
          FunctionName: decryptSecretFunction.functionName,
          Payload:
            '{"secretArn": "' +
            this.secret.secretArn +
            '","keyId": "' +
            props.keyId +
            '", "cipherText": "' +
            props.ciphertextBlob +
            '"}',
        },
        physicalResourceId: PhysicalResourceId.of('CustomResourceSecretLambdaInvoke'),
      },
      policy: AwsCustomResourcePolicy.fromSdkCalls({
        resources: [decryptSecretFunction.functionArn],
      }),
      logGroup: new LogGroup(this, 'CustomResourceSecretLambdaInvokeLogGroup', {
        removalPolicy: RemovalPolicy.DESTROY,
        retention: props.logRetentionDays ?? RetentionDays.ONE_WEEK,
      }),
    });

    // Grant the Lambda Invoke permissions to the lambdaInvoke custom resource
    decryptSecretFunction.grantInvoke(lambdaInvokeAwsCustomResource);
  }
}
