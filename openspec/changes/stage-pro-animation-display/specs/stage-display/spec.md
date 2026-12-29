## ADDED Requirements

### Requirement: Single canonical rig and points hierarchy per body display mode
The stage SHALL render at most one skeleton/points hierarchy for the active `BodyRigId` (`points`, `skeleton`, `rigify`, `smplx-*`, `mixamo-*`). `points` SHALL render only the 25 solver joint control points (plus clean 25-joint connectors when the skeleton overlay is enabled) and SHALL NOT render Rigify's 23-bone metarig lines, hanging hand/toe leaf stubs, or translucent skull sphere. `skeleton`, `rigify`, `smplx-*`, and `mixamo-*` SHALL derive any enabled skeleton overlay from the same 25-joint solver hierarchy and SHALL apply `Skeleton color` (`original` or `custom`) and `Body color` consistently to the visible body and skeleton.

#### Scenario: Points mode draws clean 25 joints with no duplicate rigify bones
- **WHEN** `bodyRig` is set to `points` with `Skeleton` enabled or disabled
- **THEN** only the 25 solver joint points (and 25-joint connectors when enabled) are visible, and no secondary Rigify metarig lines, extra spine dots, or translucent skull sphere appear

#### Scenario: Skeleton mode has no double dots or debug skull orb
- **WHEN** `bodyRig` is set to `skeleton`
- **THEN** one clean tapered limb-and-joint rig renders with crisp joint markers and no colliding duplicate spheres or blurry translucent skull bubble

#### Scenario: Skeleton color applies across active skeleton modes
- **WHEN** a custom `Skeleton color` is selected while `bodyRig` is `skeleton`, `points`, or `smplx-neutral` with `Skeleton` enabled
- **THEN** the rendered bones and joint markers reflect that color without stale unlit overrides

### Requirement: Ground shadow casts a real soft shadow instead of a flattened stick projection
When `Figurine shadow` is enabled on a 3D stage, the renderer SHALL cast a soft directional ground shadow onto a shadow-receiving floor plane at deck elevation (plus subtle ground-contact cues for joints near floor contact) and SHALL NOT render a flattened `z = 2`, `depthTest: false` stick-skeleton projection that double-darkens overlapping segments.

#### Scenario: Standing figure casts a soft shadow on the deck
- **WHEN** a 3D move is displayed with `Figurine shadow` enabled
- **THEN** a soft shadow falls on the floor plane under the active body/rig without `depthTest: false` grey wireframe bars floating over the grid lines

#### Scenario: Disabling ground shadow hides shadow output cleanly
- **WHEN** `Figurine shadow` is toggled off
- **THEN** the ground shadow receiver produces no shadow silhouette on the floor

### Requirement: Keyframe ghosts and onion peels render depth-tested with directional clarity
Keyframe ghosts (`stage.ghostPrev`, `stage.ghostNext`), onion peels, reference ghosts, and original pose overlays SHALL render with `depthTest: true` and `depthWrite: false`, SHALL allocate no zero-scale joint meshes when joint dots are omitted, and SHALL visually distinguish previous-key poses from next-key poses and progressive onion peel distances.

#### Scenario: Prev and next ghosts respect 3D depth against deck and figure
- **WHEN** `Ghost · prev key` and `Ghost · next key` are enabled while scrubbing between two keyframes
- **THEN** the previous and next key poses render in distinct cool/secondary tints behind foreground geometry and above the floor rather than punching through the deck with `depthTest: false`

### Requirement: Studio stage opens with 3-point studio lighting and uncluttered telemetry defaults
The stage SHALL use balanced studio lighting (`HemisphereLight` + key shadow `DirectionalLight` + rim light + tone mapping). Default analytics telemetry layers (`com`, `lead`, `flow`, `grid`, `gimbal`) SHALL default to `false` on a fresh workspace, `Laser lattice` SHALL use a refined low-glare studio grid color instead of `#39ff14` neon green, and `Figurine points` (`figInStage`) SHALL remain visually distinct from animated `Points` and off until explicitly toggled.

#### Scenario: Fresh studio open shows clean stage without debug telemetry clutter
- **WHEN** the studio opens with no saved `bf.analytics` preference
- **THEN** no neon-green laser cage, 320 mm RGB COM gimbal, or flashing red lead-limb spheres appear until enabled in Analytics layers
