# Malabar Vice: 10-player public free-roam prototype

## Run the full preview
1. Install Python 3.10+ and `pip install -r requirements-multiplayer.txt`.
2. Run `python multiplayer-server.py --root . --port 5187`.
3. Open http://localhost:5187 in two browsers/tabs. On another device use the server's LAN IP, with HTTPS for reliable production browser/WebRTC use.
4. Enter the game. Press P or tap PHONE, enter a name, JOIN PUBLIC ROOM. Up to 10 sockets join one room; the next player gets a new room. Chat is at the top of the screen. Missions, money, police/wanted and saves stay local. Phone apps: Online, Missions, Messages, Info.

## Transport and hosting
The Python service assigns rooms and forwards SDP/ICE. Position snapshots (~12.5Hz), driven-vehicle appearance and chat travel over WebRTC data channels in a host-star topology. Host departure elects the oldest remaining member and recreates peer links. The host's device pays the forwarding bandwidth/CPU cost.

A static Vercel site CANNOT run this long-lived Python/WebSocket service. Host the service on a WebSocket-capable server and set window.MALABAR_SIGNAL_URL in multiplayer-config.js to its HTTPS origin. Set ALLOWED_ORIGINS on that service to the exact Vercel origin (comma-separated for multiple allowed sites). The service must have HTTPS/WSS and permit WebSocket upgrades. With same-origin hosting, leave the config empty. Do not use localhost as the deployed signaling URL.

The default public STUN endpoint is stun:stun.l.google.com:19302. Strict NAT / mobile networks may require TURN. Configure TURN_URL, TURN_USERNAME and TURN_CREDENTIAL on the signaling host; /net-config intentionally supplies these connection credentials to clients. Use limited/rotating TURN credentials in production, not a long-term privileged secret. No TURN capacity is supplied by this archive. Do not promise universal connectivity or zero hosting/relay costs.

## Prototype boundaries
- Remote players use the same selected Casual Male model; no new model downloads or texture degradation.
- Peer avatars and their currently driven vehicles are rendered in the same Rust/WebGL depth buffer, with interpolation and a 260m render radius.
- NPC traffic, pedestrians, vehicle pools, missions, time/weather, damage and economy are local, NOT a fully replicated world.
- Remote driven vehicles are visual proxies: no cross-player collision, shared ownership arbitration, passengers, theft, trading or shared parked-vehicle persistence. Two users can enter their local copy of a vehicle. This is not a complete car-parking multiplayer simulation.
- Guest names aren't authenticated; the signaling service binds messages to its room membership, but a malicious host/client can cheat. Never trust positions/economy for competitive rewards.
- Public chat: 180-character messages, host-side ~1/sec rate limit, 80-message in-memory history per client, text-only rendering. No private calls/DMs/voice calling, moderation, blocking/reporting or durable chat storage yet. Do not expose as a production public community without moderation/abuse controls and service hardening.
- Reconnect and host migration are best effort. No seamless authority transfer for missions/traffic because they remain local.
- Browser UI and networking remain JS. Simulation/remote rendering use Rust/WASM; not a 100% Rust rewrite.

## Development
Rebuild Rust and wasm-bindgen, then tools/version_engine.py, then tools/build_light.py. The light release uses gzip assets with explicit streaming decompression in asset-fetch.js. Do not add Content-Encoding:gzip headers for those files. Original asset sources remain in the development project.
