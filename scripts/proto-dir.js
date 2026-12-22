/** Where a prototype's code lives, and a fingerprint of it. Shared by proto-meta.js and proto-audit.js. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const routes = fs.readFileSync(path.join(ROOT, 'src/app/app.routes.ts'), 'utf8');
const registry = fs.readFileSync(path.join(ROOT, 'src/app/proto-registry.ts'), 'utf8');

const slugs = [...registry.matchAll(/slug:\s*'([^']+)'/g)].map(m => m[1]);

/** Folder of the component the route lazy-loads, e.g. src/app/prototypes/docs-ai-search */
function dirFor(slug) {
  const re = new RegExp(`path:\\s*'${slug.replace(/[-]/g, '\\-')}'[\\s\\S]{0,300}?import\\('\\./([^']+)'\\)`);
  const m = routes.match(re);
  if (m) return path.posix.dirname(`src/app/${m[1]}`);
  const fallback = `src/app/prototypes/${slug}`;
  return fs.existsSync(path.join(ROOT, fallback)) ? fallback : null;
}

/** 12-char hash of the prototype folder (code and styles, no tests); null when there is no folder */
function hashFor(slug) {
  const dir = dirFor(slug);
  if (!dir) return null;
  const hash = crypto.createHash('sha256');
  const files = fs.readdirSync(path.join(ROOT, dir), { recursive: true })
    .map(f => f.split(path.sep).join('/'))
    .filter(f => /\.(ts|html|scss|css)$/.test(f) && !f.endsWith('.spec.ts'))
    .sort();
  for (const f of files) {
    hash.update(f + '\0' + fs.readFileSync(path.join(ROOT, dir, f), 'utf8').replace(/\r\n/g, '\n') + '\0');
  }
  return hash.digest('hex').slice(0, 12);
}

module.exports = { ROOT, slugs, dirFor, hashFor };
