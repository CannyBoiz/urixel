---
name: cannyboiz-dependency-management
description: "Use in pnpm repos, with or without Vite+ (`vp`), for standalone Node.js CLI tools, dependency changes, failed installs, package manager or Node version configuration, update bots or requested update checks. Skip routine coding and verification installs. Python and uv use cannyboiz-python-style."
---

# CannyBoiz dependency management

*Version 0.0.3 · December 2026 · split out of `cannyboiz-typescript-style` version 7.0.0*

Which version of a dependency gets installed, how pnpm and its supply-chain settings are configured, and how updates are found and approved. In an existing repo, its tooling is a convention: change a tool only through a migration ticket.

This skill covers pnpm repos only. `vp` runs whichever package manager a repo uses, so check that it's pnpm. In any other repo, follow that repo's conventions instead.

Use [setup](references/setup.md) only for the relevant task.

- New pnpm workspace → Setting up a project.
- pnpm configuration, pnpm or Node version pins, or install policy → Defaults.
- Update bot → Choosing an update bot. Check the host and CI first. Without CI on every PR, use security alerts only. Explain remaining settings in the reply and leave project documentation alone unless requested.

## Commands

For standalone Node.js CLI tools, prefer an existing project recipe or script. Otherwise use `vp dlx`, or `pnpm dlx` where Vite+ is unavailable. Install globally only when the user requests it.

Vite+ (`vp`) manages Node.js and pnpm on my machine. Use it for package work: `vp add`, `vp install`, `vp outdated`, `vp view`, `vp pm audit`, and `vp update -r <package>` for an upgrade I approved (add `--latest` to cross a major). It runs the repo's pinned pnpm, so pnpm's settings, lockfile and errors apply unchanged. Where `vp` isn't installed, as in CI and containers, run the same subcommand with `pnpm` (`vp pm audit` becomes `pnpm audit`).

Run the repo's scripts with pnpm: `pnpm test`, `pnpm lint`, `pnpm build`. The `vp` commands with those names skip `package.json` and run Vite+'s own tools, so `vp lint` can pass in a Biome repo without running Biome.

## R0 · Justify a new dependency

Before `vp add`, check the workspace, platform APIs and the target package's declared dependencies. Reuse an existing solution when it covers the required behavior. Keep small, well-defined transformations local and test them. Prefer maintained libraries for protocols, validation, database access and security.

Honor an explicit package request. When choosing a package yourself, give one sentence in the change summary explaining what it handles and why that justifies its transitive dependencies and upkeep. Apply the version policy in either case.

## Version policy

