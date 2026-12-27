# claude-skills

Personal Claude Code plugin marketplace.

## Install

```bash
claude plugin marketplace add mertemr/claude-skills
```

```bash
claude plugin install sessions@mertemr
claude plugin install craft@mertemr
claude plugin install infra@mertemr
```

## Plugins

| Plugin | Skills | What it is for |
| --- | --- | --- |
| [`sessions`](plugins/sessions) | [`coordinate`](plugins/sessions/skills/coordinate/SKILL.md) | The main chat as a coordinator over several parallel sessions: inventory, split, brief, verify, route events, report. |
| [`craft`](plugins/craft) | [`plan`](plugins/craft/skills/plan/SKILL.md) · [`make`](plugins/craft/skills/make/SKILL.md) · [`prove`](plugins/craft/skills/prove/SKILL.md) · [`fix`](plugins/craft/skills/fix/SKILL.md) · [`tidy`](plugins/craft/skills/tidy/SKILL.md) · [`ship`](plugins/craft/skills/ship/SKILL.md) | Building alone: plan settles an open request one decision at a time as an openspec change, make builds it and resumes where it stopped, prove tests anything done by independent observation, fix finds the root cause, tidy slims guides, comments and tests and proves nothing was lost, ship holds the git and PR conventions. A memory vault kept automatically. |
| [`infra`](plugins/infra) | [`docker`](plugins/infra/skills/docker/SKILL.md) · [`terraform`](plugins/infra/skills/terraform/SKILL.md) · [`actions`](plugins/infra/skills/actions/SKILL.md) | How containers, Terraform and GitHub Actions are written: pinned, least-privilege, secrets by reference only, plans read before applies. Providers named once in `references/stack.md`. |

## Layout

```text
.claude-plugin/marketplace.json      the marketplace: one entry per plugin
plugins/<plugin>/.claude-plugin/plugin.json
plugins/<plugin>/skills/<skill>/SKILL.md
```

Adding a skill: create `plugins/<plugin>/skills/<skill>/SKILL.md` and bump the plugin's `version`.
Adding a plugin: create its folder and `plugin.json`, then add an entry to `marketplace.json`.
