// Download locally bundled, CC0 Poly Haven glTF assets before the Vite build.
// The app loads only these local files at runtime; it never hotlinks the asset API.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.join(root, 'public', 'assets', 'models');
const userAgent = 'ORYTH-Android-App/2.1.7 (https://github.com/volpeslaorg-cmd/oryth; locally bundled 3D planet structures)';
const assets = [
  'dead_tree_trunk',
  'modular_wooden_pier',
  'modular_urban_apartments_facade',
  'modular_electricity_poles',
  'modular_factory_facade',
  'vintage_spacecraft_instrument',
  'modular_fort_01',
];

async function requestJson(url) {
  const response = await fetch(url, { headers: { 'User-Agent': userAgent } });
  if (!response.ok) throw new Error(`Poly Haven API returned HTTP ${response.status} for ${url}`);
  return response.json();
}

async function downloadFile(file, destination) {
  if (!file?.url || !/^https:\/\/(dl|cdn)\.polyhaven\.org\//.test(file.url)) {
    throw new Error(`Unexpected Poly Haven download URL for ${destination}`);
  }
  const response = await fetch(file.url, { headers: { 'User-Agent': userAgent } });
  if (!response.ok) throw new Error(`Download failed with HTTP ${response.status}: ${file.url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error(`Empty Poly Haven file: ${file.url}`);
  if (file.md5) {
    const actual = createHash('md5').update(bytes).digest('hex');
    if (actual.toLowerCase() !== file.md5.toLowerCase()) {
      throw new Error(`Checksum mismatch for ${destination}`);
    }
  }
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, bytes);
  return bytes.length;
}

const credits = [
  '# ORYTH bundled 3D assets',
  '',
  'All listed models are sourced from Poly Haven and distributed under CC0 1.0.',
  'Source: https://polyhaven.com/',
  'The models and their PBR texture dependencies are downloaded at build time and bundled locally.',
  '',
];

for (const slug of assets) {
  const destination = path.join(outputRoot, slug);
  const marker = path.join(destination, 'model.gltf');
  if (await fs.stat(marker).then(() => true).catch(() => false)) {
    const stat = await fs.stat(marker);
    if (stat.size > 100) {
      console.log(`Using cached Poly Haven model: ${slug}`);
      credits.push(`- ${slug}: https://polyhaven.com/a/${slug}`);
      continue;
    }
  }

  const files = await requestJson(`https://api.polyhaven.com/files/${slug}`);
  const resolutions = ['1k', '2k', '4k', '8k'];
  const resolution = resolutions.find((key) => files.gltf?.[key]?.gltf?.url);
  if (!resolution) throw new Error(`No downloadable glTF variant found for Poly Haven asset ${slug}`);
  const gltf = files.gltf[resolution].gltf;
  await downloadFile(gltf, marker);

  for (const [relativeName, dependency] of Object.entries(gltf.include ?? {})) {
    const safeRelative = path.normalize(relativeName);
    if (path.isAbsolute(safeRelative) || safeRelative.startsWith('..')) {
      throw new Error(`Unsafe dependency path in Poly Haven asset ${slug}: ${relativeName}`);
    }
    await downloadFile(dependency, path.join(destination, safeRelative));
  }

  console.log(`Bundled ${slug} (${resolution}, ${Object.keys(gltf.include ?? {}).length} dependencies)`);
  credits.push(`- ${slug}: https://polyhaven.com/a/${slug}`);
}

await fs.mkdir(path.join(root, 'public', 'assets'), { recursive: true });
await fs.writeFile(path.join(root, 'public', 'assets', 'ASSETS_LICENSE.md'), credits.join('\n') + '\n');
console.log('Poly Haven CC0 model and texture bundle is ready.');
