---
title: OpenAPI and client generators
description: Export your app's live OpenAPI 3.1 specification to generate typed SDKs, interactive API documentation, and contract tests in any language.
section: API & clients
order: 3
---

# OpenAPI and client generators

Export a live OpenAPI 3.1 specification for your app to generate typed clients, API reference docs, and automated tests in any language.

Every Sluurp server generates an OpenAPI 3.1 document describing its REST and RPC surface, compatible with standard OpenAPI code generators and API tools.

## Fetching the specification

`GET /api/openapi.json` reflects the current state of your application:

- REST endpoints, JSON schemas, and access rules for every collection
- Authentication, registration, and token-refresh endpoints
- Custom endpoints under `functions/`, with their HTTP methods and rules
- `"use server"` functions at `POST /api/rpc/<file>/<name>`, with parameter schemas derived from their TypeScript types

Because the specification is generated dynamically on each request, it never falls out of sync with your schema.

Since the document exposes all collection definitions, access is restricted to superusers:

```sh title="Terminal"
TOKEN=$(curl -s http://localhost:8090/api/collections/_superusers/auth-with-password \
  -H 'Content-Type: application/json' \
  -d '{"identity":"you@example.com","password":"…"}' | jq -r .token)

curl -s http://localhost:8090/api/openapi.json -H "Authorization: Bearer $TOKEN" > openapi.json
```

You can also download `openapi.json` from the **API** screen in the admin UI, where you can test endpoints interactively and copy `curl` snippets.

Commit `openapi.json` to your client repository and re-fetch it whenever your collections or server functions change.

## Generating typed clients

### TypeScript

Apps served by Sluurp already have `@sluurp/client`. For separate TypeScript projects, generate types with [openapi-typescript](https://openapi-ts.dev) and call endpoints with `openapi-fetch`:

```sh title="Terminal"
npx openapi-typescript openapi.json -o src/sluurp-api.d.ts
```

```ts title="src/api.ts"
import createClient from "openapi-fetch";
import type { paths } from "./sluurp-api";

const api = createClient<paths>({ baseUrl: "https://example.com", headers: { Authorization: `Bearer ${token}` } });
const { data } = await api.GET("/api/collections/tasks/records", { params: { query: { filter: "done = false" } } });
```

[Orval](https://orval.dev) and [Hey API](https://heyapi.dev) also generate TypeScript clients, including TanStack Query hooks.

### Other languages

[OpenAPI Generator](https://openapi-generator.tech) supports more than 50 target languages:

```sh title="Terminal"
npx @openapitools/openapi-generator-cli generate -i openapi.json -g python -o clients/python
```

Switch `-g` to `go`, `java`, `kotlin`, `swift5`, `csharp`, `dart`, `php`, `ruby`, or `rust`. Language-specific generators often produce more idiomatic code:

| Language | Recommended generator |
|---|---|
| Python | [openapi-python-client](https://github.com/openapi-generators/openapi-python-client) |
| Go | [oapi-codegen](https://github.com/oapi-codegen/oapi-codegen) |
| C# / .NET | [NSwag](https://github.com/RicoSuter/NSwag) or Kiota |
| Swift | [Swift OpenAPI Generator](https://github.com/apple/swift-openapi-generator) |
| Kotlin / Java | OpenAPI Generator (`kotlin` / `java`) |
| Multi-language | [Kiota](https://learn.microsoft.com/openapi/kiota/) |

## Interactive API docs

Load `openapi.json` into [Swagger UI](https://swagger.io/tools/swagger-ui/), [Redoc](https://redocly.com/redoc), or [Scalar](https://scalar.com) for browsable API documentation with interactive request testing, or paste it into [editor.swagger.io](https://editor.swagger.io) to inspect it without installing anything.

Because the specification includes internal collections and access rules, share it only with developers integrating against your API rather than exposing it publicly.

## Compatible tools

- **API clients:** Import directly into Postman, Insomnia, Bruno, or Hoppscotch.
- **Property-based testing:** Point Schemathesis at `openapi.json` to fuzz every endpoint against your schemas.
- **AI coding assistants:** Provide `openapi.json` as context so agents know your exact endpoints and field types.

## Related pages

- [REST API](/docs/api): endpoints, filters, file uploads, and error codes
- [Browser client](/docs/client): built-in JavaScript/TypeScript SDK for Sluurp apps
