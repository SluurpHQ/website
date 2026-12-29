---
title: Translations
description: Manage app translations in i18n.json with live collaborative in-place editing, case modifiers, and guest translator sessions.
section: Frontend
order: 5
---

# Translations

Store application copy in `i18n.json` and edit translations collaboratively in the admin UI or directly on the live page without reloading.

Define supported locales and translation keys in a single JSON file:

```json title="app/i18n.json"
{
  "locales": ["en", "fr", "de"],
  "orders": { "en": "orders", "fr": "commandes", "de": "bestellungen" },
  "welcome": { "en": "welcome to {{app}}, {{name}}", "fr": "bienvenue sur {{app}}, {{name}}" }
}
```

Features:

- Single `i18n.json` file with English fallback and visible markers for missing keys
- Inline case transforms (`|title`, `|upper`, `|lower`) to avoid duplicate entries
- Reactive `t()` calls in JSX that update automatically on locale or copy changes
- Collaborative in-place editing directly on live pages with atomic session publishing
- Shareable guest session links for external translators without user accounts

## File format

- Keys are lowercase.
- Interpolate variables with `{{name}}`; `{{app}}` always resolves to the configured app name.
- Missing locale entries fall back to English. If a key is missing in English as well, Sluurp renders `?[key.locale]` so gaps stand out immediately.

## Using translations in components

```tsx title="app/i18n.ts"
import { createI18n } from "@sluurp/client/i18n";
import table from "./i18n.json" with { type: "json" };

export const i18n = createI18n({ table, appName: "My app" });
export const t = i18n.t;
i18n.connect(sluurp);   // subscribe to live translation updates
```

```tsx title="app/header.tsx"
<h1>{t("orders|title")}</h1>          // "Orders"
<p>{t("welcome", { name: me.first_name })}</p>
```

- Append `|title`, `|upper`, or `|lower` to transform casing without maintaining separate keys for `"orders"` and `"Orders"`.
- Inside JSX, `t(…)` updates reactively when `i18n.setLocale("fr")` runs or a translator publishes an edit. Outside JSX, wrap `t(…)` in `computed()` if it needs to track locale changes.
- Sluurp merges published admin overrides into `i18n.json` on the fly when serving it, keeping static imports up to date.

## Editing workflows

- **Admin UI:** Open **Translations** to view and edit every key across all locales side by side.
- **In-place editing:** Enable translate mode and click any translated text directly on the page to edit it in context (navigation clicks are intercepted while editing).
- **Collaborative sessions:** Translators draft changes inside a shared session with live color-coded cursors and real-time updates, then publish the entire session at once.
- **Guest links:** Share a temporary session link so outside translators can propose edits without needing an account (guests cannot publish).

Editing translations requires the `translator` role. Built-in UI strings for registry components (such as Close, Search, and month names) ship pre-translated in `lib/words.ts`. Run `sluurp i18n` to find unused keys in `i18n.json`.
