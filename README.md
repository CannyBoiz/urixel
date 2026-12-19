# Urixel

The `urixel` plugin ships four skills for Codex, Claude Code and Antigravity (`agy`). All three use the same [skill files](plugins/urixel/skills/).

- `cannyboiz-typescript-style`
- `cannyboiz-python-style`
- `cannyboiz-dependency-management`
- `cannyboiz-eval-first`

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
claude plugin install urixel --marketplace git@github.com:CannyBoiz/urixel.git
```

This installs at user scope, so every skill loads in every repo on the machine. The repo is private, so the SSH URL needs a GitHub key with access to it.

To use a local checkout, run `claude plugin install urixel --marketplace "$PWD"` from its root and keep it in place.

### Antigravity (`agy`)

```sh
agy plugin install https://github.com/CannyBoiz/urixel
```

This installs at user scope (`~/.gemini/config/plugins/urixel`), so every skill loads in every repo on the machine. The repo is private, so git needs HTTPS access to GitHub (for example via `gh auth setup-git`).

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

Bump `version` together in `plugins/urixel/.codex-plugin/plugin.json`, the plugin entry in `.claude-plugin/marketplace.json` and `.antigravity-plugin/plugin.json`. Claude Code updates an installed plugin only when that version changes.

Then publish a GitHub release tagged `v<version>` on `main`, with each skill's version in its notes.

## Examples

`examples/python-sources-api` is the project the [Python example](plugins/urixel/skills/cannyboiz-python-style/references/example.md) is copied from. After changing it, run its gates, then `python3 scripts/build-python-example.py` to copy it into the skill.
