// Bundle optimized local NASA lesson images before production builds.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'images', 'astronomy');
await fs.mkdir(out, { recursive: true });

const assets = {
  'solar-system.webp': 'https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia01/pia01341/PIA01341.jpg?fit=clip&h=1536&w=1536',
  'westerlund-2.webp': 'https://assets.science.nasa.gov/dynamicimage/assets/science/missions/webb/outreach/migrated/2015/STScI-01HVVJ3323K88AAQ75GZP00HSW.png?fit=clip&h=2000&w=2000',
  'pillars-of-creation.webp': 'https://science.nasa.gov/wp-content/uploads/2023/09/hubble-pilars.png',
  'black-holes.webp': 'https://science.nasa.gov/wp-content/uploads/2023/09/nustar150108a-1.jpg',
  'm81-galaxy.webp': 'https://science.nasa.gov/wp-content/uploads/2023/09/ssc2019-15b-med.jpg',
  'hubble-deep-field.webp': 'https://science.nasa.gov/wp-content/uploads/2023/09/hubble-3.png',
};

const formatSize = (bytes) => bytes >= 1024 * 1024
  ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
  : `${(bytes / 1024).toFixed(1)} KB`;

for (const [filename, url] of Object.entries(assets)) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'ORYTH-Android-App/1.0 (NASA image attribution preserved)' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${filename}`);
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) throw new Error(`Unexpected content type ${contentType} for ${filename}`);
      const original = Buffer.from(await response.arrayBuffer());
      if (original.length < 12000) throw new Error(`Image response too small for ${filename}`);

      const converted = await sharp(original, { failOn: 'error' })
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 88, effort: 5, smartSubsample: true })
        .toBuffer();
      await fs.writeFile(path.join(out, filename), converted);
      const saved = original.length - converted.length;
      const percent = Math.round((saved / original.length) * 100);
      console.log(`Astronomy image ${filename}: ${formatSize(original.length)} → ${formatSize(converted.length)} (${saved >= 0 ? 'saved' : 'increased'} ${formatSize(Math.abs(saved))}, ${percent}%); output max width 1600px.`);
      lastError = undefined;
      break;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  if (lastError) throw new Error(`Could not bundle NASA image ${filename}: ${lastError.message}`);
}
