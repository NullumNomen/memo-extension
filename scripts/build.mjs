// Bundles src/ into dist/, the folder Chrome loads and the store zip is made from.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as esbuild from 'esbuild';

const BUNDLED_PACKAGES = ['marked', 'dompurify', 'tldts', 'tldts-core'];

async function licenses() {
  const parts = await Promise.all(BUNDLED_PACKAGES.map(async (name) => {
    const { version } = JSON.parse(await readFile(`node_modules/${name}/package.json`, 'utf8'));
    for (const file of ['LICENSE', 'LICENSE.md']) {
      const text = await readFile(`node_modules/${name}/${file}`, 'utf8').catch(() => null);
      if (text) return `${name} ${version}\n\n${text.trim()}\n`;
    }
    throw new Error(`No license file found for ${name}`);
  }));
  return parts.join(`\n${'-'.repeat(72)}\n\n`);
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist');
await cp('public', 'dist', { recursive: true });
await cp('LICENSE', 'dist/LICENSE.txt');
for (const page of ['popup', 'manage']) {
  await cp(`src/${page}/${page}.html`, `dist/${page}.html`);
  await cp(`src/${page}/${page}.css`, `dist/${page}.css`);
}
await writeFile('dist/THIRD_PARTY_LICENSES.txt', await licenses());

const options = {
  entryPoints: {
    content: 'src/content/index.ts',
    popup: 'src/popup/index.ts',
    manage: 'src/manage/index.ts',
  },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'chrome110',
  loader: { '.css': 'text' },
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  // Rebuilds scripts only; restart after changing HTML, page CSS or public/
  await (await esbuild.context(options)).watch();
} else {
  await esbuild.build(options);
}
