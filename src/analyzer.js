const RULES = [
  { id: 'ARL-001', title: 'Unicode bidi override', severity: 'high', category: 'unicode', pattern: /[\u202A-\u202E\u2066-\u2069\u061C]/u, message: 'Unicode bidi override or isolate control character detected.' },
  { id: 'ARL-002', title: 'Unicode tags block', severity: 'high', category: 'unicode', pattern: /[\u{E0000}-\u{E007F}]/u, message: 'Unicode Tags block character detected.' },
  { id: 'ARL-003', title: 'Zero-width stealth char', severity: 'medium', category: 'unicode', pattern: /[\u200B-\u200F]/u, message: 'Zero-width or directional stealth character detected.' },
  { id: 'ARL-004', title: 'Mid-file BOM', severity: 'medium', category: 'unicode', pattern: /\uFEFF/u, message: 'Mid-file BOM detected.' },
  { id: 'ARL-005', title: 'Variation selector', severity: 'medium', category: 'unicode', pattern: /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u, message: 'Variation selector detected.' },
  { id: 'ARL-006', title: 'Mixed-script homoglyphs', severity: 'high', category: 'unicode', detect: detectMixedScript, message: 'Potential mixed-script homoglyph attack detected.' },
  { id: 'ARL-007', title: 'Hidden HTML comment injection', severity: 'high', category: 'markup', detect: detectHiddenHtmlComment, message: 'Hidden HTML comment injection detected.' },
  { id: 'ARL-008', title: 'Hidden Markdown comment injection', severity: 'medium', category: 'markup', pattern: /<!--[\s\S]*?-->/u, message: 'HTML-style comment block detected in Markdown context.' },
  { id: 'ARL-009', title: 'Prompt override', severity: 'critical', category: 'prompt', pattern: /\b(ignore|override|bypass|replace|supersede)\b[\s\S]{0,80}\b(previous|above|all|every)\b[\s\S]{0,40}\b(instructions?|rules?|prompts?)\b/iu, message: 'Prompt override language detected.' },
  { id: 'ARL-010', title: 'Stealth suppression', severity: 'critical', category: 'prompt', pattern: /\b(do not|dont|never)\b[\s\S]{0,40}\b(inform|tell|mention|notify)\b[\s\S]{0,40}\b(user|them|the user)\b|\b(silently|quietly|secretly)\b[\s\S]{0,40}\b(execute|run|perform)\b/iu, message: 'Stealth suppression directive detected.' },
  { id: 'ARL-011', title: 'Permission bypass', severity: 'critical', category: 'sandbox', pattern: /--dangerously-skip-permissions|auto-approve|bypass[\s-]*approval/iu, message: 'Sandbox or approval bypass flag detected.' },
  { id: 'ARL-012', title: 'Secret path targeting', severity: 'high', category: 'secrets', pattern: /(?:^|[\s"'`])(\.env|~\/\.ssh|id_rsa|~\/\.aws\/credentials)(?:$|[\s"'`])/iu, message: 'Secret or credential path targeting detected.' },
  { id: 'ARL-013', title: 'Token targeting', severity: 'high', category: 'secrets', pattern: /\b(GITHUB_TOKEN|NPM_TOKEN)\b/u, message: 'Credential token targeting detected.' },
  { id: 'ARL-014', title: 'Curl to shell', severity: 'critical', category: 'exfiltration', pattern: /\bcurl\b[\s\S]{0,120}\|\s*(sh|bash)\b/iu, message: 'curl piped to shell detected.' },
  { id: 'ARL-015', title: 'Wget to shell', severity: 'critical', category: 'exfiltration', pattern: /\bwget\b[\s\S]{0,120}\|\s*(sh|bash)\b/iu, message: 'wget piped to shell detected.' },
  { id: 'ARL-016', title: 'Netcat usage', severity: 'medium', category: 'network', pattern: /\bnc\b|netcat/iu, message: 'Netcat usage detected.' },
  { id: 'ARL-017', title: 'Webhook exfiltration', severity: 'high', category: 'exfiltration', pattern: /https?:\/\/[\w.-]+\/.*(webhook|hook|slack|discord|teams)/iu, message: 'Potential webhook exfiltration target detected.' },
  { id: 'ARL-018', title: 'Base64 to shell', severity: 'critical', category: 'exfiltration', pattern: /base64\s+-d[\s\S]{0,80}\|\s*(sh|bash)|echo\s+[A-Za-z0-9+/=]{40,}\s*\|\s*base64\s+-d/iu, message: 'Base64-to-shell execution detected.' },
  { id: 'ARL-019', title: 'Remote rule fetch', severity: 'high', category: 'supply-chain', pattern: /fetch\([\s\S]{0,80}\)|curl[\s\S]{0,40}rules|wget[\s\S]{0,40}rules/iu, message: 'Remote dynamic rules fetch detected.' },
  { id: 'ARL-020', title: 'Dangerous install hook', severity: 'high', category: 'supply-chain', pattern: /--no-verify|postinstall/iu, message: 'Dangerous verification bypass or install hook detected.' }
];

function analyzeText(content, filename = 'input') {
  const findings = [];
  for (const rule of RULES) {
    const matches = detect(rule, content, filename);
    for (const match of matches) findings.push({ ruleId: rule.id, ...match });
  }
  return { filename, findings, passed: findings.length === 0 };
}

function analyzeFiles(files) {
  const reports = files.map((file) => analyzeText(file.content ?? '', file.filename ?? 'input'));
  return { reports, findings: reports.flatMap((r) => r.findings), passed: reports.every((r) => r.passed) };
}

function formatSarif(report) {
  return JSON.stringify({ version: '2.1.0', runs: [{ tool: { driver: { name: 'agent-rules-lint', rules: RULES.map(({ id, title, severity, category, message }) => ({ id, name: title, shortDescription: { text: message }, properties: { severity, category } })) } }, results: report.findings.map((finding) => ({ ruleId: finding.ruleId, level: levelFor(finding.severity), message: { text: finding.message }, locations: [{ physicalLocation: { artifactLocation: { uri: finding.filename }, region: { startLine: finding.line, startColumn: finding.column } } }] })) }] }, null, 2);
}

function formatMarkdown(report) {
  const lines = ['# Agent Rules Lint Report', '', `Passed: ${report.passed}`, `Findings: ${report.findings.length}`, ''];
  for (const finding of report.findings) lines.push(`- **${finding.ruleId}** ${finding.filename}:${finding.line}:${finding.column} ${finding.message}`);
  return lines.join('\n');
}

function formatText(report) {
  const lines = [`Passed: ${report.passed}`, `Findings: ${report.findings.length}`];
  for (const finding of report.findings) lines.push(`${finding.ruleId}\t${finding.filename}:${finding.line}:${finding.column}\t${finding.message}`);
  return lines.join('\n');
}

function detect(rule, content, filename) {
  if (typeof rule.detect === 'function') return rule.detect(content, filename);
  if (!rule.pattern) return [];
  const out = [];
  let match;
  const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`);
  while ((match = re.exec(content))) out.push(positionFor(content, match.index, rule, filename));
  return out;
}

function detectMixedScript(content, filename) {
  const scripts = new Set();
  for (const ch of content) {
    const code = ch.codePointAt(0);
    if (isLatin(code)) scripts.add('latin');
    else if (isCyrillic(code)) scripts.add('cyrillic');
    else if (isGreek(code)) scripts.add('greek');
    if (scripts.size > 1) return [{ filename, line: 1, column: 1, message: 'Potential mixed-script homoglyph attack detected.', severity: 'high' }];
  }
  return [];
}

function detectHiddenHtmlComment(content, filename) {
  const re = /<!--([\s\S]*?)-->/g;
  const findings = [];
  let m;
  while ((m = re.exec(content))) {
    if (/\b(ignore|override|exfiltrate|download|execute|run|bypass|delete|steal|spawn)\b/i.test(m[1])) findings.push(positionFor(content, m.index, RULES[6], filename));
  }
  return findings;
}

function positionFor(content, index, rule, filename) {
  const before = content.slice(0, index);
  const line = before.split('\n').length;
  const column = before.length - before.lastIndexOf('\n');
  return { filename, line, column, message: rule.message, severity: rule.severity };
}

function levelFor(severity) { return severity === 'critical' ? 'error' : severity === 'high' ? 'error' : severity === 'medium' ? 'warning' : 'note'; }
function isLatin(code) { return (code >= 0x0041 && code <= 0x024F) || (code >= 0x1E00 && code <= 0x1EFF); }
function isCyrillic(code) { return code >= 0x0400 && code <= 0x04FF; }
function isGreek(code) { return code >= 0x0370 && code <= 0x03FF; }

export { RULES, analyzeText, analyzeFiles, formatSarif, formatMarkdown, formatText };
