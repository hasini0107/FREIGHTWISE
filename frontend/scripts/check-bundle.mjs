/**
 * Bundle budget check (run after `npm run build`):  npm run check:bundle
 * Fails when the build regresses to one giant bundle: no JS chunk may exceed MAX_CHUNK_KB, the entry chunk must stay
 * small, and every page must be its own lazily loaded chunk.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_CHUNK_KB = 600;
const MAX_ENTRY_KB = 100;
const PAGES = ['Dashboard', 'Advisor', 'Report', 'GlobalView', 'VesselTracking', 'PortIntelligence'];

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const assets = path.join(dist, 'assets');
if (!fs.existsSync(assets)) { console.error('dist/assets not found: run `npm run build` first.'); process.exit(1); }

const js = fs.readdirSync(assets).filter((f) => f.endsWith('.js')).map((f) => ({ f, kb: fs.statSync(path.join(assets, f)).size / 1024 }));
const problems = [];
for (const { f, kb } of js) if (kb > MAX_CHUNK_KB) problems.push(`${f} is ${kb.toFixed(0)} kB (> ${MAX_CHUNK_KB} kB)`);
const entry = js.find(({ f }) => /^index-.*\.js$/.test(f));
if (!entry) problems.push('entry chunk index-*.js not found');
else if (entry.kb > MAX_ENTRY_KB) problems.push(`entry chunk is ${entry.kb.toFixed(0)} kB (> ${MAX_ENTRY_KB} kB)`);
for (const p of PAGES) if (!js.some(({ f }) => f.startsWith(`${p}Page-`))) problems.push(`page chunk ${p}Page-*.js missing (not code-split?)`);

for (const { f, kb } of js.sort((a, b) => b.kb - a.kb)) console.log(`${kb.toFixed(1).padStart(8)} kB  ${f}`);
if (problems.length) { console.error('\nBundle budget FAILED:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log(`\nBundle budget OK (largest chunk <= ${MAX_CHUNK_KB} kB, entry <= ${MAX_ENTRY_KB} kB, ${PAGES.length} lazy page chunks).`);
