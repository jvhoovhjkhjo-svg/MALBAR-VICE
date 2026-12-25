# Mobile loading update

## Implemented without reducing model or texture detail
- Full-screen, responsive Malabar Vice loading screen with a thin horizontal progress bar, downloaded MB, percentage, preparation stage and retry on startup errors.
- Percentage measures manifest-listed asset-body bytes only. 100% means those assets are downloaded/cached, NOT that GPU preparation is complete. Fonts/audio/UI scripts may load separately.
- A content-versioned Cache Storage namespace keeps compressed binary assets, atlases and their manifests on the device. A new build hash prevents mixing old models with new buffers. Cache API may be unavailable/evicted in private mode, low storage or insecure contexts.
- Three concurrent prefetch tasks overlap asset downloads with font/sign preparation and Rust/WASM compilation. GPU upload groups remain sequential to avoid concurrent staging-memory spikes, with event-loop yields between groups.
- WASM streaming compilation begins while fonts/sign sheets are being prepared.
- Source meshes, textures, animation buffers and the compiled Rust engine are unchanged in this update. No reduced-resolution mobile mode was introduced.

## Test scope and remaining work
- Browser loading/cache test: all 17,570,531 manifest-listed bytes downloaded; autorickshaw binary decompressed and SHA-256 matched against its 7,920,000-byte original. On a second navigation in the same browser context, all listed assets came from persistent cache with zero network body bytes for those assets. This is not zero total network traffic for the whole page.
- Mobile loading UI checked at 390 x 844; no horizontal overflow.
- Bootstrap/ready transition checked with engine and game-module test doubles; overlay hides and PLAY becomes enabled. This is not a rendered-city test.
- Ten-client WebRTC network regression passed after changes.
- Full-assets WebGL startup test exceeded the sandbox's 150-second budget; another run reached Ready only after the shorter test deadline. The underlying large-scene GPU/preparation bottleneck is NOT certified fixed. There is no real-phone timing or FPS benchmark.
- Nearby-area/region streaming and enabling PLAY before full scene preparation are NOT implemented here: doing so safely needs spatial asset partitioning and physics/gameplay guards. This release still waits for all current game asset groups before enabling PLAY, rather than showing missing models or lower-quality placeholders.
- Cache primarily helps repeat visits; first visit still needs the city download and GPU preparation. No guarantee of instant startup on low-memory phones.

## Hosting
Upload the contents with index.html at the site root. Include loading-progress.js, asset-fetch.js and boot-assets.json along with all assets. _headers is supplied for Netlify/Cloudflare revalidation. Do not add Content-Encoding:gzip to .gz asset files; JavaScript explicitly decompresses these bodies. Multiplayer signaling/TURN requirements are unchanged (see MULTIPLAYER.md).
