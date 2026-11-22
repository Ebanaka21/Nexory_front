# Vercel deployment

Deploy each repository as its own Vercel project. Set the project root to the
repository root. The frontend is a Vite static project; set its build command
to `npm run build:vercel` and output directory to `dist`. The included
`vercel.json` sends client-side routes to `index.html`.

The regular `npm run build` also runs TypeScript checking, which currently
reports existing errors in unrelated app modules. The Vercel command builds
the Vite bundle only; run `npm run build` separately and resolve those errors
before treating type-checking as clean.

## Frontend environment

Set these variables in the frontend Vercel project for Production and Preview.
Use the actual HTTPS/WSS URLs assigned to the backend projects:

| Variable | Example |
| --- | --- |
| `VITE_API_URL` | `https://<gateway-domain>/api` |
| `VITE_AUTH_URL` | `https://<auth-domain>/api` |
| `VITE_WS_URL` | `wss://<socket-domain>/ws` |
| `VITE_VOICE_API_URL` | `https://<voice-domain>` |
| `VITE_TOKEN_STORAGE` | `hybrid` |

These are public frontend settings, not secrets. Never put database passwords,
JWT secrets, TURN credentials, or service tokens in `VITE_*` variables.

## Backend projects

For each Go/Rust backend repository, select the **Container** framework preset
so Vercel builds the repository's root `Dockerfile`. The container listens on
the platform-provided `PORT`; do not set a fixed port in Vercel.

Set the following server-side environment variables in the matching projects:

- **Auth**: `ENVIRONMENT=production`, `JWT_SECRET`, `DATA_ENCRYPTION_MASTER_KEY`,
  `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`,
  `AUTH_DB_HOST`, `AUTH_DB_PORT`, `AUTH_DB_USERNAME`, `AUTH_DB_PASSWORD`,
  `AUTH_DB_DATABASE`, `DB_SSL_MODE=require`, and
  `CORS_ALLOWED_ORIGINS=https://<frontend-domain>`.
- **Gateway**: `ENVIRONMENT=production`, the gateway database variables,
  `DB_SSL_MODE=require`, the same `JWT_SECRET`, `AUTH_SERVICE_BASE=https://<auth-domain>`,
  `SOCKET_SERVICE_URL=https://<socket-domain>`,
  `NOTIFY_SERVICE_URL=https://<socket-domain>/api/notify`,
  `WEBSOCKET_URL=wss://<socket-domain>/ws`, `NOTIFY_SECRET`, and the frontend
  origin in `CORS_ALLOWED_ORIGINS`.
- **Socket**: `ENVIRONMENT=production`, `HOST=0.0.0.0`, `JWT_SECRET`,
  `DATABASE_URL` with `sslmode=require`, `REDIS_URL` (use `rediss://` for a
  TLS-enabled Redis provider), `NOTIFY_SECRET`, and
  `CORS_ALLOWED_ORIGINS=https://<frontend-domain>`.
- **Voice**: `ENVIRONMENT=production`, database connection variables,
  `DB_SSL_MODE=require`, the same `JWT_SECRET`, `SOCKET_SERVER_URL=https://<socket-domain>`,
  `NOTIFY_SECRET`, `VOICE_BASE_URL=https://<voice-domain>`, and TURN server
  settings (`CALL_TURN_URL`, `CALL_TURN_USERNAME`, `CALL_TURN_CREDENTIAL`).

Provision two new, empty PostgreSQL databases: one for Auth users and one for
Gateway application data. Go Auth creates its users table and synchronizes
user records into the Gateway database; Gateway and Go Auth create their own
service tables at startup. No Laravel database or data migration is required.
Use the Gateway database credentials for Gateway, Socket, and Voice, and the
same JWT secret in Auth, Gateway, Socket, and Voice. Keep all secrets in
Vercel's server-side environment settings, never in the repository.

## Production checks before enabling users

- Use custom domains under the same registrable domain for the frontend and
  auth project so the refresh cookie works reliably in browsers.
- Configure a managed PostgreSQL database and Redis service; local `.env`
  defaults and `localhost` URLs are not production settings.
- The gateway and voice engine currently store uploaded files on local
  filesystems. Vercel containers are ephemeral, so file and voice attachments
  need durable object storage before production traffic is enabled.
- Real-time calls need a publicly reachable TURN service; Vercel does not
  provide the UDP/TURN relay.
- WebSocket connections can be closed when their Vercel function/container
  reaches its configured maximum duration. The client must reconnect and
  authenticate again.

Create separate Preview and Production credentials and origins. Deploy the
backend projects first, add their URLs to the frontend project's environment,
then redeploy the frontend because Vite embeds `VITE_*` values at build time.
