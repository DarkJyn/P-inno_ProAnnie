# Deploy — proannie.proptit.com

```
browser ─HTTPS─▶ Cloudflare ─▶ cloudflared (indiehub-tunnel, shared) ─▶ 127.0.0.1:8798 ─▶ container :3000
```

Server: `debian@10.5.10.16`, files in `~/proannie/src` (dir mode 700).

## Secrets

`~/proannie/src/deploy/.env` (chmod 600, never committed) — server-side only:
`GEMINI_API_KEY`, `GEMINI_LIVE_MODEL`, `GEMINI_ILLUSTRATOR_MODEL`, `GEMINI_TUTOR_MODEL`.
`NEXT_PUBLIC_*` are build args (inlined into the browser bundle) — never secrets.

## Update

From the repo root on your machine:

```bash
git ls-files -c -o --exclude-standard | grep -vE '^(docs/|apps/web/bench/)' > /tmp/files.txt
tar -czf /tmp/proannie-src.tgz -T /tmp/files.txt
scp /tmp/proannie-src.tgz debian@10.5.10.16:proannie/
ssh debian@10.5.10.16 'cd ~/proannie && cp src/deploy/.env env.keep \
  && rm -rf src && mkdir src && tar -xzf proannie-src.tgz -C src && rm proannie-src.tgz \
  && mv env.keep src/deploy/.env \
  && cd src && docker build -t proannie-web:latest \
       --build-arg NEXT_PUBLIC_BARGE_IN_MODE=tap \
       --build-arg NEXT_PUBLIC_APP_ORIGIN=https://proannie.proptit.com . \
  && cd deploy && docker compose up -d && docker image prune -f'
```

## Hardening in place

- Port bound to `127.0.0.1` only; the sole way in is the tunnel (TLS at Cloudflare).
- Container: non-root `node`, read-only rootfs, `cap_drop: ALL`, `no-new-privileges`, mem/cpu/pid limits, log rotation.
- Gemini key stays server-side; the browser gets single-use, config-locked ephemeral Live tokens.
- API routes: same-origin check + per-IP rate limit keyed on `CF-Connecting-IP`
  (`TRUSTED_CLIENT_IP_HEADER`), because `X-Forwarded-For` is client-controllable behind Cloudflare.
