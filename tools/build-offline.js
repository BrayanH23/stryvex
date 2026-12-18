// Keep the source checkout and the bundled app usable as static offline sites.
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

for (const path of ['widgets', 'media', 'icons', 'manifest.json']) {
  cpSync(path, 'dist/' + path, { recursive: true });
}

// The manifest's icons, scope and start URL resolve relative to the app root.
const index = readFileSync('dist/index.html', 'utf8')
  .replace(/href="[^"]*assets\/manifest-[^"]+\.json"/, 'href="./manifest.json"');
writeFileSync('dist/index.html', index);

const assets = readdirSync('dist/assets').map(name => './assets/' + name);
const version = createHash('sha256').update(assets.join('\n')).digest('hex').slice(0, 12);
const worker = readFileSync('sw.js', 'utf8')
  .replace(/const VERSION = '([^']+)'/, `const VERSION = '$1-${version}'`)
  .replace(/  '\.\/src\/[^']+',\n/g, '')
  .replace('const APP_FILES = [', 'const APP_FILES = [' + JSON.stringify(assets).slice(1, -1) + ',');
writeFileSync('dist/sw.js', worker);
