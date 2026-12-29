---
title: Environments and secrets
description: Manage per-environment configuration across .env files, the admin UI, and environment variables, with AES-256-GCM encrypted secrets and master key rotation.
section: Deploy & operate
order: 3
---

# Environments and secrets

Run the same application code across development, staging, and production while loading per-environment settings and encrypted secrets cleanly.

Select an environment name when launching Sluurp (defaults to `development` during local development and `production` otherwise):

```sh title="Terminal"
SLUURP_ENV=acc sluurp serve --public ./app
sluurp serve --public ./app --env test
```

Features:

- Predictable precedence across `.env` files, admin settings, and OS environment variables
- Server access via `ctx.env` and explicit browser exposure via `PUBLIC_` prefixes
- Automated configuration validation against `.env.example` in the admin UI
- Commit-safe encrypted secrets (`ENC(…)`) backed by AES-256-GCM
- Zero-downtime master key rotation

## Configuration precedence

Later sources override earlier ones:

| Source | Scope |
|---|---|
| `.env` | Shared defaults across all environments (committed) |
| `.env.<env>` (for example, `.env.production`) | Environment-specific values (committed) |
| `.env.local`, `.env.<env>.local` | Local machine overrides (git-ignored) |
| **Settings → Environment** in the admin UI | Server-stored per-environment overrides |
| Process environment variables | Highest precedence; always overrides everything else |

```sh title=".env.production"
SITE_NAME=Shop
MAIL_FROM=hello@example.com
STRIPE_KEY=ENC(v1:4b9facb0:TcHnDVzphwM5XcKx0gEpoB8YBvXh34wFj062aOl7kfsMcPBRSBsY)
```

## Reading values

In server code, read variables from `ctx.env`:

```ts title="functions/checkout.ts"
export default async function (ctx) {
  const stripe = ctx.env.STRIPE_KEY;
  if (ctx.env.ENVIRONMENT === "production") { /* … */ }
}
```

- Unset keys return `undefined`.
- Mounted sibling apps (`--public shop=./shop`) read `.env` files from their own directory while sharing admin-configured overrides and process environment variables.
- Only variables prefixed with `PUBLIC_` are exposed to browser code (via `import.meta.env.PUBLIC_SITE_NAME`). Never prefix secrets with `PUBLIC_`.

## Documenting and validating variables

Declare expected configuration in `.env.example` with descriptive comments and optional `required` / `secret` annotations:

```sh title=".env.example"
# Storefront name shown in the header
SITE_NAME=My shop

# Stripe secret key. required secret
STRIPE_KEY=sk_test_xxx
```

**Settings → Environment** validates every environment against `.env.example` and flags missing required variables, unencrypted secrets committed in `.env` files, `PUBLIC_` variables that look like secrets, unchanged placeholder values, and unexpected keys.

## Encrypting secrets

Sluurp encrypts secrets using Jasypt-style `ENC(…)` wrappers. To encrypt a file in place, wrap plaintext secrets in `DEC(…)` and run `env encrypt`:

```sh title="Terminal"
sluurp env encrypt .env.production
```

`STRIPE_KEY=DEC(sk_live_…)` is rewritten to `STRIPE_KEY=ENC(v1:4b9facb0:…)`, making the file safe to commit. Encrypt or decrypt individual values with:

```sh title="Terminal"
sluurp env enc "sk_live_…"
sluurp env dec "ENC(v1:4b9facb0:…)"
```

Secrets entered through the admin UI are encrypted automatically and never shown in full again (only the last four characters remain visible).

Inside `ENC(v1:<key-id>:<ciphertext>)`, `v1` locks the cipher to AES-256-GCM and the hex ID identifies which master key produced the ciphertext.

## Master key and rotation

Provide the master encryption key through the server environment rather than storing it alongside encrypted files:

```sh title="Terminal"
SLUURP_MASTER_KEY="a long passphrase" sluurp serve --public ./app
```

If omitted, Sluurp generates a local `master.key` inside the data directory (convenient for local development; flagged with a warning in non-development environments).

### Rotating the master key

Set the new key as `SLUURP_MASTER_KEY` and keep the previous key in `SLUURP_MASTER_KEY_OLD` so Sluurp can decrypt values encrypted under either key. Then re-encrypt `.env` files and admin-stored secrets in place:

```sh title="Terminal"
sluurp env rotate .env.production .env.acc
```

Once rotation finishes, remove `SLUURP_MASTER_KEY_OLD`.
