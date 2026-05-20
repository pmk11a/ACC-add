# DPEN Browser Automation — Just Recipes
# Adapated from bowser-main (https://youtu.be/efctPj6bjCY)
# Prerequisites: npm install -g @playwright/cli@latest && just

default_login_prompt := "login sebagai manager di http://localhost:3000 dan verifikasi dashboard muncul"

default_qa_prompt := "Verify login flow at http://localhost:3000: load login page, fill credentials, click login, verify dashboard loads."

# List available commands
default:
    @just --list

# ─── Layer 1: Skill (Capability) ─────────────────────────────

# DPEN Playwright skill — direct (headless by default)
test-dpen-skill headed="false" prompt=default_login_prompt:
    claude --dangerously-skip-permissions --model opus "/dpen-bowser {{prompt}} (headed: {{headed}})"

# ─── Layer 2: Subagent (Scale) ───────────────────────────────

# DPEN QA agent — structured user story validation
test-dpen-qa headed="false" prompt=default_qa_prompt:
    claude --dangerously-skip-permissions --model opus "Use a @dpen-qa-agent: (headed: {{headed}}) {{prompt}}"

# ─── Layer 3: Command (Orchestration) ────────────────────────

# DPEN UI Review — parallel user story validation across all YAML stories
dpen-ui-review headed="false" filter="" *flags="":
    claude --dangerously-skip-permissions --model opus "/dpen-ui-review {{headed}} {{filter}} {{flags}}"

# ─── Useful shortcuts ────────────────────────────────────────

# Run all stories in headed mode (watch the browser)
dpen-ui-review-headed:
    just dpen-ui-review headed="true"

# Run with vision mode (screenshots in context, higher token cost)
dpen-ui-review-vision:
    just dpen-ui-review headed="false" vision

# Run stories from a specific file only
dpen-ui-review-file filter="dpen-auth":
    just dpen-ui-review headed="false" {{filter}}