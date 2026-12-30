# Contributing

Thank you for contributing to StudyLens. Preserve the extension's local-first behavior and lightweight implementation.

## Before changing code

1. Fork the repository and create a focused feature branch.
2. Review `manifest.json`, `rules.js`, `popup.js`, `worker.js` and `content.js`.
3. Avoid adding APIs, analytics, heavy frameworks or paid dependencies.
4. Use synthetic test content; never commit personal profiles or syllabi.

## Local checks

```bash
node --check rules.js
node --check content.js
node --check worker.js
node --check popup.js
node --test tests/*.test.cjs
node scripts/package-release.cjs
```

Load the repository folder as an unpacked extension in Chrome and test the affected YouTube pages.

## Pull requests

Explain the problem, implementation and verification steps. Include focused automated tests for parsing or matching behavior that is changed. Do not add generated ZIP files or personal browser data.
