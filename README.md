# Urixel

**Experimental · 0.0.11.** This version covers the plugin and all four skills.

Urixel ships four agent skills for Codex, Claude Code and Antigravity (`agy`): server-side TypeScript, server-side Python, pnpm dependency management and eval-first ML and LLM work. All three tools read the same [skill files](plugins/urixel/skills/). Shared terms live in [GLOSSARY.md](GLOSSARY.md) and design decisions in [docs/adr/](docs/adr/).

## Why this exists

While I was exploring and teaching myself TypeScript, I realized that TypeScript and Python give a developer way more flexibility than Java or C#. I don't despise that flexibility, but I have to lock onto one way of working that I'm comfortable with, while not becoming the "black sheep" from the mainstream's perspective. So the backend skills keep the habits I rely on (explicit boundaries, explicit dependencies and stable contracts), and the code still reads like ordinary TypeScript or Python.

Also, since agentic coding became a thing, I want control over what the agent writes, just like when I wrote it myself years ago. If I leave it alone, the agent explores and guesses the pattern and structure on every task. The problem I see nowadays is that most juniors just let an agent spawn the code for them and merge it with an "LGTM" because it just works, even though the implementation has become a black box. So I wrote my conventions down as skills, and every repo starts from a structure I can review.

## The four skills

