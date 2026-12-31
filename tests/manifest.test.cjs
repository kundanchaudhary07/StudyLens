const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));

test('manifest is Manifest V3 and references existing production files', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, '4.1.2');
  assert.equal(manifest.minimum_chrome_version, '102');
  assert.equal(manifest.content_security_policy.extension_pages, "script-src 'self'; object-src 'self'");

  const required = [
    manifest.action.default_popup,
    manifest.background.service_worker,
    ...manifest.content_scripts.flatMap(s => [...(s.js || []), ...(s.css || [])]),
    ...Object.values(manifest.icons)
  ];

  for (const file of required) {
    assert(fs.existsSync(file), `Missing manifest file: ${file}`);
  }
});

test('manifest permissions are limited and content script scope is YouTube', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  assert(manifest.content_scripts.every(script =>
    script.matches.length === 1 && script.matches[0] === 'https://www.youtube.com/*'
  ));
});

test('PNG icons have valid declared dimensions', () => {
  for (const [size, file] of Object.entries(manifest.icons)) {
    const data = fs.readFileSync(file);
    assert.equal(data.subarray(1, 4).toString('ascii'), 'PNG');
    assert.equal(data.readUInt32BE(16), Number(size));
    assert.equal(data.readUInt32BE(20), Number(size));
  }
});
