---
title: "Storage API"
description: "Buckets, objects, resumable uploads, public and signed downloads, and image transforms."
---

Files belong to buckets. Bucket and object rows live in the project database
(`storage.buckets`, `storage.objects`); file bytes live on the disk named by
`STORAGE_DISK` under `projects/<ref>/<bucket>/<version>`. All data-plane paths
below sit under `/v1/project/storage` and need the `apikey` header.

## Buckets (`service_role` key only, else `403`)

| Method | Path | Body / result |
|---|---|---|
| GET | `/bucket` | `[bucket]`, ordered by id |
| POST | `/bucket` | `{id, public?, file_size_limit?, allowed_mime_types?}` → `201` bucket; duplicate `409` |
| GET | `/bucket/{id}` | bucket, or `404` |
| PATCH | `/bucket/{id}` | any of `public`, `file_size_limit`, `allowed_mime_types` (others unchanged; `null` clears a limit) |
| DELETE | `/bucket/{id}` | only an empty bucket, else `409` |
| POST | `/bucket/{id}/empty` | deletes every object → `{deleted: n}` |

A bucket is `{id, public, file_size_limit, allowed_mime_types, owner,
created_at, updated_at}`. Ids are `[a-z0-9][a-z0-9_-]{0,62}`. Unknown or
badly typed fields are `400`. `allowed_mime_types` takes exact types and
`type/*` patterns.

## Objects 

Object statements run as the caller's role (anon, authenticated with an
end-user token, or service), so the project's policies on `storage.objects`
decide access. With no policies only the service role sees objects. Object
names are relative paths (`a/b/c.png`): no empty, `.` or `..` segments, no
backslash or control characters, max 1024 bytes.

| Method | Path | Body / result |
|---|---|---|
| POST | `/object/{bucket}/{*path}` | raw bytes, `Content-Type` → `201 {bucket, name, size, mime_type, version}`; exists `409`, or `200` with `x-upsert: true` |
| PUT | `/object/{bucket}/{*path}` | same, creates or replaces |
| GET | `/object/{bucket}/{*path}` | the file with its `content-type` and `content-disposition` |
| DELETE | `/object/{bucket}/{*path}` | `{message}` |
| DELETE | `/object/{bucket}` | `{paths: [...]}` (1–1000) → `{deleted: [names]}` |
| POST | `/list/{bucket}` | `{prefix?, limit? (1–1000, default 100), offset?}` → `[{id, name, size, mime_type, version, owner, metadata, created_at, updated_at}]` by name |
| POST | `/move` | `{bucket, from, to}` → `{message}` |
| POST | `/sign/{bucket}/{*path}` | `{expires_in?}` (seconds, default 3600, capped at `STORAGE_SIGNED_URL_MAX_TTL`) → `{signed_url, expires_in, expires_at}` |

The MIME type is the `Content-Type` without parameters (default
`application/octet-stream`); a type the bucket doesn't allow is `415`. A file
over the bucket's `file_size_limit` or `STORAGE_MAX_FILE_SIZE` is `413`
(checked on `Content-Length` and again while streaming). A missing bucket is
`404`. An object the caller can't see is `404`; a write RLS refuses is `403`.

Write policies, for example each user in their own folder. The roles are
per project: `bb_<ref>_anon` and `bb_<ref>_authenticated` (there is no plain
`authenticated` role; SQL naming it fails with `42704`). Use your project's
ref:

```sql
CREATE POLICY own_folder ON storage.objects FOR ALL TO bb_<ref>_authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
```

Helpers: `storage.foldername(name) → text[]`, `storage.filename(name)`,
`storage.extension(name)`.

## Resumable uploads

For big files over bad connections. This is BuntuBase's own small protocol, not
tus, so tus clients won't work. Every request needs the same `apikey` and
bearer token; another caller's upload looks like `404`.

| Method | Path | Notes |
|---|---|---|
| POST | `/storage/resumable` | `{bucket, path, size, content_type?, upsert?}` -> `201 {id, offset: 0, size, expires_at}`. Checks the bucket, MIME type, size limit, storage quota, `409` if the object exists without `upsert`, and `403` if row level security would refuse the write now. `429` past `STORAGE_RESUMABLE_MAX_SESSIONS` (100) open uploads per project |
| PATCH | `/storage/resumable/{id}` | Header `Upload-Offset: N` and the chunk as body. `200 {offset}` while unfinished. A wrong offset is `409 {offset}`: carry on from there. A chunk may be at most `STORAGE_RESUMABLE_MAX_CHUNK` (64 MiB) and no more than what is left (`413`); empty is `400`. The chunk that reaches `size` joins the parts and answers like a normal upload (`201`, or `200` when it replaced one) |
| GET | `/storage/resumable/{id}` | `{offset, size, expires_at}` |
| DELETE | `/storage/resumable/{id}` | gives up, removes the chunks, `204` |

An upload expires `STORAGE_RESUMABLE_TTL` (24 h) after its last chunk.

Honest limits: the write permission is checked at the start (a dry-run
insert that is rolled back) and again at the end; a policy that changes in
between wins at the end, and then the upload is dropped. Chunks are stored
as separate files and copied once into the final object, so the disk briefly
holds the file twice. Expired uploads are cleaned when the same project starts
another upload (or when the project is deleted); until then their chunks stay
on the disk and don't count toward the storage quota. A failed final record
(RLS, quota) drops the session; start again.

## Downloads without a key

Throttled at 600 requests/min per client. Unknown or inactive refs are `404`.

| Method | Path | Notes |
|---|---|---|
| GET | `/v1/storage/{ref}/public/{bucket}/{*path}` | only objects in `public` buckets, else `404` |
| GET | `/v1/storage/{ref}/sign/{bucket}/{*path}?token=` | no token `400`; bad, expired or other-object token `403`; deleted object `404` |

Signed tokens are HS256 JWTs signed with the project secret and bound to
`ref`, bucket and path. Deleting a project deletes everything under
`projects/<ref>/` on the disk.

## Image transforms

Any download (authenticated, public, signed) of a JPEG, PNG, GIF or WebP takes
query parameters; other parameters such as `token` are ignored:

| Param | Meaning |
|---|---|
| `width`, `height` | pixels, 1 to `STORAGE_TRANSFORM_MAX_DIMENSION` (4096). Never enlarges past the original |
| `resize` | `cover` (default, fills the box and crops), `contain` (fits inside, keeps ratio), `fill` (stretches). With only one size, `contain` |
| `format` | `jpeg`, `png`, `webp`. Default: the source's (GIF becomes PNG) |
| `quality` | 1-100, default 80; JPEG only |

Bad values `400`; a non-image `400`; undecodable `422`; a source over
`STORAGE_TRANSFORM_MAX_SOURCE` (10 MiB) `413`; more than
`STORAGE_TRANSFORM_CONCURRENCY` (2) at once on one server `503`.

Honest limits: nothing is cached on the server, so every request decodes and
re-encodes (the ETag, `version` plus parameters, lets browsers and CDNs cache
each variant; put a CDN in front for real traffic). WebP output is lossless
(the encoder has no lossy mode). GIFs use the first frame. EXIF orientation
is ignored and metadata is dropped. Range requests don't apply to transformed
output.
