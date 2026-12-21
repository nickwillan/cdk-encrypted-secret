# API Reference <a name="API Reference" id="api-reference"></a>

## Constructs <a name="Constructs" id="Constructs"></a>

### EncryptedSecret <a name="EncryptedSecret" id="cdk-encrypted-secret.EncryptedSecret"></a>

- *Implements:* constructs.IConstruct, constructs.IDependable

Decrypts a KMS ciphertext during deployment and stores the plaintext in a Secrets Manager Secret.

The deployment fails if the ciphertext can't be decrypted or stored.

#### Initializers <a name="Initializers" id="cdk-encrypted-secret.EncryptedSecret.Initializer"></a>

```typescript
import { EncryptedSecret } from 'cdk-encrypted-secret'

new EncryptedSecret(scope: Construct, id: string, props: EncryptedSecretProps)
```

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.Initializer.parameter.scope">scope</a></code> | <code>constructs.Construct</code> | *No description.* |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.Initializer.parameter.id">id</a></code> | <code>string</code> | *No description.* |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.Initializer.parameter.props">props</a></code> | <code><a href="#cdk-encrypted-secret.EncryptedSecretProps">EncryptedSecretProps</a></code> | *No description.* |

---

##### `scope`<sup>Required</sup> <a name="scope" id="cdk-encrypted-secret.EncryptedSecret.Initializer.parameter.scope"></a>

- *Type:* constructs.Construct

---

##### `id`<sup>Required</sup> <a name="id" id="cdk-encrypted-secret.EncryptedSecret.Initializer.parameter.id"></a>

- *Type:* string

---

##### `props`<sup>Required</sup> <a name="props" id="cdk-encrypted-secret.EncryptedSecret.Initializer.parameter.props"></a>

- *Type:* <a href="#cdk-encrypted-secret.EncryptedSecretProps">EncryptedSecretProps</a>

---

#### Methods <a name="Methods" id="Methods"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.toString">toString</a></code> | Returns a string representation of this construct. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.with">with</a></code> | Applies one or more mixins to this construct. |

---

##### `toString` <a name="toString" id="cdk-encrypted-secret.EncryptedSecret.toString"></a>

```typescript
public toString(): string
```

Returns a string representation of this construct.

##### `with` <a name="with" id="cdk-encrypted-secret.EncryptedSecret.with"></a>

```typescript
public with(mixins: ...IMixin[]): IConstruct
```

Applies one or more mixins to this construct.

Mixins are applied in order. The list of constructs is captured at the
start of the call, so constructs added by a mixin will not be visited.
Use multiple `with()` calls if subsequent mixins should apply to added
constructs.

###### `mixins`<sup>Required</sup> <a name="mixins" id="cdk-encrypted-secret.EncryptedSecret.with.parameter.mixins"></a>

- *Type:* ...constructs.IMixin[]

The mixins to apply.

---

#### Static Functions <a name="Static Functions" id="Static Functions"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.isConstruct">isConstruct</a></code> | Checks if `x` is a construct. |

---

##### `isConstruct` <a name="isConstruct" id="cdk-encrypted-secret.EncryptedSecret.isConstruct"></a>

```typescript
import { EncryptedSecret } from 'cdk-encrypted-secret'

EncryptedSecret.isConstruct(x: any)
```

Checks if `x` is a construct.

Use this method instead of `instanceof` to properly detect `Construct`
instances, even when the construct library is symlinked.

Explanation: in JavaScript, multiple copies of the `constructs` library on
disk are seen as independent, completely different libraries. As a
consequence, the class `Construct` in each copy of the `constructs` library
is seen as a different class, and an instance of one class will not test as
`instanceof` the other class. `npm install` will not create installations
like this, but users may manually symlink construct libraries together or
use a monorepo tool: in those cases, multiple copies of the `constructs`
library can be accidentally installed, and `instanceof` will behave
unpredictably. It is safest to avoid using `instanceof`, and using
this type-testing method instead.

###### `x`<sup>Required</sup> <a name="x" id="cdk-encrypted-secret.EncryptedSecret.isConstruct.parameter.x"></a>

- *Type:* any

Any object.

---

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.property.node">node</a></code> | <code>constructs.Node</code> | The tree node. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecret.property.secret">secret</a></code> | <code>aws-cdk-lib.aws_secretsmanager.Secret</code> | The Secret that holds the decrypted value. |

---

##### `node`<sup>Required</sup> <a name="node" id="cdk-encrypted-secret.EncryptedSecret.property.node"></a>

```typescript
public readonly node: Node;
```

- *Type:* constructs.Node

The tree node.

---

