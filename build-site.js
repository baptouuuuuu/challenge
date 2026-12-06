import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [version, output = '_site'] = process.argv.slice(2);
if (!version || !/^[a-f0-9]{7,40}$/.test(version)) {
  throw new Error('Une révision Git valide est nécessaire pour versionner les fichiers du site.');
}

const files = ['index.html', 'style.css', 'app.js', 'core.js', 'preview.js', 'challenge-sharing.js', 'equipment-audit.js', 'exercise-filters.js', 'exercises.js', 'exercises-data.js', 'legacy-exercises.js', 'repdb-data.js'];
await mkdir(output, {recursive:true});
for (const file of files) {
  let contents = await readFile(file, 'utf8');
  if (file === 'index.html') {
    contents = contents.replace(/(href="style\.css|src="app\.js)"/g, `$1?v=${version}"`);
  } else if (file.endsWith('.js')) {
    contents = contents.replace(/(\b(?:from\s*|import\s*)['"])(\.\/[^'"]+\.js)(['"])/g, `$1$2?v=${version}$3`);
  }
  await writeFile(join(output, file), contents);
}
