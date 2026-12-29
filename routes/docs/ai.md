---
title: AI
description: Optional AI model integration supporting cloud providers and local OpenAI-compatible servers for browser chat, tool calling, structured JSON outputs, and agents.
section: AI
order: 2
---

# AI

Optional language model integration supporting cloud APIs or local servers for chat, structured outputs, tool calling, and reactive agents.

AI ships as an optional plugin that stays inactive until an administrator configures a model. Every built-in feature degrades gracefully without a model, and model outputs are always presented as suggestions for users to review. Install the plugin:

```sh title="Terminal"
sluurp plugin add ai
```

You can also install it from the Marketplace in the admin UI. Without the plugin, `ai()` returns `null` and semantic search falls back to local lexical matching.

Features:

- Supports Claude, OpenAI, Mistral, Google Gemini, Groq, OpenRouter, or any local OpenAI-compatible endpoint
- Browser chat and streaming helpers with configurable per-user daily limits
- Expose `"use server"` functions directly as AI tools running with the caller's permissions
- Structured JSON output derived from TypeScript types or Standard Schema validators
- Extensible custom model backends via any plugin exporting `model.ts`

## Configuring a model

Open **AI** in the admin UI and choose a provider:

| Provider tab | Required settings |
|---|---|
| Claude | API key (defaults to `claude-opus-5`) |
| OpenAI, Mistral, Google Gemini, Groq, OpenRouter | API key and model name (pre-filled with sensible defaults) |
| Custom server | Base URL of any OpenAI-compatible API (such as `http://localhost:11434/v1` for Ollama, LM Studio, or llama.cpp) and model name |

Additional options:

- **Effort:** Reasoning effort for Claude (`low`, `medium` default, or `high`).
- **Questions per user per day:** Rate limit for the browser chat assistant (`0` disables limits; administrators are exempt).

API keys remain encrypted on the server and are never returned to clients.

When pointing to a local server, no data leaves your machine. The AI plugin's `plugin.json` explicitly declares `localhost` access, which is granted upon installation; custom plugins can declare private hosts the same way.

## Browser chat and streaming

Import the plugin in client code:

```ts title="app.ts"
import "plugin:ai";

const { text } = await sluurp.ai.chat([{ role: "user", text: "Summarize this week's orders" }]);

// Streaming response:
await sluurp.ai.stream(turns, { onText: (piece, all) => (out.textContent = all) });
```

Both methods accept `{ system, signal }`; aborting via an `AbortSignal` preserves any text already received. If a user exceeds their daily quota, the response indicates the limit rather than throwing.

## Server functions as tools

Pass `"use server"` functions directly to an assistant so the model can invoke backend actions safely:

```ts title="app.tsx"
import { assistant } from "plugin:ai";

/** Books a room for a day, if it is free. */
export async function bookRoom(room: string, day: Date) {
  "use server";
  // …
}

const ai = assistant({ client: sluurp, system, load, save, words, tools: [bookRoom] });
ai.ask("Book the small room for Friday");
```

- Sluurp generates each tool's description from its JSDoc comment and its parameter schema from its TypeScript types.
- Tool calls execute on the server under the requesting user's permissions, enforcing all collection rules. The browser only specifies which functions are offered.
- If the model supplies invalid arguments, Sluurp's [runtime type validation](/docs/server-functions#runtime-type-validation) returns a detailed error so the model can correct and retry.
- When tools are attached, the complete final response is returned once tool execution finishes rather than streamed token by token.

## Structured JSON in server code

In server functions, jobs, and agents, `ai(system, prompt, schema)` returns JSON matching `schema`, or `null` when no model is configured:

```ts title="functions/tag-post.ts"
const tags = await ai(
  "You tag blog posts.",
  post.body,
  { type: "object", properties: { tags: { type: "array", items: { type: "string" } } } },
);
if (tags) await collection("posts").update(post.id, tags);
```

### Typed JSON responses

Pass a TypeScript type argument to `ai<T>()` to generate the JSON Schema automatically when the file is served:

```ts title="functions/tag-post.ts"
interface Tags { tags: string[]; urgent: boolean }

const got = await ai<Tags>("You tag blog posts.", post.body);
```

Sluurp parses model outputs leniently (handling Markdown code fences, surrounding prose, and trailing commas) and coerces obvious scalar types (`"3"` to `3`, `"true"` to `true`). If validation still fails, Sluurp sends the validation error back to the model for one retry.

### Schema validation (Standard Schema)

You can also pass any [Standard Schema](https://standardschema.dev) validator—such as Zod (4.2+), Valibot, ArkType, or `schemaOf<T>()`—that implements the [Standard JSON Schema](https://standardschema.dev/json-schema) interface. Sluurp sends the JSON Schema to the model and validates the returned payload (including refinements), retrying once on failure and throwing if the second attempt also fails:

```ts title="functions/tag-post.ts"
import { z } from "zod";

const Tags = z.object({ tags: z.array(z.string()).max(5), urgent: z.boolean() });

const got = await ai("You tag posts.", post.body, Tags);
```

For multi-step reactive workflows, see [Agents](/docs/agents).

## Built-in AI features

When a model is configured, [Pages](/docs/pages) enables inline writing tools, `plugin:ai` provides a drop-in assistant for your app, and the admin UI adds an AI assistant button in the header of every screen.

## Custom model providers

Sluurp delegates AI calls to whichever installed plugin provides a `model.ts` entry point. You can implement your own provider plugin:

```ts title="plugins/my-model/model.ts"
export default async (ctx) => {
  switch (ctx.method) {
    case "READY": return true;                 // whether a model is configured
    case "JSON": return askForJson(ctx.body);  // { system, prompt, schema } → JSON
    case "STEP": return oneTurn(ctx.body);     // agent turn: { messages, text, calls }
    case "EMBED": return null;                 // { texts, query } → { kind, vectors } or null
  }
};
```
