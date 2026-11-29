import fs from 'node:fs';
import path from 'node:path';

const lockPath = path.resolve(process.cwd(), 'package-lock.json');
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
const packages = Object.entries(lock.packages || {});

const copyleft = [];
const unknown = [];

for (const [pkgPath, meta] of packages) {
  if (!pkgPath) continue;
  const lic = String(meta.license || 'UNKNOWN');
  if (lic.toLowerCase().includes('gpl')) {
    copyleft.push({ pkg: pkgPath, version: meta.version, license: lic });
  } else if (lic === 'UNKNOWN') {
    unknown.push({ pkg: pkgPath, version: meta.version });
  }
}

console.log(`Scanned ${packages.length} lockfile entries.`);
console.log('Copyleft / GPL / LGPL entries:', JSON.stringify(copyleft, null, 2));
console.log(`Entries without declared license in lockfile: ${unknown.length}`);
