---
title: Files and images
description: Store file uploads alongside records under collection access rules, with on-demand image resizing, caching, S3 storage, and quotas.
section: Data
order: 4
---

# Files and images

Attach file uploads directly to collection records under the same access rules, with automatic on-demand image resizing and caching.

A `file` field associates uploaded files with a record and enforces the collection's rules on both uploads and downloads. Sluurp resizes, crops, and converts images on demand so browsers download only the dimensions they need:

```ts title="app.ts"
const photos = sluurp.collection("photos");
await photos.upload(record.id, "image", input.files[0]);

// Or create the record and upload the file in one request
await photos.createWithFile({ caption: "Team photo" }, "image", file);
```

Features:

- Access-controlled uploads (`update` rule) and downloads (`view` rule)
- On-demand image resizing, cropping, and conversion to JPEG, PNG, or WebP with automatic caching
- Local disk storage by default, or any S3-compatible bucket for multi-server setups
- Configurable storage quotas per project and per user

## Uploading files

Over HTTP, send a `multipart/form-data` request to `POST /api/files/{collection}/{id}/{field}` with a form part named `file`.

Uploading requires passing the collection's `update` rule; downloading requires passing the `view` rule.

## Image resizing

Request resized variants with `fileUrl()`, or generate responsive image sets with `srcset()`:

```ts title="app.ts"
img.src = photos.fileUrl(record.id, "image", { w: 320, h: 320, fit: "cover" });
img.srcset = photos.srcset(record.id, "image", [400, 800, 1200]);
```

| Parameter | Description |
|---|---|
| `w`, `h` | Target width and height in pixels (up to 4,000) |
| `fit` | `contain` (default: fit inside dimensions) or `cover` (fill dimensions and crop) |
| `format` | Output format: `jpeg`, `png`, or `webp` |
| `q` | Compression quality for `jpeg` and `webp` |

Sluurp generates each variant once and caches it keyed by the file and requested dimensions, so replacing a file immediately invalidates older variants. You can clear the variant cache at any time and variants will regenerate on the next request.

## Private files

Standard `<img>` tags cannot attach authorization headers for private files. Call `fileObjectUrl(id, field)` to fetch an authenticated file and obtain a browser object URL usable in `<img>`, or call `fileText(id, field)` to read text files directly.

## Storage

By default, Sluurp stores uploaded files on disk in `<data-dir>/storage/`, or in the directory specified by `SLUURP_FILES`. See [Storage](/docs/deploying#storage).

For multi-server deployments or offsite object storage, configure any S3-compatible bucket (AWS S3, Cloudflare R2, MinIO, or Backblaze B2) via environment variables. Sluurp replicates uploads to the bucket and fetches missing files from it automatically:

```sh title="Terminal"
SLUURP_S3_BUCKET=app-files
SLUURP_S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com
SLUURP_S3_REGION=auto
SLUURP_S3_ACCESS_KEY_ID=…
SLUURP_S3_SECRET_ACCESS_KEY=…
```

## Quotas

Configure per-project and per-user storage quotas in the admin UI. Uploads exceeding either quota are rejected before writing to disk. When no quota is set, storage is unlimited.

The admin UI previews image fields inline inside records and lets administrators replace or remove files directly.
