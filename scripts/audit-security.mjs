import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'storage', 'test-results']);
const SECRET_PATTERNS = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /AKIA[0-9A-Z]{16}/,
  /ghp_[A-Za-z0-9]{36}/,
];

let hits = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(ts|tsx|js|mjs|json|yaml|yml|md)$/.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      for (const re of SECRET_PATTERNS) {
        if (re.test(content)) {
          console.error(`Potential secret pattern ${re} in ${full}`);
          hits += 1;
        }
      }
    }
  }
}

walk(ROOT);
if (hits > 0) {
  process.exit(1);
}
console.log('Security static secret scan passed (0 hardcoded private keys/tokens found).');
