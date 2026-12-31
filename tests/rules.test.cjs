const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

vm.runInThisContext(fs.readFileSync('rules.js', 'utf8'));

test('parses plain text, comma lists, numbered and Roman units', () => {
  assert.deepEqual(parse('Linux, AWS, Docker')[0].topics, ['Linux', 'AWS', 'Docker']);

  const units = parse([
    'Unit I - Linux',
    'Bash, Shell',
    'Unit II: Networking',
    'TCP, UDP'
  ].join('\n'));
  assert.equal(units.length, 2);
  assert.equal(units[0].name, 'Linux');
  assert.deepEqual(units[0].topics, ['Bash', 'Shell']);
  assert.equal(units[1].name, 'Networking');
  assert.deepEqual(units[1].topics, ['TCP', 'UDP']);
});

test('preserves technical names including C++, C#, CI/CD and Node.js', () => {
  const result = parse('C++, C#, CI/CD, Node.js');
  assert.deepEqual(result[0].topics, ['C++', 'C#', 'CI/CD', 'Node.js']);
});

test('removes duplicate topics and ignores empty units', () => {
  const units = parse('Unit 1: Algorithms\nArrays, Arrays, Trees\nUnit 2:\n');
  assert.equal(units.length, 1);
  assert.deepEqual(units[0].topics, ['Arrays', 'Trees']);
});

test('matches aliases, case, abbreviations and scope', () => {
  const p = {
    name: 'DevOps',
    units: [{ label: 'Unit I', name: 'Containers', topics: ['Kubernetes', 'Pods', 'Docker'] }],
    unit: -1,
    topic: ''
  };
  const rank = classifier(p, initial);

  assert(rank('K8s tutorial'));
  assert(rank('KUBERNETES pod demo'));
  assert(rank('Docker container explained'));
  assert(!rank('Kubernetes salary'));
  assert(!rank('Movie trailer'));
  assert(!rank('Kubernetes meme'));

  const podRank = classifier({ ...p, topic: 'Pods' }, initial);
  assert(podRank('K8s pod demo'));
  assert(!podRank('Kubernetes ingress tutorial'));
});

test('applies exclusions and relevance ranking', () => {
  const p = {
    name: 'DevOps',
    units: [{ label: 'Unit I', name: 'Kubernetes', topics: ['Pods', 'Kubernetes'] }],
    unit: -1,
    topic: 'Kubernetes'
  };
  const settings = { ...initial, exclude: 'roadmap' };
  const rank = classifier(p, settings);

  assert(!rank('Kubernetes roadmap'));
  assert(rank('Kubernetes lesson').score > rank('Kubernetes').score);
});

test('handles focus expiration and scope selection', () => {
  assert.equal(modeOf({ mode: 'focus', until: 1 }), 'off');
  assert.equal(modeOf({ mode: 'focus', until: Date.now() + 60000 }), 'focus');

  const p = {
    name: 'DevOps',
    units: [{ label: 'Unit I', name: 'Kubernetes', topics: ['Pods'] }],
    unit: -1,
    topic: 'Pods'
  };
  assert.equal(scope(p).length, 1);
  assert.equal(query(scope(p)[0], 'Hindi'), 'Kubernetes Pods tutorial Hindi');
});

test('search query removes URLs, contact details and long numeric identifiers', () => {
  const value = query({
    topic: 'Kubernetes contact jane@example.com https://example.com +1 202 555 0199 ID 123456789',
    context: 'DevOps'
  }, '');

  assert.equal(value, 'Kubernetes contact ID tutorial');
  assert.doesNotMatch(value, /@|https?:|202|123456789/);
});
