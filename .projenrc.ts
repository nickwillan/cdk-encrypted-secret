import { awscdk, github, javascript, ReleasableCommits } from 'projen';

const project = new awscdk.AwsCdkConstructLibrary({
  name: 'cdk-encrypted-secret',
  description:
    'CDK Construct that creates an AWS Secret Manager Secret and sets the value from an encrypted Ciphertext.',
  author: 'Nick Willan',
  authorAddress: 'https://github.com/nickwillan',
  repositoryUrl: 'https://github.com/nickwillan/cdk-encrypted-secret.git',
  keywords: ['aws', 'cdk', 'awscdk', 'aws-cdk', 'secrets', 'secretsmanager', 'kms'],
  defaultReleaseBranch: 'main',
  majorVersion: 2,
  projenrcTs: true,

  // The minimum versions consumers must have. Keep these low: raising them forces every consumer to upgrade.
  cdkVersion: '2.279.0',
  constructsVersion: '10.5.0',
  jsiiVersion: '~6.0.0',
  // Used by the tests and .projenrc.ts. Keep it on the same major version as jsii's own compiler.
  typescriptVersion: '^6.0.3',

  packageManager: javascript.NodePackageManager.NPM,

  // Build, test, and release on Node.js 26. This does not restrict the Node.js version of consumers.
  workflowNodeVersion: '26',

  // Never push to pull request branches from CI. A build that changes files fails, and the author commits them.
  buildWorkflowOptions: {
    mutableBuild: false,
    // No manual runs: a run on `main` could write to the cache that every other branch can read.
    workflowTriggers: { pullRequest: {} },
    permissions: { contents: github.workflows.JobPermission.READ },
  },

  // The Lambda handler imports these, and the Lambda Node.js runtime provides them.
  // They are needed to compile and test only, so they must not be runtime or bundled dependencies.
  devDeps: ['@aws-sdk/client-kms', '@aws-sdk/client-secrets-manager', '@types/node@^26', 'aws-sdk-client-mock'],

  // Lint and format with Biome.
  eslint: false,
  prettier: false,
  biome: true,
  biomeOptions: {
    biomeConfig: {
      formatter: {
        indentStyle: javascript.biome_config.IndentStyle.SPACE,
        indentWidth: 2,
        lineWidth: 120,
      },
      javascript: {
        formatter: {
          quoteStyle: javascript.biome_config.QuoteStyle.SINGLE,
          trailingCommas: javascript.biome_config.JsTrailingCommas.ALL,
        },
      },
    },
  },

  jestOptions: {
    jestConfig: {
      coverageThreshold: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },

  // Fail the build when a change breaks the public API of the last published version.
  compat: true,

  // Publish to npm with OIDC trusted publishing and provenance. No long-lived npm token is stored.
  releaseToNpm: true,
  npmTrustedPublishing: true,
  npmProvenance: true,
  // This environment only accepts `main` and needs a maintainer's approval, so no other branch can publish.
  releaseEnvironment: 'npm',
  // The version of publib, which runs with permission to publish to npm. Bump by hand.
  jsiiReleaseVersion: '0.3.17',
  // Nothing from node_modules ships in the package, so dependency upgrades alone do not need a release.
  releasableCommits: ReleasableCommits.featuresAndFixes(),

  depsUpgradeOptions: {
    // Do not adopt a dependency version until it has been public for a week.
    cooldown: 7,
    workflowOptions: {
      schedule: javascript.UpgradeDependenciesSchedule.WEEKLY,
      labels: ['dependencies'],
    },
  },

  githubOptions: {
    mergify: false,
    // PROJEN_GITHUB_TOKEN is a secret of this environment, which only accepts `main`, so no other branch can read it.
    projenCredentials: github.GithubCredentials.fromPersonalAccessToken({ environment: 'dependency-upgrades' }),
    pullRequestLintOptions: {
      // GitHub blocks `pull_request_target` on public repositories by default. The PR title check needs no secrets.
      trigger: github.PullRequestLintTrigger.PULL_REQUEST,
    },
  },

  gitignore: ['cdk.out', '.cdk.staging', '.env', '.idea', '*.swp'],
});

// Pin every GitHub Action to a full commit SHA. Projen already pins checkout, upload-artifact, and
// download-artifact, and moves those pins when projen is upgraded. These three it references by tag,
// so they are pinned here and must be bumped by hand.
const pinnedActions: Record<string, string> = {
  'actions/setup-node': '8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce', // v7.2.0
  'amannn/action-semantic-pull-request': '66e72920af32222769c386d81f89656ebcb6d6d5', // v6.1.4
  'peter-evans/create-pull-request': '197560e40247a4a511e4a792e6dbcfbcabd37b03', // v8.1.4
};
for (const [action, sha] of Object.entries(pinnedActions)) {
  project.github?.actions.set(action, `${action}@${sha}`);
}

// Only publishing to npm needs approval. The GitHub release runs after it, so do not ask a second time.
project.github?.tryFindWorkflow('release')?.file?.addDeletionOverride('jobs.release_github.environment');

// Keep repository-only files out of the published package.
project.npmignore?.exclude(
  '/.compatignore',
  '/.nvmrc',
  '/.vscode/',
  '/*.code-workspace',
  '/CONTRIBUTING.md',
  '/SECURITY.md',
  '/biome.jsonc',
);

project.synth();
