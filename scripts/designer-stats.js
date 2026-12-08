#!/usr/bin/env node
/**
 * Generates src/app/designer-stats.generated.ts — per-designer contribution data for the
 * dashboard "Statistics" page (/stats), used as evidence in annual reviews.
 *
 * Source of truth is git history (authors normalised via .mailmap, merge commits skipped):
 *   - every human commit: date, author, Claude co-author model (from the
 *     `Co-Authored-By: Claude …` trailer), lines added/removed, conventional-commit type,
 *     prototypes and DS components it touched
 *   - prototypes: who created each one (first human commit in its folder) + when
 *   - DS components: who created each one (first human commit in its folder)
 *
 * Bots (Claude, Claude Daily Audit, github-actions) are not designers and are skipped.
 *
 * Runs in `npm run build:proto`; Vercel builds have no .git, so they keep the committed
 * snapshot — the Proto Meta GitHub Action regenerates and commits it on every push to main.
 * Manually:   node scripts/designer-stats.js
 */
const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'src/app/designer-stats.generated.ts');
const ROUTES = path.join(ROOT, 'src/app/app.routes.ts');
const REGISTRY = path.join(ROOT, 'src/app/proto-registry.ts');
const DS_DIR = 'src/app/shared/ds/components';
const BOT = /^(Claude( Daily Audit)?|github-actions\[bot\])$|\[bot\]$/;

const git = (cmd) => execSync(`git ${cmd}`, {
  cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
}).trim();

let usable = false;
try {
  if (git('rev-parse --is-shallow-repository') === 'true') {
    execSync('git fetch --unshallow --quiet', { cwd: ROOT, stdio: 'ignore', timeout: 60000 });
  }
  usable = git('rev-parse --is-shallow-repository') === 'false';
} catch {}
if (!usable) {
  console.log('designer-stats: no full git history — keeping committed designer-stats.generated.ts');
  process.exit(0);
}

// ── Prototype folders (slug → dir), same resolution as proto-meta.js ──
const slugs = [...fs.readFileSync(REGISTRY, 'utf8').matchAll(/slug:\s*'([^']+)'/g)].map(m => m[1]);
const routes = fs.readFileSync(ROUTES, 'utf8');
function dirFor(slug) {
  const re = new RegExp(`path:\\s*'${slug.replace(/[-]/g, '\\-')}'[\\s\\S]{0,300}?import\\('\\./([^']+)'\\)`);
  const m = routes.match(re);
  if (m) return path.posix.dirname(`src/app/${m[1]}`);
  const fallback = `src/app/prototypes/${slug}`;
  return fs.existsSync(path.join(ROOT, fallback)) ? fallback : null;
}
const protoDirs = slugs
  .map(slug => ({ slug, dir: dirFor(slug) }))
  .filter(p => p.dir && p.dir.startsWith('src/app/prototypes/') && p.dir !== 'src/app/prototypes/ds-showcase');
const slugByDir = new Map(protoDirs.map(p => [p.dir + '/', p.slug]));

const dsComponents = fs.existsSync(path.join(ROOT, DS_DIR))
  ? fs.readdirSync(path.join(ROOT, DS_DIR), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
  : [];

// ── One pass over the whole history ──
const SEP = '\x1e';
const raw = execFileSync('git', [
  'log', '--no-merges', '--use-mailmap', '--numstat',
  '--format=%x1e%H%x09%aI%x09%aN%x09%s%x09%(trailers:key=Co-Authored-By,valueonly,separator=%x1f)',
], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

const authors = [];
const authorIdx = new Map();
const models = [];
const modelIdx = new Map();
const idx = (list, map, v) => {
  if (!map.has(v)) { map.set(v, list.length); list.push(v); }
  return map.get(v);
};

/** Commits: [date, author, model (-1 = none), added, removed, type, protoSlugs[], dsComponents[]] */
const commits = [];
const protoFirst = new Map(); // slug → { a, d } first human commit (walked newest→oldest, so overwrite)
const dsFirst = new Map();

for (const block of raw.split(SEP)) {
  if (!block.trim()) continue;
  const [header, ...rest] = block.split('\n');
  const [, date, author, subject = '', trailers = ''] = header.split('\t');
  if (!author || BOT.test(author)) continue;

  const claude = trailers.split('\x1f')
    .map(t => t.trim())
    .find(t => /^Claude\b/i.test(t) && !/Daily Audit/i.test(t));
  const model = claude ? claude.replace(/\s*<[^>]*>\s*$/, '').replace(/\s*\(.*?\)\s*$/, '').trim() : null;

  let added = 0, removed = 0;
  const protos = new Set(), ds = new Set();
  for (const line of rest) {
    const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
    if (!m) continue;
    const file = m[3].includes('=>') ? m[3].replace(/\{?[^{}]*=> ([^}]*)\}?/, '$1') : m[3];
    if (file.endsWith('.generated.ts') || file.endsWith('package-lock.json')) continue;
    if (m[1] !== '-') added += +m[1];
    if (m[2] !== '-') removed += +m[2];
    for (const [dir, slug] of slugByDir) if (file.startsWith(dir)) protos.add(slug);
    const ds1 = file.match(/^src\/app\/shared\/ds\/components\/([^/]+)\//);
    if (ds1 && dsComponents.includes(ds1[1])) ds.add(ds1[1]);
  }

  const type = (subject.match(/^(\w+)(\(.+?\))?!?:/) || [])[1] || 'other';
  const a = idx(authors, authorIdx, author);
  const d = date.slice(0, 10);
  for (const s of protos) protoFirst.set(s, { a, d });
  for (const c of ds) dsFirst.set(c, { a, d });

  commits.push([d, a, model ? idx(models, modelIdx, model) : -1, added, removed, type.toLowerCase(), [...protos], [...ds]]);
}

commits.reverse(); // oldest → newest

const prototypes = {};
for (const [slug, v] of protoFirst) prototypes[slug] = { author: v.a, created: v.d };
const ds = {};
for (const [name, v] of dsFirst) ds[name] = { author: v.a, created: v.d };

const data = {
  // Date of the newest commit, not "now" — reruns with no new commits produce an identical file
  generatedAt: git('log -1 --format=%cI'),
  authors,
  models,
  commits,
  prototypes,
  dsComponents: ds,
};

const body = `// AUTO-GENERATED by scripts/designer-stats.js — do not edit by hand.
/** [date YYYY-MM-DD, author index, Claude model index (-1 = no Claude), lines added, lines removed,
 *  conventional-commit type, prototype slugs touched, DS components touched] */
export type StatsCommit = [string, number, number, number, number, string, string[], string[]];

export interface DesignerStatsData {
  generatedAt: string;
  /** Human authors (normalised via .mailmap) */
  authors: string[];
  /** Claude models seen in Co-Authored-By trailers */
  models: string[];
  /** Non-merge human commits, oldest first */
  commits: StatsCommit[];
  /** Prototype slug → creator (author index) + date of the first human commit in its folder */
  prototypes: Record<string, { author: number; created: string }>;
  /** DS component folder → creator + date of the first human commit in it */
  dsComponents: Record<string, { author: number; created: string }>;
}

export const DESIGNER_STATS: DesignerStatsData = ${JSON.stringify(data)};
`;
fs.writeFileSync(OUT, body);
console.log(`designer-stats: ${commits.length} commits, ${authors.length} designers → ${path.relative(ROOT, OUT)}`);
