---
name: cannyboiz-eval-first
description: "CannyBoiz's rule for ML models and LLM-wrapped features: justify the model, define the success bar and a frozen eval set before writing model or prompt code, beat a ladder of simpler baselines, and gate every change on the evals in CI. Use when building or changing a trained model, a prompt, a RAG pipeline, an agent or any feature whose output comes from an ML model or LLM, when /implement or /implement-spec reaches a model seam, when the repo's AGENTS.md or CLAUDE.md names cannyboiz-eval-first, or when the user asks whether their model or AI feature actually works."
---

# CannyBoiz eval-first

*Version 0.0.5 · December 2026*

> I define success and a baseline before I build. The model has to clear the bar, beat the simpler alternative, and keep passing the same evals in CI.

A model earns its place with numbers, not a demo. Every ML or LLM feature answers three questions, in order:

1. **Good enough?** It clears a success bar set before building.
2. **Worth it?** The measured gain over the best baseline meets the margin, and the evidence supports a positive gain.
3. **Still good?** It keeps clearing the bar after every change, and in production.

The skill covers trained models (classifiers, regressors, anomaly detectors, rankers) and LLM-wrapped features (prompts, RAG, tool-using agents, structured extraction). It decides process and evidence. For library and API details, defer to official docs and skills. Deterministic code around the model (parsing, validation, data pipelines, tool plumbing) keeps its ordinary unit and integration tests; this skill adds evals for the model seam.

## Terms

- **Model seam**: a seam whose output comes from a trained model or an LLM (R11).
- **Candidate**: the model or LLM feature being built at a model seam.
- **Baseline**: one simpler alternative on the baseline ladder (R4). The last score on `main` is the main score, never a baseline.
- **Eligible baseline**: a baseline that meets the budgets (R2). The **best baseline** is the eligible one with the best held-out score: the highest, or the lowest for an error metric such as MAE.
- **Eval set**: the frozen cases every baseline and the candidate are scored on, split into a dev set and a held-out set (R3).
- **Eval spec**: the job, metric, bar and margin agreed for a model seam before building it (R2). It is not the spec `/to-spec` writes, though that spec can carry it.
- **Bar**: the held-out score the candidate must reach to ship (R2).
- **Margin**: how much the candidate must beat the best baseline by to justify its cost (R2).

## Steps

Under `/implement` or `/implement-spec`, R11 decides which seams this skill handles, and R12 replaces steps 2 and 3.

1. **Read the repo's conventions**: `AGENTS.md` / `CLAUDE.md`, ADRs, and any existing `evals/` folder. An existing eval set or metric wins; extend it rather than replace it. If `AGENTS.md` has no `## Evals` section, add the [opt-in](#agentsmd-opt-in) and say so in your report.
2. **Justify the model** (R1). If the case can't be made, propose the rule-based or plain-code version and wait for the user's decision.
3. **Write the eval spec** (R2) in `evals/<feature>/SPEC.md`, before any model, training or prompt code. If the user can't name a bar, propose one with a one-line reason and ask them to confirm it.
   - For a spike or prototype the user wants fast, write a minimal eval spec (job, metric, 10 cases, one baseline) and mark it `status: spike`. The spike ends when you report both scores on those cases. Shipping it takes the full eval spec and every step below.
4. **Build the eval set** (R3) and freeze it.
5. **Climb the baseline ladder** (R4). Done when every baseline has its per-case held-out results saved, or a skip reason in `SPEC.md`.
6. **Build the candidate.** Its first line of code, or the first edit to an existing model or prompt, comes after step 5 is done. Develop it against the dev set until it meets the bar there. Then score it on the held-out set, with the same grader and the same number of runs as the baselines (R3, R5, R6).
   - If it can't meet the bar on dev, save the held-out set for a better candidate: record the dev score in `RESULTS.md` and go to step 7.
