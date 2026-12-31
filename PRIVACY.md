# Privacy Policy

**Applies to StudyLens 4.1.2.** StudyLens is a local-first Chrome extension. It does not provide accounts, analytics, advertising, API credentials or a StudyLens backend.

## Data stored on the device

StudyLens stores data in the Chrome profile where it is installed. Storage access is restricted to trusted extension contexts (the popup and service worker); YouTube content scripts do not read the storage APIs directly.

`chrome.storage.local` contains saved profile names, pasted syllabus text, extracted unit/topic names, and an optional default subject and its selection/preferences. It also stores the online-discovery preference. This data remains until you delete a profile, clear StudyLens data, or Chrome removes extension storage.

`chrome.storage.session` contains temporary per-tab selections, modes, focus expiry times and feed preferences. A tab's session entry is removed when that tab closes; Chrome may clear session storage on browser restart or extension reload. Selecting a default saves that default separately in local storage.

StudyLens does not use `chrome.storage.sync`, so it does not synchronize profiles between Chrome profiles or devices. The extension does not delete saved profiles or syllabus text when a tab returns to Normal mode or when page-level effects are cleaned up.

## Network requests

Online lesson discovery is disabled on a fresh installation. When it is off, StudyLens does not fetch YouTube search results or load thumbnails for its custom lesson/history cards. This does not block YouTube's own page requests, traffic caused by normal YouTube use, or navigation the user chooses to make.

When online discovery is enabled, StudyLens can make these requests:

| Destination | When | Information in the request |
|---|---|---|
| `https://www.youtube.com/results` | When you choose Find lessons, Load more, or enable automatic discovery while online discovery is enabled | A search query made from the selected academic topic, unit context when needed, the generic word “tutorial”, and the optional search-language value |
| `https://i.ytimg.com` | When a custom discovered-lesson or matching-history card displays a thumbnail while online discovery is enabled | The public YouTube video ID in the thumbnail path |

The full profile name and pasted syllabus are not added to requests. Search text is sanitized to remove URL-, email-, phone-number- and long-number-like strings. This is not a guarantee that all personal or sensitive text can be recognized: a personal name or sensitive phrase used as a topic may still be part of a selected query. Do not enable discovery for personal text you do not want sent to YouTube.

Search requests are same-origin YouTube `/results` requests, omit credentials and use `no-referrer`. Thumbnail URLs use `no-referrer`. YouTube may receive the normal network information needed to serve a request, including your IP address and browser request headers. StudyLens does not add an account identifier or tracking parameter.

The popup also contains a GitHub link to this policy. It is opened only if you click it; it is not an automatic background request.

Requests do not run in a retry loop. A search has a 16-second abort timeout, only one search can be pending in a tab, and Load more processes no more than two query variants per action. Results are held in a bounded per-tab in-memory cache; they are not uploaded to a StudyLens service.

## Local processing and permissions

Syllabus parsing, topic extraction, filtering, matching and relevance scoring run in the extension. Search results are parsed from YouTube's public result page; StudyLens does not load remote scripts.

The manifest requests the `storage` permission and matches content scripts only on `https://www.youtube.com/*`. It does not request the browser `tabs` permission, access to unrelated sites, account identity, browser history, bookmarks or downloads. The minimum supported Chrome version is 102 for the storage access controls used by this release.

## Privacy controls

Open StudyLens and expand **Privacy & Data** to:

- enable or disable online lesson discovery;
- view saved local profiles and temporary tab-session data in this Chrome profile;
- delete one saved subject and its syllabus;
- clear all StudyLens data, including profiles, defaults, preferences and tab sessions; or
- reset modes, timers, defaults and discovery settings while retaining saved profiles and syllabus text.

These controls do not change YouTube account data, cookies or watch history. Clearing extension data affects only this installation's Chrome profile. Chrome controls extension storage deletion during uninstall.

## Changes

This policy describes StudyLens 4.1.2. It will be updated if data handling changes.
