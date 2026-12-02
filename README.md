# Banat Test Bot

## Runtime

- Node.js 18 or newer (Node 22 recommended).
- Start command: `npm start`
- Health endpoint: `/health`
- Dashboard: `/` or `/dashboard`
- Dashboard API: origin-restricted `/api/dashboard/*` endpoints; owner-only Security management endpoints additionally require the dashboard API key.

## Required environment variables

| Variable | Purpose |
| --- | --- |
| `FB_COOKIES` | Facebook cookie/header string for the bot session. |
| `FB_APPSTATE` | Alternative exported cookie/appstate JSON format. Use one session variable, not both. |
| `PROXY_URL` | Required authenticated HTTP/HTTPS proxy for Messenger HTTP requests, MQTT WebSocket connections, and Node global fetch requests (including license/GitHub checks). Messenger login is blocked when missing; there is no direct fallback. |
| `ECLIPSE_DASHBOARD_ORIGIN` | Allowed dashboard origin(s), comma-separated when more than one is needed. |
| `BOT_ADMIN_IDS` | Comma-, semicolon-, or whitespace-separated Messenger user IDs allowed to use `!banat on`, `!banat off`, and `!banat toggle`. Required for remote state changes; leave unset to deny everyone. |

Optional:
- `PROXY_URL=http://USERNAME:PASSWORD@HOST:PORT` — configure the authenticated HTTP/HTTPS proxy. URL-encode special characters in the username/password. Do not paste the proxy URL into chat, source files, or logs; add it as a private Render environment variable.
- The process routes Node global `fetch` calls through the configured proxy, and checks `https://ipinfo.io/json` once at startup through that same proxy. It warns if the reported egress is not Manila, Philippines. If the location service is unavailable, the bot continues using the proxy only; it never falls back to a direct Messenger connection.
- `BOT_ADMIN_IDS=123456789,987654321` — configure the Messenger sender IDs that may change Banat state. Do not use Facebook names; use numeric Messenger user IDs.
- `ECLIPSE_DASHBOARD_API_KEY` — long random key required for owner-only Security management endpoints; normal dashboard API access remains origin-restricted.
- `BANAT_DEFAULT_ON=true` enables Banat automatically in threads after incoming messages.
- `BANAT_GLOBAL_SEND_LIMIT=2` limits concurrent outgoing messages.
- `BANAT_THREAD_COOLDOWN_MS=12000` sets a per-thread send cooldown.

Never commit Facebook cookies or dashboard keys. Prefer setting them as private service environment variables. The dashboard can accept a cookie header or JSON appstate export and keeps the normalized session in process memory only. On Render Free, local files and process memory are temporary. Facebook sessions must be re-entered after restart/spin-down, and a client installation identity may need owner reapproval if its local identity file is lost. Do not commit or share session values.


## ECLIPSE licensing and authorized deployments

This repository is the owner-controlled upstream for Test Bot 2.0. Do not publish deployment credentials, Facebook sessions, signing keys, or private license data.

### Owner service (the original Render deployment)

Configure these private Render environment variables on the original Test Bot service:

| Variable | Purpose |
| --- | --- |
| `ECLIPSE_LICENSE_SERVER_MODE=true` | Enables the original deployment as the license authority. |
| `ECLIPSE_LICENSE_PRIVATE_KEY` | Ed25519 private key in PEM format; keep this only on the owner service. |
| `ECLIPSE_DASHBOARD_API_KEY` | Long random key required only for owner-only Security management endpoints. |
| `ECLIPSE_DASHBOARD_ORIGIN` | Comma-separated allowed dashboard origins, including the main ECLIPSE dashboard origin. |
| `ECLIPSE_LICENSE_DATABASE_URL` | Neon PostgreSQL connection string used for the durable owner registry. `DATABASE_URL` is accepted as a fallback. |

The owner registry is stored in Neon PostgreSQL, so the original Test Bot does not need a Render persistent disk. Create a Neon project and database, then copy its pooled connection string into `ECLIPSE_LICENSE_DATABASE_URL` on the original Test Bot Render service. Keep the connection string private. The application creates its tables and stores the owner installation identity, installation approvals/revocations, and security events automatically. Use the pooled connection string with SSL enabled. Render Free local files are temporary and must not be used as the owner registry.

Generate a signing keypair on a trusted local machine (never in a public repository):

```bash
node -e "const c=require('crypto');const k=c.generateKeyPairSync('ed25519');console.log('PRIVATE KEY\n'+k.privateKey.export({type:'pkcs8',format:'pem'}));console.log('PUBLIC KEY\n'+k.publicKey.export({type:'spki',format:'pem'}))"
```

