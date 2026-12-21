# CDK Encrypted Secret

[![npm version](https://img.shields.io/npm/v/cdk-encrypted-secret?logo=npm)](https://www.npmjs.com/package/cdk-encrypted-secret)
[![npm downloads](https://img.shields.io/npm/dm/cdk-encrypted-secret)](https://www.npmjs.com/package/cdk-encrypted-secret)
[![release](https://github.com/nickwillan/cdk-encrypted-secret/actions/workflows/release.yml/badge.svg)](https://github.com/nickwillan/cdk-encrypted-secret/actions/workflows/release.yml)
[![Construct Hub](https://constructs.dev/badge?package=cdk-encrypted-secret)](https://constructs.dev/packages/cdk-encrypted-secret)
[![License: Apache-2.0](https://img.shields.io/npm/l/cdk-encrypted-secret)](LICENSE)

The `cdk-encrypted-secret` is a CDK (AWS Cloud Development Kit) Construct that allows users to encrypt secrets for their application and securely store it in their code repository.

### EncryptedSecret

This CDK Construct creates an AWS Secrets Manager Secret from a KMS (Key Management Service) encrypted CipherText. This construct simplifies the process of creating and managing secrets in AWS by automating the decryption and storage of secrets, during the application deployment.

Managing Secrets in AWS can be a complex task. By securely storing secrets in your repository, you can ensure that your secrets are safe and auditable. This construct is designed to be used in a CI/CD pipeline, where the secrets are decrypted and stored in AWS Secrets Manager during the deployment process. While generally, storing secrets in your repository is not recommended, by encrypting the secrets with a KMS Key, you can ensure that the secrets are safe and secure, even if your source code is compromised.

## Table of Contents

- [CDK Encrypted Secret](#cdk-encrypted-secret)
  - [EncryptedSecret](#encryptedsecret)
  - [Table of Contents](#table-of-contents)
  - [Installation](#installation)
  - [Usage](#usage)
  - [Configuration Options](#configuration-options)
    - [EncryptedSecret](#encryptedsecret-1)
  - [Prerequisite](#prerequisite)
    - [Create KMS Key for the Secret](#create-kms-key-for-the-secret)
    - [Encrypt Script via AWS CLI](#encrypt-script-via-aws-cli)
  - [Construct Details](#construct-details)
    - [Change the KMS key](#change-the-kms-key)
  - [Upgrade from version 1](#upgrade-from-version-1)
  - [FAQs](#faqs)
  - [Contributing](#contributing)

## Installation

```bash
npm install cdk-encrypted-secret
```

The package requires `aws-cdk-lib` 2.279.0 or later and `constructs` 10.5.0 or later, which your CDK app already provides.

## Usage

In your CDK application, you can create an `EncryptedSecret` using the a KMS encrypted Ciphertext, KMS Key Id (from prerequisite), and SecretProps (or an existing Secret object).:

```typescript
import { EncryptedSecret } from 'cdk-encrypted-secret';

const mySecret = new EncryptedSecret(this, 'MySecret', {
  secretProps: {
    description: 'My Secret description',
  },
  ciphertextBlob: 'AQICAHhFR8...',
  keyId: 'arn:aws:kms:us-west-2:012345678901:key/483291fd-92ad-4dde-af8b-e4203b013258',
});
```

You can then use the `mySecret.secret` directly to assign read permissions to different parts of your infrastructure.

**Important:** To make a resource wait until the value is set, depend on the `EncryptedSecret` itself:

```typescript
myOtherCDKObject.node.addDependency(mySecret);
```

Don't depend on `mySecret.secret`. That waits only for the Secret to be created. Until the ciphertext is decrypted, a new Secret holds a random value that Secrets Manager generated.

## Configuration Options

### EncryptedSecret

The `EncryptedSecret` supports the following configuration options in `EncryptedSecretProps`:

- secretProps: [SecretProps](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_secretsmanager.SecretProps.html) - The SecretProps for the Secret to be created. If `existingSecretObj` is provided, this property is ignored.
- existingSecretObj: [Secret](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_secretsmanager.Secret.html) - An existing Secret object to be used instead of creating a new Secret.
- ciphertextBlob: string - The base64-encoded ciphertext to be decrypted and stored in the Secret. The plaintext must be UTF-8 text. Base64-encode binary values before you encrypt them.
- keyId: string - The ARN of the KMS Key that encrypted the ciphertext. The key can be in a different region from the stack. Alias ARNs are not supported.
- encryptionContext: { [key: string]: string } (optional, recommended) - The [encryption context](https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html) that was used to encrypt the ciphertext.
- logRetentionDays: [aws-cdk-lib.aws_logs.RetentionDays](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_logs.RetentionDays.html) (optional) - The retention period for logs of the Lambda function. Defaults to one week (`RetentionDays.ONE_WEEK`) if not specified.

For the full API, see the [API reference](API.md).

## Prerequisite

### Create KMS Key for the Secret

In order use this CDK Construct, you must first create a KMS Key that will be used encrypt the secret value. Ensure that the KMS Key can be decrypted by the AWS Account where the Secret will be created.

### Encrypt Script via AWS CLI

To encrypt a value using the KMS key can be easily done via an AWS CLI command. First, create a file to store the secret in:

```bash
touch ~/my-secret
```

Next, open `~/my-secret` with a text editor, paste the secret value into the file, save the file and then run the below command (changing the values as needed):

```bash
aws kms encrypt \
--key-id arn:aws:kms:us-west-2:012345678901:key/483291fd-92ad-4dde-af8b-e4203b013258 \
--plaintext fileb://~/my-secret \
--encryption-context app=my-app,stage=prod,secret=database \
--query CiphertextBlob --output text
```

Pass the same encryption context to the construct:

```typescript
new EncryptedSecret(this, 'DatabaseSecret', {
  ciphertextBlob: 'AQICAHhFR8...',
  keyId: 'arn:aws:kms:us-west-2:012345678901:key/483291fd-92ad-4dde-af8b-e4203b013258',
  encryptionContext: { app: 'my-app', stage: 'prod', secret: 'database' },
});
```

KMS decrypts the value only if the context matches exactly. This stops a ciphertext from being used for a different secret or environment by mistake. The context is not secret, so don't put sensitive data in it.

Note that, since we're using the `fileb` prefix, the contents of the `my-secret` file doesn't have to be encoded into base64.

Here's an example of the `my-secret` file value for an RDS database:

```json
{
  "dbClusterIdentifier": "my-db-cluster",
  "password": "my-password",
  "dbname": "my-db",
  "engine": "postgres",
  "port": "5432",
  "host": "my-db-cluster.crz4b94wfw5n.us-west-2.rds.amazonaws.com",
  "username": "my-username"
}
```

Please be sure to delete the file after use:

```bash
rm ~/my-secret
```

## Construct Details

This construct creates a Secret, a Lambda function, and a CloudFormation custom resource that the function handles. During a deployment, the function decrypts the ciphertext and sets the value of the Secret. If that fails, the deployment fails and CloudFormation rolls back.

Each `EncryptedSecret` has its own function and role. The role can use only that KMS Key and the Secret's own encryption key, and can write to only that Secret.

### Change the KMS key

When you change `keyId`, keep the old key enabled, and keep the function's access to it, until the stack update finishes. If another resource fails during the update, CloudFormation rolls back by decrypting the old ciphertext with the old key. If that fails, the stack ends up in the `UPDATE_ROLLBACK_FAILED` state.

To recover, restore access to the old key and continue the rollback:

```bash
aws cloudformation continue-update-rollback --stack-name my-stack
```

If you can't restore access, skip the custom resource. Its type is `Custom::EncryptedSecret`, and the stack events show its logical ID:

```bash
aws cloudformation continue-update-rollback --stack-name my-stack \
--resources-to-skip MyCustomResourceLogicalId
```

CloudFormation doesn't restore the old value of a skipped resource, so check the value of the Secret afterwards. Before your next update, make sure that the ciphertext and `keyId` in your template work.

## Upgrade from version 1

- Version 2 requires `aws-cdk-lib` 2.279.0 or later and `constructs` 10.5.0 or later.
- Decryption errors now fail the deployment. Version 1 reported success, so a ciphertext that never worked can fail your first version 2 deployment.
- The Lambda function and its role are replaced. If a KMS Key policy names the old role, for example for a key in another account, update the policy to allow the new role.
- `keyId` must be a KMS key ARN. Alias ARNs are rejected.
- Values that are empty or not UTF-8 text are rejected.
- If you used `addDependency(mySecret.secret)`, change it to `addDependency(mySecret)`.

## FAQs

1.  **Why is my CloudFormation Stack failing to deploy?**

    The deployment fails if the ciphertext can't be decrypted or stored, and the stack event shows the reason. The most common one is that the Lambda function's role does not have permission to use the KMS key. Check the KMS Key Policy, especially if the key is in another account. Also check that `encryptionContext` matches the one used to encrypt the value.

2.  **What happens to the ciphertext in my Git history?**

    It stays there. Anyone who has your repository and permission to decrypt with the KMS key can read every value you ever committed, including old ones. Limit who has `kms:Decrypt` on the key, and rotate a secret at its source, not only in the repository.

3.  **How can I use the Secret created by this construct in my stack?**

    You can use the Construct's exported member `secret` to get access to the Secret Construct that was created. You can use this like you'd use any AWS Secrets Manager Secret created within your stack.

    e.g. `mySecret.secret`

4.  **Why is storing the encrypted secret in the repository better than creating a CDK Secret with a dummy-value, and setting the value manually?**

    By storing the encrypted secret in the repository, you can ensure that the secret is auditable and application deployment is repeatable. The value of the Secret will be set during the deployment process, allowing your application to work immedately after deployment. This is especially useful in a disaster recovery scenario, where you can deploy your application without needing to manually set the secret value after deployment. By using a pull-request to update the secret, the rotation of the secret can be audited and approved by the team.

5.  **Is the secret value ever logged or sent to any other AWS Service?**

    No. The secret value is only decrypted within the Lambda function, and is never logged or sent to any other AWS Service. The lambda function will execute within your AWS Account, and the decrypted value will be set directly into the Secret. This project will remain open-source, and the code can be reviewed to ensure that the secret value is not sent to any other service.

## Contributing

I :heart: contributions!

Please refer to the [Contributing Guide](CONTRIBUTING.md). To report a security problem, see the [Security Policy](SECURITY.md).
