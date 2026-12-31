const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const worker = fs.readFileSync('worker.js', 'utf8');
const content = fs.readFileSync('content.js', 'utf8');
const popup = fs.readFileSync('popup.html', 'utf8');
const packageScript = fs.readFileSync('scripts/package-release.cjs', 'utf8');

test('storage is restricted to trusted extension contexts and discovery defaults off', () => {
  assert.match(worker, /local\.setAccessLevel\(\{accessLevel:'TRUSTED_CONTEXTS'\}\)/);
  assert.match(worker, /session\.setAccessLevel\(\{accessLevel:'TRUSTED_CONTEXTS'\}\)/);
  assert.match(worker, /onlineDiscovery:studyPreferences\.onlineDiscovery===true/);
  assert.match(fs.readFileSync('rules.js', 'utf8'), /onlineDiscovery:false/);
  assert(!manifest.permissions.includes('tabs'));
  assert.equal(manifest.minimum_chrome_version, '102');
});

test('extension network requests are opt-in and limited to YouTube search and thumbnails', () => {
  assert.match(content, /if\(!s\.onlineDiscovery\|\|!selectedQuery\(\)\)/);
  assert.match(content, /destination\.origin!=='https:\/\/www\.youtube\.com'/);
  assert.match(content, /credentials:'omit',referrerPolicy:'no-referrer'/);
  assert.match(content, /if\(s\.onlineDiscovery\)img\.src='https:\/\/i\.ytimg\.com/);
  assert.match(content, /setTimeout\(\(\)=>ctrl\.abort\(\),16000\)/);
  assert.match(popup, /id="onlineDiscovery"/);
  assert.match(popup, /Off by default/);
  assert.doesNotMatch(content, /https?:\/\/(?!www\.youtube\.com|i\.ytimg\.com|www\.w3\.org)/);
});

test('privacy controls are present and release packaging contains runtime files only', () => {
  for (const id of ['viewData', 'deleteSubject', 'clearData', 'resetSettings']) {
    assert.match(popup, new RegExp(`id="${id}"`));
  }
  assert.match(packageScript, /const runtime = \[/);
  assert.doesNotMatch(packageScript, /'tests\/|'\\.github\/|'README\.md'/);
  const popupScript = fs.readFileSync('popup.js', 'utf8');
  assert.match(popupScript, /chrome\.storage\.local\.get\(null\)/);
  assert.match(popupScript, /chrome\.storage\.session\.get\(null\)/);
});
