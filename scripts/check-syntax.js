const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ejs = require('ejs');

const root = path.resolve(__dirname, '..');
const ignored = new Set(['node_modules', '.git', 'coverage', 'dist']);
const jsFiles = [];
const ejsFiles = [];

function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) visit(path.join(directory, entry.name));
    } else if (entry.isFile()) {
      const fullPath = path.join(directory, entry.name);
      if (entry.name.endsWith('.js')) jsFiles.push(fullPath);
      if (entry.name.endsWith('.ejs')) ejsFiles.push(fullPath);
    }
  }
}

visit(root);

let failures = 0;

for (const file of jsFiles) {
  try {
    const source = fs.readFileSync(file, 'utf8');
    new vm.Script(source, { filename: path.relative(root, file) });
  } catch (error) {
    failures++;
    process.stderr.write('[JavaScript] ' + path.relative(root, file) + ': ' + error.message + '\n');
  }
}

for (const file of ejsFiles) {
  try {
    const source = fs.readFileSync(file, 'utf8');
    ejs.compile(source, { filename: path.relative(root, file) });
  } catch (error) {
    failures++;
    process.stderr.write('[EJS] ' + path.relative(root, file) + ': ' + error.message + '\n');
  }
}

if (failures) {
  process.stderr.write('Source check failed: ' + failures + ' of ' + (jsFiles.length + ejsFiles.length) + ' files.\n');
  process.exitCode = 1;
} else {
  process.stdout.write(
    'Source checks passed: ' + jsFiles.length + ' JavaScript files and ' +
    ejsFiles.length + ' EJS templates.\n'
  );
}
