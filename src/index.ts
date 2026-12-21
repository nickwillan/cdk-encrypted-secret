import * as path from 'node:path';
import { CustomResource, Duration, RemovalPolicy, Token } from 'aws-cdk-lib';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Secret, type SecretProps } from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';

const KMS_KEY_ARN = /^arn:[^:]+:kms:[^:]+:\d{12}:key\/.+$/;

/**
 * Properties for the EncryptedSecret construct.
 */
export interface EncryptedSecretProps {
  /**
   * Properties of the Secret to create. Ignored when `existingSecretObj` is set.
   *
   * @default - a Secret with default properties
   */
  readonly secretProps?: SecretProps;

  /**
   * An existing Secret to store the decrypted value in.
   *
   * @default - a new Secret is created
   */
  readonly existingSecretObj?: Secret;

  /**
   * The base64-encoded KMS ciphertext to decrypt and store in the Secret. The plaintext must be UTF-8 text.
   */
  readonly ciphertextBlob: string;

  /**
   * The ARN of the KMS key that encrypted the ciphertext. Alias ARNs are not supported, because IAM policies
   * can't grant access to a key through its alias.
   */
  readonly keyId: string;

  /**
   * The encryption context that was used to encrypt the ciphertext. KMS refuses to decrypt unless it matches
   * exactly, which stops a ciphertext from being used for a different secret or environment.
   *
   * The encryption context is not secret. It appears in the CloudFormation template and in CloudTrail.
   *
   * @default - no encryption context
   */
  readonly encryptionContext?: { [key: string]: string };

  /**
   * How long to keep the logs of the Lambda function that decrypts the ciphertext.
   *
   * @default RetentionDays.ONE_WEEK
   */
  readonly logRetentionDays?: RetentionDays;
}

/**
 * Decrypts a KMS ciphertext during deployment and stores the plaintext in a Secrets Manager Secret.
 *
 * The deployment fails if the ciphertext can't be decrypted or stored.
 */
export class EncryptedSecret extends Construct {
  /**
   * The Secret that holds the decrypted value.
   *
   * To make a resource wait for the value, depend on the EncryptedSecret and not on this Secret.
   */
  public secret: Secret;

  constructor(scope: Construct, id: string, props: EncryptedSecretProps) {
    super(scope, id);

    if (!Token.isUnresolved(props.keyId) && !KMS_KEY_ARN.test(props.keyId)) {
      throw new Error(
        `Invalid keyId: expected a KMS key ARN (arn:aws:kms:<region>:<account>:key/<id>), got '${props.keyId}'.`,
      );
    }
    if (!props.ciphertextBlob.trim()) {
      throw new Error('ciphertextBlob cannot be empty');
    }

    this.secret = props.existingSecretObj ?? new Secret(this, 'Secrets', props.secretProps);

    // Each EncryptedSecret has its own function, so that its role can't reach the keys and Secrets of others.
    const decryptFunction = new LambdaFunction(this, 'DecryptFunction', {
      description: 'Decrypts a KMS ciphertext and stores the value in Secrets Manager',
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      code: Code.fromAsset(path.join(__dirname, 'lambda')),
      handler: 'index.handler',
      memorySize: 256,
      timeout: Duration.minutes(2),
      logGroup: new LogGroup(this, 'DecryptSecretFunctionLogGroup', {
        removalPolicy: RemovalPolicy.DESTROY,
        retention: props.logRetentionDays ?? RetentionDays.ONE_WEEK,
      }),
    });

    decryptFunction.addToRolePolicy(new PolicyStatement({ actions: ['kms:Decrypt'], resources: [props.keyId] }));
    decryptFunction.addToRolePolicy(
      new PolicyStatement({ actions: ['secretsmanager:PutSecretValue'], resources: [this.secret.secretArn] }),
    );

    // Secrets Manager uses the caller's permissions on a customer managed key to encrypt the new value.
    this.secret.encryptionKey?.grant(decryptFunction, 'kms:Decrypt', 'kms:GenerateDataKey');

    new CustomResource(this, 'DecryptedValue', {
      resourceType: 'Custom::EncryptedSecret',
      serviceToken: decryptFunction.functionArn,
      // Without this, CloudFormation waits an hour if the function can't respond at all.
      serviceTimeout: Duration.minutes(5),
      properties: {
        SecretArn: this.secret.secretArn,
        KeyId: props.keyId,
        CiphertextBlob: props.ciphertextBlob,
        EncryptionContext: props.encryptionContext,
      },
    });
  }
}
