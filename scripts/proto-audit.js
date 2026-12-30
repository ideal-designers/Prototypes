#!/usr/bin/env node
/**
 * Usability audits of prototypes: scoring and publishing.
 * The evaluation itself is done by Claude (.claude/skills/proto-usability-audit).
 *
 *   node scripts/proto-audit.js check <slug>     validate .audits/<slug>.json and print the ESQ
 *   node scripts/proto-audit.js publish [slug]   publish it to the dashboard (no slug = all unpublished)
 *   node scripts/proto-audit.js login <email>    sign in once, lasts 30 days (code from the email)
 *   node scripts/proto-audit.js fail <slug> <why> cloud run only: report that the audit could not be done
 *   node scripts/proto-audit.js refresh          re-audit prototypes that changed since their audit (production builds)
 *   node scripts/proto-audit.js hashes           write src/app/proto-hashes.generated.ts (runs in build:proto)
 *
 * A cloud run publishes with PROTO_AUDIT_TOKEN instead of a login.
 * Reports never go into git: the repo is public. .audits/ is gitignored.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, slugs, hashFor } = require('./proto-dir');

const SITE = process.env.PROTO_SITE || 'https://prototypes-psi-ochre.vercel.app';
const AUDITS = path.join(ROOT, '.audits');
const SESSION = path.join(os.homedir(), '.config', 'fvdr-prototypes', 'session');
const LOGIN_HINT = 'Not signed in. Run in your terminal, then publish again:\n  node scripts/proto-audit.js login <work email>';

/** Items per heuristic H1–H10 in the usability-audit checklist */
const ITEM_COUNTS = [9, 9, 8, 10, 10, 4, 4, 3, 6, 7];
const PERSONAS = ['Chris', 'Jim', 'Catarina', 'Paul', 'Michael'];
/** Quality points: Yes = 4, S1 = 3 … S4 = 0 (esq-scoring.md) */
const POINTS = { S1: 3, S2: 2, S3: 1, S4: 0 };

const MAX_REFRESH = 5;

const fail = (msg, code = 1) => { console.error(msg); process.exit(code); };
const fileFor = (slug) => path.join(AUDITS, `${slug}.json`);

/** Validates an audit and computes the scores, so the model never does the arithmetic */
function score(audit) {
  const errors = [];
  if (!PERSONAS.includes(audit.persona)) errors.push(`persona must be one of ${PERSONAS.join(', ')}`);
  for (const f of ['scope', 'summary']) if (!audit[f] || typeof audit[f] !== 'string') errors.push(`${f} is required`);
  if (!Array.isArray(audit.recommendations) || audit.recommendations.some(r => typeof r !== 'string')) {
    errors.push('recommendations must be a list of strings');
  }
  const items = new Map((Array.isArray(audit.items) ? audit.items : []).map(i => [i.id, i]));
  const known = new Set();
  const issues = { S1: 0, S2: 0, S3: 0, S4: 0 };

  const heuristics = ITEM_COUNTS.map((count, h) => {
    let points = 0, applicable = 0;
    for (let n = 1; n <= count; n++) {
      const id = `${h + 1}.${n}`;
      known.add(id);
      const item = items.get(id);
      if (!item) { errors.push(`item ${id} is missing`); continue; }
      if (item.result === 'na') continue;
      applicable++;
      if (item.result === 'yes') { points += 4; continue; }
      if (item.result !== 'no') { errors.push(`item ${id}: result must be yes, no or na`); continue; }
      if (!(item.severity in POINTS)) { errors.push(`item ${id}: severity must be S1–S4`); continue; }
      for (const f of ['issue', 'impact', 'fix']) if (!item[f]) errors.push(`item ${id}: ${f} is required`);
      points += POINTS[item.severity];
      issues[item.severity]++;
    }
    return applicable ? Math.round((points / (applicable * 4)) * 100) : null; // null = nothing applies
  });
  for (const id of items.keys()) if (!known.has(id)) errors.push(`item ${id} is not in the checklist`);

  const scored = heuristics.filter(v => v !== null);
  if (!scored.length) errors.push('no applicable items');
  const esq = Math.round(scored.reduce((a, b) => a + b, 0) / (scored.length || 1));
  return { errors, esq, heuristics, issues };
}

