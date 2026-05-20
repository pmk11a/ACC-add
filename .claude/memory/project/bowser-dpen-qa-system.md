---
name: bowser-dpen-qa-system
description: Bowser 4-layer browser automation adapted to DPEN project for QA testing
type: project
---

# Bowser 4-Layer Browser Automation for DPEN

Adapted from bowser-main (https://youtu.be/efctPj6bjCY) to QA-test the DPEN Next.js + PHP legacy app.

## Architecture (4 Layers)

| Layer | Name | Role | File |
|-------|------|------|------|
| 1 | Skill | Raw browser capability via playwright-cli | `.claude/skills/dpen-bowser/SKILL.md` |
| 2 | Subagent | QA agent — execute user stories, screenshot, report | `.claude/agents/dpen-qa-agent.md` |
| 3 | Command | Orchestration — discover YAML stories, fan out agents parallel | `.claude/commands/dpen-ui-review.md` |
| 4 | Justfile | Reusability — one-command recipes | `justfile` |

## Stories YAML

- `qa/user_stories/dpen-auth.yaml` — 3 stories: login page load, login as manager, invalid credentials
- `qa/user_stories/dpen-transactions.yaml` — 3 stories: dashboard load, JV table, batch selection

## Just Recipes

- `just test-dpen-skill` — Layer 1: test skill directly
- `just test-dpen-qa` — Layer 2: spawn QA agent for one story
- `just dpen-ui-review` — Layer 3: run all YAML stories parallel
- `just dpen-ui-review-headed` — shortcut: run with headed browser
- `just dpen-ui-review-vision` — shortcut: run with vision mode
- `just dpen-ui-review-file filter="..."` — run specific YAML file only

## Screenshot Output

`screenshots/dpen-qa/<YYYYMMDD_HHMMSS_uuid>/<file-stem>/<story-name>/`

## Prerequisites

```bash
npm install -g @playwright/cli@latest
# just: install from https://github.com/casey/just
```

## Usage Context

DPEN app URL: http://localhost:3000 (Next.js frontend)
Auth: JWT email+password flow, session preserved via playwright `--persistent`