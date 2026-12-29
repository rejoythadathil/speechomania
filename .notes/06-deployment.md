# Deployment (modelled on `xam-reloaded/server`)

```
                        internet
                           │
                Cloudflare (DNS, CDN, WAF, DDoS)
                           │
                   :80, :443 only (UFW: 22, 80, 443)
                           │
         host nginx: TLS, reverse proxy, load balancer
          │                 │                    │
   app.<domain>        api.<domain>       logs / stats.<domain>
   static SPA from     upstream speechomania_api   Dozzle, Beszel
   /var/www            least_conn          (behind auth)
                      ┌────┴────┐
                   api-1      api-2       worker (later: audio, reports)
                   :4001      :4002       (no port)
                      └────┬────┘            │
                 docker network: speechomania-network
              ┌────────────┼─────────────┐
          PgBouncer ──► Postgres 18     Valkey
```

**Reverse proxy and TLS**
- nginx runs on the host, not in a container, so certificate renewal and per-site changes are one command each. Everything else runs in Docker.
- Wildcard Let's Encrypt certificate through Cloudflare DNS-01 (`certbot-dns-cloudflare`), renewed automatically.
- Site files are rendered from templates (`reverse-proxy.conf.tmpl`, `static.conf.tmpl`) by `install-nginx-sites.sh`, driven by one service list in `scripts/lib/common.sh`.
- Shared snippets:
  - `security-headers.conf`: HSTS, nosniff, referrer policy, frame-ancestors none.
  - `cloudflare-realip.conf`: trusts only Cloudflare ranges for the real client IP, so rate limits key on the user and not on a Cloudflare edge.
- Containers bind to `127.0.0.1` only. Docker-published ports bypass UFW, so nothing binds to `0.0.0.0`.

**Load balancer**
- nginx `upstream speechomania_api` with `least_conn` across two API containers (`api-1`, `api-2`), `max_fails=3 fail_timeout=10s`, keep-alive connections to the upstream.
- Two replicas use more than one CPU core (Bun runs one main thread per process), and one replica keeps serving while the other restarts.
- **Rolling deploy:** recreate `api-1`, wait for `/health`, then recreate `api-2`. No downtime.
- nginx `limit_req` on `/v1/auth/*` as a first rate-limit layer, before the app's Valkey limiter.
- Scaling past one VM later: Cloudflare Load Balancing or a cloud load balancer in front of two VMs, with Postgres on a managed service or its own VM.

**Subdomains**

| Subdomain | Behind | Access |
|---|---|---|
| `api` | `upstream speechomania_api` (api-1, api-2) | public |
| `app` | static SPA in `/var/www/app.<domain>` | public |
| `www` | static landing page | public |
| `logs` | Dozzle | Dozzle auth |
| `stats` | Beszel | Beszel account |

No pgweb or redis-commander on a public subdomain: the database holds children's data, so database access is by SSH tunnel only.

**Build and release** (same as xam)
- Images are built in CI from a clean checkout and pushed to GHCR, tagged `:<git-sha>` (immutable) plus `:dev` or `:prod` (see Release flow). VMs never build. A release starts only after that app's CI passed on `main` (`workflow_run`), and builds the commit CI tested.
- `deploy-images.sh` on the VM: pull → validate `.env` with Joi inside the new image → run migrations as a one-shot container connected straight to Postgres (not PgBouncer) → rolling restart of `api-1`, then `api-2`, each waiting for its health check. The worker joins this list when audio and report jobs are built.
- Rollback: `deploy-images.sh --tag <sha>`. Rollback does not undo migrations, so migrations are written to be backward compatible with the previous release.
- Server size profiles (`small`, `medium`, `large`) set Postgres, PgBouncer and Valkey memory and pool sizes.
- Valkey runs with `maxmemory-policy noeviction`, because it is also the BullMQ broker and evicting queue keys would silently drop jobs.

## Single-host mode (current prod)
Prod runs on one DigitalOcean Droplet (`speechomania-prod`, BLR1, 2 vCPU, 2 GB, 60 GB, $18 a month) at `speechomania.com` (DNS on GoDaddy: `@` A record to the Droplet, `www` CNAME to `@`, no Cloudflare in front). `www.speechomania.com` and the old `speechomania.deadendengineers.co.in` are served by the same site through `SITE_ALIASES`.
- `SINGLE_HOST=1` in the deploy `.env`: one nginx site (`single.conf.tmpl`) serves the SPA at `/` and proxies `/v1/` and `/health` to the API upstream. The app's `VITE_API_URL` is empty, so it calls the API on whichever name it was opened from.
- `SITE_ALIASES` (space-separated) adds names to that site and to its certificate.
- Certificate: Let's Encrypt HTTP-01 (`certbot --standalone`, nginx stopped for a few seconds by certbot's hooks), one certificate named after `BASE_DOMAIN` covering it and every alias. No wildcard and no Cloudflare token.
- `SERVER_PROFILE=tiny` (Postgres 256 MB shared buffers), PgBouncer pool 15, Valkey 128 MB, 2 GB swap.
- `scripts/harden.sh <admin> <admin.pub>` runs first: a named admin with sudo, SSH keys only, no root login, fail2ban on SSH, automatic security updates.
- Every merge to `main` deploys: CI pushes `speechomania-api:prod` and `speechomania-app:prod` to GHCR and the VM's `auto-deploy.sh` cron (every 2 minutes) pulls and deploys whichever changed. No production environment and no SSH secrets in GitHub.
- Dozzle and Beszel are not public: `ssh -L 8080:127.0.0.1:8080 -L 8083:127.0.0.1:8083 speechomania`.
- Production reports to two Discord channels: `#speechomania-alerts` (problems and backups) and `#speechomania-deployments` (builds and updates). Two halves, with no login between the servers:
  - `scripts/watch.sh` runs on the server every minute (`sudo sh scripts/watch.sh --install`, cron `/etc/cron.d/speechomania-watch`) and posts over HTTPS to `DISCORD_WEBHOOK_URL` (updates go to `DISCORD_DEPLOY_WEBHOOK_URL`, or to the first one while that is empty): a service, nginx or Docker is down, the disk passes 80% and 90%, the memory stays above 90% for 5 minutes, no database backup for 26 hours, an update is stuck for 10 minutes, production was updated (with its commit, from the image label `speechomania.commit`). A problem is told after two checks in a row, once, and its card turns green when it is over. Open problems are kept in `/var/lib/speechomania/watch`. Test: `sh deploy.speechomania/tests/watch.sh`.
  - The team's own Discord bot (outside this repo) watches from outside: merges and pushes to `main` with build times, failed builds, the site and `/health`, the certificate. It is also what notices when the whole server is off.
  - Every backup job says how it ended: a small message when it worked, a red card when it failed, which turns green with the next good one (`scripts/lib/alerts.sh`). The nightly database dump is decrypted and listed again before it counts as good.
  - The webhook address is a password: anyone who has it can write in the channel. It live only in the server's `.env`.
