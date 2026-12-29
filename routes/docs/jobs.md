---
title: Scheduled jobs
description: Run recurring cron tasks directly from your app's jobs/ directory with overlap protection and swarm leader coordination.
section: Server
order: 5
---

# Scheduled jobs

Run recurring background tasks on a cron schedule by placing modules in `jobs/`, with no external cron daemon or worker process to configure.

Export a `schedule` expression and a default async function from any file in `jobs/`:

```js title="jobs/tidy-drafts.js"
export const schedule = "0 6 * * 1-5";   // weekdays at 06:00 UTC

export default async function (ctx) {
  const stale = await ctx.collection("drafts").list({ filter: "updated_at < @days_ago.30" });
  // clean up stale records, send digests, etc.
}
```

Features:

- Standard 5-field UTC cron expressions plus shorthands like `@daily`
- Built-in overlap protection so slow runs never pile up
- Single-execution coordination on the leader node in a swarm
- Admin UI **Jobs** screen showing last run status and a manual trigger button

## Writing a job

- Place one file per job inside `jobs/` alongside `functions/`.
- Files in `jobs/` are never exposed as HTTP endpoints.
- Jobs execute with system permissions using the same `ctx` API as [server functions](/docs/server-functions), with `CRON` as the request method.
- Export `export const atStart = true` to also run the job once on server startup (useful for resetting demo environments after a deploy).

## Cron syntax

Schedules use five UTC fields: minute, hour, day of month, month, and day of week (`0` = Sunday).

| Expression | Schedule |
|---|---|
| `0 2 * * *` | Daily at 02:00 UTC |
| `*/15 * * * *` | Every 15 minutes |
| `0 8 * * 1` | Mondays at 08:00 UTC |
| `0 9 1 * *` | 09:00 UTC on the 1st of each month |
| `@hourly`, `@daily`, `@weekly`, `@monthly` | Standard shorthands |

Wildcards (`*`), steps (`*/n`), ranges (`a-b`), stepped ranges (`a-b/n`), and comma-separated lists are supported. Sluurp parses the `schedule` export statically from source so listing jobs never executes application code.

## Execution semantics

- Every minute, Sluurp checks for matching schedules and dispatches due jobs.
- Jobs never overlap: if the previous invocation is still running, the next scheduled trigger is skipped.
- Like standard cron, runs missed while the server was offline are not backfilled on restart.
- In a [swarm](/docs/swarms), scheduled jobs execute only on the leader node so each scheduled run fires once.

Open **Jobs** in the admin UI to inspect each job's last run time and outcome, trigger jobs manually, or configure scheduled database backups (backups are disabled by default until you set a schedule and retention count).
