# Folder / codebase structure
One repository (github.com/rejoythadathil/speechomania) with the three apps side by side, these notes, a root `.githooks/pre-commit` (env files, comments in CSS/SQL/Prisma/configs, gitleaks, eslint for the app that changed) and root `.github/workflows/` (`api-ci`, `api-release`, `app-ci`, `app-release`; each runs only when its folder changes; release workflows push images to GHCR and the VM pulls them). Every API module (each `common-service/<name>/` and each `src/routes/v1/<feature>/`) keeps one concern per file, each kind in its own sub-folder as an `index.js` (tests are `tests/index.test.js` so `bun test` finds them, docs are `docs/index.md`):

| Sub-folder / file | Holds |
|---|---|
| `route/index.js` | Hono routes, roles (`allow`) and validation wiring (features only) |
| `controller/index.js` | reads `c.get('valid')`, calls the service, shapes the response (features only) |
| `service/index.js` | the work: Prisma queries, transactions, audit calls, external APIs |
| `validation/index.js` | Joi schemas for params, query and body |
| `constants/index.js` | fixed values and lists (statuses, limits, weights) |
| `exception/index.js` | named error factories (`lessonNotFound()`, `wrongPin()`), never inline `new HttpError` in services |
| `utils/index.js` | pure helpers with no database or network, unit-tested directly |
| `tests/index.test.js` | the module's tests, next to the code |
| `docs/index.md` | what the module does, its endpoints or exports, scope and errors |

A file exists only when it has content: common services have no routes or controllers, and a feature without constants has no `constants/`. Cross-feature tests (`scoping.test.js`) and the shared `setup.js` / `helpers.js` stay in `test/`.

## api.speechomania (Bun + Hono)
```
api.speechomania/
  package.json                   #scripts: dev, start, migrate, migrate:new, migrate:check, migrate:status, seed, audio, test, lint, check-env
  bunfig.toml                    #bun test preloads test/setup.js
  eslint.config.js               #includes the no-comments rule
  Dockerfile                     #bun alpine image, runs as the bun user, health check on /health
  docker-compose.yml             #prod: api-1 (:4001), api-2 (:4002), migrate (one-shot profile); joins speechomania-network
  .env.example                   #local values
  .env.production.example        #prod shape (APP_ENV=prod, pgbouncer, TRUST_PROXY=true)
  config/index.js                #reads env, validates with Joi, refuses prod/local mix-ups
  prisma.config.mjs              #Prisma config in plain JS: schema path, migrations path, DATABASE_OWNER_URL
  prisma/
    schema.prisma                #the 7-table schema (source of truth)
    migrations/                  #comment-free SQL, applied by prisma migrate deploy
  scripts/
    migration-new.js             #bun run migrate:new <name>: prisma migrate dev --create-only, then strips Prisma's comments
    check-env.js                 #used by deploy-images.sh before any restart
    lesson-audio.js              #bun run audio <slug>: ElevenLabs voice for every line, written into the lesson's draft
  seeds/dev.js                   #local only: accounts, children, lessons ("Can and can't" is a pick lesson), remarks, a change request
  server.js                      #starts the HTTP server, graceful shutdown
  common-service/                #each module: service/ plus constants/ exception/ utils/ validation/ tests/ docs/ as needed
    http/                        #HttpError and error factories, paging (pageQuery, pageOf, pageArray), containsText(), isoDate(), requestCtx()
    db/                          #Prisma Client (db), Postgres error mapping, SERIAL
    cache/                       #Valkey client
    logger/                      #pino with personal data redacted
    firebase/                    #token verification, invites, disable accounts
    audit/                       #audit() helper used inside every write transaction
    storage/                     #Bun.s3 media bucket, signed URLs, local bucket creation
    voice/                       #ElevenLabs text to speech with word timings, cached in S3 by hash
    scope/                       #childScope and requestScope: the ownership where-clauses every feature uses
    soft-delete/                 #SOFT_DELETED, ERASED_EMAIL, deletedMark, withoutMark (Backup reads and clears the mark)
    lesson-play/                 #playerOf, stepCount, perPlay, stepsTotal, PAIRS_PER_BOARD
  src/
    app.js                       #middleware order: request id, context, security headers, CORS, body limit, rate limit
    middleware/
      context.js                 #client IP (X-Real-IP behind nginx) and request log
      auth.js                    #verifies the Firebase token, loads the user, activates invited users
      rbac.js                    #allow('admin', 'mentor')
      validate.js                #Joi for params, query and body
      rate-limit.js              #per-IP per-minute counter in Valkey
      error.js                   #maps errors and Postgres codes to clean JSON
    routes/v1/                   #each feature: route/ controller/ service/ validation/ plus constants/ exception/ utils/ tests/ docs/ as needed
      index.js                   #every route requires sign-in
      auth/                      #GET and PATCH /auth/me
      search/                    #global header search over the scoped list services
      dashboard/                 #role-aware counts
      account/                   #parent only: ask for, see or cancel account erasure
      users/                     #admin: invite, list, edit, remove mentors, parents, admins; erase or decline a parent's erasure request
      children/                  #scoped list and detail, create, edit, mentor, lessons, archive
      remarks/                   #per child; parents see shared only; unread inbox for admins
      lessons/                   #versions, publish, new draft, archive
      change-requests/           #mentor requests, admin review (approval creates a draft)
      assessments/               #build, publish, assign, results and scoring of assessments
      learning/                  #parent only, child mode: child, shelf, playable lesson, attempts, exit with PIN
      audit/                     #admin: read the audit log
  test/                          #setup.js (fresh test database), helpers.js, and cross-feature scoping.test.js; module tests live beside their code
```

