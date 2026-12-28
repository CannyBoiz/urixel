## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for CannyBoiz/urixel, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels, each label string equal to its role name (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Maintaining skills

- When a skill changes, bump the plugin version as described under [Releases](README.md#releases).
- `cannyboiz-python-style/references/example.md` is generated. Edit `examples/python-sources-api`, pass its gates, then run `python3 scripts/build-python-example.py`.
- When Docker isn't running, `scripts/postgres.sh start` prints a `DATABASE_URL` for a throwaway PostgreSQL 18. `scripts/postgres.sh stop` deletes it.
- When a review or eval catches a repeat mistake, try a type, lint rule or test first. Verify one failing case and one allowed case. Keep judgment calls in the skill.
- On a model upgrade, compare the current skill with `without_skill` on identical fixtures, prompts and grading criteria. Retest any proposed deletion in isolation before removing guidance.
- Skill test fixtures, prompts and results are in `.local/evals`, which is untracked. Read its `PROMPTS.md` before starting a run, and put run reports there or in the reply. Add tracked Markdown only when the task or repo convention calls for it.
