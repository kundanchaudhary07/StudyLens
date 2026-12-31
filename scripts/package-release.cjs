const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const output = path.join(dist, `StudyLens-${manifest.version}.zip`);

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
  'icons/128.png'
];

for (const file of runtime) {
  if (!fs.existsSync(path.join(root, file))) throw new Error(`Missing runtime file: ${file}`);
}
fs.mkdirSync(dist, { recursive: true });
if (fs.existsSync(output)) fs.unlinkSync(output);

if (process.platform === 'win32') {
  const files = runtime.map(file => `'${file}'`).join(',');
  const command = `$files=@(${files}); Add-Type -AssemblyName System.IO.Compression; Add-Type -AssemblyName System.IO.Compression.FileSystem; $archive=[System.IO.Compression.ZipFile]::Open('${output}',[System.IO.Compression.ZipArchiveMode]::Create); try { foreach($file in $files) { [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,(Join-Path '${root}' $file),$file,[System.IO.Compression.CompressionLevel]::Optimal) | Out-Null } } finally { $archive.Dispose() }`;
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
