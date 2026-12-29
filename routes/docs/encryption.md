---
title: End-to-end encryption
description: Client-side encryption for messages and files where the server stores and relays ciphertext it cannot read, backed by password or passkey-wrapped keys.
section: Data
order: 10
---

# End-to-end encryption

Encrypt messages and files in the browser so only authorized recipients can read them—not the server, not administrators, and not anyone with database access.

Users do not need to manage keys manually; keys are generated and unlocked automatically when they sign in:

```ts title="app.ts"
import { e2e } from "@sluurp/client/e2e";

e2e.configure(sluurp, me.id);
const body = await e2e.encryptText(`conversation:${id}`, "See you at nine", members);
const { text, verified } = await e2e.decryptText(`conversation:${id}`, body);
```

Features:

- Automatic key generation and unlocking via password or WebAuthn passkey
- Per-conversation and per-file symmetric keys wrapped individually for each recipient
- Cryptographic message signatures verifying sender identity
- Local encrypted search index maintained in each user's browser

## Key architecture

Each user receives two key pairs generated in the browser: one for receiving wrapped keys and one for signing outgoing messages. Public keys are stored on the user's account for other participants to fetch.

Private keys never leave the browser in plaintext. An encrypted backup is stored on the user's account **wrapped with the user's password**, which the server never receives. Anyone holding a database backup sees only encrypted blobs. In a [swarm](/docs/swarms), key records replicate across all nodes.

## Password-based key lifecycle

Signing in with a password manages the full lifecycle automatically:

- **First sign-in:** Generates the user's key pairs and uploads the password-wrapped backup.
- **New device:** Unwraps the private keys locally using the entered password.
- **Existing device after a password reset:** Re-wraps the locally held private keys with the new password.

Changing a password re-wraps the stored keys with the new password and signs out all open browser sessions immediately. Signing back in restores key access.

## Passkey-based key lifecycle

Users who sign in without a password (for example, via OAuth or magic links) protect their keys with a **passkey** instead:

- **First sign-in:** Generates key pairs and wraps a backup using a new passkey.
- **New device:** The user's synced passkey (via Apple or Google) unwraps the keys after biometric confirmation, with no password required.

Passkey wrapping derives a device-bound secret via the WebAuthn PRF extension, which never leaves the user's devices, so the server cannot decrypt this backup either. PRF is supported in Chrome, Safari 18+, and Android 14+. Because Safari requires an explicit user gesture to prompt for a passkey, call `e2e.unlockWithPasskey()` from a button click if automatic unlocking is blocked.

Users with password-wrapped keys can also attach a passkey so future passwordless logins unlock encryption automatically:

```tsx title="encryption.tsx"
import { e2e } from "@sluurp/client/e2e";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

async function unlock() {
  if (!(await e2e.unlockWithPasskey())) toast.error("Could not unlock keys with passkey", { description: "Sign in with your password instead." });
}

async function addPasskey() {
  if (await e2e.addPasskey()) toast.success("Passkey added", { description: "You can now unlock encrypted messages on other devices." });
}

export const Encryption = () => (
  <>
    <Button onClick={unlock}>Unlock encryption</Button>
    <Button variant="secondary" onClick={addPasskey}>Add a passkey</Button>
  </>
);
```

Check `e2e.status()` to decide which action to present: `"locked"` prompts for unlock, while `"ready"` allows adding a passkey. Both methods throw if the browser lacks PRF passkey support or the user cancels the prompt.

### Passkeys in mobile apps

Android and iOS require domain verification before binding passkeys to native apps. Declare your mobile app identifiers in `apps.json` beside `index.html`, and Sluurp serves `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association` automatically:

```json title="apps.json"
{
  "android": { "com.example.notes": "95:D1:97:28:…:73:81" },
  "ios": ["ABCDE12345.com.example.notes"]
}
```

For Android, map each package name to its signing certificate SHA-256 fingerprint (or an array of fingerprints). For iOS, list each app as `<team-id>.<bundle-id>`. Placing static files of the same names inside `.well-known/` overrides the generated responses.

> [!CAUTION]
> If a user loses both their password and all passkeys—and has no remaining logged-in device holding the keys—their previously encrypted data cannot be recovered.

## Key distribution and recovery

Each conversation or encrypted file uses a unique random symmetric key wrapped separately for every authorized participant. Recipients verify each message's sender signature before displaying it.

If a participant cannot decrypt a conversation key (for example, because they generated new keys after the conversation started), their browser automatically posts a key-grant request when they send a message. Any online participant who holds the conversation key automatically wraps it for the requester's new public key, and the pending message sends moments later. Until a key holder responds, older messages display as unreadable. The server tracks open grant requests and permits updating a user's wrapped key only while a request is open, preventing another member from silently replacing someone else's key.

## Encrypted search

Because the server only stores ciphertext, full-text search runs client-side. Each browser maintains a locally encrypted index of messages it has decrypted, queried with `e2e.search()`.
