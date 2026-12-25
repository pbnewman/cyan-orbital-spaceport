#!/usr/bin/env node
// Static build check: syntax + local import resolution + index importmap targets.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
let failures = 0;
let totalBytes = 0;

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(js|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(path.join(ROOT, 'src')).sort();
files.push(path.join(ROOT, 'server.mjs'), path.join(ROOT, 'tools', 'shot.mjs'), path.join(ROOT, 'tools', 'build.mjs'));

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const src = fs.readFileSync(file, 'utf8');
  totalBytes += src.length;
  const chk = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (chk.status !== 0) {
    failures++;
    console.error(`SYNTAX FAIL ${rel}\n${(chk.stderr || '').trim()}`);
    continue;
  }
  const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
  for (const spec of imports) {
    if (spec.startsWith('three') || spec.startsWith('node:')) continue;
    if (!spec.startsWith('.')) { console.warn(`non-local import ${spec} in ${rel}`); continue; }
    const target = path.resolve(path.dirname(file), spec);
    if (!fs.existsSync(target)) {
      failures++;
      console.error(`MISSING IMPORT ${rel} -> ${spec}`);
    }
  }
}

const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const checks = [
  ['three map', /"three":\s*"\.\/node_modules\/three\/build\/three\.module\.js"/.test(index), path.join(ROOT, 'node_modules/three/build/three.module.js')],
  ['addons map', /"three\/addons\/":\s*"\.\/node_modules\/three\/examples\/jsm\/"/.test(index), path.join(ROOT, 'node_modules/three/examples/jsm/postprocessing/EffectComposer.js')],
  ['main entry', /src="\.\/src\/main\.js"/.test(index), path.join(ROOT, 'src/main.js')],
];
for (const [name, ok, target] of checks) {
  if (!ok || !fs.existsSync(target)) { failures++; console.error(`INDEX FAIL ${name} (${target})`); }
}

console.log(`build check: ${files.length} JS files, ${(totalBytes / 1024).toFixed(1)} KiB, ${failures === 0 ? 'OK' : failures + ' FAILURE(S)'}`);
if (failures) process.exit(1);
