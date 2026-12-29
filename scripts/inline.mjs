// Folds the built script into one HTML file (dist/zoosmash.html) so the game
// can be hosted or opened as a single file with no network requests.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
let html = readFileSync(join(dist, 'index.html'), 'utf8');
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_m, src) => {
  const code = readFileSync(join(dist, src), 'utf8').replace(/<\/script/g, '<\\/script');
  return `<script type="module">${code}</script>`;
});
writeFileSync(join(dist, 'zoosmash.html'), html);
console.log('wrote dist/zoosmash.html', (html.length / 1024).toFixed(1) + ' KB');