function load(slug) {
  if (!slugs.includes(slug)) fail(`Unknown prototype '${slug}'. See src/app/proto-registry.ts`);
  if (!fs.existsSync(fileFor(slug))) fail(`No audit at .audits/${slug}.json`);
  let audit;
  try { audit = JSON.parse(fs.readFileSync(fileFor(slug), 'utf8')); } catch (e) { fail(`.audits/${slug}.json: ${e.message}`); }
  const result = score(audit);
  if (result.errors.length) fail(`.audits/${slug}.json is not valid:\n  ${result.errors.join('\n  ')}`);
  return { audit, result };
}

const line = (slug, r) =>
  `${slug}: ESQ ${r.esq} · ` + Object.entries(r.issues).reverse().map(([s, n]) => `${s} ${n}`).join(' · ');

const post = (body) =>
  fetch(`${SITE}/api/audits`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.PROTO_AUDIT_TOKEN
        ? { 'X-Audit-Token': process.env.PROTO_AUDIT_TOKEN }
        : { Cookie: `proto_session=${fs.readFileSync(SESSION, 'utf8').trim()}` }),
    },
    body: JSON.stringify(body),
  });

async function publish(slug) {
  const { audit, result } = load(slug);
  if (!process.env.PROTO_AUDIT_TOKEN && !fs.existsSync(SESSION)) fail(LOGIN_HINT, 2);
  const sourceHash = audit.sourceHash || hashFor(slug);
  const report = {
    persona: audit.persona,
    scope: audit.scope,
    summary: audit.summary,
    recommendations: audit.recommendations,
    heuristics: result.heuristics,
    issues: result.issues,
    items: audit.items,
  };
  const res = await post({ slug, esq: result.esq, sourceHash, report });
  if (res.status === 401) fail(process.env.PROTO_AUDIT_TOKEN ? 'The run token is wrong or has expired.' : LOGIN_HINT, 2);
  if (!res.ok) fail(`Could not publish ${slug}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  fs.writeFileSync(fileFor(slug), JSON.stringify({ ...audit, sourceHash, publishedAt: new Date().toISOString() }, null, 2));
  console.log(`Published ${line(slug, result)}\n${SITE}/audits/${slug}`);
}

/** Runs at the end of a production build. Never fails the build: a missed audit is only "Outdated". */
async function refresh() {
  const { canRun, db, startRun } = require('../api/_audit-run');
  if (process.env.VERCEL_ENV !== 'production' || !canRun()) return console.log('audit refresh: skipped');
  try {
    const registry = fs.readFileSync(path.join(ROOT, 'src/app/proto-registry.ts'), 'utf8');
    const noAudit = (slug) => /audit:\s*false/.test(registry.split(`slug: '${slug}'`)[1]?.split(/slug:\s*'/)[0] ?? '');
    const latest = new Map();
    for (const a of await db('prototype_audits?select=slug,source_hash&order=created_at.desc&limit=1000')) {
      if (!latest.has(a.slug)) latest.set(a.slug, a.source_hash);
    }
    const changed = [...latest].filter(([slug, hash]) => slugs.includes(slug) && !noAudit(slug) && hashFor(slug) && hashFor(slug) !== hash);
    // A sweeping change must not start dozens of audits; the rest stay "Outdated" with a button
    for (const [slug] of changed.slice(0, MAX_REFRESH)) {
      const started = await startRun({ slug, reason: 'new-version' });
      console.log(`audit refresh: ${slug} ${started ? 'started' : 'already running'}`);
    }
    if (changed.length > MAX_REFRESH) console.log(`audit refresh: ${changed.length - MAX_REFRESH} more left for the button`);
    if (!changed.length) console.log('audit refresh: nothing changed');
  } catch (e) {
    console.warn(`audit refresh: ${String(e.message).slice(0, 200)}`);
  }
}

async function login(email) {
  if (!email) fail('Usage: node scripts/proto-audit.js login <work email>');
  if (!process.stdin.isTTY) fail('Run this in your own terminal: it asks for the code from the email.', 2);
  const send = (p, body) =>
    fetch(SITE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const errorOf = async (r) => (await r.json().catch(() => ({}))).error || `Request failed (${r.status}).`;
  const sent = await send('/auth/send', { email });
  if (!sent.ok) fail(await errorOf(sent));
  const rl = require('readline/promises').createInterface({ input: process.stdin, output: process.stdout });
  // Ask again on anything that isn't a code (a command pasted twice) or a mistyped one
  let res;
  let question = `Code sent to ${email}. Enter it: `;
  for (let tries = 0; !res?.ok; tries++) {
    if (tries === 5) fail('Too many attempts. Run the command again for a new code.');
    const code = (await rl.question(question)).replace(/\s/g, '');
    if (!/^\d{6,10}$/.test(code)) { question = 'That is not a code. Enter only the digits from the email: '; continue; }
    res = await send('/auth/verify', { email, code });
    if (!res.ok) question = `${await errorOf(res)} Enter the code again: `;
  }
  rl.close();
  const cookie = res.headers.getSetCookie().find(c => c.startsWith('proto_session='));
  if (!cookie) fail('The site did not return a session.');
  fs.mkdirSync(path.dirname(SESSION), { recursive: true, mode: 0o700 });
  fs.writeFileSync(SESSION, cookie.split(';')[0].slice('proto_session='.length), { mode: 0o600 });
  console.log('Signed in for 30 days.');
}

function writeHashes() {
  const hashes = Object.fromEntries(slugs.map(s => [s, hashFor(s)]).filter(([, h]) => h));
  fs.writeFileSync(path.join(ROOT, 'src/app/proto-hashes.generated.ts'),
    `// AUTO-GENERATED by scripts/proto-audit.js hashes — do not edit by hand.
/** Fingerprint of each prototype's code; an audit made on another one is outdated. */
export const PROTO_HASHES: Record<string, string> = ${JSON.stringify(hashes, null, 2)};
`);
  console.log(`proto-hashes: wrote ${Object.keys(hashes).length} entries`);
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'hashes') return writeHashes();
  if (cmd === 'login') return login(arg);
  if (cmd === 'refresh') return refresh();
  if (cmd === 'fail' && arg && process.env.PROTO_AUDIT_TOKEN) {
    const res = await post({ action: 'fail', slug: arg, error: process.argv.slice(4).join(' ') });
    return console.log(res.ok ? 'Reported.' : `Could not report: ${res.status}`);
  }
  if (cmd === 'check' && arg) {
    const { audit, result } = load(arg);
    // Remember which code was audited, in case the prototype changes before publishing
    if (!audit.sourceHash) fs.writeFileSync(fileFor(arg), JSON.stringify({ ...audit, sourceHash: hashFor(arg) }, null, 2));
    return console.log(line(arg, result));
  }
  if (cmd === 'publish') {
    if (arg) return publish(arg);
    const pending = !fs.existsSync(AUDITS) ? [] : fs.readdirSync(AUDITS)
      .filter(f => f.endsWith('.json') && !JSON.parse(fs.readFileSync(path.join(AUDITS, f), 'utf8')).publishedAt)
      .map(f => f.slice(0, -5));
    if (!pending.length) return console.log('Nothing to publish.');
    for (const slug of pending) await publish(slug);
    return;
  }
  fail('Usage: node scripts/proto-audit.js check <slug> | publish [slug] | login <email> | hashes');
}

main().catch(e => fail(e.message));
