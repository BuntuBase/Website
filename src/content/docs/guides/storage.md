---
title: "Storage"
description: "Buckets, files and the access rules that protect them, signed and public URLs, image transforms, resumable uploads, and where the bytes live."
---

Files live in **buckets** (shown as folders in the dashboard). Bucket and object rows are stored in the project's own database, in `storage.buckets` and `storage.objects`. The bytes go to an S3-compatible disk.

## Buckets

A bucket has an id, a public flag, an optional size limit and optional allowed MIME types (exact types and `type/*` patterns). Create and manage buckets in the dashboard under **Storage**, or with a Private key through the API or `bb.storage`. Bucket ids match `[a-z0-9][a-z0-9_-]{0,62}`. A bucket must be empty before it can be deleted.

## Access rules are RLS policies

Object statements run as the caller's role, so the project's policies on `storage.objects` decide access. RLS is on with no policies, so until you add some only the service role sees objects. The roles are per project: `bb_<ref>_anon` and `bb_<ref>_authenticated`. Use your project's ref.

```sql
create policy own_folder on storage.objects for all to bb_<ref>_authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
```

Helpers: `storage.foldername(name)` returns the folders as `text[]`, `storage.filename(name)` and `storage.extension(name)`.

Object names are relative paths such as `a/b/c.png`: no empty, `.` or `..` segments, no backslashes or control characters, up to 1024 bytes. A file over the bucket's limit or `STORAGE_MAX_FILE_SIZE` is `413`, a type the bucket does not allow is `415`, an object the caller cannot see is `404`, and a write RLS refuses is `403`.

## Upload and download

```ts
const files = bb.storage.from('avatars')

await files.upload(`${userId}/me.png`, file, { upsert: true })
const { data: blob } = await files.download(`${userId}/me.png`, { transform: { width: 200 } })
```

See [SDK storage](/docs/sdk/storage/) for the rest, and the [storage API](/docs/api/storage/) for the HTTP routes.

## Public and signed URLs

Anyone can read objects in a **public** bucket at `/v1/storage/{ref}/public/{bucket}/{path}`, with no key.

For private files, create a signed URL: `createSignedUrl(path, 600)` returns a link that works for that many seconds (the maximum is `STORAGE_SIGNED_URL_MAX_TTL`). The token is bound to the project, bucket and path.

## Image transforms

Any download of a JPEG, PNG, GIF or WebP takes query parameters:

| Parameter | Meaning |
|---|---|
| `width`, `height` | Pixels, 1 to 4096. Never enlarges past the original. |
| `resize` | `cover` (default, crops), `contain` or `fill`. |
| `format` | `jpeg`, `png` or `webp`. |
| `quality` | 1 to 100, default 80, JPEG only. |

Nothing is cached on the server: every request decodes and re-encodes, and the ETag lets browsers and CDNs cache each variant. Put a CDN in front for real traffic. WebP output is lossless, GIFs use their first frame, and metadata is dropped.

## Resumable uploads

For big files over bad connections, `uploadResumable('big.bin', blob, { onProgress })` sends the file in chunks and can continue from where it stopped. It is BuntuBase's own small protocol, not tus, so tus clients will not work. Write access is checked when the upload starts and again when it finishes. Unfinished uploads expire 24 hours after their last chunk.

## Where files live

By default files go to the platform's S3-compatible storage: RustFS in the Compose stack. **Each project can connect its own S3 instead** under **Storage > S3**: an endpoint, region, bucket and keys, which are encrypted. Saving tests the connection by writing and deleting a probe, and can copy the project's existing files over. Browsers can upload straight to your S3 once you add its CORS rules, which the page checks. Removing the setting goes back to the default and leaves files in the old bucket untouched.

Backups follow the same choice. Deleting a project deletes everything under its prefix, `projects/<ref>/`.

## Limits worth knowing

Storage files are not part of any database backup. A crash can leave an orphaned file, never a row that points at a half-written one. A storage quota, if set, is checked before the body is read and again when the row is written.
