---
title: Agents
description: Reactive server handlers in agents/ that watch collections or events and respond automatically, with or without an AI model.
section: AI
order: 1
---

# Agents

Write reactive TypeScript files in `agents/` that watch a collection or event stream and respond automatically, with or without an AI model.

An agent lives in `agents/`, subscribes to collection mutations or domain events, and stores any state in your collections. Export a `watch` configuration and an `act` function:

```ts title="agents/helper.ts"
import { type Act, isAgent, conversation } from "./room.ts";

export const watch = { collection: "support_events" };

export async function act({ change, server, ai, agent }: Act) {
  const said = change.record;

  // Ignore messages created by agents to prevent loops
  if (change.action !== "create" || isAgent(said)) return;
  const room = conversation(server, said.ticket);

  const written = await ai(
    "You are a friendly support agent. Ask ONE short question that helps solve the problem.",
    room.map((e) => `${e.author_name}: ${e.text}`).join("\n"),
    { type: "object", properties: { question: { type: "string" } }, required: ["question"] },
  );
  server.collection("support_events").create({
    ticket: said.ticket, author: `agent:${agent}`, author_name: "Helper", kind: "question",
    // Fallback response when no AI model is configured
    text: written?.question ?? "What did you expect to happen?",
  });
}
```

Features:

- Sequential per-change execution in Bun workers with automatic hot reload on edits
- Structured JSON responses from AI models via schemas or TypeScript types (or `null` when unconfigured)
- Support for watching either collections or custom events
- Single-execution coordination on the leader node in a swarm
- Agent writes broadcast normally over Sync and can trigger other agents

## Execution model

- Sluurp invokes `act` sequentially for each matching change inside a worker thread (matching server functions). The module reloads on every invocation so edits take effect immediately.
- Agents execute with system privileges and should tag their own writes (for example, `author: \`agent:${agent}\``) and skip them on re-entry to avoid infinite reply loops.
- In a [swarm](/docs/swarms), agents run exclusively on the leader node so each change is processed once.
- Records written by an agent propagate over [Sync](/docs/sync) to connected browsers and trigger any other agents watching that collection.
- Files in `agents/` that do not export `watch` are treated as helper modules (such as `room.ts` above) rather than active agents.

## Calling an AI model

`ai(system, prompt, schema)` calls the model configured in the [AI plugin](/docs/ai) and returns parsed JSON matching `schema`, or `null` if no model is configured. Always handle the `null` fallback.

To derive the schema directly from a TypeScript type, call `ai<Question>(system, prompt)` (see [Typed JSON responses](/docs/ai#typed-json-responses)).

## Watching events

To react to a custom [event](/docs/hooks-and-events) instead of a collection, export `export const watch = { event: "order.paid" }` (or `"*"` for all events). `act` receives `event` instead of `change`.

## Coordinating multiple agents

Multiple agents can collaborate cleanly through shared collections without calling one another directly. In a support workflow, for instance, a Helper agent asks clarifying questions, a Scribe agent extracts structured findings into `support_facts`, and a Router agent watches `support_facts` and escalates the ticket to a human once enough context is collected.

> [!NOTE]
> Agents register their collection subscriptions on server startup. If you create a new collection at runtime, restart Sluurp so agents watching it start receiving changes.
