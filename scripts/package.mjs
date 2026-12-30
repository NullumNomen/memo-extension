// Packs dist/ into a zip for manual installation (GitHub Releases).
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { zipSync } from 'fflate';

// Public key that gives manual installs the same extension ID on every computer.
// It is left out of dist/, because the Chrome Web Store assigns its own.
const KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA6G2c1ourKngZhVs37DdnUJpcm6mhPIeMmUoAsMeSWE2795DJiqtzPMJtbwSLprK3WwLA7OneIRBVHgpqWMO+7g2XRNN+s4zdp6DxnXtvuVmiH9ELRrX0+ICzs8yFRIbrz9PAnIHHugTc58UiP1+IZ/ONT7l+uTazH20KYkaKIw9TmC+FXe1Z0WgK5XyPbhaqb5uM9DW+Hy2yJnhM9gRH5dyfUEN+CkmbGC+y//gI/324uXQz0vHEc1oSx7xpuYbD8uofBX7UuSTB+qhlJZvzBPKYRwVBAQYK0+sr6z0ObpEVev5jsLhLaxaEJ9hO1+Y8SnkQkwt6lqmcEGUC0CqGqQIDAQAB';

const files = {};
for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  files['MemoDesk/' + relative('dist', path).split(sep).join('/')] = await readFile(path);
}

const manifest = JSON.parse(files['MemoDesk/manifest.json']);
files['MemoDesk/manifest.json'] = Buffer.from(JSON.stringify({ ...manifest, key: KEY }, null, 2) + '\n');

const out = `release/MemoDesk-v${manifest.version}.zip`;
await mkdir('release', { recursive: true });
await writeFile(out, zipSync(files, { level: 9 }));
console.log(out);