Store the private key only in the original service's Render environment. Keep the matching public key for authorized client installations.

### Protected client mode (default)

Non-owner deployments enforce owner approval by default. Configure `ECLIPSE_LICENSE_SERVER_URL` and the matching `ECLIPSE_LICENSE_PUBLIC_KEY`; new installations must be approved before Messenger login starts. After a successful approval, the client saves the signed lease locally. If the owner service becomes unreachable, the client can restart and continue using that verified lease during the configured offline grace period. When the authority becomes reachable again, a revoked or pending response blocks the client immediately.

This keeps remote revocation enabled without making every client depend on the owner service being online continuously. For recovery across restarts, the client's `ECLIPSE_SECURITY_DATA_DIR` must be on persistent storage. Render Free local storage can be lost after restart or spin-down, so it cannot guarantee cached-lease recovery.

### Explicit temporary mode (opt-out)

Set `ECLIPSE_LICENSE_ENFORCEMENT=false` on a client only when you intentionally want to bypass owner approval and revocation. This mode does not contact the owner service, uses a temporary in-memory identity, and cannot be remotely revoked. Do not use it when you need owner-side control.

The original authority remains separately enabled only with `ECLIPSE_LICENSE_SERVER_MODE=true` and its private signing key/database configuration. Neither protected nor temporary client mode disables dashboard origin checks, dashboard API-key authentication, the required Facebook session, or proxy configuration.

### Authorized client deployments

A deployment that runs the protected version must have:

- `ECLIPSE_LICENSE_SERVER_URL`: the original owner's Test Bot service URL.
- `ECLIPSE_LICENSE_PUBLIC_KEY`: the matching Ed25519 public key.
- `ECLIPSE_SECURITY_DATA_DIR` (optional): local directory for its installation identity. On Render Free, the local identity file can be lost after spin-down/redeploy, which creates a new pending installation that must be approved again. This does not erase the owner registry in Neon.
- `ECLIPSE_FORK_REPOSITORY` (optional): the fork's `owner/repository` name so the owner registry can label it.

New installations appear as pending in the main ECLIPSE dashboard's License & Anti-Fork Security panel. The owner can either approve a discovered ID directly or pre-register an ID and issue a one-time activation code. For pre-registration, configure `ECLIPSE_INSTALLATION_ID` and `ECLIPSE_ACTIVATION_CODE` on the client service; the client sends the code to `/api/license/verify`, where it is consumed once and exchanged for the normal signed lease. Activation codes expire after seven days and only their SHA-256 hashes are stored in Neon. Owners can reissue a code for an existing pending ID. Approved clients persist the signed lease locally and continue running during an authority outage for up to `ECLIPSE_LICENSE_OFFLINE_GRACE_MS` after the lease expires (default 24 hours; maximum 7 days; set `0` to disable offline grace). When the authority is reachable, a pending, revoked, or invalid response blocks the client immediately and clears its cached lease. A disconnected client cannot receive a revocation until it reconnects, so the grace period is the maximum additional offline window after the signed lease expires. Keep the client data directory persistent if it must survive restarts while the authority is offline; Render Free local storage may be lost on restart/spin-down.

### Existing forks

Forks that are already running the older version are not remotely changed by this release and may continue running their current code. If an existing fork updates to this protected version, it must be registered and approved by the owner before it can start. Existing forks are not automatically revoked merely because the protection is introduced.

### Important limits

GitHub monitoring detects public GitHub forks of the upstream repository; it cannot reliably discover private copies, downloaded archives, or code redistributed elsewhere. The license check protects deployments that retain this enforcement code and depend on the owner's license authority. Someone who removes or rewrites the check can bypass it, so never include private credentials or signing keys in the repository.

## Banat commands

Send these in the target Messenger group:
- `!banat on`
- `!banat off`
- `!banat toggle`
- `!banat status`
- `!banat help`

Only IDs listed in `BOT_ADMIN_IDS` can run the state-changing `on`, `off`, and `toggle` commands. Status and help remain available to everyone. If no admin IDs are configured, state-changing commands are denied.

## Dashboard behavior

The dashboard displays session connection state, process state, uptime, Node version, memory, and recent dashboard control events. Start/pause buttons only resume or pause message processing; they do not log in, log out, or replace the Facebook session. The event list is in-memory and resets when the process restarts.

