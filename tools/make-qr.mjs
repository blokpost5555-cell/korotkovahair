/*
 * Генератор QR-кода для визитки.
 *   node tools/make-qr.mjs https://your-domain.ru
 *   npm run qr -- https://your-domain.ru
 *
 * Источник: goQR.me API (https://api.qrserver.com). На выходе — локальный SVG.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const url = process.argv[2] || 'https://example.com';
const output = path.resolve(process.argv[3] || 'assets/qr.svg');
const api = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&format=svg&margin=20&data=${encodeURIComponent(url)}`;

const response = await fetch(api);
if (!response.ok) {
  console.error(`Не удалось получить QR: HTTP ${response.status}`);
  process.exit(1);
}

let svg = await response.text();
const escapeXml = (value) => value.replace(/[<>&"']/g, (char) => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
}[char]));
svg = svg
  .replace('<title>QR Code</title>', `<title>QR: ${escapeXml(url)}</title>`)
  .replace('<desc>', `<desc>${escapeXml(url)} - `);

await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, svg, 'utf8');
console.log(`QR → ${output}`);
console.log(`Ссылка внутри QR: ${url}`);
