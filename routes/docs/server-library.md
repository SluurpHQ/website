---
title: Server library
description: Standard web globals and built-in Sluurp server utilities available to functions, hooks, jobs, and agents—compared with Node, Deno, and Bun.
section: Server
order: 2
---

# Server library

Standard web platform globals and built-in `Sluurp.*` utilities available to every server function, hook, job, and agent.

Server code runs with the standard Web APIs shared by browsers, Node, Deno, and Bun, plus a global `Sluurp` namespace covering file storage, WebAssembly, parsers, compression, image resizing, and cryptography. No imports are required for these globals:

```ts title="functions/hello.ts"
export default async function () {
  const page = await fetch("https://example.com").then((r) => r.text());
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(page));
  await Sluurp.files.write("pages/example.html", page);
  return { bytes: page.length, sha256: Sluurp.encoding.hex.encode(hash) };
}
```

Features:

- Standard web globals: `fetch`, Streams, `crypto.subtle`, timers, `URL`, and `structuredClone`
- Database-backed files (`Sluurp.files`) and sandboxed disk storage (`Sluurp.disk`)
- Native-speed WebAssembly via Wasmtime (`Sluurp.wasm`)
- Built-in parsers for CSV, YAML, TOML, JSON5, JSONL/NDJSON, XML, and `.tar`/`.tar.gz` archives
- Image resizing, Argon2id password hashing, encodings, compression, and CSRF tokens

## Comparison with Node, Deno, and Bun

