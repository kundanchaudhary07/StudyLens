const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class StorageArea {
  #data = new Map();
  accessLevel;

  async get(keys) {
    const requested = keys == null ? [...this.#data.keys()] : Array.isArray(keys) ? keys : [keys];
    return Object.fromEntries(requested.filter(key => this.#data.has(key))
      .map(key => [key, structuredClone(this.#data.get(key))]));
  }

  async set(values) {
    for (const [key, value] of Object.entries(values)) this.#data.set(key, structuredClone(value));
  }

  async remove(keys) {
    for (const key of Array.isArray(keys) ? keys : [keys]) this.#data.delete(key);
  }

  async clear() {
    this.#data.clear();
  }

  async setAccessLevel({ accessLevel }) {
    this.accessLevel = accessLevel;
  }
}

function createInstallation(extensionId) {
  const local = new StorageArea();
  const session = new StorageArea();
  let onMessage;
  const context = vm.createContext({
    importScripts: () => {},
    chrome: {
      storage: { local, session },
      runtime: {
        getURL: file => `chrome-extension://${extensionId}/${file}`,
        onMessage: { addListener: listener => { onMessage = listener; } },
        onConnect: { addListener: () => {} }
      },
      tabs: {
        sendMessage: async () => {},
        create: async () => ({ id: 99 }),
        update: async () => {},
        onRemoved: { addListener: () => {} },
        onCreated: { addListener: () => {} }
      }
    }
  });

  vm.runInContext(fs.readFileSync('rules.js', 'utf8'), context);
  vm.runInContext(fs.readFileSync('worker.js', 'utf8'), context);

  return {
    local,
    session,
    send(message, sender = { url: `chrome-extension://${extensionId}/popup.html` }) {
      return new Promise(resolve => {
        onMessage(message, sender, resolve);
      });
    }
  };
}

function studyProfile(id, name, topic, until) {
  return {
    profiles: [{
      id,
      name,
      raw: `${topic} syllabus`,
      units: [{ label: 'Unit 1', name: topic, topics: [topic] }],
      unit: -1,
      topic: ''
    }],
    active: id,
    mode: 'focus',
    until,
    minutes: 45,
    strict: true,
    comments: true,
    fill: false,
    exclude: '',
    language: ''
  };
}

test('fresh installation starts without profiles or persisted academic data', async () => {
  const installation = createInstallation('fresh-install');
  const result = await installation.send(
    { type: 'study-read', tab: 1 },
    { tab: { id: 1 }, url: 'https://www.youtube.com/' }
  );

  assert.equal(result.profiles.length, 0);
  assert.equal(result.active, '');
  assert.equal(result.onlineDiscovery, false);
  assert.equal(installation.local.accessLevel, 'TRUSTED_CONTEXTS');
  assert.equal(installation.session.accessLevel, 'TRUSTED_CONTEXTS');
  assert.deepEqual(await installation.local.get(null), {});
  assert.deepEqual(await installation.session.get(null), {});
});

test('privacy actions disable discovery on reset and clear only this installation', async () => {
  const first = createInstallation('privacy-first');
  const second = createInstallation('privacy-second');
  const deadline = Date.now() + 60_000;

  await first.send({
    type: 'study-save',
    tab: 1,
    edit: true,
    makeDefault: true,
    study: studyProfile('devops', 'DevOps', 'Kubernetes', deadline)
  });
  await first.send({ type: 'study-online-setting', tab: 1, enabled: true });
  assert.equal((await first.send({ type: 'study-read', tab: 1 })).onlineDiscovery, true);

  await first.send({ type: 'study-reset-settings', tab: 1 });
  const resetState = await first.send({ type: 'study-read', tab: 1 });
  const resetLocal = await first.local.get(null);
  const resetTab = (await first.session.get('studyTab:1'))['studyTab:1'];
  assert.equal(resetState.onlineDiscovery, false);
  assert.equal(resetState.profiles[0].name, 'DevOps');
  assert.deepEqual(Object.keys(resetLocal.study), ['profiles']);
  assert.deepEqual(resetLocal.studyDefault, undefined);
  assert.deepEqual(resetLocal.studyPreferences, undefined);
  assert.equal(resetTab.mode, 'off');
  assert.equal(resetTab.until, 0);

  await first.send({ type: 'study-clear-all', tab: 1 });
  assert.deepEqual(await first.local.get(null), {});
  assert.deepEqual(await first.session.get(null), {});
  assert.deepEqual(await second.local.get(null), {});
  assert.deepEqual(await second.session.get(null), {});
});

test('independent installations isolate profiles, defaults, timers, deletion and reset', async () => {
  const users = [
    { label: 'A', profileId: 'devops', name: 'DevOps', topic: 'Kubernetes' },
    { label: 'B', profileId: 'ml', name: 'Machine Learning', topic: 'Neural Networks' },
    { label: 'C', profileId: 'english', name: 'English', topic: 'Grammar' }
  ].map(user => ({ ...user, installation: createInstallation(`user-${user.label}`) }));
  const deadlines = users.map((_, index) => Date.now() + (index + 10) * 60_000);

  await Promise.all(users.map((user, index) => user.installation.send({
    type: 'study-save',
    tab: 1,
    edit: true,
    makeDefault: true,
    study: studyProfile(user.profileId, user.name, user.topic, deadlines[index])
  })));

  for (let index = 0; index < users.length; index++) {
    const user = users[index];
    const local = await user.installation.local.get(['study', 'studyDefault']);
    const tab = (await user.installation.session.get('studyTab:1'))['studyTab:1'];
    assert.deepEqual(local.study.profiles.map(profile => profile.name), [user.name]);
    assert.equal(local.studyDefault.active, user.profileId);
    assert.equal(tab.active, user.profileId);
    assert.equal(tab.until, deadlines[index]);
  }

  const [userA, userB, userC] = users;
  const changedB = studyProfile('ml', 'Machine Learning', 'Transformers', deadlines[1] + 10_000);
  changedB.language = 'Hindi';
  await userB.installation.send({
    type: 'study-save',
    tab: 1,
    edit: true,
    makeDefault: true,
    study: changedB
  });
  const bDefault = (await userB.installation.local.get('studyDefault')).studyDefault;
  assert.equal(bDefault.language, 'Hindi');
  assert.equal((await userA.installation.local.get('studyDefault')).studyDefault.language, '');

  await userC.installation.send({
    type: 'study-save',
    tab: 1,
    remove: 'english',
    study: { profiles: [], active: '', mode: 'off', until: 0 }
  });
  assert.deepEqual((await userC.installation.local.get('study')).study.profiles, []);
  assert.deepEqual(await userC.installation.local.get('studyDefault'), {});
  const cSessions = await userC.installation.session.get(null);
  assert(!Object.keys(cSessions).some(key => key.startsWith('studyTab:')));

  await userA.installation.local.clear();
  await userA.installation.session.clear();
  assert.deepEqual(await userA.installation.local.get(null), {});
  assert.deepEqual(await userA.installation.session.get(null), {});
  assert.equal((await userB.installation.local.get('study')).study.profiles[0].name, 'Machine Learning');
  assert.equal((await userB.installation.session.get('studyTab:1'))['studyTab:1'].until, deadlines[1] + 10_000);
});

test('uses isolated local and session storage rather than sync storage', () => {
  const worker = fs.readFileSync('worker.js', 'utf8');
  const content = fs.readFileSync('content.js', 'utf8');
  const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));

  assert.match(worker, /chrome\.storage\.local/);
  assert.match(worker, /chrome\.storage\.session/);
  assert.doesNotMatch(worker, /chrome\.storage\.sync/);
  assert.match(content, /credentials:'omit',referrerPolicy:'no-referrer'/);
  assert.match(content, /img\.referrerPolicy='no-referrer'/);
  assert(!manifest.permissions.includes('identity'));
  assert(!manifest.permissions.includes('unlimitedStorage'));
});