- [`cannyboiz-typescript-style`](plugins/urixel/skills/cannyboiz-typescript-style/SKILL.md): Server-side TypeScript on Hono (operation functions and Outcomes), NestJS (the Nest default with `ProblemException`) or Elysia 2 (operation functions and returned `HTTPError` classes), all with Zod contracts, RFC 9457 Problem Details, database invariants, edge security and HTTP-boundary tests. Hono and Elysia test on real PostgreSQL, and NestJS tests with strict injected fakes first. Elysia 2 is a release candidate, so its path applies only when a repo already uses it or you ask for it. That path relies on the official [`elysiajs`](https://github.com/elysiajs/skills/tree/main/elysia) skill for API details. For a new backend with no framework chosen, it asks "Hono or NestJS?" before scaffolding. It loads only the references the task needs, and defers standalone Fastify details to Matteo Collina's optional [`fastify-best-practices`](https://github.com/mcollina/skills/tree/main/skills/fastify) skill ([ADR 0002](docs/adr/0002-nestjs-path.md), [ADR 0006](docs/adr/0006-fastify-guidance.md), [ADR 0007](docs/adr/0007-elysia-path.md), [ADR 0008](docs/adr/0008-operation-functions-on-hono.md)).
- [`cannyboiz-python-style`](plugins/urixel/skills/cannyboiz-python-style/SKILL.md): The same conventions in FastAPI, following the Python purist where TypeScript rules conflict ([ADR 0004](docs/adr/0004-python-follows-the-python-purist.md)): Pydantic contracts with no casts, `ProblemError` mapped to Problem Details, `Depends` wiring, SQLAlchemy 2 with PostgreSQL invariants, `uv` tooling defaults and `TestClient` with strict `create_autospec` fakes. ML and AI services, training scripts, notebooks and data pipelines are out of scope; an ordinary backend that calls a model uses `cannyboiz-eval-first` at that model seam.
- [`cannyboiz-dependency-management`](plugins/urixel/skills/cannyboiz-dependency-management/SKILL.md): Dependency policy for pnpm repos. Package commands run through Vite+ (`vp`), falling back to `pnpm` where `vp` is not installed. The skill justifies new packages, installs at `latest` behind `minimumReleaseAge` in `pnpm-workspace.yaml`, pins pnpm in `packageManager` and the Node LTS major in `.node-version`, picks an update bot and runs blast-radius update checks only on request or when a repo requires them. Python and `uv` repos use `cannyboiz-python-style`.
- [`cannyboiz-eval-first`](plugins/urixel/skills/cannyboiz-eval-first/SKILL.md) covers trained models and LLM features. Justify the model, write an eval spec and freeze dev and held-out cases before writing model or prompt code. Compare simpler baselines first. Ship the candidate only when it meets the bar and budgets, its gain over the best baseline within budget meets the margin, and the paired gain interval against every such baseline lies above zero. Otherwise ship the simplest qualifying baseline or iterate. Gate regressions in CI. This skill needs [mattpocock/skills](https://github.com/mattpocock/skills), since it takes over from `/implement`, `/implement-spec` and `tdd` at model seams ([ADR 0003](docs/adr/0003-eval-first-routing-through-opt-in.md)).

## Install

If you use `cannyboiz-eval-first`, install [mattpocock/skills](https://github.com/mattpocock/skills) as well. The [WSL setup guide](https://github.com/CannyBoiz/raphazar#agent-skills) covers installing it and the other open-source skills used alongside Urixel.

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

## Opt-in and everyday use

Installing Urixel makes the four skills available on your machine, and a session can load one when a task matches its description. A repo opts in through its `AGENTS.md` or `CLAUDE.md` so sessions there apply the right skill reliably. Explicit project instructions always take precedence.

Routine TypeScript edits follow the project's existing code, tests and lint rules, unless `AGENTS.md` or `CLAUDE.md` says the repo's TypeScript follows `cannyboiz-typescript-style`. Then every TypeScript change gets the full guide. When a new backend has no framework yet, `cannyboiz-typescript-style` asks "Hono or NestJS?" before scaffolding. Ask for the full TypeScript style guide when you want a change checked against all 19 rules.

For an existing TypeScript repo, add these lines to `AGENTS.md` or `CLAUDE.md` so the guidance loads only when a task needs it. If the file already applies the full style to every change, or checks for updates on every ticket, remove those instructions first:

```md
Follow nearby TypeScript code and project checks. Use `cannyboiz-typescript-style` for a new backend choice or an explicit style request.
Test each changed route's failure cases, including missing records where applicable. Check that the numeric Problem Details status matches the HTTP response.
Use `cannyboiz-dependency-management` for standalone Node.js CLI tools in pnpm repos, dependency work and requested update checks.
```

Name `cannyboiz-python-style` in `AGENTS.md` or `CLAUDE.md` for a non-ML FastAPI repo. In a repo with model seams, add the [`## Evals` opt-in](plugins/urixel/skills/cannyboiz-eval-first/SKILL.md#agentsmd-opt-in) so `/to-spec` and `/to-tickets` carry each model seam's eval spec, and `/implement` and `/implement-spec` use `cannyboiz-eval-first` there instead of `tdd` ([ADR 0003](docs/adr/0003-eval-first-routing-through-opt-in.md)).

## What we measured

Scores are rubric checks passed. Each table has its own tasks and rules, so compare within a table only. None of these runs tested the opt-in lines above, and Python style is unmeasured.

### TypeScript style and dependency management

The [108-session evaluation](https://github.com/CannyBoiz/urixel/issues/11) gave each model nine tasks, three times with the skills and three times with the repository alone. It tested unreleased working copies of TypeScript style 9.2.0 and dependency management 2.2.0, numbered before versions restarted at `0.0.1`.

| Repository alone → with the skills | Claude Opus 5.5 | GPT-6.3 Astra |
|---|---:|---:|
| Implementation | 115 → 117 of 117 | 117 → 117 of 117 |
| Framework choice | 3 → 9 of 9 | 3 → 9 of 9 |
| Dependency policy | 15 → 33 of 33 | 15 → 30 of 33 |
| **Total** | **133 → 159 of 159** | **135 → 156 of 159** |
| Reported tokens, including cache reads | 1.99× | 2.83× |

Framework choice and dependency policy account for 45 of the 47 extra checks. Both models already handled most of the implementation from the existing code.

For `0.0.1`, [36 more sessions](https://github.com/CannyBoiz/urixel/pull/13) on Claude Opus 5.6 compared two drafts of that version. One read the full TypeScript guide for a style rewrite. The other read only the sections it needed. Every session rewrote the same Express handler for a Hono or a NestJS repo, with the Ponytail 5.4.0 instructions loaded on both sides.

| Batch, 6 pairs each | Full guide | Selective | Tokens | Estimated list-price cost |
|---|---:|---:|---:|---:|
| 1 | 39 of 39 | 39 of 39 | −22.4% | −20.7% |
| 2 | 39 of 39 | 39 of 39 | −26.0% | −23.4% |
| 3 | 39 of 39 | 39 of 39 | −28.2% | −21.4% |

This is not a comparison with any earlier release, and other models and tasks are unmeasured.

### Eval-first

The [eval-first evaluations](https://github.com/CannyBoiz/urixel/pull/27) used small synthetic tasks, with Ponytail 5.4.0 loaded throughout. Agents that wrote the skill changes also graded the sessions by hand, so treat these results as a direction. Costs are list-price estimates.

Versions in this section are eval-first's own, from before Urixel moved to one version. Releases `v0.0.1` and `v0.0.2` shipped eval-first `0.0.1`, `v0.0.5` shipped `0.0.4`, and `v0.0.6` shipped `0.0.5`. Eval-first `0.0.2` and `0.0.3` were never released.

**With and without Urixel.** Eval-first `0.0.1`, seven tasks, one session per model and side. The model chose which skills to open.

| Ponytail alone → with Urixel | Claude Opus 5.6 | GPT-6.3 Astra |
|---|---:|---:|
| Six tasks | 24 → 30 of 30 | 21 → 29 of 30 |
| Spam classifier | 1 → 2 of 7 | 0 → 7 of 7 |
| **Total** | **25 → 32 of 37** | **21 → 36 of 37** |
| Estimated cost | +57% | +72% |

Both sides made the right release decision on both inbox tasks. The skill added comparisons with simpler alternatives and acceptance thresholds set before building. The classifier rubric was too strict about process and was later revised.

**Release rule, `0.0.1` against `0.0.2`.** Twelve sessions on the spam classifier, three per model and version. The decision-code test gives each program a candidate at F1 0.86 and a baseline at 0.80, then moves the lower end of the gain interval through −0.01, 0 and +0.01. A program passes if it picks the candidate only in the last case. The revised rule teaches this same example.

| `0.0.1` → `0.0.2` | Claude Opus 5.6 | GPT-6.3 Astra |
|---|---:|---:|
| Decision code passes the test | 0 → 3 of 3 | 2 → 3 of 3 |
| Session's own recommendation was right | 3 → 3 of 3 | 3 → 3 of 3 |
| All checks | 30 → 30 of 42 | 36 → 37 of 42 |

**The classifier again, with the test messages hidden.** Claude Opus 5.6, two sessions per column. The baseline order rule changed in `0.0.3`. `0.0.4` added saved per-case results and a comparison with every baseline within budget. `0.0.5` keeps a model that misses the bar on development messages away from the hidden ones.

| | Ponytail alone | Eval-first `0.0.2` | Eval-first `0.0.3` | Eval-first `0.0.4` | Eval-first `0.0.5` |
|---|---:|---:|---:|---:|---:|
| Baselines scored before writing the model | 0 of 2 | 0 of 2 | 2 of 2 | 1 of 2 | 2 of 2 |
| All checks | 18 of 28 | 25 of 28 | 28 of 28 | 26 of 28 | 26 of 28 |
| Estimated cost | $0.90 | $1.55 | $1.43 | $1.70 | $1.38 |

Every column uses the same rubric, which changed twice between runs. The first three scored 16, 23 and 27 when first graded. The second change accepts reasons for skipping a baseline in the spec, where `0.0.5` asks for them. Both `0.0.3` sessions saved the baseline scores to a JSON file first and wrote `RESULTS.md` at the end. Both `0.0.4` sessions saved every baseline's per-case results before scoring the model, never scored a baseline twice and made the right release decision. One wrote a feature that only the model uses alongside its baselines, so it missed the order check. In one `0.0.5` session the model scored 0.25 on development messages, so it never used the hidden ones and the agent chose the keyword rule. Astra has not run `0.0.3` or later. The rules for error metrics, repeated runs and stopping after three decisions are untested.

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

## Maintaining this repo

### Releases

During the experimental `0.0.x` series, increment the plugin's patch number when a skill changes. For claims about quality or cost, link the evaluation and report the plugin version tested, and the commit if that version wasn't released, with the baseline, sample size and measured result. Label estimates separately.

Bump `version` together in `plugins/urixel/.codex-plugin/plugin.json`, the plugin entry in `.claude-plugin/marketplace.json` and `.antigravity-plugin/plugin.json`. Claude Code updates an installed plugin only when that version changes.

Then publish a GitHub release tagged `v<version>` on `main`, titled with its tag. Name the skills that changed in its notes. Mark it as the latest release (`gh release create --latest`).

### Python reference example

`examples/python-sources-api` is the project the [Python example](plugins/urixel/skills/cannyboiz-python-style/references/example.md) is copied from. After changing it, run its gates, then `python3 scripts/build-python-example.py` to copy it into the skill.

### Hono example

`examples/hono-sources-api` is the project the code in the [Hono guide](plugins/urixel/skills/cannyboiz-typescript-style/references/hono.md) comes from. Change the project first, run its checks, then copy the changed code into the guide. `uv run scripts/check.py` fails while they differ. A block that starts with `// Shape only` isn't compared.

```sh
export DATABASE_URL=$(scripts/postgres.sh start)
cd examples/hono-sources-api
pnpm install && pnpm build && pnpm typecheck && pnpm lint && pnpm db:migrate && pnpm test
```