The dashboard API's origin check is controlled by `ECLIPSE_DASHBOARD_ORIGIN`. Dashboard-provided Facebook sessions are process-memory-only and are cleared by restarts or Render Free spin-downs.

## Safety and deployment

Keep this branch separate until syntax checks and a real test session are verified. Do not deploy solely because the dashboard page loads. Confirm the dashboard API key, CORS origin, session login, command handling, direct targeting, thread cooldown, and pause/resume behavior before merging.


## ECLIPSE Test Bot controls

The dashboard's Countdown, Mass SetNN, Auto-lock GC name, and MESS target settings are owner-managed. Enter the same `ECLIPSE_DASHBOARD_API_KEY` configured on the Render service in the dashboard key field. Dashboard origin allowlisting is an additional browser restriction, not a replacement for the owner key.

Persistent feature configuration and countdown history use Neon PostgreSQL. The controls store uses `ECLIPSE_CONTROLS_DATABASE_URL` when supplied, then falls back to `ECLIPSE_LICENSE_DATABASE_URL` or `DATABASE_URL`. No extra database is required when the existing Neon connection is available.

- **Countdown:** choose a group and a member by Messenger ID. The default inactivity period is five minutes, followed by 1–100 at two-second intervals. A message from the selected member during the count cancels the run and records a loss; a completed count records a win. Active state and history are persisted so a restart can resume safely.
- **Mass SetNN:** select up to 50 current group members and apply one nickname. Membership is revalidated server-side and changes are serialized with a delay between writes.
- **Auto-lock GC name:** save an expected title per group. Title-change events trigger repair, with a ten-minute reconciliation fallback and a bounded repair cooldown.
- **MESS reactions:** select everyone, group admins, or one chosen member. Custom targets are scoped to the selected Messenger group and saved in Neon.

The features are independent per `test-bot` namespace. They do not alter the main bot or its dashboard. Test these controls in a group where you have permission to change nicknames and group titles before relying on them.

## Raid Mode (Test Bot instance)

Raid Mode is a dashboard-only persistent group-theme enforcer. It can enforce the selected group's title, one configured nickname across current members, and the configured group photo. It does not send Messenger activation or confirmation messages.

All Raid Mode data is stored in the existing Neon PostgreSQL database: theme settings, uploaded group photo bytes, selected groups, and enforcement history. The app automatically creates or upgrades the Raid Mode tables during startup. Test Bot uses the `test-bot` namespace so its group activation state stays separate from other bot instances sharing the same Neon database.

Only the existing database connection is needed:
- `ECLIPSE_LICENSE_DATABASE_URL` (preferred when already configured), or
- `DATABASE_URL` as a fallback.
- `ECLIPSE_RAID_DATABASE_URL` is optional and only needed if Raid Mode should use a different Neon database.

No Cloudflare R2, S3 bucket, object-storage credentials, or separate image service is required. Group photos are stored in Neon as BYTEA, with PNG, JPEG, and WebP uploads limited to 5 MB. Existing dashboard API-key authorization and Messenger session permissions still apply.

Activation requires a saved theme, uploaded photo, selected groups, and explicit dashboard confirmation. Event-driven repairs listen for group title/photo, nickname, and membership/admin mutations. A 10-minute reconciliation loop provides a fallback; the image is re-applied at most every 30 minutes during periodic reconciliation. Failed repairs record dashboard-visible status and use bounded backoff, with longer waits for rate-limit responses. Emergency Stop disables enforcement for all groups in this Test Bot namespace.

Before activation, verify Neon connectivity, dashboard API key authorization, Messenger session permissions, and a live test group.

## Reply timing and Spam Mode

The group dashboard's **Reply delay seconds** is an explicit minimum wait before an automatic Banat reply begins. Enter `5` for five seconds; the backend stores milliseconds and logs the scheduled delay. An empty value uses the humanized default. The send queue's separate per-group cooldown remains independent.

**Spam Mode** is an owner-controlled dashboard action for one selected Messenger group. Enter a message or a list and an interval (2–3600 seconds; default 6). A compact numbered list such as `1. lah 2. oo 3. sige`, or newline-separated entries, is split into separate messages and sent in order once (`1. lah`, then `2. oo`, then `3. sige`). Plain multi-line entries are also sent separately. A single message is repeated with an increasing number prefix through 1000 sends. Every send waits for the configured interval; the first message is delayed by that interval. Runs stop when the list finishes, after 1000 repeated sends, when manually stopped, on send failure, Messenger disconnect, bot pause, or license revocation. Only one run can be active per group; runs do not resume after a process restart.
