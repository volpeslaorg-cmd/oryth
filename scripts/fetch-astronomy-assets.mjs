// Bundle optimized local NASA lesson images before production builds.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'images', 'astronomy');
const comparisonDir = path.join(root, '.oryth-build', 'astronomy-comparison');
await fs.rm(out, { recursive: true, force: true });
await fs.rm(comparisonDir, { recursive: true, force: true });
await fs.mkdir(out, { recursive: true });
await fs.mkdir(comparisonDir, { recursive: true });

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

      const originalMeta = await sharp(original, { failOn: 'error' }).metadata();
      const converted = await sharp(original, { failOn: 'error' })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80, effort: 6, smartSubsample: true })
        .toBuffer();
      const outputMeta = await sharp(converted).metadata();
      await fs.writeFile(path.join(out, filename), converted);

      // Create a review-only side-by-side image. Original bytes remain in memory and
      // are never copied into public/, dist/, or the Android app.
      const [before, after] = await Promise.all([
        sharp(original, { failOn: 'error' }).rotate().resize({ width: 620, height: 590, fit: 'inside' }).jpeg({ quality: 84 }).toBuffer(),
        sharp(converted).resize({ width: 620, height: 590, fit: 'inside' }).jpeg({ quality: 84 }).toBuffer(),
      ]);
      const [beforeMeta, afterMeta] = await Promise.all([sharp(before).metadata(), sharp(after).metadata()]);
      const label = Buffer.from(`<svg width="1280" height="76" xmlns="http://www.w3.org/2000/svg"><rect width="1280" height="76" fill="#101a2a"/><text x="320" y="48" text-anchor="middle" fill="#ffffff" font-size="30" font-family="Arial">ORIGINAL</text><text x="960" y="48" text-anchor="middle" fill="#ffffff" font-size="30" font-family="Arial">OPTIMIZED WEBP · Q80</text></svg>`);
      const beforeLeft = Math.floor((640 - (beforeMeta.width || 620)) / 2);
      const afterLeft = 640 + Math.floor((640 - (afterMeta.width || 620)) / 2);
      const beforeTop = 82 + Math.floor((600 - (beforeMeta.height || 590)) / 2);
      const afterTop = 82 + Math.floor((600 - (afterMeta.height || 590)) / 2);
      await sharp({ create: { width: 1280, height: 682, channels: 3, background: '#07111e' } })
        .composite([
          { input: label, left: 0, top: 0 },
          { input: before, left: beforeLeft, top: beforeTop },
          { input: after, left: afterLeft, top: afterTop },
        ])
        .jpeg({ quality: 86, mozjpeg: true })
        .toFile(path.join(comparisonDir, filename.replace(/\.webp$/i, '-comparison.jpg')));

      const saved = original.length - converted.length;
      const percent = Math.round((saved / original.length) * 100);
      console.log(
        `Astronomy image ${filename}: ${formatSize(original.length)} ${originalMeta.width}x${originalMeta.height} → ${formatSize(converted.length)} ${outputMeta.width}x${outputMeta.height} (saved ${formatSize(Math.abs(saved))}, ${percent}%; max edge 1600px; WebP Q80).`,
      );
      lastError = undefined;
      break;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  if (lastError) throw new Error(`Could not bundle NASA image ${filename}: ${lastError.message}`);
}

console.log(`Created ${Object.keys(assets).length} side-by-side astronomy image comparisons in .oryth-build/astronomy-comparison/.`);