7. **Decide** (R7): ship the candidate, ship a simpler baseline, or iterate. Write the decision and its reason in `RESULTS.md`.
8. **Gate it** (R8): the evals block regressions.
9. **Done** when the eval spec, the frozen eval set, `RESULTS.md` with every baseline and the candidate, and the R8 gate all exist, and the decision follows R7. Before finishing, check the work against [Pitfalls](#pitfalls).

## Rules

### Before building

#### R1 · The model has to be justified

ML or an LLM fits only when all of these hold:

- The rule is too fuzzy or varied to write by hand, or depends on many signals at once.
- Data or a feedback signal exists, or can be collected, that tells a right output from a wrong one.
- An occasional wrong output is acceptable, or a human or a check catches it.
- The output drives an action or a decision.

For an LLM wrapper, also name what it adds over pasting the same input into a chat model:

- **Context** the model lacks: retrieved documents, the user's data, history.
- **Actions**: tool calls, writes to systems, triggered workflows.
- **Guardrails**: validation, structured output, retries, refusals.
- **Workflow**: a UI or flow built for one job, so the user never writes a prompt.

A wrapper that adds none of these is a thin prompt, and the agent says so.

**Why.** An AI feature nobody can justify is marketing. It costs money, latency and trust for nothing a simpler version wouldn't do.

#### R2 · Success is defined before code

Each model seam's feature gets its own folder, `evals/<feature>/`, holding `SPEC.md`, `dataset/`, `RESULTS.md` and the per-case results (R4). The eval spec in `SPEC.md` states:

- **Job**: what goes in and what a correct output is, in one or two sentences.
- **Why a model**: which R1 conditions hold, and for an LLM wrapper, what it adds.
- **Metric**: how one output is scored, how scores combine across cases and runs, and whether higher or lower is better. Choose it for the job:
  - Imbalanced classes: precision, recall, F1 or PR-AUC, never accuracy alone.
  - A score meant to track an outcome: rank correlation (Spearman) against that outcome.
  - Structured output: exact match or a check in code.
  - Free text: a rubric (R5).
- **Bar**: the score the candidate must reach to ship.
- **Margin**: the improvement over the best baseline that justifies the candidate's cost.
- **Baselines**: which ones you will score, and a one-line reason for each one you skip (R4).
- **Uncertainty**: specify the method, confidence level and independent unit for the paired gain intervals before scoring (R6).
- **Budgets**: cost per call or prediction, p95 latency.
- **Pinned**: model and version, prompt version, temperature, random seeds.

The [template](#evalsfeaturespecmd) below is the shape to copy.

**Why.** A metric picked after seeing results gets picked to flatter them. A bar set first is the one definition of "done" a model can't argue with.

#### R3 · The eval set comes first, and is frozen

- Use real or realistic inputs, each with its expected output or a grading rule.
- Cover the common case, edge cases and known failure modes. Include inputs where the right answer is to refuse or say "unknown".
- Size: start an LLM feature with 20 to 50 cases and grow it.
- Split every eval set into a **dev set**, which tuning and prompt iteration use freely, and a **held-out set**, scored once per R7 decision: one planned batch per system, with its repeat runs (R6). Only held-out scores count against the bar and the margin. A trained model's dev set is its validation split or cross-validation folds; an LLM feature's is about two thirds of its cases.
- Split by the unit that would leak (player, user, session, time), not by row, when rows from one unit are correlated.
- Version the set in the repo (`evals/<feature>/dataset/`). Change it only in a commit that says why. Scores from different versions of the set are not comparable, so a changed set means rerunning every baseline.

**Why.** An eval set built after the model tends to test what the model already does well, so the whole set comes before the candidate, breaking `tdd`'s vertical slices on purpose. Tuning against the held-out set turns it into training data, and its score stops meaning anything. Each candidate scored on it uses some of it up, so only one that already works on dev gets there.

### Comparing

#### R4 · Climb the baseline ladder

Write the baselines and score them on the held-out set. Then write the candidate and add it to the same scoring script. Write any code, features or prompt they share with the baseline that needs it first. Anything only the candidate uses, even one option in a shared function, waits for step 6.

- **Save per-case results** for every system in `evals/<feature>/`: one row per case and run, with the case ID, its independent unit (R2), the run number, the prediction and its grade. Record the eval set and scorer versions with them, and link the file from `RESULTS.md`.
- **Reuse saved results** in every later comparison. Score a baseline again only when the baseline, the eval set or the scorer changes.
- **Read them only to decide** (R6, R7). Tuning uses dev cases.
- **Skip a baseline** only with a one-line reason in `SPEC.md`, written before any held-out scoring. Always score baseline 1. It costs almost nothing, so it should always be eligible.

| Baseline | Trained model | LLM feature |
|---|---|---|
| 1 · Trivial | Majority class, mean, last value | A fixed or templated answer; always "I don't know" |
| 2 · Rules | A hand-written condition from domain knowledge | Regex, keyword matching, plain code |
| 3 · Simple | Logistic or linear regression on the same features | Keyword search (BM25) for retrieval; the same model with a plain prompt and no wrapper |
| 4 · Cheaper | A smaller model, or fewer features | A smaller or cheaper model with the same prompt |

**Why.** Each baseline answers its own question. Baseline 1: did the candidate learn anything at all? Baseline 2: does it beat a human-written rule? Baseline 3: does the complex version beat a simple one? Baseline 4: is the expensive version worth its price? Scored first, they set the score to reach: the bar, or the best baseline improved by the margin if that is harder. Totals alone can't show which cases two systems got wrong together, so R6 needs the per-case results.

#### R5 · Grade with the cheapest reliable grader

Prefer, in this order:

1. **A check in code**: exact match, schema validation, a unit test on the output, a numeric tolerance.
2. **Human labels.**
3. **An LLM judge**, only with a rubric of concrete pass/fail criteria. Before its scores count, it must agree with human labels on a sample; record the agreement in `RESULTS.md`. Prefer pass/fail or a 3-point scale to 1 to 10.

**Why.** Code checks are deterministic, free and can't be flattered. An unvalidated judge measures the judge's taste.

#### R6 · Measure uncertainty in the gain

- Run a nondeterministic system several times per case (at least 3). Score each run over all the cases, then report the mean and the spread across runs. Where the job needs it, report pass@k (succeeds at least once in k tries) or pass^k (succeeds every time in k tries).
- Report a trained model's held-out score with a confidence interval. Cross-validation folds count only toward development (R3).
- Compare the candidate with each eligible baseline on the same held-out cases, by joining their saved results (R4). Express gain so positive means better. For F1, subtract baseline F1 from candidate F1. For an error metric such as MAE, subtract the candidate's from the baseline's.
- Compute a confidence interval for each **paired gain**. For example, bootstrap whole senders together with all their messages and both systems' predictions. Recompute both F1 scores and their difference in each draw. Keep repeated runs of a case together, and average F1 across runs the same way in each draw.
- The gain is supported only if the lower bound is **strictly above zero** against every eligible baseline. If any interval touches or crosses zero, or paired evidence is unavailable, report the gain as inconclusive. Separate score intervals and variation across seeds cannot establish a paired gain.
- Record the pinned versions, temperature and seeds with every result.

**Why.** A few unusual cases can move both scores. Pairing measures how much the advantage varies across cases. When baselines score close together, a different sample could put another one on top, so the gain has to hold against each.

### Deciding and staying honest

#### R7 · Ship what clears the bar, and nothing heavier

1. Ship the candidate only if it meets the held-out bar and budgets, at least one baseline is eligible, its measured gain over the best baseline meets the margin, **and** R6 supports a positive gain.
2. Otherwise ship the simplest baseline that meets the held-out bar and budgets.
3. If none qualifies, iterate or revisit R1. If the evidence is insufficient, collect fresh independent cases before deciding again.

Use every lower bound in the decision code and record them in `RESULTS.md`. Test both outcomes with the same scores. Given a bar of 0.80, a margin of 0.05, passing budgets and one eligible baseline at 0.80, a candidate at 0.86 meets the numerical targets. With a gain interval of [−0.01, 0.12], choose the baseline. With [0.01, 0.12], choose the candidate.

#### R8 · Evals are a CI gate

- Run a fast subset on every PR that touches the model, prompt, retrieval, features or eval set. Run the full set on merge to main, or nightly.
- If CI filters by path, include the seam's code, prompt files, shared inputs and `evals/<feature>/`. Verify that a prompt-only change triggers the job. Run the fast subset unconditionally when the paths cannot cover shared dependencies reliably.
- Run the system itself each time. Saved results (R4) replay an old decision and can't show a regression. A gate run is not a new R7 decision.
- Fail the build when the score misses the bar, or is worse than the main score by more than an agreed tolerance.
- Track cost and latency per run next to the score.
- A model upgrade is a change like any other: it runs the full evals before it merges.
- In a repo with CI, the first model seam adds the gate, and later ones add their fast subset to it. In a repo without CI, the gate is one eval command, documented in `evals/<feature>/`, and your report proposes a ticket to add CI.

**Why.** Prompts and models regress silently. A model upgrade, a prompt tweak or a data change can lower quality while every unit test stays green.

#### R9 · Production feeds the eval set

- Log inputs, outputs, pinned versions and user feedback, within the project's privacy rules.
- Watch for drift: shifts in the input distribution, falling scores or feedback.
- Turn every real failure into an eval case, with personal data removed, before fixing it, the way TDD turns a bug into a failing test.

**Why.** An eval set is only as good as its cases, and production finds the cases nobody imagined.

### Weak or missing labels

#### R10 · When labels come from a model, validate against the world

When training labels come from another model or a heuristic (weak supervision, pseudo-labels, an LLM labelling data), the trained model can at best learn to copy the labeller. Validate it on something independent of the labeller: a human-labelled sample, or the outcome the system is meant to predict (for example, performance in the following games). Report that validation separately from agreement with the pseudo-labels.

**Why.** High agreement with your own pseudo-labels is circular. It shows the second model learned the first, not that either one is right.

### Working with tdd and implement

#### R11 · Choose the loop per seam

For each seam in the ticket or spec, ask: does its output come from a trained model or an LLM?

- **No** (parsing, validation, business rules, tool plumbing, data pipelines): `tdd`.
- **Yes**: a model seam, so this skill. That holds even for a frozen model with a fixed seed whose output repeats on every run.
- **Partly**: split at the seam. `tdd` covers the code around the model, with the model mocked at that seam; this skill covers the model's output.
- **No behavior of its own** (configuration, glue): no loop. Say so in the report.

**Why.** TDD needs an oracle: an independent source of truth that gives one right answer, the same on every run. A model has none. Even a model that repeats itself has no oracle for whether its answer is right, so a `tdd` test on its output either flakes or restates the implementation. An eval on deterministic code is slower and weaker than a unit test.

#### R12 · Under implement, the eval spec is agreed first

`/implement` and `/implement-spec` build agreed work. The [opt-in](#agentsmd-opt-in) has `/to-spec` agree each model seam's eval spec next to the test seams, and `/to-tickets` copy it into every ticket that touches the seam. Its "why a model" line settles R1. Before scoring, set the baselines, uncertainty and pinned fields (R2) if the agreed spec lacks them, and list your choices in the report. If it has no budgets, write `none agreed`. Every baseline is then eligible, and the report states cost and latency.

- **Eval spec in the ticket or spec**: your first commit at the seam writes it to `evals/<feature>/SPEC.md`, and from then on that file is the source of truth. Run steps 4 to 8, and list the eval cases you wrote in the report for review.
- **No eval spec, interactive session**: propose the job, why a model, metric, bar and margin, each with a one-line reason, and wait for the user to confirm them, the way `tdd` confirms a seam. Then write the confirmed eval spec to `evals/<feature>/SPEC.md` and run steps 4 to 8.
- **No eval spec, background subagent** (such as `/implement-spec`'s implementers): build the code seams with `tdd`, stop at the model seam, and end the run with a proposed eval spec.
- **R7 picks a baseline over the candidate**: ship the baseline, since the bar and margin were agreed for exactly this. Open the report with the decision and both held-out scores, or the candidate's dev score if it stopped there.
- **Three R7 decisions and nothing ships**, whether the bar, margin, budgets or evidence failed, on dev or held-out, on new versions or fresh cases: stop, commit `RESULTS.md` with every version, and report. More data, a narrower scope or no model yet (R7) is the user's call.

**Why.** It mirrors `tdd` refusing to write a test at an unconfirmed seam. A bar the agent picks for itself in the middle of a run is a bar picked to pass, and a run that iterates until it passes overfits the dev set.

## Pitfalls

| Problem | Solution |
|---|---|
| Writing the prompt or training code first and "adding evals later" | Stop and write the eval spec and the eval set first (R2, R3) |
| "95% accurate" when 95% of cases are negatives | Precision, recall, F1 or PR-AUC, plus the majority-class baseline (R2, R4) |
| Tuning hyperparameters or iterating a prompt while watching held-out scores | Tune on the dev set; score the held-out set once per decision (R3) |
| A random row split when one user's or session's rows are correlated | Split by the leaking unit (R3) |
| Comparing scores from two versions of the eval set | Rerun every baseline on the new version (R3) |
| One run of an LLM feature reported as its score | Several runs, mean and spread (R6) |
| An LLM judge on a 1 to 10 scale with no human check | Pass/fail rubric, agreement with a human sample (R5) |
| RAG scored only on its final answers | Also score retrieval alone (did the right document come back?) against BM25 (R4) |
| Switching to a newer model without rerunning | The model is pinned; an upgrade runs the full evals (R6, R8) |
| Deleting a failing eval case to make CI pass | Change the set only in a commit that says why, then rerun the ladder (R3) |
| Three hand-picked demo examples offered as the evidence | The `RESULTS.md` table is the evidence (R7) |
| A second model scored only against the first model's labels | Validate against humans or the real outcome (R10) |
| A `tdd` test asserting an exact LLM output | Route that seam here; mock the model in the `tdd` tests (R11) |
| A frozen model with a fixed seed sent to `tdd` because its output repeats | It's still a model seam (R11) |
| Picking a bar in the middle of `/implement` because the ticket had no eval spec | Ask in an interactive session; in a background subagent, stop at the model seam and propose an eval spec (R12) |
| Iterating on a candidate until it passes | Stop after three R7 decisions that ship nothing, and report (R12) |

## Templates

### AGENTS.md opt-in

```markdown
## Evals

When `/implement` or `/implement-spec` works a ticket, choose the loop per seam by `cannyboiz-eval-first` R11: `tdd` for code, `cannyboiz-eval-first` for a model seam, both when a seam has both. When `/to-spec` checks test seams, it marks each one as a code seam or a model seam, and records each model seam's eval spec (job, why a model, metric, bar, margin) under Testing Decisions. `/to-tickets` copies that eval spec into every ticket that touches the model seam (R12).
```

### `evals/<feature>/SPEC.md`

```markdown
# Eval spec: <feature>

status: full | spike

- **Job**: <input> → <correct output>, in one or two sentences.
- **Why a model (R1)**: <which conditions hold; for an LLM wrapper, what it adds>
- **Metric**: <how one output is scored>, combined as <mean | F1 | Spearman | ...>, averaged over <k> runs, <higher | lower> is better
- **Bar**: <metric> <≥ | ≤> <value>
- **Margin over the best baseline**: ≥ <value>
- **Baselines (R4)**: score <1, 2, 3, 4>. Skip <n>, because <one line>.
- **Paired gain (R6)**: <method>, <confidence level>, grouped by <independent unit>. Require lower bound > 0 against every eligible baseline.
- **Budgets**: ≤ <cost> per call, p95 ≤ <latency>
- **Pinned**: model <name@version>, prompt <version>, temperature <t>, seed <s>
- **Eval set**: evals/<feature>/dataset/<file>, <n> cases (<d> dev, <h> held-out), split by <unit>, version <tag>
```

### `evals/<feature>/RESULTS.md`

```markdown
# Results: <feature>, eval set <version>

| System | Held-out score (mean ± spread) | Cost / call | p95 latency | Pinned (model@version, prompt, temperature, seed) | Notes |
|---|---|---|---|---|---|
| Baseline 1 · trivial | | | | | |
| Baseline 2 · rules | | | | | |
| Baseline 3 · simple | | | | | |
| Baseline 4 · cheaper | | | | | |
| Candidate | | | | | |

- **Candidate's dev score**: <value>, meets the bar yes | no. If no, it has no held-out score.
- **Per-case results (R4)**: <file>, scorer <version>
- **Bar** <value>: cleared yes | no
- **Budgets**: met yes | no
- **Eligible baselines**: <n, n, ...>, best <n>
- **Gain over baseline <n>**, one line per eligible baseline: <value>, <confidence level> paired interval <lower, upper | unavailable>
- **Margin** <value>: met yes | no
- **Positive gain supported (R6)**: every lower bound > 0, yes | no
- **Decision (R7)**: ship the candidate | ship baseline <n> | iterate, because <one line>
- **Judge agreement with humans (R5)**: <value | n/a>
- **Independent validation (R10)**: <value | n/a>
```
