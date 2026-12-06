import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('deployment versions the entry points and all local module imports', async () => {
  const output = await mkdtemp(join(tmpdir(), 'challenge-site-'));
  try {
    const version = 'abcdef1234567890';
    execFileSync(process.execPath, ['build-site.js', version, output]);
    const html = await readFile(join(output, 'index.html'), 'utf8');
    assert.match(html, new RegExp(`href="style\\.css\\?v=${version}"`));
    assert.match(html, new RegExp(`src="app\\.js\\?v=${version}"`));
    const files = await readdir(output);
    for (const file of files.filter(name => name.endsWith('.js'))) {
      const source = await readFile(join(output, file), 'utf8');
      for (const match of source.matchAll(/\b(?:from\s*|import\s*)['"](\.\/[^'"]+)['"]/g)) {
        const [path, query] = match[1].split('?');
        assert.equal(query, `v=${version}`, `${file}: ${match[1]}`);
        assert.ok(files.includes(path.slice(2)), `${file}: ${path}`);
      }
    }
  } finally {
    await rm(output, {recursive:true, force:true});
  }
});
