# Malabar Vice — lossless light browser release
For multiplayer: `pip install -r requirements-multiplayer.txt`, then `python multiplayer-server.py --root . --port 5187` and open http://localhost:5187.
For offline-only: `python serve.py`, then open http://localhost:5186. Serve over HTTP, not file://.
See ONLINE-LIVE-UPDATE.md for host/join codes, persistent live publishing, authentication, deployment and TURN limitations. This supersedes older public-room instructions.
Deploy this folder as a static Vercel project (no framework/build command).
The Rust/WASM engine and texture/vertex quality are preserved. See update guides for gameplay/UI changes. Auto wheel partitioning keeps every original vertex.
Only transport/storage is compressed. Modern browser with DecompressionStream required.
Do not configure Content-Encoding: gzip for .gz files: asset-fetch.js decompresses them.
Source and authoring assets remain in the original project; omitted here to keep deployment small.
This is NOT a native-only / 100-percent-Rust rewrite. Browser UI still uses JavaScript.
