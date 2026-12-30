const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const output = path.join(dist, 'StudyLens-4.1.0.zip');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

const runtime = [
  'manifest.json',
  'rules.js',
  'content.js',
  'worker.js',
  'popup.js',
  'popup.html',
  'popup.css',
  'filter.css',
  'icons/16.png',
  'icons/32.png',
  'icons/48.png',
  'icons/128.png',
  'icons/256.png'
];

for (const file of runtime) {
  if (!fs.existsSync(path.join(root, file))) throw new Error(`Missing runtime file: ${file}`);
}
if (manifest.version !== '4.1.0') throw new Error('Manifest version must be 4.1.0');

fs.mkdirSync(dist, { recursive: true });
if (fs.existsSync(output)) fs.unlinkSync(output);

if (process.platform === 'win32') {
  const files = runtime.map(file => `'${file}'`).join(',');
  const command = `$files=@(${files}); Compress-Archive -Path $files -DestinationPath '${output}' -Force`;
  cp.execFileSync('powershell.exe', ['-NoProfile', '-Command', `Set-Location '${root}'; ${command}`], { stdio: 'inherit' });
} else {
  const python = fs.existsSync('/usr/bin/python3') ? '/usr/bin/python3' : 'python3';
  const code = `
import zipfile
root = ${JSON.stringify(root)}
out = ${JSON.stringify(output)}
files = ${JSON.stringify(runtime)}
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for file in files:
        z.write(root + "/" + file, file)
`;
  cp.execFileSync(python, ['-c', code], { stdio: 'inherit' });
}

console.log(`Created ${output}`);
