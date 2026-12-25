# Surface materials and directional shadows

## Preview
Open `material-preview.html` through the included HTTP server. It uses the same WASM shaders, original model data, and textures as gameplay. Choose auto, passenger car, scooter, or bus; changing model reloads this isolated viewer. Toggle shadows, orbit, and 90 km/h equivalent wheel spin. The material button compares separated materials against the previous uniform vehicle gloss. Open the full game for scene editing.

## Changes
- One fixed low directional sun: normalized (-0.71, 0.26, 0.65), warm RGB intensity (1.6, 1.15, 0.72). Existing weather/wet-road controls remain; time-driven sun motion, street lamps, and headlights are disabled for this requested lighting setup.
- Vehicle material map channels: metallic, roughness, rust. Rust above the mask threshold always forces metallic to zero in the shader and map generator. Rust is rough (up to .96); chrome uses low roughness (.12). Rust also suppresses the wet specular coating.
- IMPORTANT: supplied atlases have no authored material IDs. Initial masks are colour-based estimates: bright neutral regions are chrome candidates, dark brown oxide candidates become rust. They can misclassify baked highlights, paint, glass, or upholstery. This is not an artist-verified exhaust/panel segmentation. Correct a particular visible triangle using the admin presets below. Original albedo images, vertices, texture dimensions, and animations are unchanged.
- A 2048-square directional depth map provides vehicle-to-road shadows and vehicle self/other-vehicle shadows. It covers a stable 96-metre area around the player/editor camera and includes up to the nearest 24 loaded vehicles within 58 metres. City buildings and animated citizens are not shadow casters in this pass. Distant vehicle shadows are not guaranteed.
- Stable light-space texel snapping, small slope bias, and a deterministic blocker-dependent 3x3 filter avoid animated shadow-noise patterns. Filtering is tighter near contacts and broader with blocker separation. Up to 32 nearby wheel contact patches darken the actual receiving surface, not hovering discs. Duplicate vehicle blob shadows were removed. Small wheel-ground gaps below .35 m are corrected against the local road/terrain height; this is not full suspension or arbitrary obstacle support.

## Admin: exact surface materials
1. Open the existing admin panel, Scene tab.
2. Enable **Pick exact surface triangles**. Ground, road, and water chunks are also unlocked by default for object editing.
3. Click a visible static mesh triangle or loaded vehicle body/wheel triangle.
4. Choose **Chrome**, **Rust**, **Paint**, or **Rubber**, or enter metallic/roughness/rust values. Use **Undo material** or **Reset face material** as needed.

Picking uses a nearest triangle ray intersection, not just an object bounding box. Imported static building pieces are supported. Material patches follow their owning object's transform; wheel patches follow wheel animation. Each paint operation affects ONE triangle, not an entire connected panel or UV island. Adjacent triangles must be selected separately. Maximum 2,000 patches per scene. It is not arbitrary mesh import, terrain sculpting, UV painting, or individual skinned-character face editing. Animated citizens retain existing whole-object/body controls.

Material patches are saved in the same scene export/browser save and authenticated live scene document. Export a backup before changing releases. Old scene files with no surfaceEdits load without patches. Use the dedicated material Undo for material-only actions; existing scene Undo handles scene transforms. The supplied backend validates the additional data and retains prior protected login/revision handling. Preview server restarts require signing in again; the token itself is unchanged.

## Checks actually run
- Release WASM builds successfully; WebGL shader linking and render complete with GL error 0.
- Actual WASM editor: exact road-face picking; rust preset values; scene export/import/browser restoration; invalid mesh target rejected; ground unlocked. Existing road transforms, add/delete/undo, mission count and NPC vehicle-theft reaction tests pass.
- Auto isolated renderer: shadow toggle changes 27,431 pixels (22,685 in the lower ground region) at 480x320. Identical static frames: 0 differing pixels. One 60-Hz frame at 90 km/h equivalent wheel travel changes 3,194 pixels; repeating that exact fast-wheel frame again gives 0 differing pixels. GL error remains 0. This checks determinism, NOT measured game FPS or elimination of temporal aliasing while actually driving.
- Auto and scooter isolated screenshots inspected. Full-world high-speed driving over varied slopes, all vehicle wheel gaps, physical phone performance and visual stability across all mobile GPUs have NOT been signed off. Small bright chrome highlights can still alias at speed; no temporal antialiasing was added.

Online Host/Join, live publication, original assets and the accepted APK are retained. This is a web update only. The temporary preview is not a permanent deployment; use the existing persistent-backend hosting instructions for production.
