---
title: Authentication and users
description: User accounts, passwords, sign-in links, OAuth providers, two-factor codes, invitations, security logs, and roles.
section: Data
order: 3
---

# Authentication and users

User accounts, passwords, magic links, OAuth providers, two-factor authentication, invitations, and roles.

Users live in a collection with authentication built in, so accounts, sessions, and access rules run inside the same binary as your application data. Sign in with `@sluurp/client`:

```ts title="app.ts"
const users = sluurp.collection("users");
await users.authWithPassword(email, password);

sluurp.authStore.record;   // currently signed-in user
sluurp.logout();
```

Features:

- Passwords, one-time sign-in links, OAuth/OIDC providers, and TOTP two-factor codes
- Invitations with locked server-assigned fields and user-supplied registration fields
- Automatic per-account security logs and password-change email alerts
- Role sets enforceable in collection and field rules

## Sign-in methods

Authentication returns a token valid for 14 days. Call `authRefresh()` to exchange it for a fresh token. Passwords require at least 8 characters and are hashed with Argon2.

| Method | Usage |
|---|---|
| **Sign-in link** | `requestSigninLink(email)` emails a single-use, expiring passwordless login link. |
| **Password reset** | `requestPasswordReset(email)` sends a reset link; `confirmPasswordReset(token, password)` updates the password. |
| **OAuth / OIDC** | Configure Google, GitHub, Microsoft, GitLab, or any OpenID Connect provider under **Sign-in** in the admin UI. Redirect users to `users.oauthUrl("google")` and call `captureOAuthToken(sluurp)` on the callback page. |
| **Two-factor (TOTP)** | Prompts for a 6-digit authenticator code after the password. Five failed attempts end the sign-in session. |

Sluurp does not generate static recovery codes. If a user loses their authenticator device, an administrator can disable two-factor authentication on their user record and revoke all active sessions.

## Registration policies

Each app controls how new accounts can be created, enforced on the server:

- `invite` (default): new accounts require an invitation.
- `open`: anyone can register, subject to the collection's `create` rule.
- `closed`: public registration is disabled (for example, when accounts sync from an external directory).

Invitations split fields into two groups: locked fields set by the inviter (such as `org` and `roles`) that the invitee cannot alter, and profile fields collected during signup (such as name and password).

```ts title="app.ts"
await users.invite("ada@example.com", {
  fields: { org: team.id, roles: ["member"] },
  collect: ["first_name", "last_name"],
});
```

## Account security log

Sluurp automatically records security events for every account without extra configuration:

- Successful sign-ins and method used (password, OAuth provider, sign-in link, or TOTP)
- Failed password attempts on existing accounts
- Password changes, including whether initiated by the user, an administrator, or a reset link
- Enabling or disabling two-factor authentication
- Encryption key creation or rotation, and passkey additions or removals

Each entry stores the IP address, parsed device string, and geographic location when supplied by an upstream proxy such as Cloudflare or Vercel. Sluurp never sends IP addresses to external lookup services, so location is omitted unless provided by a trusted proxy header. Behind a local or private-network reverse proxy such as Caddy, Sluurp records the forwarded client IP.

```ts title="app.ts"
const entries = await sluurp.collection("users").securityLog();
// [{ event: "signed-in", detail: "password", ip: "203.0.113.7", location: "Brussels, BE", device: "Firefox on macOS", created_at: "…" }, …]
```

Users can view their own security log; administrators can inspect any user's log with `securityLog({ id })`. Sluurp retains the 500 most recent entries per user.

Whenever a password changes, Sluurp emails the user in their preferred language with the timestamp, IP address, location, device, and a single-use link to set a new password (not a revert link, since an attacker who changed the password may know the old one). Completing the password change signs the account out on all devices.

## Roles

Each user record has a `roles` array that [access rules](/docs/rules) can test with `@request.auth.roles ~ "editor"`. Matching checks exact role names, so `"admin"` never matches `"superadmin"`.

## Administrators

- **Impersonation:** Administrators can impersonate any user from their record in the admin UI to test permissions and views directly.
- **Revoke all sessions:** Sign out a user everywhere immediately by revoking all active tokens.
- **Superuser accounts:** Administrators are stored separately from application users. Create one with `sluurp superuser you@example.com` or under **Platform › Administrators** in the admin UI. Sluurp prevents deleting the last remaining administrator.

### The first administrator

On a fresh server with no administrator accounts, `/_/` prompts you to create one. To prevent unauthorized parties from claiming a newly deployed server, first-admin setup only works from `localhost` (not via a proxy) or with a one-time setup code printed in the server startup logs:

```text
no administrator yet. Make one at /_/ with the setup code K7QM-2XRP-9WHD, or here: sluurp superuser <email>
```

Remote browsers must enter this setup code to create the initial administrator. Once an administrator exists, the setup code is invalidated.

### Restricting administrator IP addresses

To restrict administrator access to an office network or VPN, add allowed IPs or CIDR ranges under **Settings › Administrator addresses** (one per line):

```text
203.0.113.7
10.0.0.0/8
2001:db8::/32
```

Requests from any unlisted address cannot sign in as an administrator, cannot use existing administrator sessions, and cannot use [MCP keys](/docs/mcp). Regular application users are unaffected. Leaving the list empty allows administrator access from any address.

Sluurp rejects any allowlist that excludes your current IP so you cannot accidentally lock yourself out. Loopback connections from the server host itself are always allowed, so you can always recover access over an SSH tunnel. Behind a reverse proxy, Sluurp evaluates the forwarded client IP (see [HTTPS](/docs/deploying#https)).
