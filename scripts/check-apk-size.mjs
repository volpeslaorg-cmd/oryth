import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const apkPath = process.argv[2];
if (!apkPath) throw new Error('Usage: node scripts/check-apk-size.mjs <apk-path>');
if (!fs.existsSync(apkPath)) throw new Error(\`APK not found: \${apkPath}\`);

const MAX_APK_BYTES = 8_000_000;
const stat = fs.statSync(apkPath);
console.log(\`APK size: \${stat.size.toLocaleString('en-US')} bytes (limit: \${MAX_APK_BYTES.toLocaleString('en-US')} bytes).\`);
if (stat.size > MAX_APK_BYTES) {
  throw new Error(\`APK exceeds the strict 8,000,000-byte limit by \${stat.size - MAX_APK_BYTES} bytes.\`);
}

const astronomyDir = path.resolve('dist/images/astronomy');
const expected = [
  'solar-system.webp',
  'westerlund-2.webp',
  'pillars-of-creation.webp',
  'black-holes.webp',
  'm81-galaxy.webp',
  'hubble-deep-field.webp',
];
for (const filename of expected) {
  if (!fs.existsSync(path.join(astronomyDir, filename))) {
    throw new Error(\`Missing optimized astronomy image in dist: \${filename}\`);
  }
}
const walk = (dir) => fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    })
  : [];
const maps = walk('dist').filter((file) => file.endsWith('.map'));
if (maps.length) throw new Error(\`Source maps must not be included in the production web bundle: \${maps.join(', ')}\`);

const listing = spawnSync('unzip', ['-Z1', apkPath], { encoding: 'utf8' });
if (listing.status !== 0) throw new Error(\`Could not inspect APK archive: \${listing.stderr || listing.error || 'unzip failed'}\`);
const astronomyEntries = listing.stdout.split(/\r?\n/).filter((entry) => /images\/astronomy\//i.test(entry));
const originals = astronomyEntries.filter((entry) => /\.(png|jpe?g)$/i.test(entry));
if (originals.length) throw new Error(\`Original astronomy images were copied into the APK: \${originals.join(', ')}\`);
const packagedWebp = astronomyEntries.filter((entry) => /\.webp$/i.test(entry));
if (packagedWebp.length !== expected.length) {
  throw new Error(\`Expected \${expected.length} optimized astronomy WebP files in APK, found \${packagedWebp.length}.\`);
}
console.log(\`Verified all \${expected.length} astronomy WebP files are packaged; no original astronomy PNG/JPG files or source maps found.\`);
