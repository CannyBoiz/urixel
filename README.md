# skills

The `cannyboiz` plugin ships four skills for Codex, Claude Code and Antigravity (`agy`). All three use the same [skill files](plugins/cannyboiz/skills/).

- `cannyboiz-typescript-style`
- `cannyboiz-python-style`
- `cannyboiz-dependency-management`
- `cannyboiz-eval-first`

## Install

`cannyboiz-eval-first` also needs [mattpocock/skills](https://github.com/mattpocock/skills), since it takes over from his `/implement` and `tdd` at model seams. The [WSL setup guide](https://github.com/CannyBoiz/raphazar#agent-skills) covers installing it and the other open-source skills used alongside these.

### Codex

Open this checkout in Codex and trust the project. The [repo marketplace](.agents/plugins/marketplace.json) lists `cannyboiz@cannyboiz`, and the [project config](.codex/config.toml) [enables it for this repo](https://developers.openai.com/plugins/build/plugins#enable-or-disable-a-plugin-for-a-repo). Open `/plugins` to refresh the marketplace, then start a new session and check `/skills` for the four skills. Try `$cannyboiz:cannyboiz-python-style`.

For **this repo only**, that's all you need. To use the plugin **in every repo**, run these commands from the root of this checkout. Keep the checkout in place so Codex can refresh it.

```sh
codex plugin marketplace add .
codex plugin add cannyboiz@cannyboiz
```

### Claude Code

```sh
claude plugin install cannyboiz --marketplace git@github.com:CannyBoiz/skills.git
```

This installs at user scope, so every skill loads in every repo on the machine. The repo is private, so the SSH URL needs a GitHub key with access to it.

### Antigravity (`agy`)

```sh
agy plugin install https://github.com/CannyBoiz/skills
```

This installs at user scope (`~/.gemini/config/plugins/cannyboiz`), so every skill loads in every repo on the machine. The repo is private, so git needs HTTPS access to GitHub (for example via `gh auth setup-git`).

## Update

### Codex

Run `git pull --ff-only` in this checkout, then open `/plugins` here and start a new session. For a user install, rerun `codex plugin add cannyboiz@cannyboiz` after pulling.

### Claude Code

```sh
claude plugin marketplace update cannyboiz
claude plugin update cannyboiz@cannyboiz
```

Restart Claude Code to apply.

### Antigravity (`agy`)

```sh
agy plugin install https://github.com/CannyBoiz/skills
```

Re-running `install` replaces the existing installation. Run `/skills reload` or start a new session to pick up changes.

## Releases

Bump `version` together in `plugins/cannyboiz/.codex-plugin/plugin.json`, the plugin entry in `.claude-plugin/marketplace.json` and `.antigravity-plugin/plugin.json`. Claude Code updates an installed plugin only when that version changes.

Then publish a GitHub release tagged `v<version>` on `main`, with each skill's version in its notes.

## Examples

`examples/python-sources-api` is the project the [Python example](plugins/cannyboiz/skills/cannyboiz-python-style/references/example.md) is copied from. After changing it, run its gates, then `python3 scripts/build-python-example.py` to copy it into the skill.
