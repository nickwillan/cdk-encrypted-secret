# Contributing

I :heart: contributors! Bug reports, fixes, and features are all welcome.

To report a security problem, follow the [security policy](SECURITY.md) instead of opening an issue.

## Set up

You need Node.js 26 and npm.

```bash
git clone https://github.com/nickwillan/cdk-encrypted-secret.git
cd cdk-encrypted-secret
npm ci
```

## Project configuration

This project is managed by [projen](https://projen.io). Files such as `package.json`, `tsconfig.json`,
`biome.jsonc`, and most of `.github/workflows` are generated. Don't edit them by hand.

To change the project configuration, edit `.projenrc.ts` and then run:

```bash
npx projen
```

## Build and test

| Command              | What it does                                                                         |
| -------------------- | ------------------------------------------------------------------------------------ |
| `npx projen build`   | Compiles with jsii, checks API compatibility, regenerates `API.md`, tests, and lints |
| `npx projen test`    | Runs the Jest tests, then lints and formats with Biome                               |
| `npx projen biome`   | Lints and formats only                                                               |
| `npx projen compat`  | Checks the public API against the latest version on npm                              |

Tests must keep coverage at 100%. The build fails below that.

## Open a pull request

1. Create a branch and make your change, with tests.
2. Run `npx projen build` and commit any files it regenerates, such as `API.md`.
   CI fails if they're out of date, and doesn't commit them for you.
3. Use [Conventional Commits](https://www.conventionalcommits.org) for the pull request title and for every commit.
   Pull requests are merged by rebasing, so your commits land on `main` as they are and decide the release:

   | Prefix       | Result                      |
   | ------------ | --------------------------- |
   | `fix:`       | Patch release               |
   | `feat:`      | Minor release               |
   | `chore:`     | No release                  |

## Releases

Merging a `fix:` or `feat:` pull request to `main` publishes a new version to npm and creates a GitHub release.
The publish step waits until a maintainer approves it in the `npm` environment, on the workflow run's page.

For pull requests from forks, CI also waits for a maintainer's approval.
