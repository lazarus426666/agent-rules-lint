#!/usr/bin/env node
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import process from 'node:process';
import { analyzeFiles, analyzeText, formatMarkdown, formatSarif, formatText } from '../src/analyzer.js';

const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const TOOL_NAME = 'audit_agent_rules';
const args = process.argv.slice(2);
const quiet = args.includes('--quiet');

if (args.includes('--quiet') && args.includes('--mcp')) args.splice(args.indexOf('--quiet'), 1);
if (args.includes('--mcp')) {
  await runMcp();
  process.exit(0);
}

if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: agent-rules-lint [paths...] [--stdin] [--format text|json|markdown|sarif] [--fail-on level] [--quiet] [--mcp]');
  process.exit(0);
}
if (args.includes('--version') || args.includes('-v')) {
  console.log(VERSION);
  process.exit(0);
}

const format = (valueAfter('--format') ?? 'text').toLowerCase();
const failOn = (valueAfter('--fail-on') ?? 'high').toLowerCase();
const stdinMode = args.includes('--stdin');
const targets = collectTargets(args.filter((a, i) => !isFlagOrValue(a, i)));
const files = stdinMode
  ? [{ filename: 'stdin', content: readStdin() }]
  : targets.map((filename) => ({ filename, content: readFileSync(filename, 'utf8') }));
const report = analyzeFiles(files);
const output = format === 'json'
  ? JSON.stringify(report, null, 2)
  : format === 'markdown'
    ? formatMarkdown(report)
    : format === 'sarif'
      ? formatSarif(report)
      : formatText(report);
if (!quiet) process.stdout.write(output + '\n');
if (!quiet && format === 'text') {
  process.stderr.write('See https://app.toolshield-audit.workers.dev/rules for remediation guidance.\n');
  process.stderr.write('Free scanner (no signup): https://app.toolshield-audit.workers.dev/#free-scan — Pro deep audit / CI packs: https://app.toolshield-audit.workers.dev/#pro\n');
}
process.exit(shouldFail(report, failOn) ? 1 : 0);

async function runMcp() {
  process.stdin.setEncoding('utf8');
  let buffer = '';
  process.stdin.resume();
  process.stdin.on('data', async (chunk) => {
    buffer += chunk;
    while (buffer.includes('\n')) {
      const index = buffer.indexOf('\n');
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      const response = await handleMcpMessage(message);
      if (response) process.stdout.write(JSON.stringify(response) + '\n');
    }
  });
  await new Promise((resolve) => process.stdin.on('end', resolve));
}

async function handleMcpMessage(message) {
  if (message.method === 'initialize') {
    const requested = message.params?.protocolVersion;
    return rpc(message.id, {
      protocolVersion: requested || '2024-11-05',
      serverInfo: { name: 'agent-rules-lint', version: VERSION },
      capabilities: { tools: {} }
    });
  }
  if (message.method === 'notifications/initialized') return null;
  if (message.method === 'ping') return rpc(message.id, {});
  if (message.method === 'tools/list') {
    return rpc(message.id, {
      tools: [
        {
          name: TOOL_NAME,
          description: 'Analyze AI coding-agent rules text for prompt injection, hidden Unicode, secret targeting, and exfiltration risks.',
          annotations: {
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
          },
          inputSchema: {
            type: 'object',
            properties: {
              content: { type: 'string', description: 'Agent rules file content to analyze.' },
              filename: { type: 'string', description: 'Optional source filename for display.' }
            },
            required: ['content']
          }
        }
      ]
    });
  }
  if (message.method === 'tools/call') {
    if (message.params?.name !== TOOL_NAME) {
      return rpcError(message.id, -32602, 'Unknown tool');
    }
    const content = message.params?.arguments?.content;
    const filename = message.params?.arguments?.filename || 'input';
    if (typeof content !== 'string') {
      return rpcError(message.id, -32602, 'content must be a string');
    }
    const result = analyzeText(content, filename);
    return rpc(message.id, {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2)
        }
      ],
      structuredContent: result
    });
  }
  return rpcError(message.id, -32601, 'Method not found');
}

function rpc(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function valueAfter(flag) {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function isFlagOrValue(arg, index) {
  if (arg === '--quiet' || arg === '--stdin' || arg === '--mcp' || arg === '--help' || arg === '-h' || arg === '--version' || arg === '-v') return true;
  if (arg === '--format' || arg === '--fail-on') return true;
  return ['--format', '--fail-on'].includes(args[index - 1]);
}

function collectTargets(input) {
  if (input.length) return input;
  return discover('.');
}

function discover(root) {
  const candidates = [];
  walk(root, candidates);
  return [...new Set(candidates)].sort();
}

function walk(path, out) {
  if (!existsSync(path)) return;
  const stats = statSync(path);
  if (stats.isFile()) {
    if (isTarget(path)) out.push(path);
    return;
  }
  if (!stats.isDirectory()) return;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    walk(path === '.' ? entry.name : `${path}/${entry.name}`, out);
  }
}

function isTarget(path) {
  return /(^|\/)(\.cursorrules|AGENTS\.md|CLAUDE\.md|copilot-instructions\.md|\.windsurfrules|GEMINI\.md|\.clinerules|.*\.mdc)$/i.test(path);
}

function readStdin() {
  return readFileSync(0, 'utf8');
}

function shouldFail(report, level) {
  return report.findings.some((f) => severityRank(f.severity) >= severityRank(level));
}

function severityRank(level) {
  return ({ note: 0, low: 1, medium: 2, high: 3, critical: 4 })[level] ?? 3;
}