| Capability | Node | Deno | Bun | Sluurp |
|---|---|---|---|---|
| `fetch`, `Request`, `Response`, `Headers` | Yes | Yes | Yes | Yes (optionally restricted to public addresses in Settings) |
| Streams (`ReadableStream`, etc.) | Yes | Yes | Yes | Yes |
| `CompressionStream` | Yes | Yes | Yes | Yes, plus Brotli (`br`) |
| `URL`, `TextEncoder`, `atob`, `Blob`, `File` | Yes | Yes | Yes | Yes |
| `crypto.subtle` | All algorithms | All algorithms | All algorithms | All except AES-KW (see [Crypto](#crypto)) |
| Timers, `structuredClone`, `console` | Yes | Yes | Yes | Yes |
| Files | `node:fs` (host disk) | `Deno.readFile` (permissioned) | `Bun.file` (host disk) | `Sluurp.disk` (app folder on disk); `Sluurp.files` (in SQLite) |
| YAML, TOML, CSV | npm | `@std/yaml`, `@std/toml`, `@std/csv` | `Bun.YAML`, `Bun.TOML` | `Sluurp.YAML`, `Sluurp.TOML`, `Sluurp.CSV` |
| JSON5, JSONL | npm | `@std/jsonc`, npm | `Bun.JSON5`, `Bun.JSONL` | `Sluurp.JSON5`, `Sluurp.JSONL` |
| XML | npm | npm | npm | `Sluurp.XML` |
| Tar archives | npm | `@std/tar` | `Bun.Archive` | `Sluurp.Archive` |
| WebAssembly | `WebAssembly` | `WebAssembly` | `WebAssembly` | `Sluurp.wasm` (compiled via Wasmtime) |
| Image resizing | npm (`sharp`) | npm | npm | `Sluurp.image` |
| Password hashing | npm | npm | `Bun.password` | `Sluurp.password` |
| One-call compression | `node:zlib` | npm | `Bun.gzipSync` | `Sluurp.compress` |
| Hex, base32, base64url | `Buffer` | `@std/encoding` | `Buffer` | `Sluurp.encoding` |
| CSRF tokens | npm | npm | `Bun.CSRF` | `Sluurp.CSRF` |
| Database | npm | npm | `bun:sqlite` | `ctx` with SQL-compiled rules ([Server functions](/docs/server-functions)) |
| Node built-ins (`node:fs`, `Buffer`, `process`) | Yes | Most | Most | Bun's Node compatibility layer |
| Child processes, sockets, workers | Yes | Yes | Yes | Yes (via Bun) |
| npm packages | Yes | Yes | Yes | Install with `bun add` and import normally |
| Execution model | Long-lived process | Long-lived process | Long-lived process | Bun worker threads beside the server |
| Access scope | Host machine | Permission flags | Host machine | Host via Bun; app data via `ctx` as the caller |

Server code runs as trusted application code. Data isolation comes from `ctx`, which executes collection queries under the calling user's permissions.

## Network

`fetch(input, init)` follows standard browser semantics. Concurrent requests run in parallel, and response bodies stream as chunks arrive (see [The event loop](/docs/server-functions#the-event-loop)):

```ts
const [a, b] = await Promise.all([fetch(urlA), fetch(urlB)]);
const controller = new AbortController();
setTimeout(() => controller.abort(), 10_000);
const big = await fetch(url, { signal: controller.signal });
for await (const chunk of big.body) process(chunk);
```

- **Outbound policy:** By default, `fetch` can reach any address. Enable **Public addresses only** under **Settings › Outbound requests** to block loopback, private networks, and cloud metadata endpoints.
- **User-supplied URLs:** Always pass `{ publicOnly: true }` when fetching URLs supplied by users so SSRF attempts cannot reach localhost or internal services, even if server code otherwise allows private hosts:

  ```ts
  const page = await fetch(link, { publicOnly: true });
  ```
- **Allowlisting private hosts:** When **Public addresses only** is enabled, allow specific internal hosts per project under **Settings › Outbound requests** (one per line), or globally with `--fetch-allow` / `SLUURP_FETCH_ALLOW`. Exact hostnames (`localhost`, `db.internal`) and wildcard subdomains (`*.internal`) are supported:

  ```sh
  sluurp serve --public ./app --fetch-allow localhost,*.internal
  ```
- **Redirects:** HTTP redirects are followed and each hop is checked against the same policy.
- **Standard classes:** `Request`, `Response` (including `Response.json(data)`), `Headers`, `AbortController`, `AbortSignal.timeout(ms)`, and `AbortSignal.any(signals)` are all available.

## Streams

`ReadableStream`, `WritableStream`, and `TransformStream` support `pipeThrough`, `pipeTo`, `tee`, `getReader`, `for await`, and `ReadableStream.from(iterable)`:

```ts
const gzipped = new Response(text).body.pipeThrough(new CompressionStream("gzip"));
const bytes = new Uint8Array(await new Response(gzipped).arrayBuffer());
```

`CompressionStream` and `DecompressionStream` support `gzip`, `deflate`, `deflate-raw`, and `br` (Brotli).

## Text, binary data, and URLs

| Global | Description |
|---|---|
| `TextEncoder`, `TextDecoder` | Convert between UTF-8 strings and `Uint8Array` bytes. |
| `atob`, `btoa` | Base64 encoding for Latin-1 strings. For binary data, use `Sluurp.encoding.base64`. |
| `Blob`, `File` | Typed binary containers supporting `.text()`, `.arrayBuffer()`, `.bytes()`, and `.slice()`. |
| `URL`, `URLSearchParams` | Parse and construct URLs and query strings. |
| `structuredClone` | Deep-copy values while preserving `Date`, `Map`, `Set`, and typed arrays. |

## Crypto

`crypto.getRandomValues(array)` and `crypto.randomUUID()` use OS-provided cryptographic randomness.

`crypto.subtle` supports:

| Category | Algorithms | Methods |
|---|---|---|
| Digests | SHA-1, SHA-256, SHA-384, SHA-512 | `digest` |
| MACs | HMAC | `sign`, `verify` |
| Signatures | ECDSA (P-256/SHA-256, P-384/SHA-384), Ed25519, RSASSA-PKCS1-v1_5, RSA-PSS | `sign`, `verify` |
| Encryption | AES-GCM (128/256-bit, 12-byte IV), AES-CBC & AES-CTR (128/192/256-bit), RSA-OAEP (SHA-256/384/512) | `encrypt`, `decrypt` |
| Key agreement | ECDH (P-256, P-384), X25519 | `deriveBits`, `deriveKey` |
| Key derivation | PBKDF2, HKDF | `deriveBits`, `deriveKey` |

`importKey` and `exportKey` support `raw`, `pkcs8`, `spki`, and `jwk`. `generateKey` supports all listed key types (RSA 2048–8192 bits with exponent 65537).

```ts
const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
const iv = crypto.getRandomValues(new Uint8Array(12));
const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode("secret"));
```

Unsupported: AES-KW (`wrapKey`/`unwrapKey`), ECDSA paired with a non-matching hash, and RSA-OAEP with SHA-1.

## Timers and logging

`setTimeout`, `setInterval`, `setImmediate`, their corresponding `clear*` functions, `queueMicrotask`, and `performance.now()` work as expected. Active timers are canceled when a function invocation returns.

`console.log`, `info`, `warn`, `error`, and `debug` write to Sluurp's server logs and appear in the admin UI's **Logs** screen.

## Sluurp.files

Store application-managed files inside the project's SQLite database, keyed by virtual path. Files stored here are automatically included in backups and swarm replication, and paths are strictly scoped to the project. For user-uploaded attachments, use a collection [file field](/docs/files).

```ts
await Sluurp.files.write("exports/orders.csv", Sluurp.CSV.stringify(rows));
const csv = await Sluurp.files.text("exports/orders.csv");
```

| Method | Description |
|---|---|
| `write(path, data)` | Accepts a string, `Uint8Array`, `Blob`, or `Response`. Returns bytes written. |
| `read(path)` | Returns bytes (`Uint8Array`) or `null` if missing. |
| `text(path)`, `json(path)` | Read as UTF-8 text or parsed JSON; returns `null` if missing. |
| `exists(path)` | Returns `true` if the path exists. |
| `stat(path)` | Returns `{ path, size, modified }` or `null`. |
| `list(folder)` | Lists files under a folder (or all files if omitted) with sizes and timestamps. |
| `rename(from, to)` | Moves a file or directory; returns the number of moved entries. |
| `remove(path)` | Deletes a file or directory; returns the number of removed entries. |

Paths use `/` separators; leading or duplicate slashes are normalized, and `..` segments are rejected.

## Sluurp.disk

Provides the same API as `Sluurp.files`, backed by real files on disk under `<data-dir>/disk/<project>/` (or `SLUURP_DISK`). Use `Sluurp.disk` for large files, files shared with external processes, or mounted volumes:

```ts
await Sluurp.disk.write("imports/prices.csv", await fetch(url).then((r) => r.text()));
for (const f of await Sluurp.disk.list("imports")) console.log(f.path, f.size);
```

Access is sandboxed strictly inside the project's disk folder: `..` segments and symlinks escaping the folder are rejected. Writes go to a temporary file and atomically rename into place so readers never observe partial files.

Choosing between `Sluurp.files` and `Sluurp.disk`:

| | `Sluurp.files` | `Sluurp.disk` |
|---|---|---|
| Storage location | Project SQLite database | Directory on host disk |
| Included in admin backups | Yes | No (back up with the data directory) |
| Replicated across swarm | Yes | No (local to the node that wrote it) |
| Accessible to external tools | No | Yes |
| Best for | Small app-managed files tied to data | Large exports, media, shared folders |

## Sluurp.wasm

Run WebAssembly modules compiled to native machine code by [Wasmtime](https://wasmtime.dev) for CPU-heavy tasks like image/audio processing, parsing, compression, or numerical computation. Modules written in Rust, Go, C, Zig, or AssemblyScript execute inside Wasm's memory sandbox with zero access to the host except explicitly passed inputs:

```ts
const math = await Sluurp.wasm.compile(await Sluurp.disk.read("wasm/math.wasm"));
await math.call("fib", 30); // 832040
```

For stdin/stdout CLI-style programs, compile to WASI (`cargo build --target wasm32-wasip1`, `GOOS=wasip1 GOARCH=wasm go build`) and invoke `run`:

```ts
const resize = await Sluurp.wasm.compile(await Sluurp.disk.read("wasm/resize.wasm"));
const { code, bytes, stderr } = await resize.run({ args: ["--width", "640"], stdin: photo });
```

| Method | Description |
|---|---|
| `compile(source)` | Compiles `.wasm` bytes or `.wat` text (cached by content hash). Returns `{ id, exports, wasi, call, run }`. |
| `call(module, name, ...numbers)` | Calls a numeric export in a fresh Wasm instance. |
| `run(module, { args, stdin, env })` | Executes a WASI module and returns `{ code, stdout, stderr, bytes }`. |

Wasm instances can use up to 4 GB of linear memory, and execution time inside Wasm does not count against the JavaScript CPU budget. WASI modules receive no filesystem, network, or environment variables beyond what you pass explicitly. Note that the standard global `WebAssembly` object is not exposed; use `Sluurp.wasm`.

## Sluurp.CSV

```ts
const rows = Sluurp.CSV.parse(text, { header: true }); // [{ name: "Ana", city: "Cluj" }, …]
const out = Sluurp.CSV.stringify(rows);                // generates header row from object keys
```

- `parse(text, { header, separator })` returns string arrays, or objects when `header: true`. Supports quoted fields, escaped quotes, embedded newlines, and UTF-8 BOM stripping.
- `stringify(rows, { header, separator })` accepts arrays or objects, quotes fields as needed, and emits `\r\n` line endings for spreadsheet compatibility.

## Sluurp.YAML, TOML, JSON5, and JSONL

Each namespace exposes `parse(text)` and `stringify(value)`:

```ts
const config = Sluurp.YAML.parse("name: shop\nports: [80, 443]");
const toml = Sluurp.TOML.stringify({ server: { port: 8080 } });
const loose = Sluurp.JSON5.parse("{ unquoted: 'keys', trailing: [1, 2,], }");
const events = Sluurp.JSONL.parse(logText); // parses one JSON value per line; errors include line numbers
```

`Sluurp.NDJSON` is an alias for `Sluurp.JSONL`.

## Sluurp.XML

`parse(text)` converts XML into plain objects (attributes as `@name`, mixed text nodes as `#text`, repeated elements as arrays). `stringify(value)` serializes objects back to escaped XML:

```ts
const order = Sluurp.XML.parse(ctx.body);
// { Order: { "@id": "42", Item: [{ Name: "Dune", Price: "10" }, …] } }

const feed = Sluurp.XML.stringify({ rss: { "@version": "2.0", channel: { title: "News", item: posts.map((p) => ({ title: p.title, link: p.url })) } } });
```

For large XML documents, `document(text)` returns a navigable DOM-like root supporting tag selectors, `*`, `[attribute]`, `[attribute=value]`, descendant spaces, and direct child `>` combinators:

```ts
const invoice = Sluurp.XML.document(ctx.body);
invoice.find("Invoice > ID").text; // "INV-42"
invoice.findAll("Line[kind=book]").map((l) => l.find("Amount").attr("currency"));
```

Elements expose `name`, `attrs`, `attr(name)`, `text`, `children`, `elements`, and `parent`, matching local tag names without namespace prefixes.

Server functions receive XML request bodies as text in `ctx.body` and can return XML responses via `Sluurp.XML.respond(xml)`.

Documents containing a DTD are rejected (preventing XXE/entity expansion), external resources are never fetched, and XML input is capped at 10 MB.

## Sluurp.Archive

Create and extract `.tar` and `.tar.gz` archives:

```ts
const archive = new Sluurp.Archive({ "readme.txt": "Hello", "data/rows.json": JSON.stringify(rows) }, { compress: "gzip" });
await Sluurp.files.write("backups/export.tar.gz", await archive.bytes());

const read = new Sluurp.Archive(await Sluurp.files.read("backups/export.tar.gz"));
for (const [name, file] of await read.files("data/*.json")) console.log(name, await file.text());
```

- `new Sluurp.Archive(files, { compress: "gzip" })` creates an archive from an object or `Map` of paths to strings or bytes.
- `new Sluurp.Archive(bytes)` opens an existing archive (auto-detecting gzip compression).
- `files(glob)` returns matching `File` entries (`*` within a directory, `**` recursively).
- `bytes()` and `blob()` export the encoded archive.

## Sluurp.compress and Sluurp.decompress

Compress or decompress full buffers in one call: `await Sluurp.compress(data, format)` and `await Sluurp.decompress(data, format)`. Supported formats are `gzip` (default), `deflate`, `deflate-raw`, and `br`. Inputs can be strings, `Uint8Array`, or `Blob`. Use `CompressionStream` for streaming data.

## Sluurp.image

`resize(data, options)` resizes, crops, and converts images from bytes, a `Blob`, or a `Response`, returning a `Blob`:

```ts
const photo = await fetch(url);
const small = await Sluurp.image.resize(photo, { width: 640, format: "jpeg", quality: 78 });
await Sluurp.files.write("thumbs/cover.jpg", small);
```

| Option | Description |
|---|---|
| `width`, `height` | Target dimensions in pixels (up to 4,000). Omit either to preserve aspect ratio; images are never upscaled. |
| `fit` | `contain` (default: fit within bounds), `cover` (fill bounds and crop), or `stretch` (exact dimensions). |
| `format` | `jpeg` (default), `png`, or `webp`. |
| `quality` | Output quality from 1 to 100 (default `82`). |

Images exceeding 50 megapixels are rejected before decoding to prevent decompression bombs.

## Sluurp.password

```ts
const hash = await Sluurp.password.hash(password); // "$argon2id$…"
const ok = await Sluurp.password.verify(password, hash);
```

Uses Argon2id (matching Sluurp's built-in authentication) with a unique random salt per hash and constant-time verification.

## Sluurp.encoding

Provides `hex`, `base64`, `base64url`, and `base32`, each exposing `encode(data)` (accepting UTF-8 strings or bytes) and `decode(text)` (returning `Uint8Array`):

```ts
Sluurp.encoding.hex.encode("hi");        // "6869"
Sluurp.encoding.base64url.encode(bytes); // URL-safe without padding
Sluurp.encoding.base32.decode("MZXW6YTBOI======");
```

## Sluurp.CSRF

Generate and verify HMAC-SHA-256 tokens bound to a user session:

```ts
const token = Sluurp.CSRF.generate(secret, { sessionId, expiresIn: 60 * 60 * 1000 });
const valid = Sluurp.CSRF.verify(token, { secret, sessionId });
```

`verify` checks the signature, session ID, and expiration timestamp, returning `false` on mismatch rather than throwing.
