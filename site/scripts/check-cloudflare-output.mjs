import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const assetsDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : fileURLToPath(
      new URL('../.cloudflare/output/v1/workers/default/assets', import.meta.url),
    );

const requiredFiles = [
  'index.html',
  'en/index.html',
  'privacy/index.html',
  'en/privacy/index.html',
  'docs/index.html',
  'en/docs/index.html',
  'docs/extension/setup/index.html',
  'en/docs/extension/setup/index.html',
  'docs/sdk/browser/index.html',
  'docs/sdk/node/index.html',
  'en/docs/sdk/node/index.html',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'robots.txt',
  'sakutto-init.js',
];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(file)));
    } else if (entry.isFile()) {
      files.push(file);
    }
  }
  return files;
}

const failures = [];
let files = [];

try {
  const info = await stat(assetsDir);
  if (!info.isDirectory()) {
    failures.push(`${assetsDir}: not a directory`);
  } else {
    files = await walk(assetsDir);
  }
} catch (error) {
  failures.push(`${assetsDir}: ${error.message}`);
}

if (failures.length === 0 && files.length === 0) {
  failures.push(`${assetsDir}: no static asset files found`);
}

if (files.length > 0) {
  const relativeFiles = files.map((file) => path.relative(assetsDir, file));

  for (const file of requiredFiles) {
    if (!relativeFiles.includes(file)) {
      failures.push(`missing required asset: ${file}`);
      continue;
    }
    const info = await stat(path.join(assetsDir, file));
    if (info.size === 0) {
      failures.push(`empty required asset: ${file}`);
    }
  }

  if (!relativeFiles.some((file) => file.startsWith('pagefind/'))) {
    failures.push('missing pagefind search assets');
  }
  if (!relativeFiles.some((file) => file.startsWith('_astro/') && file.endsWith('.css'))) {
    failures.push('missing built CSS assets');
  }
  if (!relativeFiles.some((file) => file.startsWith('_astro/') && file.endsWith('.js'))) {
    failures.push('missing built JS assets');
  }
  if (
    !relativeFiles.some((file) => /\.(?:png|jpe?g|webp|avif|svg|gif)$/i.test(file))
  ) {
    failures.push('missing image assets');
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`Cloudflare assets ok: ${files.length} files in ${assetsDir}`);
