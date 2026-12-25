# Web repair build

This update is for the browser game. The accepted Android APK is unchanged.

## Changes
- Walking against a parked vehicle no longer triggers driving insults. Speech needs an alive, visible NPC; empty vehicles have no voice.
- Traffic vehicles and the staffed bus have associated citizen occupants. Entering one ejects its actual occupant, who reacts to theft. An unrelated nearby pedestrian is not selected as the owner.
- Removed the “ബ്രേക്ക് പോയോ?” dialogue and its voice file.
- Touch driving has dedicated left/right steering, accelerator, brake/reverse and handbrake. Driving mode is set directly by the engine as well as navigation telemetry.
- The map has an accessible, sticky header close button. Closing after search releases text-input blocking. Hidden controls cannot intercept map taps.
- Living NPCs, including Kallai Moideen, have player body collision. Imported buildings retain their matching collision position when the legacy lane-repair routine relocates them.
- Roads are independently selectable assemblies rather than mixed ground tiles. Move, Y-rotate, resize, delete and undo update the road data used by GPS/exclusions. Vehicles on edited road segments are parked to avoid snapping to changed paths.
- The editor has 24 reusable new-road slots and 24 reusable simple-building slots. The new buildings are simple prefabs, not imported high-detail replacements. Existing supplied models/textures have not been downscaled.
- Scene edits save immediately to this browser/origin. Billboard PNGs continue to save separately in IndexedDB.

## Use the editor
Open the existing Admin/Studio control; its local UI passcode remains unchanged. This is a client-side editor gate, not server authentication.

Select Road in the category list, or click a road in the world. Use XYZ, Yaw, scale, Delete/Restore, Place here or Rotate 90°. Use + Road / + Building for a new slot near the drone camera. Deleting a slot makes it reusable. Undo is available within the session.

New roads must meet existing endpoints exactly to form GPS connections. This is a flat-road editor, not terrain sculpting: X/Z tilt, raising roads and moving the Churam surface do not rebuild the terrain height field. Mission triggers, entrances, authored shadows and world place labels do not automatically follow moved objects. Some legacy detail groups are still grouped, not individual meshes. Buildings use conservative axis-aligned collision after rotation. Arbitrary GLB import and unlimited object creation are not included.

## Publish edits for all players
1. General editor: Export JSON downloads **scene.json**.
2. Put it at **assets/scene.json** beside the rest of this release, replacing the default placeholder.
3. Billboards: use the separate **Export billboards + PNGs**, and replace **assets/billboards.json** with that file.
4. Commit/upload these files to the game repository and redeploy. There is no live shared edit backend and no direct GitHub publish button.
5. Local browser saves override the published scene on that browser. Test the published default in a fresh browser profile. City exports are version/fingerprint checked; an incompatible old export is rejected, not blindly applied.

For the older split-folder GitHub layout, the files must end up inside the merged public/assets folder. Avoid keeping conflicting copies of scene.json or billboards.json in both parts. A simpler replacement is to deploy the single Malabar-Vice-Light folder in this ZIP as the static output.

## Beypore obstruction status
The rebuilt world collision scan found no large building collider overlapping a mapped road in the inspected Beypore/Moideen neighbourhood. The imported-mesh/collider relocation mismatch is repaired. No unrelated white building was guessed at and deleted. If the specific obstruction remains visible, a screenshot/map position is still needed to identify it safely.

## Validation and limits
Browser tests cover touch layout/pointer presses at 390×844, 844×390 and 740×360. Engine tests use actual Rust/WASM world data and GPU geometry readback; full character/vehicle texture uploads and full-scene rendering are not part of those automated checks. Native world tests check the Beypore warehouse sweep collision, clear Moideen spawn, nearby large-building road clearance, and imported-building/collider pairing. These are not physical phone or frame-rate tests.

Multiplayer files remain in the web release. Static hosting alone still does not provide a persistent multiplayer signaling server. This release has not been deployed to Vercel by this update.
