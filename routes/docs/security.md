---
title: Security
description: Built-in protections against XSS, CSRF, clickjacking, IDOR, SSRF, data exfiltration, prototype pollution, and supply-chain risks.
section: Deploy & operate
order: 7
---

# Security

How Sluurp mitigates common web application vulnerabilities—following [MDN's web security attack taxonomy](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks)—and which controls you can configure.

Most protections are active by default. To restrict outbound network access from server code, enable **Only these** and define allow rules:

```sh title="Terminal"
sluurp outbound add '@@||api.stripe.com^'
sluurp outbound only on
```

Key protections:

- Automatic HTML escaping and `javascript:` URL neutralization
- Header-based bearer authentication (immune to cookie-based CSRF)
- SQL-compiled row- and field-level access rules
- Optional per-script outbound host and collection allowlists, plus `publicOnly` SSRF guards
- Browser connection allowlists (`report-only` and `enforce` modes)
- Lockfile-verified builds with zero runtime package downloads

## Cross-site scripting (XSS)

JSX and tagged `html` templates always escape interpolated strings as text rather than parsing them as HTML markup. `javascript:` URLs in `href`, `src`, `action`, and similar attributes are neutralized regardless of encoding, and string event handlers (`onclick="…"`) are rejected on both client and server renders.

## Cross-site request forgery (CSRF)

API requests authenticate via the `Authorization` header rather than ambient cookies. Cross-origin sites cannot attach custom `Authorization` headers to forged browser requests, so requests from external origins arrive unauthenticated.

## Clickjacking

HTML pages default to `X-Frame-Options: SAMEORIGIN` and `frame-ancestors 'self'`, preventing third-party sites from embedding your app in an iframe. Routes intentionally meant for embedding can override this header explicitly.

## Insecure direct object references (IDOR)

Although record IDs are randomly generated, security never relies on obscurity: every read and write evaluates the collection's [access rules](/docs/rules) inside SQL down to individual fields, so guessing a valid record ID grants no unauthorized access.

## Man-in-the-middle (MITM)

Terminate TLS in front of Sluurp with a reverse proxy (see [Deploying](/docs/deploying)). Over HTTPS, Sluurp sends `Strict-Transport-Security` to pin browsers to HTTPS for one year.

## Server-side request forgery (SSRF)

Trusted server code can call `fetch` on any host until you enable **Public addresses only** in Settings. For untrusted URLs supplied by users (such as posted links or link previews), always pass `{ publicOnly: true }` to `fetch`, which restricts that request to public addresses regardless of global settings. Under either protection, loopback addresses, private IP ranges, and cloud metadata endpoints are refused, every redirect hop is re-checked, and Sluurp connects directly to the validated IP address to prevent DNS rebinding attacks.

### Per-script outbound and data allowlists

Sluurp tracks which outbound hosts and collections each function, hook, and job accesses during execution and lists them under **Settings → Hosts each script may reach**. Turning on **Only these** locks each script to its observed or explicitly allowed hosts and collections, blocking and logging any unexpected destination for one-click review (migrations are exempt).

Explicit rules take precedence over learned destinations using AdGuard DNS filter syntax (one rule per line):

```text title="Rules"
! Comments start with ! or #
@@||api.stripe.com^
||ads.example.com^
@@hooks.slack.com
@@*.internal
/^track[0-9]+\./
@@||mail.example.com^$script=newsletter|digest
||example.org^$important
```

- `@@||api.stripe.com^` allows the domain and all subdomains; `||ads.example.com^` blocks them.
- `@@hooks.slack.com` allows that exact hostname only; `@@*.internal` allows any subdomain under `.internal`.
- `/^track[0-9]+\./` blocks hostnames matching the regular expression.
- `$script=newsletter|digest` scopes a rule to specific scripts; `$important` overrides allow rules.

Configure rules in Settings, via a migration:

```json title="migrations/V7__outbound.json"
{ "outbound": { "add": ["@@||api.stripe.com^"], "remove": ["||old.example.com^"], "only": true } }
```

(use `rules` instead of `add` to replace the entire list), or through the CLI:

```sh title="Terminal"
sluurp outbound add '@@||api.stripe.com^'
sluurp outbound only on
sluurp outbound check api.stripe.com --script checkout
sluurp outbound list
```

## Browser connection allowlists

To guard against compromised third-party scripts or untrusted code exfiltrating page data, Sluurp uses Chrome's Connection Allowlists (Chrome 152+) to restrict every browser `fetch`, WebSocket, prefetch, and redirect before connecting.

Allowlists begin in **report-only** mode: connections succeed while unlisted origins appear under **Settings → Browser connections** with an **Allow** button. Once all legitimate origins are allowlisted, switch to **Enforce**. Same-origin requests are always permitted, and UI Kit preview frames are always locked strictly to their own origin.

Configure via migration:

```json title="migrations/V8__connections.json"
{ "connections": { "mode": "enforce", "allow": ["https://api.stripe.com/*", "https://*.example.com/*"] } }
```

Redirects are allowed unless disabled, and WebRTC connections remain blocked unless explicitly enabled. Browsers that do not yet support the header ignore it safely.

## Prototype pollution

The backend parses JSON directly into strongly typed Rust structs with no JavaScript prototype chain. Across browser and server boundaries, island props and RPC arguments deserialize through Sluurp's custom serializer without `eval`, treating `__proto__` keys as inert plain properties.

## Cross-site leaks

Responses set `Referrer-Policy: strict-origin-when-cross-origin` and `X-Content-Type-Options: nosniff` by default.

## Supply chain

Sluurp ships as a single self-contained binary and never downloads packages at runtime. Application npm dependencies install through Bun using an integrity-verified `bun.lock` and bundle directly into your app rather than loading scripts from public CDNs.

## Phishing and subdomain takeover

Mitigate account takeover and DNS risks operationally: enable TOTP two-factor authentication ([Authentication](/docs/auth)) and clean up DNS records whenever a target server is decommissioned.
