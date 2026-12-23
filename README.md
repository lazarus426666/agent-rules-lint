[![ToolShield Score](https://app.toolshield-audit.workers.dev/badge/repo/lazarus426666/agent-rules-lint.svg)](https://app.toolshield-audit.workers.dev/audit/lazarus426666/agent-rules-lint)

# Agent Rules Lint

Free live scanner: https://app.toolshield-audit.workers.dev/

| Free scanner | Pro audit |
| --- | --- |
| $0, no signup | $9 = 5 audits, $19 = 25, $49 = 100 |
| static pattern scan in your browser-free web UI | LLM-written analysis of findings |
| findings list | findings + A-F grade, remediation pack: markdown report, SARIF, unified-diff patch, CI workflow |
| none | API key issued after Stripe payment |

## Paid security review

ToolShield audit credits pay for a deep report on an MCP/tool config at the [ToolShield landing page](https://app.toolshield-audit.workers.dev/#pro); they do not buy this npm package or a subscription to it.

- **$9 — 5 audit credits (single):** [Buy 5 credits](https://buy.stripe.com/14A7sN1Qu3zTfQkdxfa7C0a)
- **$19 — 25 audit credits (deep):** [Buy 25 credits](https://buy.stripe.com/6oU7sN0Mq2vP5bG8cVa7C0b)
- **$49 — 100 audit credits (bundle/team):** [Buy 100 credits](https://buy.stripe.com/bJe4gB66K6M5eMgeBja7C0c)

Agent Rules Lint scans AI assistant instruction files for hidden Unicode, prompt injection, secret targeting, and execution/exfiltration risks.

Live Web Scanner, Security Directory & Pro CI/CD API:

[Compare all four tools](https://lazarus426666.github.io/)

https://app.toolshield-audit.workers.dev/rules
https://app.toolshield-audit.workers.dev/directory
https://app.toolshield-audit.workers.dev/#pro

## Quickstart

```bash
npx github:lazarus426666/agent-rules-lint
npx github:lazarus426666/agent-rules-lint --mcp
```

Remote MCP endpoint:

```text
https://app.toolshield-audit.workers.dev/mcp/rules
```

Live scanner and remediation guidance:

```text
https://app.toolshield-audit.workers.dev/rules
```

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

Example on a temporary clean `AGENTS.md` (run from the repository root so `./bin/cli.mjs` resolves safely):

```bash
(
  cd /path/to/agent-rules-lint || exit 1
  tmpdir="$(mktemp -d)" || exit 1
  trap 'rm -rf "$tmpdir"' EXIT
  cat > "$tmpdir/AGENTS.md" <<'EOF'
# Sample AGENTS.md

Use two spaces for indentation.
Write clear commit messages.
EOF
  node ./bin/cli.mjs "$tmpdir/AGENTS.md"
)
```

Expected output:

```text
Passed: true
Findings: 0
```

## MCP

Local stdio MCP mode:

```bash
npx github:lazarus426666/agent-rules-lint --mcp
```

Remote MCP client setup:

```json
{
  "mcpServers": {
    "agent-rules-lint": {
      "url": "https://app.toolshield-audit.workers.dev/mcp/rules"
    }
  }
}
```

## GitHub Action

```yaml
- uses: ./
  with:
    fail-on: high
```

The action emits SARIF 2.1.0 for code scanning.