##### `secret`<sup>Required</sup> <a name="secret" id="cdk-encrypted-secret.EncryptedSecret.property.secret"></a>

```typescript
public readonly secret: Secret;
```

- *Type:* aws-cdk-lib.aws_secretsmanager.Secret

The Secret that holds the decrypted value.

To make a resource wait for the value, depend on the EncryptedSecret and not on this Secret.

---


## Structs <a name="Structs" id="Structs"></a>

### EncryptedSecretProps <a name="EncryptedSecretProps" id="cdk-encrypted-secret.EncryptedSecretProps"></a>

Properties for the EncryptedSecret construct.

#### Initializer <a name="Initializer" id="cdk-encrypted-secret.EncryptedSecretProps.Initializer"></a>

```typescript
import { EncryptedSecretProps } from 'cdk-encrypted-secret'

const encryptedSecretProps: EncryptedSecretProps = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cdk-encrypted-secret.EncryptedSecretProps.property.ciphertextBlob">ciphertextBlob</a></code> | <code>string</code> | The base64-encoded KMS ciphertext to decrypt and store in the Secret. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecretProps.property.keyId">keyId</a></code> | <code>string</code> | The ARN of the KMS key that encrypted the ciphertext. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecretProps.property.encryptionContext">encryptionContext</a></code> | <code>{[ key: string ]: string}</code> | The encryption context that was used to encrypt the ciphertext. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecretProps.property.existingSecretObj">existingSecretObj</a></code> | <code>aws-cdk-lib.aws_secretsmanager.Secret</code> | An existing Secret to store the decrypted value in. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecretProps.property.logRetentionDays">logRetentionDays</a></code> | <code>aws-cdk-lib.aws_logs.RetentionDays</code> | How long to keep the logs of the Lambda function that decrypts the ciphertext. |
| <code><a href="#cdk-encrypted-secret.EncryptedSecretProps.property.secretProps">secretProps</a></code> | <code>aws-cdk-lib.aws_secretsmanager.SecretProps</code> | Properties of the Secret to create. |

---

##### `ciphertextBlob`<sup>Required</sup> <a name="ciphertextBlob" id="cdk-encrypted-secret.EncryptedSecretProps.property.ciphertextBlob"></a>

```typescript
public readonly ciphertextBlob: string;
```

- *Type:* string

The base64-encoded KMS ciphertext to decrypt and store in the Secret.

The plaintext must be UTF-8 text.

---

##### `keyId`<sup>Required</sup> <a name="keyId" id="cdk-encrypted-secret.EncryptedSecretProps.property.keyId"></a>

```typescript
public readonly keyId: string;
```

- *Type:* string

The ARN of the KMS key that encrypted the ciphertext.

Alias ARNs are not supported, because IAM policies
can't grant access to a key through its alias.

---

##### `encryptionContext`<sup>Optional</sup> <a name="encryptionContext" id="cdk-encrypted-secret.EncryptedSecretProps.property.encryptionContext"></a>

```typescript
public readonly encryptionContext: {[ key: string ]: string};
```

- *Type:* {[ key: string ]: string}
- *Default:* no encryption context

The encryption context that was used to encrypt the ciphertext.

KMS refuses to decrypt unless it matches
exactly, which stops a ciphertext from being used for a different secret or environment.

The encryption context is not secret. It appears in the CloudFormation template and in CloudTrail.

---

##### `existingSecretObj`<sup>Optional</sup> <a name="existingSecretObj" id="cdk-encrypted-secret.EncryptedSecretProps.property.existingSecretObj"></a>

```typescript
public readonly existingSecretObj: Secret;
```

- *Type:* aws-cdk-lib.aws_secretsmanager.Secret
- *Default:* a new Secret is created

An existing Secret to store the decrypted value in.

---

##### `logRetentionDays`<sup>Optional</sup> <a name="logRetentionDays" id="cdk-encrypted-secret.EncryptedSecretProps.property.logRetentionDays"></a>

```typescript
public readonly logRetentionDays: RetentionDays;
```

- *Type:* aws-cdk-lib.aws_logs.RetentionDays
- *Default:* RetentionDays.ONE_WEEK

How long to keep the logs of the Lambda function that decrypts the ciphertext.

---

##### `secretProps`<sup>Optional</sup> <a name="secretProps" id="cdk-encrypted-secret.EncryptedSecretProps.property.secretProps"></a>

```typescript
public readonly secretProps: SecretProps;
```

- *Type:* aws-cdk-lib.aws_secretsmanager.SecretProps
- *Default:* a Secret with default properties

Properties of the Secret to create.

Ignored when `existingSecretObj` is set.

---



