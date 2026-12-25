// Download NASA lesson imagery into the app bundle before every production build.
// The Android app reads these local files; it never hotlinks NASA at runtime.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'images', 'astronomy');
await fs.mkdir(out, { recursive: true });
const assets = {
  "solar-system.jpg": "https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia01/pia01341/PIA01341.jpg?fit=clip&h=1536&w=1536",
  "westerlund-2.png": "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/webb/outreach/migrated/2015/STScI-01HVVJ3323K88AAQ75GZP00HSW.png?fit=clip&h=2000&w=2000",
  "pillars-of-creation.png": "https://science.nasa.gov/wp-content/uploads/2023/09/hubble-pilars.png",
  "black-holes.jpg": "https://science.nasa.gov/wp-content/uploads/2023/09/nustar150108a-1.jpg",
  "m81-galaxy.jpg": "https://science.nasa.gov/wp-content/uploads/2023/09/ssc2019-15b-med.jpg",
  "hubble-deep-field.png": "https://science.nasa.gov/wp-content/uploads/2023/09/hubble-3.png"
};
for (const [filename, url] of Object.entries(assets)) {
  const target = path.join(out, filename);
  if (await fs.stat(target).then(() => true).catch(() => false)) {
    const existing = await fs.stat(target);
    if (existing.size > 12_000) continue;
  }
  let response;
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(url, { headers: { 'User-Agent': 'ORYTH-Android-App/1.0 (NASA image attribution preserved)' } });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${filename}`);
      const type = response.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw new Error(`Unexpected content type ${type} for ${filename}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 12_000) throw new Error(`Image response too small for ${filename}`);
      await fs.writeFile(target, bytes);
      console.log(`Bundled ${filename} (${Math.round(bytes.length / 1024)} KB)`);
      lastError = undefined;
      break;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  if (lastError) throw new Error(`Could not bundle NASA image ${filename}: ${lastError.message}`);
}
