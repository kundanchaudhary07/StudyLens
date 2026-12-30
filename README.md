# StudyLens

<p align="center">
  <img src="icons/256.png" alt="StudyLens owl logo" width="128">
</p>

<p align="center">
  <strong>A local, profile-based learning focus extension for YouTube</strong>
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-1ce4d3">
  <img alt="Technology" src="https://img.shields.io/badge/Vanilla-JavaScript-f7ba3b">
  <img alt="Platform" src="https://img.shields.io/badge/Platform-Chrome-4285F4">
  <img alt="Version" src="https://img.shields.io/badge/Version-4.1.0-080e22">
  <img alt="Status" src="https://img.shields.io/badge/Status-Beta-ffba24">
</p>

StudyLens is a Chrome extension that helps students, competitive examination aspirants, developers and self-learners reduce YouTube distractions. It uses saved academic profiles, syllabus topics and local rule-based matching to filter YouTube content and provide a focused study feed.

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [How It Works](#how-it-works)
- [Technology Stack](#technology-stack)
- [Installation for Non-Technical Users](#installation-for-non-technical-users)
- [Developer Installation](#developer-installation)
- [Getting Started](#getting-started)
- [Learning Modes](#learning-modes)
- [Multi-Tab Support](#multi-tab-support)
- [Updating the Extension](#updating-the-extension)
- [Permissions Explained](#permissions-explained)
- [Privacy and Data Handling](#privacy-and-data-handling)
- [Project Structure](#project-structure)
- [Performance](#performance)
- [Known Limitations](#known-limitations)
- [Troubleshooting](#troubleshooting)
- [Frequently Asked Questions](#frequently-asked-questions)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Feedback and Bug Reporting](#feedback-and-bug-reporting)
- [Author](#author)
- [License](#license)
- [Disclaimer](#disclaimer)

## Overview

YouTube recommendations and navigation can make it difficult to maintain a study session. StudyLens adds a profile-driven study context to YouTube:

- profiles and syllabus topics are processed locally;
- each browser tab can use an independent study selection;
- unrelated cards, Shorts and unrelated watch results can be hidden;
- public YouTube searches can provide topic-related lesson cards.

StudyLens is a local filtering aid, not an access-control system or an AI-powered service.

## Key Features

| Area | Implemented behavior |
|---|---|
| Profiles | Create, edit and delete multiple local study profiles |
| Syllabus parsing | Review units and topics pasted as plain text or comma-separated lists |
| Units and topics | Select a complete syllabus or a specific unit/topic |
| Learning mode | Hide unrelated study feed content and show matching lessons |
| Focus mode | Add a configurable countdown to the current tab |
| YouTube integration | Filter Home, search, history, recommendations and watch pages |
| Discovery | Search YouTube for selected topics and support Load More |
| Shorts control | Hide and pause Shorts in study modes |
| Multi-tab sessions | Keep each YouTube tab's subject, unit, topic and timer independent |
| Defaults | Save a subject for newly opened YouTube tabs |
| Privacy | Use local Chrome storage; no analytics or API keys |

## Screenshots

Screenshots can be added under `docs/screenshots/` after the extension is manually exercised in Chrome. No screenshot placeholders are included in this repository.

## How It Works

```mermaid
flowchart LR
  U[User] --> P[Extension popup]
  P --> S[Syllabus editor]
  S --> R[Rules and syllabus parser]
  P -->|Study selection| W[MV3 service worker]
  W -->|Profiles and default| LS[chrome.storage.local]
  W -->|Per-tab session| SS[chrome.storage.session]
  W -->|study-update message| C[YouTube content script]
  C --> K[Keyword, alias and relevance classifier]
  K --> F[Filtered YouTube feed]
  C -->|Public search| Y[YouTube search pages]
  Y --> C
  C --> F
```

The popup edits profile preferences and sends them to the service worker. The worker validates the tab source and stores tab-specific state separately from local profiles. Content scripts apply the rules to YouTube's DOM and request public YouTube search pages when the user selects lesson discovery.

## Technology Stack

| Technology | Purpose | Where used |
|---|---|---|
| Chrome Manifest V3 | Extension packaging and lifecycle | `manifest.json`, service worker |
| HTML | Popup and document structure | `popup.html` |
| CSS | Popup and YouTube injected styling | `popup.css`, `filter.css` |
| Vanilla JavaScript | Parsing, matching, UI and YouTube DOM integration | `rules.js`, `popup.js`, `worker.js`, `content.js` |
| Chrome Storage API | Persistent profiles, settings and temporary tab sessions | Worker and content scripts |
| Chrome Tabs and Messaging APIs | Per-tab state and popup/content communication | Worker and popup |
| Node.js built-ins | Automated tests and release ZIP creation | `tests/`, `scripts/` |
| GitHub Actions | Syntax, manifest and test CI | `.github/workflows/ci.yml` |

## Installation for Non-Technical Users

StudyLens can be installed from a GitHub Release while the project is in beta.

1. Open the GitHub Releases page and download the latest `StudyLens-4.1.0.zip` file.
2. In Windows File Explorer, extract the downloaded ZIP into a permanent folder, for example `Documents\StudyLens`.
3. Open Google Chrome.
4. Enter `chrome://extensions/` in the address bar.
5. Enable **Developer mode** using the switch in the top-right corner.
6. Click **Load unpacked**.
7. Select the extracted folder that contains `manifest.json` at its root. Do not select an enclosing folder or an archive; the correct folder is the one containing `manifest.json`.
8. Confirm that StudyLens appears in the extension list and that it is enabled.
9. Click the extensions puzzle-piece icon and pin StudyLens to the Chrome toolbar.
10. Open or refresh YouTube. Then refresh any YouTube tabs that were already open.

Keep the extracted folder in place. GitHub installation does not provide Chrome Web Store automatic updates.

## Developer Installation

No runtime package installation is required.

```bash
git clone <repository-url>
cd StudyLens-v1
node --test tests/*.test.cjs
node scripts/package-release.cjs
```

Load the repository folder through `chrome://extensions` using **Load unpacked**. The manifest at the project root is the unpacked extension entry point. Reload the extension after source changes, then refresh open YouTube tabs.

## Getting Started

Example syllabus:

```text
Unit I - Linux
Bash, Shell scripting, Process management

Unit II - Networking
TCP/IP, DNS, HTTP, TLS
```

1. Open StudyLens from the Chrome toolbar.
2. Select **New** and enter a profile name.
3. Paste a syllabus or a comma-separated topic list.
4. Select **Review topics** and correct headings or topics.
5. Select **Save and start learning**.
6. Choose a unit and topic, or choose **Complete syllabus** and **All topics**.
7. Select **Learning** or **Focus**.
8. Optionally enable **Use as default for new tabs**.
9. Select **Apply changes**.

Use **Open selection in new YouTube tab** to open a separate session without changing the saved default.

## Learning Modes

| Mode | Filtering | Duration | Behavior |
|---|---|---|---|
| Normal | None added by StudyLens | Until changed | Restores the YouTube experience and removes study restrictions |
| Learning | Hides unrelated cards and navigation | Until changed | Keeps matching lessons visible and allows independent tab sessions |
| Focus | Learning restrictions plus a study gate | 1–240 minutes | Returns to Normal when the countdown expires |

## Multi-Tab Support

| Tab | Example selection | Independent state |
|---|---|---|
| Tab 1 | Machine Learning / All topics | Subject, unit, topic, mode and timer |
| Tab 2 | English / Grammar | Subject, unit, topic, mode and timer |
| Tab 3 | DevOps / Kubernetes | Subject, unit, topic, mode and timer |
| Tab 4 | Normal YouTube | Normal mode |

Persistent profiles and the optional new-tab default are stored locally. Individual tab selections and countdown timestamps are temporary. Closing a tab removes its session entry. Switching Machine Learning to All Topics does not change another tab.

## Updating the Extension

1. Download the newer ZIP from GitHub Releases.
2. Extract it into a replacement folder or use the same permanent installation folder.
3. Preserve `manifest.json` at the top level of the installation folder.
4. Open `chrome://extensions`, find StudyLens and click Reload.
5. Refresh open YouTube tabs.

Profiles and defaults remain in Chrome local storage. Temporary tab sessions may reset when the extension reloads or Chrome restarts.

## Permissions Explained

| Permission or access | Purpose | Data accessed |
|---|---|---|
| `storage` | Save profiles and tab sessions | Profile text, selections and focus timestamps |
| YouTube content script match | Display, filter and discover YouTube lessons | Public YouTube page metadata and DOM elements |
| YouTube thumbnail domain | Load public video thumbnails in generated cards | Video ID and thumbnail URL |

The manifest does not request host permissions for unrelated websites.

## Privacy and Data Handling

StudyLens stores profile names, syllabus text, unit/topic selections, feed preferences and focus timestamps in Chrome storage. Temporary tab sessions use `chrome.storage.session`.

Lesson discovery sends a selected search query to YouTube. The extension performs no third-party analytics requests and does not use API keys. Public thumbnails are loaded from `i.ytimg.com`.

Delete profiles through **Edit**. To remove all extension storage, remove the extension or clear the profile from Chrome's extension storage through browser tools. Read [PRIVACY.md](PRIVACY.md) for the data-flow inventory.

## Project Structure

```text
StudyLens-v1/
├── manifest.json
├── rules.js
├── content.js
├── worker.js
├── popup.html
├── popup.js
├── popup.css
├── filter.css
├── icons/
├── tests/
├── scripts/
├── docs/
├── .github/
├── README.md
├── PRIVACY.md
├── CONTRIBUTING.md
├── SECURITY.md
├── CHANGELOG.md
└── .gitignore
```

- `manifest.json` declares the MV3 extension and YouTube content-script scope.
- `rules.js` parses syllabi and classifies titles.
- `worker.js` owns local profile state and tab-scoped sessions.
- `popup.js` manages profile editing and settings.
- `content.js` applies YouTube filtering and discovery.
- `popup.css` and `filter.css` style the popup and YouTube surfaces.
- `tests/` contains built-in Node automated tests.
- `scripts/package-release.cjs` creates a clean runtime ZIP.

## Performance

The content script limits title classification to newly added or changed cards, batches work with `requestAnimationFrame`, uses a bounded title-result cache and disconnects observers and timers when study mode ends. Normal mode avoids the study panel and keeps filtering observers idle. Representative 100, 500 and 1000-card browser benchmarks are not included because live YouTube layouts were not part of an automated run.

## Known Limitations

- Title-based matching can produce false positives or false negatives.
- YouTube DOM or public search layouts can change.
- Search availability, content and thumbnails depend on YouTube.
- Desktop YouTube is the supported environment; mobile app behavior is not controlled.
- Direct video URLs and already-loaded player metadata can take time to identify.
- Title extraction does not guarantee that a relevant video belongs to the selected course.
- Live YouTube tests require manual verification and an internet connection.
- GitHub installation requires manual updates.

## Troubleshooting

| Issue | Solution |
|---|---|
| Extension not appearing | Confirm the selected folder contains `manifest.json`, then reload the unpacked extension |
| Incorrect manifest folder | Select the extracted folder itself, not the ZIP or an outer folder |
| Not filtering | Reload StudyLens and refresh YouTube |
| Blank YouTube feed | Open a topic, choose Find lessons or switch to Normal |
| No matching lessons | Change topic or unit; YouTube availability may vary |
| Dropdown clipped | Resize Chrome or choose another browser zoom level |
| Shorts still appearing | Refresh YouTube after changing mode; ensure Learning or Focus is active |
| Load More not working | Wait for the request, retry with a network connection or change topic |
| Extension not updating | Replace files in the permanent folder and reload the extension |
| Profile not loading | Reopen the popup and verify Chrome storage is enabled |
| Wrong subject in another tab | Apply the desired subject in that tab; Learn/Normal changes are tab-specific |

## Frequently Asked Questions

**Is StudyLens free?** Yes. It has no paid API or account requirement.

**Does it require an account?** No StudyLens account is required.

**Does it collect personal data?** It stores study preferences locally. Public YouTube searches contain the selected search terms.

**Does it work offline?** Parsing and profile storage work locally, but live lesson discovery requires YouTube network access.

**Does it work on mobile?** No. This is a desktop Chrome unpacked extension; it does not control the YouTube mobile app.

**Can subjects differ across tabs?** Yes. The tab session is independent.

**Can I disable filtering?** Yes. Select Normal mode.

**How do I report an issue?** Use the GitHub issue templates and redact personal information.

**How do I uninstall it?** Remove StudyLens from `chrome://extensions/`.

## Roadmap

Future work may include real browser integration tests, visual regression checks, more robust YouTube layout adapters, localization and optional rule-set improvements. These items are proposals, not implemented features.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Contributions should preserve local-first behavior, avoid tracking or unnecessary dependencies and include focused tests.

## Feedback and Bug Reporting

- [Bug report](.github/ISSUE_TEMPLATE/bug_report.yml)
- [Feature request](.github/ISSUE_TEMPLATE/feature_request.yml)

## Author

**Kundan Chaudhary**  
Developer of StudyLens  
B.Tech Computer Science and Engineering  
Specialization: Cloud Computing and DevOps

## License

No license file is present. License selection is pending and no license is granted until the author chooses and publishes one.

## Disclaimer

StudyLens is an independent project and is not affiliated with, endorsed by or sponsored by YouTube or Google.
