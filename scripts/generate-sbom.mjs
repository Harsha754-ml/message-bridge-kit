import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const lockPath = path.resolve(process.cwd(), 'package-lock.json');
const outPath = path.resolve(process.cwd(), 'legal', 'SBOM.spdx.json');
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));

const packages = [];
for (const [pkgPath, meta] of Object.entries(lock.packages || {})) {
  if (!pkgPath) continue;
  const name = pkgPath.replace(/^node_modules\//, '');
  const spdxId = `SPDXRef-${crypto.createHash('sha1').update(pkgPath).digest('hex').slice(0, 12)}`;
  packages.push({
    name,
    SPDXID: spdxId,
    versionInfo: meta.version || '0.0.0',
    downloadLocation: meta.resolved || 'NOASSERTION',
    licenseDeclared: meta.license || 'NOASSERTION',
    licenseConcluded: meta.license || 'NOASSERTION',
    copyrightText: 'NOASSERTION',
  });
}

const sbom = {
  spdxVersion: 'SPDX-2.3',
  dataLicense: 'CC0-1.0',
  SPDXID: 'SPDXRef-DOCUMENT',
  name: 'messagebridge-kit-sbom',
  documentNamespace: 'https://example.invalid/spdx/messagebridge-kit-2026-11-29',
  creationInfo: {
    created: '2026-11-29T00:00:00Z',
    creators: ['Tool: scripts/generate-sbom.mjs'],
  },
  packages,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(sbom, null, 2) + '\n', 'utf8');
console.log(`Generated ${outPath} with ${packages.length} SPDX packages.`);
