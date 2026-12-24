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
| pnpm version | Pinned in package.json | No Corepack: the root package.json sets `"packageManager": "pnpm@<exact version>"`. `pmOnFail: ignore` keeps the lockfile one document that GitHub's dependency graph can read, so pnpm doesn't switch itself to that version. CI and container images enforce the pin instead: in GitHub Actions, `pnpm/action-setup` with no `version` input reads `packageManager`; container images and other CI run `npm install --global pnpm@<exact version>`. An upgrade bumps the pin and the images in one change; `pnpm self-update <version>` rewrites the pin |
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
- pnpm on your machine no longer switches itself to the pin, so keep it at the pinned version with `pnpm self-update <version>`, run outside any repo (inside one, it rewrites the pin). Do it again after each pnpm upgrade.
- Since pnpm 11, pnpm reads its settings from `pnpm-workspace.yaml` or the global `config.yaml`, not from `.npmrc` ([Pitfalls](../SKILL.md#pitfalls)).

## Choosing an update bot

A bot monitors dependencies between manual update checks. Any bot fits if it:

1. runs on a schedule, whether or not an agent is working, and notifies me of security advisories in the repo's dependencies;
2. waits out a cooldown on new releases at least as long as `minimumReleaseAge`, so its PRs don't fail to install;
3. handles pnpm workspaces and updates the one root lockfile;
4. groups patch and minor updates into one PR, and gives each major its own;
5. never merges on its own, so I approve every upgrade, as with the update check.

The bot opens version-update PRs only when the repo has CI that runs the type-check, tests and build on every PR. Without CI, it sends security alerts only, and version updates come from the update check.

- **Dependabot**: a GitHub repo that needs nothing beyond the criteria. It's built in: alerts are a repo setting, and the config lives in `.github/dependabot.yml`.
- **Renovate**: repos on other hosts (GitLab, Bitbucket, Azure DevOps, self-hosted), and repos that need a dashboard issue holding every PR until I tick it (`dependencyDashboardApproval`), or updates to versions in files it doesn't parse on its own, such as `npm install --global pnpm@<version>` in a Dockerfile.

Neither bot reads pnpm's `minimumReleaseAge`, so set its own cooldown: Dependabot's `cooldown` (3 days by default) or Renovate's `minimumReleaseAge` (off by default). Dependabot's cooldown covers version updates only. Its security updates, the PRs it opens to fix an alert, ignore it and can propose a release younger than `minimumReleaseAge`, which then fails to install. Leave security updates off and keep the alerts: a fix that can't wait follows the hotfix rule ([Version policy](../SKILL.md#version-policy)). Dependabot alerts, and Renovate's alerts on GitHub, come from GitHub's dependency graph, which reads `pnpm-lock.yaml` only as one YAML document; `pmOnFail: ignore` in the `pnpm-workspace.yaml` snippet keeps it that way.
