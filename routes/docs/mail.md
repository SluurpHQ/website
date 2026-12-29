---
title: Mail
description: Send outbound email from hooks, agents, jobs, and server functions using SMTP settings configured once in the admin UI.
section: Server
order: 7
---

# Mail

Send outbound email from hooks, agents, jobs, and server functions through a single SMTP configuration in the admin UI.

Configure your SMTP credentials once, and use `mail()` anywhere in server code—sign-in links, invitations, password resets, and custom notifications all share the same transport:

```ts title="agents/receipts.ts"
export async function act({ event, mail, link }) {
  const sent = await mail({
    to: event.data.email,
    subject: "Payment received",
    text: `Your order is paid. View it at ${await link("/orders")}`,
  });
}
```

Features:

- Single SMTP configuration shared across all apps on the server
- Non-throwing `mail()` helper available in hooks, agents, jobs, and server functions
- `link(path)` helper for building absolute URLs from the configured base URL
- Localized built-in auth emails (sign-in links, password resets, and invitations)

## Configuration

Configure SMTP settings under **Mail** in the admin UI:

| Setting | Description |
|---|---|
| Host and port | Your SMTP server address and port (for example, `smtp.example.com`, `587`) |
| Username and password | Credentials; the password stays encrypted on the server and is never exposed by the API |
| From address and name | Sender email and display name (for example, `"Acme Shop"`) |
| Base URL | Base origin used when generating links in emails (defaults to the app's serving URL) |
| TLS | STARTTLS enabled by default; disable only for local relays without TLS |

If no SMTP host is configured, email delivery is disabled silently without throwing errors.

## Sending email

- `mail({ to, subject, text })` resolves to `true` on success and `false` if SMTP is unconfigured or delivery fails. Errors are logged rather than thrown.
- `link(path)` resolves a relative app route against the configured base URL.

Sluurp sends plain-text emails intentionally: notifications point users to a URL in your app rather than duplicating full conversation threads in email inboxes.

## Built-in emails

Sign-in links, password resets, and invitations are formatted automatically in the app's configured language. With the [Conversations plugin](/docs/client#plugins-and-custom-requests), threaded discussions email offline participants while real-time chat rooms never trigger email notifications.
