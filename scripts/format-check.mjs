import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'storage', 'test-results']);
let issues = 0;

function check(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) check(full);
    else if (/\.(ts|tsx|js|mjs|json|yaml|md)$/.test(entry.name)) {
      const raw = fs.readFileSync(full, 'utf8');
      if (raw.includes('\u0000')) {
        console.error(`Null byte detected in ${full}`);
        issues += 1;
      }
    }
  }
}

check(ROOT);
if (issues > 0) process.exit(1);
console.log('Format check passed.');
