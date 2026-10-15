// SPDX-License-Identifier: GPL-2.0-only
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ALLOWED = new Set(['MIT','BSD','BSD-2-Clause','BSD-3-Clause','ISC','0BSD','Zlib',
  'LGPL','LGPL-2.0','LGPL-2.0-only','LGPL-2.1','LGPL-2.1-only','LGPL-2.1-or-later','GPL-2.0','GPL-2.0-only']);
export function checkLicense(pkg) {
  const license = typeof pkg.license === 'object' ? pkg.license.type : pkg.license;
  // OR permits choosing a compatible offered licence; AND requires all.
  const alternatives = String(license || '').replace(/[()]/g,'').split(/\s+OR\s+/);
  if (!alternatives.some(alt => alt.split(/\s+AND\s+/).every(item => ALLOWED.has(item.trim())))) {
    throw new Error(`Disallowed browser license: ${pkg.name}@${pkg.version}: ${license || 'UNKNOWN'}`);
  }
  return true;
}
export function bundledPackage(id, io = fs) {
  if (!id.includes('/node_modules/') || id.startsWith('\0')) return null;
  let dir = path.dirname(id.split('?')[0]);
  while (dir !== path.dirname(dir)) {
    const filename = path.join(dir,'package.json');
    if (io.existsSync(filename)) {
      const p = JSON.parse(io.readFileSync(filename,'utf8'));
      if (p.name) return {name:p.name,version:p.version,license:p.license};
    }
    dir = path.dirname(dir);
  }
  throw new Error(`Unable to identify bundled module: ${id}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const filename = process.argv[2] || 'artifacts/binaural-studio/dist/public/client-licenses.json';
  const packages = JSON.parse(fs.readFileSync(filename,'utf8'));
  packages.forEach(checkLicense);
  console.log(`Client license audit passed (${packages.length} bundled packages).`);
}
