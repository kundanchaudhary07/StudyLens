# Privacy Policy

StudyLens is a local-first Chrome Manifest V3 extension. It does not provide accounts, analytics, advertising, API credentials or a backend service.

## Data stored locally

`chrome.storage.local` stores:

- profile names;
- pasted or manually entered syllabus text;
- extracted unit names and topics;
- the optional default profile for newly opened YouTube tabs, including its selected scope and saved preferences.

Profiles remain stored until deleted or extension storage is cleared.

## Temporary tab data

`chrome.storage.session` stores each tab's active profile, unit and topic, mode, focus expiry, duration and feed preferences. The extension removes a tab entry when the tab closes and removes associated tab entries when a profile is deleted. Tab sessions are temporary and may reset on browser restart or extension reload. If a user does not save a default, the current tab's settings are not persisted across those resets.

## External network requests

- `www.youtube.com/results`: requested when the user selects lesson discovery or when automatic feed discovery is enabled. The URL contains a search term derived from the selected topic, its syllabus context when needed, the word "tutorial", and the optional search language. The request omits credentials and sets `no-referrer`; it does not send profile names or the pasted syllabus.
- `i.ytimg.com`: the browser loads a public thumbnail when a discovered or matching history card is rendered. The URL contains the public YouTube video ID; the image request sets `no-referrer`.
- YouTube receives normal network-level information, such as the requesting IP address and browser request headers, when requests occur. StudyLens does not add an account identifier or tracking parameter.

Search requests are bounded by the interface: a search is not started while another is pending, each fetch has a 16-second abort timeout, and Load More processes at most two search variants per click. There is no automatic retry loop. Results are cached in a per-tab in-memory map capped at 24 entries; that cache is cleared when study mode ends. The extension does not contact a StudyLens server or shared configuration service and does not use analytics or third-party trackers.

## Permissions

The manifest requests only `storage` as an API permission and injects scripts only on `https://www.youtube.com/*`. It does not request notifications, bookmarks, downloads, browser history or access to unrelated websites. It does not use `chrome.storage.sync`.

## Processing

Syllabus parsing, keyword matching, aliases and title relevance scoring run inside the extension. Search results and thumbnails are obtained from YouTube public pages.

## User controls

Users can:

- edit or delete saved profiles;
- change or remove the new-tab default;
- switch to Normal mode;
- remove the extension from Chrome;
- clear extension site/storage data through Chrome.

Each Chrome profile has its own extension storage. StudyLens does not synchronize profiles between browser profiles or devices.

## Changes

This policy describes the implementation in StudyLens 4.1.0. Future releases will update this document when data handling changes.