## app.speechomania (Vite + React 19 + Tailwind v4 + BoardUI)
```
app.speechomania/
  package.json                   #scripts: dev, build, lint, boardui:add, boardui:jsx
  vite.config.js                 #react + @tailwindcss/vite, @ alias to src
  eslint.config.js               #no-comments, react hooks, BoardUI / mochi-icons boundary
  index.html                     #Plus Jakarta Sans + Bricolage Grotesque
  .env.development               #local API and Firebase emulator (public values only)
  .env.production                #prod API URL and Firebase web config (public values only)
  AGENTS.md                      #BoardUI's design rules for coding agents
  scripts/boardui-to-jsx.js      #converts components added by the BoardUI CLI from TSX to JSX
  src/
    main.jsx                     #providers: direction, auth, toasts, router
    routes.jsx                   #RequireAuth and RequireRole guards
    index.css                    #BoardUI styles + brand.css
    assets/speechomania-mark.svg
    styles/
      globals.css, theme.css, typography.css   #BoardUI (comments stripped)
      brand.css                  #Speechomania colours and fonts on top of BoardUI tokens
    components/
      base/                      #BoardUI free components (JSX)
      foundations/               #BoardUI internals (direction, icons)
      shared/                    #ours for work views: modal, panel, stat card, toast, select field, status chip
      child/                     #child mode: characters, scene, actor, read-along, voice hook, sheets, OpenMoji control icons (child-icons.jsx)
    layout/
      work-layout/               #sidebar shell for admin, mentor and parent; menu in navigation.js
      learning-layout/           #child mode shell: learner, sensory settings, Break and Parent sheets
    hooks/                       #use-auth, use-resource, use-debounced
    services/                    #api.js (fetch + Firebase token), firebase.js
    utils/                       #format.js (ours), cx.js and helpers (BoardUI)
    views/
      auth/login.jsx
      admin/                     #people (mentors, parents, admins), audit log
      shared/                    #dashboard, children, child detail, lessons, lesson editor, change requests
      child/                     #learn-home (shelf) and lesson-player
```

## deploy.speechomania (same layout as xam-reloaded/server)
```
deploy.speechomania/
  .env.example                   #prod VM env; setup.sh copies it and generates the passwords
  dev/                           #local: postgres 18, valkey, rustfs, firebase auth emulator (ports 7101–7106)
  database/
    docker-compose.yml           #postgres (with pgBackRest), pgbouncer, valkey
    postgres/Dockerfile          #postgres:18 + pgbackrest
    config/                      #postgresql.conf, pg_hba.conf, pgbackrest.conf, init/01-roles.sh, profiles/{small,medium,large}.conf
  backup/scripts/
    init-stanza.sh               #first-time: create stanza, check archiving, first full backup
    backup.sh                    #full (Sunday) or diff (other days), from cron
    pg-dump-fallback.sh          #nightly: pg_dump, checked, encrypted, kept 14 days on the server, uploaded when a bucket is set
    archive-builds.sh            #after each update and nightly: old builds to the bucket, deleted after 15 days
    dump-fetch.sh                #download and decrypt a dump (newest by default) to /tmp/db.dump
    verify-restore.sh            #monthly: restore latest backup in a throwaway container, count rows, post to Discord
    restore-pitr.sh              #restore to a timestamp
    health-check.sh              #every 15 min: disk, WAL archiving, both API replicas
  monitoring/docker-compose.yml  #autoheal, dozzle, beszel hub + agent
  nginx/
    conf.d/                      #websocket map; upstream speechomania_api (least_conn, api-1 + api-2) and rate-limit zone
    snippets/                    #security headers, Cloudflare real IP, TLS
    templates/                   #http-redirect, api (load balanced), proxy (dozzle, beszel), static (SPA with CSP)
  scripts/
    lib/common.sh                #env loading, service list, Discord notify
    lib/alerts.sh                #Discord cards that turn from red to green
    setup.sh, issue-certs.sh, install-nginx-sites.sh, install-cron.sh
    watch.sh                     #every minute: services, disk, memory, stuck and finished updates, posted to Discord
    alert-test.sh                #sends a test alert to ALERT_EMAIL (and Discord if set)
    storage-api-user.sh          #the API's own RustFS user: get, put, list on the media bucket; writes its key to the API .env
    start.sh, stop.sh
    build-push.sh                #workstation fallback for CI: build and push the API image
    deploy-images.sh             #pull, validate env, migrate, rolling restart with health checks
    deploy-app.sh                #unpack a frontend build into releases/<sha> and switch the symlink
```

## Not built yet (next phases)
- A lesson editor for `pick` pages (choosing pictures and the answer); today pick lessons come from the seed and only their text is editable.
- Pictures for `story` lessons (`image_key` is in the schema; uploads are not built).
- Worker and queue: ElevenLabs audio generation, EJS → PDF reports, daily remark digest email.
- Media uploads to S3 through presigned URLs.
- Email delivery for invites (today the admin copies the link).
- Data export and erasure actions.
- Sentry error reporting (planned in Architecture; not wired yet).
