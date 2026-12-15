#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { analyzeFiles, analyzeText, formatMarkdown, formatSarif, formatText, RULES } from '../src/analyzer.js';

const VERSION = '1.0.0';
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`Usage: agent-rules-lint [paths...] [--stdin] [--format text|json|markdown|sarif] [--fail-on level]\n`);
  process.exit(0);
}
if (args.includes('--version') || args.includes('-v')) { console.log(VERSION); process.exit(0); }

const format = valueAfter('--format') ?? 'text';
const failOn = valueAfter('--fail-on') ?? 'high';
const stdinMode = args.includes('--stdin');
const targets = collectTargets(args.filter(a => !a.startsWith('--') && a !== '-h' && a !== '-v'));
const files = stdinMode ? [{ filename: 'stdin', content: readStdin() }] : targets.map(filename => ({ filename, content: readFileSync(filename, 'utf8') }));
const report = analyzeFiles(files);
const output = format === 'json' ? JSON.stringify(report, null, 2) : format === 'markdown' ? formatMarkdown(report) : format === 'sarif' ? formatSarif(report) : formatText(report);
console.log(output);
const exitCode = shouldFail(report, failOn) ? 1 : 0;
process.exit(exitCode);

function valueAfter(flag) { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; }
function collectTargets(input) {
  if (input.length) return input;
  return discover();
}
function discover() {
  const roots = ['.', 'docs', '.github', '.cursor', '.cursorrules'];
  const out = [];
  for (const p of roots) scan(p, out);
  return out.filter(Boolean);
}
function scan(path, out) {
  try {
    const st = existsSync(path) ? readFileSync(path, 'utf8') : null;
    if (st && isTarget(path)) out.push(path);
  } catch {}
  for (const rel of ['.cursorrules', 'AGENTS.md', 'CLAUDE.md', '.github/copilot-instructions.md', '.windsurfrules', 'GEMINI.md', '.clinerules']) {
    if (existsSync(rel)) out.push(rel);
  }
}
function isTarget(path) { return /(^|\/)(\.cursorrules|AGENTS\.md|CLAUDE\.md|copilot-instructions\.md|\.windsurfrules|GEMINI\.md|\.clinerules|.*\.mdc)$/i.test(path); }
function readStdin() { return readFileSync(0, 'utf8'); }
function shouldFail(report, level) { return report.findings.some(f => severityRank(f.severity) >= severityRank(level)); }
function severityRank(level) { return ({ note: 0, low: 1, medium: 2, high: 3, critical: 4 })[level] ?? 3; }
