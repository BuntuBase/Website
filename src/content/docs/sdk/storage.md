---
title: "Storage"
description: "Upload, download and sign files with bb.storage, including image transforms and resumable uploads."
---

Files live in buckets. Which files a user may read or write is decided by RLS policies on `storage.objects`, as described in the [storage guide](/docs/guides/storage/).

```ts
const files = bb.storage.from('avatars')
await files.upload(`${userId}/me.png`, file, { upsert: true })
const { data: blob } = await files.download('a/b.png', { transform: { width: 200 } })
const { data } = await files.createSignedUrl('a/b.png', 600)
const { data: pub } = await files.getPublicUrl('a/b.png') // public buckets only
await files.uploadResumable('big.bin', bigBlob, { onProgress })
```

Bucket management (`createBucket`, `updateBucket`, `emptyBucket`, ...) needs
the service role key. `getPublicUrl` is async: it asks `GET /v1/project`
once for the project ref.
