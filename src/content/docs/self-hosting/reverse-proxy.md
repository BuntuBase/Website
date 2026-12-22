---
title: "HTTPS and a reverse proxy"
description: "Put a reverse proxy in front of BuntuBase for TLS: what it must pass, which proxies are trusted, and sample Caddy and nginx setups."
short: "Reverse proxy"
---

The app speaks plain HTTP on port `8000`. Put a reverse proxy in front for TLS and set
`APP_URL` to the public `https://` address. The proxy must pass the `Host` and
`X-Forwarded-*` headers and allow WebSocket upgrades (Realtime uses them).

BuntuBase only believes `X-Forwarded-*` from `TRUSTED_PROXIES`. The default covers private
networks (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), which includes a proxy
container on the same Docker network. Set it yourself if your proxy reaches the app from a
public address.

Caddy is the shortest option:

```
base.example.com {
    reverse_proxy 127.0.0.1:8000
}
```

For nginx, add `proxy_set_header Host $host;`, `X-Forwarded-For`, `X-Forwarded-Proto`, and
`proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";` to the location
that proxies to `http://127.0.0.1:8000`. Raise `client_max_body_size` to the largest upload you
want (`STORAGE_MAX_FILE_SIZE` is 50 MB by default).
