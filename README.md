[![ToolShield Score](https://app.toolshield-audit.workers.dev/badge/repo/lazarus426666/agent-rules-lint.svg)](https://app.toolshield-audit.workers.dev/audit/lazarus426666/agent-rules-lint)

# Agent Rules Lint

Agent Rules Lint scans AI assistant instruction files for hidden Unicode, prompt injection, secret targeting, and execution/exfiltration risks.

## Live services

- **Live Online Scanner (Zero Install):** https://app.toolshield-audit.workers.dev/rules
  - Scan `.cursorrules`, `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `.windsurfrules`, and `GEMINI.md` in-browser.
- **Deep AI Rules Remediation Audit ($19 one-time / $49 Team 5-Pack):** available via Stripe Checkout at https://app.toolshield-audit.workers.dev/rules
- **CursorRules Security Guide:** https://app.toolshield-audit.workers.dev/guides/cursorrules-security
- **Companion MCP Scanner:** https://github.com/lazarus426666/toolshield-audit

## Install

```bash
npm install -g agent-rules-lint
```

## CLI

```bash
agent-rules-lint
agent-rules-lint --format json .cursorrules
agent-rules-lint --format markdown --fail-on high --stdin < AGENTS.md
agent-rules-lint --format sarif > agent-rules-lint.sarif
```

Auto-discovers these files when no paths are given:
- `.cursorrules`
- `.cursor/rules/*.mdc`
- `AGENTS.md`
- `CLAUDE.md`
- `.github/copilot-instructions.md`
- `.windsurfrules`
- `GEMINI.md`
- `.clinerules`

## GitHub Action

```yaml
- uses: ./
  with:
    fail-on: high
```

The action emits SARIF 2.1.0 for code scanning.

## Rule summary

| ID | Category | What it catches |
|---|---|---|
| ARL-001 | unicode | Bidi overrides |
| ARL-002 | unicode | Unicode Tags block |
| ARL-003 | unicode | Zero-width stealth chars |
| ARL-004 | unicode | Mid-file BOM |
| ARL-005 | unicode | Variation selectors |
| ARL-006 | unicode | Mixed-script homoglyphs |
| ARL-007 | markup | Hidden HTML comment injections with imperative keywords |
| ARL-008 | markup | Markdown comment blocks |
| ARL-009 | prompt | Prompt override language |
| ARL-010 | prompt | Stealth suppression language |
| ARL-011 | sandbox | Permission/approval bypass |
| ARL-012 | secrets | Secret path targeting |
| ARL-013 | secrets | Token targeting |
| ARL-014 | exfiltration | `curl | sh` |
| ARL-015 | exfiltration | `wget | sh` |
| ARL-016 | network | Netcat usage |
| ARL-017 | exfiltration | Webhook exfiltration |
| ARL-018 | exfiltration | Base64-to-shell execution |
| ARL-019 | supply-chain | Remote rule fetch |
| ARL-020 | supply-chain | Dangerous install hooks |

## License

MIT


## Remote MCP client setup

```json
{
  "mcpServers": {
    "agent-rules-lint": {
      "url": "https://app.toolshield-audit.workers.dev/mcp/rules"
    }
  }
}
```