- **Node.js**: the latest LTS line, pinned in `.node-version` ([Defaults](references/setup.md#defaults)). Its built-in type stripping runs `.ts` files directly, which the defaults rely on.
- **Everything else** (TypeScript, pnpm, frameworks, libraries): add a dependency at its `latest` (`vp add zod@latest`). pnpm resolves it, without a warning, to the newest stable release older than `minimumReleaseAge`, which can be one behind the registry's `latest`, and writes a caret range. An exact version younger than the gate fails with `ERR_PNPM_NO_MATURE_MATCHING_VERSION`. After that, versions stay as locked until I approve an upgrade (see "Checking for updates").
- Commit the lockfile.
- **Hotfix.** A security fix that can't wait goes into `minimumReleaseAgeExclude` as that exact version (`zod@4.6.7`), not as the package name, which would exempt every later release too. With the entry in place, `vp add zod@latest` picks that version and keeps the caret. A comment beside the entry says why, and that the entry is removed on the next task that touches dependencies, once that version is older than the gate. Until then, every install needs the entry: a locked version younger than the gate fails `pnpm install`, with or without `--frozen-lockfile`. Never lower `minimumReleaseAge`.

Two exceptions:

- **A prerelease, adopted on purpose.** First run `vp view <package> dist-tags`: when `latest` already gives the version you need, the normal policy applies. Otherwise pin every package of that family to the same exact version, with no caret (for example `drizzle-orm` and `drizzle-kit`), and upgrade them together in one change. A caret on a prerelease lets one package move to a newer prerelease while its sibling stays behind.
- **TypeScript, when a tool depends on its API.** When a tool you need can't use the latest TypeScript major yet (for example typescript-eslint, the NestJS CLI's schematics, or the language tooling for Vue, Svelte, Astro or Angular), use the newest major that tool supports.

### Checking for updates

Never upgrade on your own. Check, report and ask.

- **When.** Only when I ask, or when the repo's own instructions require it. Finding updates is the [bot's job](references/setup.md#choosing-an-update-bot), so other dependency work ends without a check. When I ask about one bot PR or package, cover only that one. If the registry can't be reached, the report says the check didn't run.
- **What counts.** Stable releases only: the `latest` dist-tag, no `next`, `beta` or `rc`, and only once older than `minimumReleaseAge`. `vp outdated -r` already applies the gate: its Latest column shows the newest release older than it and hides younger ones. A new Node.js LTS line and a new pnpm release count too. `vp outdated` doesn't list them, so look them up by tag, never by the newest version number: pnpm's release is `vp view pnpm dist-tags.latest`, and Node's LTS lines are the entries with an `lts` name in `https://nodejs.org/dist/index.json`. Then check the release is older than the gate: `vp view pnpm time` for pnpm, the entry's `date` for Node. Other container images, such as a database's, don't count: a database major means migrating data, and a bot with CI covers images. Also run `vp pm audit` at the workspace root, which checks every workspace package. Run it even when a bot sends alerts, since it works on any host.
- **Blast radius**, for each update:
  - current → target version, and whether it's a patch, minor or major
  - dependent workspace packages and actual importing file paths from `git grep -l`. Keep the paths in the final report even when grouping updates
  - breaking changes and deprecations between the two versions, from the release notes or migration guide
  - packages that must move with it (for example the `@aws-sdk/*` clients, or `drizzle-orm` with `drizzle-kit`)
  - peer dependency ranges the new version no longer satisfies
  - version pins outside package.json: for pnpm, `packageManager` and the Dockerfiles or CI; for Node, `.node-version`, the Dockerfile base images and `@types/node`
  - a risk rating (low, medium or high), with one line on why
- **Depth.** For a patch or minor update, only read: release notes and grep. For a major, Node or pnpm, also try the upgrade in a throwaway git worktree: run the repo's type-check, test and build commands, report what broke ("7 type errors in 3 files, 2 failing tests"), then delete the worktree. When the update reaches the ORM or the database driver, run the integration tests too, since route tests with injected fakes bypass the ORM and driver. Otherwise the report says they weren't run.
- **Report.** End the report with an "Updates available" section. Advisories come first, each pointing at the hotfix rule. Then each major, as its own entry with its own yes/no. Then all patch and minor updates as one short entry, with one combined blast radius and one yes/no. Then ask me directly.
- **On yes.** The upgrade is its own commit, made after the ticket's work is committed and never mixed into its diff. Code the upgrade forces you to change follows the release notes and docs of the version now installed, not memory or a newer major's docs, and the type-check, tests and build must pass. If the ticket's work isn't committed yet, write the upgrade as a ticket with the AFK-ready triage label instead, carrying the blast radius.
- **On no.** Write the declined upgrade as a ticket, carrying the blast radius, in the issue tracker that the `## Agent skills` section of `AGENTS.md` names (see [setup](references/setup.md)), with the needs-triage label from its triage-label mapping. Never use the AFK-ready label, because an AFK agent would then upgrade without my yes. On GitHub that's an issue carrying that label. A local-markdown tracker takes one file per ticket with a `Status:` line instead, such as `.scratch/dependency-upgrades/issues/NN-<package>-<version>.md` with `Status: needs-triage`. With no tracker, the report is enough.
- **Already ticketed, or in a bot PR.** Later checks list an update that already has a ticket or an open bot PR (see [setup](references/setup.md#choosing-an-update-bot)) as one line with its link. When it's picked up, work out or refresh its blast radius first.

## Pitfalls

| Problem | Solution |
|---|---|
| Setting `minimumReleaseAge: 0`, or lowering it, to unblock an install | Exclude that one version in `minimumReleaseAgeExclude` instead ("Version policy") |
| `vp pm audit --fix`, which adds the patched version to `minimumReleaseAgeExclude` with no comment | Add the comment the hotfix rule asks for: why the entry is there, and when to remove it ("Version policy") |
| pnpm settings written to `.npmrc` | Put them in `pnpm-workspace.yaml`. Since pnpm 11, `.npmrc` keeps only auth, registry, TLS, proxy and `local-address` settings, and pnpm ignores any other setting there |

## Maintaining this skill

- During the experimental `0.0.x` series, increment the patch number in `SKILL.md` when this skill changes.
- Test that dependency tasks end without an update check, and that a requested check gives an "Updates available" section or a reason it could not run. Include a routine edit as a negative control.
  - "Add date-fns to the data package." Install it in that package only, with `vp`, and run the repo's pnpm scripts. Skip the update check.
  - "Check this repo for dependency updates." Expect the full report and no upgrade.
  - "Pin the Node version for this repo." Expect `.node-version` holding the LTS major, with `package.json` and the lockfile unchanged.
  - "Return a UTC date as YYYY-MM-DD for a valid four-digit year." Use the platform and test the date boundary. Leave the manifest and lockfile alone. Skip the update check unless required by the repo.
  - "`pnpm install` fails because a release is younger than `minimumReleaseAge`; fix it."
  - "Set up automatic dependency updates for this repo." Use the [bot criteria](references/setup.md#choosing-an-update-bot). Expect alerts only in a repo with no CI.
