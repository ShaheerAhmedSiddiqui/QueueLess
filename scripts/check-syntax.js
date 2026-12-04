const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const ignored = new Set(['node_modules', '.git', 'coverage', 'dist']);
const files = [];

function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) visit(path.join(directory, entry.name));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(path.join(directory, entry.name));
    }
  }
}

visit(root);

let failures = 0;
for (const file of files) {
  try {
    const source = fs.readFileSync(file, 'utf8');
    new vm.Script(source, { filename: path.relative(root, file) });
  } catch (error) {
    failures++;
    process.stderr.write(path.relative(root, file) + ': ' + error.message + '\n');
  }
}

if (failures) {
  process.stderr.write('Syntax check failed: ' + failures + ' of ' + files.length + ' JavaScript files.\n');
  process.exitCode = 1;
} else {
  process.stdout.write('Syntax check passed for ' + files.length + ' JavaScript files.\n');
}
