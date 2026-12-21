# Security policy

## Supported versions

Security fixes are released for the latest `2.x` version on npm.

## Report a vulnerability

Don't open a public issue for a security problem.

Report it privately through GitHub:
[Report a vulnerability](https://github.com/nickwillan/cdk-encrypted-secret/security/advisories/new).

Include the affected version, what an attacker could do, and the steps to reproduce the problem.

## Verify a release

Each release is published to npm from this repository's `release` GitHub Actions workflow with
[npm provenance](https://docs.npmjs.com/generating-provenance-statements). To check that the installed
packages match their signed provenance, run:

```bash
npm audit signatures
```
