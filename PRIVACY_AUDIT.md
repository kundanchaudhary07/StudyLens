# StudyLens Privacy Audit

**Reviewed release:** 4.1.2  
**Scope:** Manifest V3 extension source, Chrome storage and message flow, network call sites, privacy controls, tests and release packaging.  
**Assessment:** The implemented privacy controls are suitable for a local-first beta, subject to the limitations and manual checks below. This is a source-code and automated-test review, not a legal certification or a live-browser network capture.

## Findings and changes

| Area | Result |
|---|---|
| Storage isolation | Profiles and syllabus data use `chrome.storage.local`; per-tab settings and timers use `chrome.storage.session`. No `chrome.storage.sync` usage was found. Each browser profile owns separate extension storage. |
| Storage access | The worker restricts local and session storage access to `TRUSTED_CONTEXTS`; content scripts use worker messages rather than reading the storage APIs. Manifest minimum Chrome version is 102 for these controls. |
| Fresh installation | Discovery defaults to off, there are no hardcoded profiles or sample recommendations, and no profile or academic data is preloaded. |
| Online discovery | YouTube search and custom-card thumbnail requests require the explicit online-discovery preference. Search URLs are built for the fixed `https://www.youtube.com/results` origin; credentials are omitted and the referrer policy is `no-referrer`. |
| Query minimization | A query can include the selected topic, unit context for ambiguous topics, the generic word “tutorial” and optional search language. The profile name and complete pasted syllabus are not added. URLs, email-like strings, phone-like strings and long numeric IDs are removed. This does not detect every personal name or sensitive phrase. |
| Other external dependencies | Custom image requests use `https://i.ytimg.com` with a validated YouTube video ID and `no-referrer`. The popup's GitHub privacy-policy link opens only on user click. No analytics, StudyLens backend, external database, shared API key or remote configuration service was found. |
| Permissions | The manifest requests only `storage` and injects content scripts only on `https://www.youtube.com/*`. It does not request account identity or unrelated-site host access. |
| Request behavior | A tab runs no duplicate search while one is pending; requests abort after 16 seconds. There is no retry loop; Load more is user-initiated and bounded. The per-tab search cache is capped at 24 entries and cleared during teardown. |
| User controls | Popup controls allow online discovery to be disabled, saved data to be viewed, one subject to be deleted, all extension data to be cleared, or settings to be reset while retaining profiles. |
| Credentials and diagnostics | Source review found no embedded API credential or analytics integration. The extension does not emit application debug logs. |

## Automated verification

- `node --check rules.js; node --check content.js; node --check worker.js; node --check popup.js` — passed.
- `node --test tests/*.test.cjs` — passed: 23 tests, 0 failures.
- Storage-isolation tests use separate in-memory storage areas for simulated installations, including DevOps, Machine Learning and English profiles. The tests verify independent defaults, timers, subject deletion, reset and clear behavior. They do not send traffic to YouTube.
- Privacy tests verify trusted-context storage restrictions, local-only defaults, fixed YouTube destinations, credentials/referrer settings, and privacy controls.
- Manifest tests validate MV3, permissions, supported Chrome version, CSP, runtime files and icon dimensions.

These are automated and simulated results. No real-browser packet capture or live Chrome disable/uninstall interaction was completed for this privacy change.

## Remaining limitations and manual checks

- YouTube receives normal network information for requests it serves. A selected academic phrase or optional search-language value could itself contain information the sanitizer cannot identify; users should not opt in for personal text.
- Local-only mode suppresses StudyLens search and custom-card thumbnail requests; it cannot suppress YouTube's own page traffic or requests caused by normal YouTube navigation.
- Session storage may be cleared by Chrome on restart or extension reload. Saved local profiles remain unless explicitly deleted or Chrome removes extension storage.
- YouTube may change its public result-page markup, affecting discovery.
- Before broad distribution, manually inspect the popup controls and Chrome Network panel with online discovery off and on, confirm only expected YouTube requests occur, and verify clearing/resetting data in a clean Chrome profile.
- Chrome controls whether an already-open page can run cleanup after the extension is disabled or uninstalled. If Chrome terminates the content-script context before cleanup executes, refreshing that tab may still be necessary.

## Release note

The release packager includes only manifest-declared runtime files and icons; tests, documentation, CI configuration and development files are excluded. The production archive is generated as `dist/StudyLens-4.1.2.zip` with `manifest.json` at the ZIP root.
