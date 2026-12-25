# Host / Join codes, hidden solo chat, autorickshaw wheels and live publishing

## Play online
Open PHONE → ONLINE.
- **HOST NEW ROOM** creates a private-by-code guest room and displays a six-character code.
- **JOIN WITH CODE** enters that room. Maximum 10 players including the host.
- **LEAVE → SINGLE PLAYER** leaves it. The chat panel and chat toggle are hidden while solo/offline; phone messages also require an online room.
- Codes are not accounts or security credentials. Share them with the people you want to join. An empty room expires. Room membership itself is in memory, not stored across server restarts.
- The host migrates to a remaining guest when the host leaves. Missions and progress remain local. Existing prototype limitations around NPC traffic, remote collision/ownership and anti-cheat remain.
- Some carrier/NAT networks need TURN. Configure TURN_URL/TURN_USERNAME/TURN_CREDENTIAL on the server if necessary. Local two-browser WebRTC tests do not guarantee every internet connection works without TURN.

## Auto-rickshaw tyres
The existing supplied auto mesh is partitioned into its body and three wheel sections using assets/autorickshaw/wheel-parts.json. Every original triangle and its attributes remains present exactly once. The wheel sections use the existing native Rust wheel transform (travel/radius rotation and front steering). No replacement model, texture downscaling or new Rust engine binary is needed.

## Live admin editing
The editor header now has **LIVE** status/settings.
1. Open the editor using the existing local UI gate.
2. Open LIVE and enter the **server admin credential**, not the old local UI passcode.
3. Once connected, object/road/body edits and billboard edits publish automatically (about 250ms debounce, plus network/upload time).
4. Everyone using that server receives the latest shared scene and billboard changes without reloading, including players in other rooms or solo mode. First application of a scene may briefly pause for geometry readback. Large images are not instant to upload/decode.
5. SQLite stores the published documents across process restarts. The public static files and Git repository are not rewritten. Export scene.json and billboards.json for backups or for a static-only copy.

Live documents are authoritative over browser-local defaults on connection. Network or login errors show NOT PUBLISHED/local-only status; do not treat an edit as shared until LIVE says Published. If two admins edit conflicting revisions, the stale publish is rejected and local edits are kept. Export a backup, then choose Pull latest to resolve. This implementation publishes full document snapshots; it is not a collaborative per-object merge engine.

## Run the included persistent server
Python 3.10+ recommended.

```
pip install -r requirements-multiplayer.txt
# Configure a long, private credential via your host's secret/environment settings:
# LIVE_ADMIN_TOKEN: at least 24 random characters; no built-in default
# LIVE_WORLD_DB: absolute path on persistent storage, OUTSIDE the public game folder
python multiplayer-server.py --root . --port 5187
```

For a credential file instead, set LIVE_ADMIN_TOKEN_FILE to a private file outside the served folder. Back up the SQLite file and keep the credential private. Never put the credential file, .env, database, or the separate preview access text file in a Git repo or the public deployment ZIP.

Serve the frontend and backend on the SAME HTTPS origin (or reverse-proxy /live, /signal and /net-config to this server). The live-admin session is an HttpOnly, SameSite=Strict cookie; admin credentials are not stored in client localStorage. HTTPS is required for real public deployment. Rotate the credential and restart the server to revoke all current sessions. The old local passcode only opens client UI and is not authorization to publish.

Default DB location is ~/malabar-live-data/world.sqlite3, outside the served root. Use a mounted persistent volume on a hosted service: ephemeral disk does not provide lasting saves. The server rejects a DB/token-file path inside the static root, rejects unauthenticated or cross-origin writes, validates payloads, rate-limits login attempts, and uses revision checks. This is a small single-process server (up to 200 live subscribers), not a horizontally scaled service. Put it behind a properly configured HTTPS reverse proxy and operate backups/access control.

Scene snapshots are capped at 2 MiB and billboard snapshots at 48 MiB. Larger documents are rejected, not silently resized. Never interpret a rejected image upload as published. Existing client/device GPU image limits still apply.

## Hosting status
The provided Arena preview runs the persistent server with a separate private admin credential. It is temporary, not a permanent public service. The older Vercel static site cannot supply this Python/WebSocket/SQLite service by itself. A compatible persistent backend must be hosted/configured for a permanent URL. No paid hosting has been purchased or configured.

## Verification
- Actual server tests: host/join codes, ten-player capacity, invalid/full-room rejection, unauthorized/cross-origin write rejection, HttpOnly session login, revision conflict rejection, live notifications and SQLite persistence after restart.
- Two Chromium clients: real WebRTC connection/chat and solo-chat hiding; separate clients receive successive live scene and billboard document changes without reload.
- Actual existing Rust/WASM world/editor integration checks still pass with the updated editor imports.
- Auto loader test checks all 180,000 original vertices retained across body + three wheel sections and the production animation API hookups. Full-scene visual tyre acceptance and physical phone/internet-NAT tests have not been completed.

The earlier WEB-REPAIRS.md describes the prior browser/export publishing workflow; this document supersedes its publishing-only limitations. Old terrain, mission-trigger and conservative building-collision limitations remain. The accepted Android APK is unchanged.
