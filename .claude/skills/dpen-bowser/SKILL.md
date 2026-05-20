---
name: dpen-bowser
description: DPEN browser automation using Playwright CLI. Use when you need headless browser automation for the DPEN Next.js app (login, dashboard, otorisasi, batch authorization). Keywords - dpen, playwright, headless, login, otorisasi, batch, dashboard.
allowed-tools: Bash
---

# DPEN Bowser

## Purpose

Automate browser tasks in DPEN using `playwright-cli` — a token-efficient CLI for Playwright. Designed for QA testing the DPEN Next.js frontend interacting with a PHP legacy backend.

## Key Details

- **Headless by default** — pass `--headed` to `open` to see the browser
- **Named sessions** — use `-s=<name>` to maintain persistent cookies/state across calls
- **JWT auth** — session starts at `/login`, cookies are preserved via `--persistent`
- **Token-efficient** — CLI-based, no large tool schemas in context
- **Vision mode** (opt-in) — set `PLAYWRIGHT_MCP_CAPS=vision` for screenshots as image responses

## Sessions

**Always use a named session.** Derive from the task context using the pattern: `dpen-<modul>-<fitur>`.

```bash
# Login flow
playwright-cli -s=dpen-login open http://localhost:3000 --persistent

# Otorisasi JV
playwright-cli -s=dpen-jv-otorisasi open http://localhost:3000 --persistent

# Batch approve
playwright-cli -s=dpen-batch-approve open http://localhost:3000 --persistent
```

Managing sessions:
```bash
playwright-cli list                              # list all sessions
playwright-cli close-all                        # close all sessions
playwright-cli -s=<name> close                  # close specific session
playwright-cli -s=<name> delete-data            # wipe session profile
```

## Quick Reference

```
Core:       open [url], goto <url>, click <ref>, fill <ref> <text>, type <text>, snapshot, screenshot [ref], close
Navigate:   go-back, go-forward, reload
Keyboard:   press <key>, keydown <key>, keyup <key>
Mouse:      mousemove <x> <y>, mousedown, mouseup, mousewheel <dx> <dy>
Tabs:       tab-list, tab-new [url], tab-close [index], tab-select <index>
Save:       screenshot [ref], pdf, screenshot --filename=f
Storage:    state-save, state-load, cookie-*, localstorage-*, sessionstorage-*
Network:    route <pattern>, route-list, unroute, network
DevTools:   console, run-code <code>, tracing-start/stop, video-start/stop
Sessions:   -s=<name> <cmd>, list, close-all, kill-all
Config:     open --headed, open --browser=chrome, resize <w> <h>
```

## Workflow

1. **Open** with persistent session to preserve JWT cookies:
```bash
PLAYWRIGHT_MCP_VIEWPORT_SIZE=1440x900 playwright-cli -s=<session-name> open <url> --persistent
# or headed:
PLAYWRIGHT_MCP_VIEWPORT_SIZE=1440x900 playwright-cli -s=<session-name> open <url> --persistent --headed
```

2. **Login** if auth required (DPEN uses email + password JWT flow):
```bash
playwright-cli snapshot
playwright-cli fill <email-ref> "user@company.com"
playwright-cli fill <password-ref> "secret123"
playwright-cli click <login-btn-ref>
```

3. **Get element references** via snapshot:
```bash
playwright-cli snapshot
```

4. **Interact** using refs from snapshot:
```bash
playwright-cli click <ref>
playwright-cli fill <ref> "text"
playwright-cli press Enter
```

5. **Capture results:**
```bash
playwright-cli screenshot
playwright-cli screenshot --filename=output.png
```

6. **Always close the session when done:**
```bash
playwright-cli -s=<session-name> close
```

## Configuration

If a `playwright-cli.json` exists in the working directory, use it automatically.

```json
{
  "browser": {
    "browserName": "chromium",
    "launchOptions": { "headless": true },
    "contextOptions": { "viewport": { "width": 1440, "height": 900 } }
  },
  "outputDir": "./screenshots/dpen"
}
```

## Full Help

Run `playwright-cli --help` or `playwright-cli --help <command>` for detailed command usage.