- Every file the app serves is in the DigitalOcean Space under `asset/` (layout: `api.speechomania/common-service/storage/docs/index.md`). Browsers load voices from its CDN and photos through signed links, so files never pass through the server. The API's settings are `S3_ENDPOINT`, `S3_REGION`, `S3_MEDIA_BUCKET`, `S3_CDN_URL` and a key for that Space. The RustFS stack and its nginx paths stay until they are removed in their own change.

**Pictures.** The app's pictures live in the repo (`app.speechomania/src/assets/{sprites,thumbs,scenes,people}`) and are served from the CDN. A production build links them as `$VITE_PICTURES_URL/<folder>/<name>.webp?v=<hash of the picture>`, so a changed picture is fetched again. `scripts/deploy-app.sh` uploads the build's `pictures/` folder to `asset/pictures/` before the new release goes live, then removes it from the server. If the upload fails, the deploy fails and the old release stays live. Local development (`bun run dev`) uses the files in the repo.

**Demo data on prod** (until real families join). The seed is not in the image, so it is mounted:
```bash
cd /opt/speechomania/api.speechomania
sudo docker compose run --rm --no-deps -T -v $PWD/seeds:/app/seeds:ro api-1 bun seeds/dev.js --demo
sudo docker compose run --rm --no-deps -T -v $PWD/seeds:/app/seeds:ro api-1 sh -c 'DATABASE_URL=$DATABASE_OWNER_URL bun seeds/demo-remove.js'
```
Removal runs as the database owner because the app role cannot delete audit entries.

**Lesson audio on prod.** Audio is stored by a hash of the text and voice (`asset/voices/<voice id>/<model>/<hash>.mp3` plus a `.json` with the text and word timings), so clips recorded locally are reused on prod at no ElevenLabs cost. The server's `ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL` must match the machine that recorded them (default Jessica, `cgSgspJ2msm6clMCkdW9`, `eleven_multilingual_v2`); `grep ELEVENLABS .env` on the server shows any override.
1. Locally, after `bun run audio <slug>` for every changed lesson: `cd api.speechomania && bun run audio:export ~/voice` (every recording the published lessons use, plus `manifest.json` naming the voice).
2. Copy it up: `rsync -a ~/voice/ <server>:/opt/speechomania/voice/`.
3. On the server, from `/opt/speechomania/api.speechomania`:
```bash
sudo docker compose run --rm --no-deps -T -v /opt/speechomania/voice:/voice:ro api-1 bun scripts/audio-import.js /voice
sudo docker compose run --rm --no-deps -T -v $PWD/seeds:/app/seeds:ro -e ELEVENLABS_API_KEY=reuse-only api-1 bun scripts/lessons-sync.js --voice --publish --assign
```
The import refuses to run when the manifest's voice differs from the server's and skips files already in the bucket; it only creates the bucket locally (on prod the bucket exists and the storage key cannot create buckets). Take a database dump first (`docker exec speechomania-db pg_dump -Fc …` into `/opt/speechomania/backups/`), because nightly backups are not scheduled yet. Done on 2026-11-24: 1,326 files uploaded, 40 lessons published, all 1,293 lines voiced. `--voice` attaches stored recordings to every line missing them and never calls ElevenLabs (also on lessons the sync keeps because they were edited in the admin screens); a line with no recording stays on the device voice and the sync prints `(N lines without voice)`. Assignments are by slug, so children keep their lessons and progress. Assessments copy their questions when saved, so re-save any assessment built before the voice arrived.

**Moving files under `asset/`** (once, 2026-12-29). The files are copied first, then the migration `asset_paths` changes every saved path in one step.
- Prod: copy the voices, lesson files and photos into the Space, point the API's `S3_*` settings at it, then deploy. `bun run lessons:files` writes the lesson files that publishing had not written yet.
- Local: `bun run media:move` (copies inside your local RustFS, keeps the old files), then `bun run migrate`.
- Going back: restore the old `S3_*` settings, and replace `"asset/voices/` with `"library/voices/` in `lessons.content` and `assessments.items`, and drop `asset/` from `children.avatar_key`. The old files are still in RustFS.
