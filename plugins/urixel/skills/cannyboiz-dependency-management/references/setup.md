# pnpm workspace and bot setup

## Setting up a project

1. For a new project, scope the `AGENTS.md` opt-in to dependency work.

   ```md
   ## Dependencies

   Use `cannyboiz-dependency-management` for pnpm dependency work and requested update checks.
   ```

2. Follow [R0](../SKILL.md#r0--justify-a-new-dependency) for new packages. Look up every version, including pnpm and Node.js, under the [version policy](../SKILL.md#version-policy). Version numbers remembered from training are stale.
3. Apply the defaults below.
4. Install Matt Pocock's skills, if they're missing (`claude plugin install mattpocock-skills@claude-plugins-official`). Then ask me to run `/mattpocock-skills:setup-matt-pocock-skills`, which only I can invoke: it writes the `## Agent skills` section of `AGENTS.md`, naming the issue tracker and triage labels that the update check's tickets use.
5. Set up an update bot that meets the criteria in "Choosing an update bot".

## Defaults

| Concern | Default | Notes |
|---|---|---|
| pnpm version | Pinned in package.json | No Corepack: the root package.json sets `"packageManager": "pnpm@<exact version>"`, and Vite+ runs that version on my machine. `pmOnFail: ignore` keeps the lockfile one document that GitHub's dependency graph can read, so pnpm doesn't switch itself to that version. CI and container images enforce the pin instead: in GitHub Actions, `pnpm/action-setup` with no `version` input reads `packageManager`; container images and other CI run `npm install --global pnpm@<exact version>`. An upgrade changes the pin and the images together. Edit the `packageManager` field directly: `pnpm self-update` also installs a second pnpm outside Vite+, and `vp env pin` writes `devEngines.packageManager` in a repo with no pin yet |
| Node.js version | The LTS major in a root `.node-version`, such as `26` | Vite+ reads it on my machine, and `actions/setup-node` reads it with `node-version-file: .node-version`. Dockerfiles repeat the major in their base image (`node:26-bookworm-slim`). Write the file directly: `vp env pin` resolves `26` to an exact version, and in a repo with no Node pin it writes `devEngines.runtime`, which makes pnpm add Node to the lockfile |
| Supply chain | pnpm's supply-chain defaults, written out | The `pnpm-workspace.yaml` snippet below |
| Update bot | Flexible, meeting the criteria below | Version-update PRs only in a repo with CI |

### pnpm-workspace.yaml

```yaml
packages:
  - apps/*
  - packages/*

# pnpm's supply-chain defaults, written out so a change of default can't loosen them.
minimumReleaseAge: 1440
minimumReleaseAgeStrict: true
blockExoticSubdeps: true
strictDepBuilds: true

# One-document lockfile, so GitHub's dependency graph reads it; CI and images enforce the pnpm pin.
pmOnFail: ignore

allowBuilds:
  esbuild: true
```

- Writing `minimumReleaseAge` out isn't a no-op. pnpm's built-in default is lenient: when no version in range is old enough, it installs a too-young one and adds it to `minimumReleaseAgeExclude` itself. Set explicitly, the gate is strict and the install fails instead; `minimumReleaseAgeStrict` keeps it strict if that rule changes.
- `allowBuilds` lists only the dependencies whose build scripts you've reviewed. With `strictDepBuilds`, an unlisted build script fails the install.
- `blockExoticSubdeps` keeps git and tarball URLs out of transitive dependencies.
- In an existing two-document lockfile, pnpm keeps its version record even after `pmOnFail: ignore` is set, and answers "Already up to date", even with `--fix-lockfile`. Delete the lockfile's first YAML document by hand, then check that `pnpm install --frozen-lockfile` passes and a normal install doesn't add the record back. Don't regenerate the lockfile instead: that changes resolved versions.
- Vite+ runs the pinned pnpm even with `pmOnFail: ignore`. Without Vite+, pnpm doesn't switch itself to the pin, so check that `pnpm --version` matches `packageManager` before changing the lockfile.
- Since pnpm 11, pnpm reads its settings from `pnpm-workspace.yaml` or the global `config.yaml`, not from `.npmrc` ([Pitfalls](../SKILL.md#pitfalls)).

## Choosing an update bot

A bot finds updates and advisories, so an agent runs the [update check](../SKILL.md#checking-for-updates) only when I ask or the repo's instructions require it. Any bot fits if it:

1. runs on a schedule, whether or not an agent is working, and notifies me of security advisories in the repo's dependencies;
2. waits out a cooldown on new releases at least as long as `minimumReleaseAge`, so its PRs don't fail to install;
3. handles pnpm workspaces and updates the one root lockfile;
4. groups patch and minor updates into one PR, and gives each major its own;
5. never merges on its own, so I approve every upgrade, as with the update check.

The bot opens version-update PRs only when the repo has CI that runs the type-check, tests and build on every PR. Without CI, it sends security alerts only, and version updates wait for the next update check.

- **Dependabot**: a GitHub repo that needs nothing beyond the criteria. It's built in: alerts are a repo setting, and the config lives in `.github/dependabot.yml`. It [doesn't update `packageManager`](https://github.com/dependabot/dependabot-core/issues/4830), and its docs don't list `.node-version`, so both wait for an update check.
- **Renovate**: repos on other hosts (GitLab, Bitbucket, Azure DevOps, self-hosted), and repos that need a dashboard issue holding every PR until I tick it (`dependencyDashboardApproval`), updates to `.node-version`, rules for one workspace package (`packageRules` with `matchFileNames`), or updates to versions in files it doesn't parse on its own, such as `npm install --global pnpm@<version>` in a Dockerfile.

When a platform picks one workspace package's versions, as an Expo SDK does, list its dependencies by name under Dependabot's `ignore`. `exclude-paths` drops that package from the root lockfile, and the frozen install then fails.

`ignore` matches a name across the whole job, so ignoring a dependency that other packages share, such as React or TypeScript, stops its version PRs for all of them. Security alerts still cover it. With Dependabot, ignore the shared ones too, or its PRs move the platform's pins. List them under a comment saying they need an update check at each platform upgrade, and name them in the reply. If those packages need PRs in between, choose Renovate and disable updates for the platform's package by path.

Neither bot reads pnpm's `minimumReleaseAge`, so set its own cooldown: Dependabot's `cooldown` (3 days by default) or Renovate's `minimumReleaseAge` (off by default). Dependabot's cooldown covers version updates only. Its security updates, the PRs it opens to fix an alert, ignore it and can propose a release younger than `minimumReleaseAge`, which then fails to install. Leave security updates off and keep the alerts: a fix that can't wait follows the hotfix rule ([Version policy](../SKILL.md#version-policy)). Dependabot alerts, and Renovate's alerts on GitHub, come from GitHub's dependency graph, which reads `pnpm-lock.yaml` only as one YAML document; `pmOnFail: ignore` in the `pnpm-workspace.yaml` snippet keeps it that way.
