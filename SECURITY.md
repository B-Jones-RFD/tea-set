# Security Policy

This package is a library of types and functions. Security reports are
taken seriously.

## Supported versions

| Version | Supported |
| ------- | --------- |
| 2.x     | Yes       |
| < 2     | No        |

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Use GitHub's private vulnerability reporting:
<https://github.com/B-Jones-RFD/tea-set/security/advisories/new>.

Include what you found, how to reproduce it, and the version affected. You
should hear back within a week. If the report is confirmed, a fix will be
released as a patch and a GitHub Security Advisory published once it is
available.

## Scope notes

- The package handles no credentials and performs no I/O itself.
- Effects it runs on your behalf (tasks, commands and subscriptions) are your
  code; the package only schedules and cancels them.
- Browsers with Baseline Widely available features are in scope, as is Node.
