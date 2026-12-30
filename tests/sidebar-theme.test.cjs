const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('filter.css', 'utf8');

function contrast(foreground, background) {
  const luminance = hex => {
    const channels = hex.match(/[0-9a-f]{2}/gi).map(value => parseInt(value, 16) / 255);
    const linear = channels.map(value =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    );
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('navigation defines explicit light and YouTube dark theme palettes', () => {
  for (const value of [
    '#0F0F0F',
    '#007F78',
    '#E5E5E5',
    '#F2F2F2',
    '#F1F1F1',
    '#FFFFFF',
    '#1CE4D3',
    '#272727',
    '#303030'
  ]) {
    assert(css.includes(value), `Missing navigation color ${value}`);
  }
  assert.match(css, /html\[dark\]\s+#studylens-nav/);
  assert.match(css, /html\[theme="dark"\]\s+#studylens-nav/);
  assert.match(css, /html:has\(ytd-app\[dark\]\)\s+#studylens-nav/);
  assert.match(css, /#studylens-nav a\[aria-current\]\s*\{/);
  assert.match(css, /#studylens-nav a:hover\s*\{/);
  assert.match(css, /#studylens-nav a:focus-visible\s*\{/);
  assert.match(css, /stroke:currentColor!important/);
  assert.match(css, /@container \(max-width:100px\)/);
});

test('navigation foregrounds meet WCAG text and icon contrast thresholds', () => {
  const textPairs = [
    ['#F1F1F1', '#0F0F0F'],
    ['#F1F1F1', '#303030'],
    ['#FFFFFF', '#272727'],
    ['#0F0F0F', '#FFFFFF'],
    ['#0F0F0F', '#E5E5E5'],
    ['#0F0F0F', '#F2F2F2']
  ];
  for (const pair of textPairs) assert(contrast(...pair) >= 4.5, `${pair.join(' on ')} contrast too low`);

  const iconPairs = [
    ['#1CE4D3', '#272727'],
    ['#007F78', '#E5E5E5']
  ];
  for (const pair of iconPairs) assert(contrast(...pair) >= 3, `${pair.join(' on ')} contrast too low`);
});
