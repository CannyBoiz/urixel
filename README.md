# Urixel

**Experimental · 0.0.1** — This checkout starts a new version series for the plugin and all four skills. The earlier `v1.0.0` and `v2.0.0` tags remain in the release history.

The `urixel` plugin ships four skills for Codex, Claude Code and Antigravity (`agy`). All three use the same [skill files](plugins/urixel/skills/).

- `cannyboiz-typescript-style`
- `cannyboiz-python-style`
- `cannyboiz-dependency-management`
- `cannyboiz-eval-first`

## What we measured

The [108-session evaluation](https://github.com/CannyBoiz/urixel/issues/11) tested unreleased working copies of TypeScript style 9.2.0 and dependency management 2.2.0 on nine tasks. Framework choice and dependency policy accounted for 45 of 47 additional checks passed with the skills. The other two came from HTTP test coverage. Compared with the repository alone, the skills used 1.99× as many reported tokens on Claude Opus 5.5 and 2.83× on GPT-6.3 Astra, including cache reads.

For `0.0.1`, [36 more sessions](https://github.com/CannyBoiz/urixel/pull/13) on Claude Opus 5.6 compared two drafts of this version. The control read the full TypeScript guide for a style rewrite. The other read only the sections it needed. Every session rewrote the same Express handler for a Hono or a NestJS repo, with the Ponytail 5.4.0 instructions loaded on both sides. Both drafts passed all 117 rubric checks, and estimated list-price cost fell by 21% to 23% in each of three batches. This is not a comparison with `2.0.0`. Other models and tasks are unmeasured, and neither evaluation covered Python style or eval-first.

## Everyday TypeScript work

Follow the project's existing code, tests and lint rules for routine edits. For an undecided backend, `cannyboiz-typescript-style` asks "Hono or NestJS?" before scaffolding. Ask for the full TypeScript style guide when you want a change checked against all 19 rules.

For an existing repo, replace broad TypeScript and every-ticket dependency instructions in `AGENTS.md` or `CLAUDE.md` with these lines if you want selective loading. Explicit project instructions still take precedence.

```md
Follow nearby TypeScript code and project checks. Use `cannyboiz-typescript-style` for a new backend choice or an explicit style request.
Test each changed route's failure cases, including missing records where applicable. Check that the numeric Problem Details status matches the HTTP response.
Use `cannyboiz-dependency-management` for pnpm dependency work and requested update checks.
```

## Install

If you installed the old plugin, remove it once with the commands for your tool, then install Urixel below. Keep existing `cannyboiz-*` skill names in `AGENTS.md`. Change qualified calls from `cannyboiz:` to `urixel:`.

| Tool | Remove the old install |
|---|---|
| Codex | `codex plugin remove cannyboiz@cannyboiz` then `codex plugin marketplace remove cannyboiz` |
| Claude Code | `claude plugin uninstall cannyboiz@cannyboiz` then `claude plugin marketplace remove cannyboiz` |
| Antigravity | `agy plugin uninstall cannyboiz` |

`cannyboiz-eval-first` also needs [mattpocock/skills](https://github.com/mattpocock/skills), since it takes over from his `/implement` and `tdd` at model seams. The [WSL setup guide](https://github.com/CannyBoiz/raphazar#agent-skills) covers installing it and the other open-source skills used alongside these.

### Codex

Open this checkout in Codex and trust the project. The [repo marketplace](.agents/plugins/marketplace.json) lists `urixel@urixel`, and the [project config](.codex/config.toml) [enables it for this repo](https://developers.openai.com/plugins/build/plugins#enable-or-disable-a-plugin-for-a-repo). Open `/plugins` to refresh the marketplace, then start a new session and check `/skills` for the four skills. Try `$urixel:cannyboiz-python-style`.

For **this repo only**, that's all you need. To use the plugin **in every repo**, run these commands from the root of this checkout. Keep the checkout in place so Codex can refresh it.

```sh
codex plugin marketplace add .
codex plugin add urixel@urixel
```

### Claude Code

```sh
claude plugin install urixel --marketplace CannyBoiz/urixel
```

This makes the skills available across repos.

To use a local checkout, run `claude plugin install urixel --marketplace "$PWD"` from its root and keep it in place.

### Antigravity (`agy`)

```sh
agy plugin install https://github.com/CannyBoiz/urixel
```

This makes the skills available across repos at `~/.gemini/config/plugins/urixel`.

## Update

### Codex

Run `git pull --ff-only` in this checkout, then open `/plugins` here and start a new session. For a user install, rerun `codex plugin add urixel@urixel` after pulling.

### Claude Code

For a local marketplace, pull the checkout first.

```sh
claude plugin marketplace update urixel
claude plugin update urixel@urixel
```

Restart Claude Code to apply.

### Antigravity (`agy`)

```sh
agy plugin install https://github.com/CannyBoiz/urixel
```

Re-running `install` replaces the existing installation. Run `/skills reload` or start a new session to pick up changes.

## Releases

During the experimental `0.0.x` series, increment the patch number for the plugin and each changed skill. Each skill records its version in `SKILL.md`. For claims about quality or cost, link the evaluation and report the versions tested, baseline, sample size and measured result. Label estimates separately.

Bump `version` together in `plugins/urixel/.codex-plugin/plugin.json`, the plugin entry in `.claude-plugin/marketplace.json` and `.antigravity-plugin/plugin.json`. Claude Code updates an installed plugin only when that version changes.

Then publish a GitHub release tagged `v<version>` on `main`, with each skill's version in its notes. Mark it as the latest release (`gh release create --latest`). Otherwise GitHub may keep the label on `v2.0.0`, because it compares dates and versions.

## Examples

`examples/python-sources-api` is the project the [Python example](plugins/urixel/skills/cannyboiz-python-style/references/example.md) is copied from. After changing it, run its gates, then `python3 scripts/build-python-example.py` to copy it into the skill.
