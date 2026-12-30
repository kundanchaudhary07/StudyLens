# Privacy Policy

StudyLens is a local-first Chrome Manifest V3 extension. It does not provide accounts, analytics, advertising, API credentials or a backend service.

## Data stored locally

`chrome.storage.local` stores:

- profile names;
- pasted or manually entered syllabus text;
- extracted unit names and topics;
- selected profile, unit and topic;
- normal, learning or focus mode;
- focus duration and focus expiry timestamp;
- exclusions, search language and feed preference switches;
- the optional default profile for newly opened YouTube tabs.

Profiles remain stored until deleted or extension storage is cleared.

## Temporary tab data

`chrome.storage.session` stores one session entry per open YouTube tab, including the selected profile and topic, mode and focus expiry. The extension removes a tab entry when the tab closes. Tab sessions are temporary and may reset on browser restart or extension reload.

## External network requests

- Public YouTube search pages are requested only when lesson discovery is used or automatic feed discovery is enabled.
- The selected query and optional language are included in the YouTube search URL.
- Public thumbnails are requested from `i.ytimg.com` using video IDs.
- YouTube may receive normal browser and network information when these requests occur.

The extension does not send profile text or full syllabus content to YouTube. It does not use analytics or third-party trackers.

## Permissions

The manifest requests only `storage` and YouTube content-script access. It does not request notifications, bookmarks, downloads, history or access to unrelated domains.

## Processing

Syllabus parsing, keyword matching, aliases and title relevance scoring run inside the extension. Search results and thumbnails are obtained from YouTube public pages.

## User controls

Users can:

- edit or delete saved profiles;
- change or remove the new-tab default;
- switch to Normal mode;
- remove the extension from Chrome;
- clear extension site/storage data through Chrome.

## Changes

This policy describes the implementation in StudyLens 4.1.0. Future releases will update this document when data handling changes.
