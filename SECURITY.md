# Security Policy

StudyLens accepts pasted syllabus text and public YouTube page data. User text must not be interpreted as HTML or JavaScript.

## Supported releases

Only the latest public release is expected to receive security fixes. No private support schedule is guaranteed.

## Reporting a vulnerability

Do not publish a security report in a public issue before it can be addressed. Use GitHub's private vulnerability reporting feature if it is enabled for this repository. If private reporting is unavailable, open a GitHub issue with no secrets or sensitive data and clearly mark that it requires maintainer contact.

Include:

- affected version;
- reproduction steps;
- Chrome version and operating system;
- impact;
- a redacted screenshot or log if useful.

Do not include tokens, passwords, private keys, cookies or personal profile content.

## Handling sensitive data

StudyLens should not contain API keys or credentials. If a credential is accidentally committed, rotate it immediately. Never report the complete secret value in an issue.
