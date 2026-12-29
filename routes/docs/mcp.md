---
title: Coding agents (MCP)
description: Connect Claude Code, Cursor, Codex, and other MCP-compatible agents to inspect, edit, test, and preview your Sluurp app.
section: AI
order: 3
---

# Coding agents (MCP)

Connect Claude Code, Cursor, Codex, or any Model Context Protocol (MCP) client to inspect, edit, preview, and test your Sluurp application directly.

Sluurp includes a built-in MCP server at `/mcp`. Connected agents can read and edit files, update collections, preview pages at multiple viewport sizes, interact with the live UI, run component tests, and operate admin screens. Connect Claude Code with:

```sh title="Terminal"
claude mcp add --transport http sluurp http://localhost:8090/mcp
```

For Cursor, Windsurf, Claude Desktop, and other clients using `mcp.json`:

```json title="mcp.json"
{ "mcpServers": { "sluurp": { "url": "http://localhost:8090/mcp" } } }
```

Features:

- OAuth authentication flow with no manual key copying
- Read/write tools for app source files, collections, and content drafts
- Multi-viewport page inspection (mobile, tablet, desktop)
- Browser interaction and admin tools, even when no admin tab is open
- Live activity log with one-click **Undo** for every file change

## Authentication

By default, MCP clients authenticate via OAuth: your browser opens a consent screen in the Sluurp admin UI where you grant read-only or read-write access. Issued keys appear under **AI → Agents** and can be revoked at any time.

You can also create named read-only or read-write bearer tokens manually under **AI → Agents** and pass them as `Authorization: Bearer <key>`.

## Headless browser automation

Agents do not require you to keep the admin UI open in your browser. If an agent invokes a browser-backed admin tool when no admin tab is connected, Sluurp launches a headless local browser (Chrome, Edge, Chromium, or `SLUURP_BROWSER`), authenticates it as the project's first superuser via a one-time link, and opens the UI Kit. The headless browser closes automatically after 10 minutes of inactivity, or hands off immediately if you open the admin UI yourself.

## Built-in admin assistant

Once a model is configured under **AI**, clicking the sparkles button in the admin header opens Sluurp's built-in assistant. It has access to the same MCP tools as external coding agents, plus context for the screen you are currently viewing.

## Activity log and undo

**AI → Agents → Activity** streams every tool call in real time along with its result. Every file edited or created by an agent includes an **Undo** button to revert or delete it. While an agent interacts with an open admin window, a status pill shows its current action and briefly highlights targeted elements.

Whenever an agent writes a component while Storyboard is open, its component tests run automatically and return results directly to the agent.

## Available tools

Server-side tools always available on `/mcp`:

| Tool | Description |
|---|---|
| `describe` | High-level app overview: collections, fields, rules, and files grouped by type. |
| `list_components` | List all component story files. |
| `list_files` | List application files using the paths expected by file tools. |
| `read_file`, `search_file` | Read line-numbered file contents or search across files. |
| `write_file`, `edit_file` | Create or apply targeted edits to source files (rejected if TypeScript fails to compile; development mode only). |
| `check_compile` | Type-check TSX and report UI kit warnings. |
| `data_model` | Inspect collections and field schemas. |
| `create_collection`, `update_collection` | Create or modify collections, fields, and rules using admin validation. |
| `look_at_page`, `measure_page` | Capture screenshots or layout metrics across mobile, tablet, and desktop viewports simultaneously. |
| `design_guide` | Layout and responsive design guidelines for Sluurp apps. |
| `find_photos`, `add_photo`, `illustrate` | Search and import Unsplash photos or generate palette-matched SVG illustrations. |
| `translate` | Generate missing translation entries for review under **Translations**. |
| `content_model`, `list_entries`, `read_entry`, `list_drafts`, `list_media` | Read published content, drafts, and media (requires the `content` plugin). |
| `save_draft` | Save a content draft for human review; agents cannot publish directly (see [Drafts and publishing](/docs/content)). |

### Browser and admin tools

When an admin session (live or headless) is active, additional interactive tools become available:

- **Admin navigation:** `admin_screens`, `open_admin_screen`, `read_admin_page`, and `admin_api` for invoking admin endpoints.
- **UI interaction:** `press`, `hover`, `type_text`, `press_key`, `drag`, `scroll`, `inspect` (classes, bounding box, computed styles, and source line), and `screenshot`. Targets a specific frame ID or `frame: "admin"` by CSS selector, text label, or coordinates.
- **Storyboard tools (when open):** `open_component`, `look`, `review_design`, `run_tests`, Playground code/props controls, and `zoom_canvas`.
- **Hawkeye tools (when open):** `list_screens`, `go_to_screen` (including logged-out views), `list_frames`, `read_frame`, and interactive UI actions.

### Slash prompts

Sluurp exposes built-in MCP prompts usable as slash commands: `new-component`, `improve-component`, `fix-design`, `design`, and `translate`.

## Security

- Unauthenticated requests to `/mcp` receive only OAuth discovery metadata.
- API keys are stored strictly as SHA-256 hashes and scoped to a single project.
- Read-only keys only see and execute non-mutating tools.
- File-writing tools operate exclusively in development mode and restrict writes to TypeScript/TSX files within your app or UI kit.
- Browser-backed admin tools execute under the permissions of the connected superuser session.
