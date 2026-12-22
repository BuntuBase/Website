---
title: "Functions"
description: "Invoke an Edge Function from the SDK."
---

`bb.functions.invoke` calls an [Edge Function](/docs/guides/edge-functions/) of the project. It sends the user's access token when someone is signed in, which a function with `verify_jwt` turned on needs.

```ts
await bb.functions.invoke('hello', { body: { name: 'Ann' } })
```

The function receives a standard `Request` and answers with a `Response`. See the [functions API](/docs/api/functions/#invoke) for status codes and headers.
