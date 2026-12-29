## MODIFIED Requirements

### Requirement: Viewport is a 3D stage
The viewport SHALL render the deck, the 3x3 tile grid (when enabled), a clean single-rig 25-joint figure or skinned body with soft ground shadow, depth-tested ghost/trail layers, and force vectors per planted contact. Orbit SHALL be drag/middle-drag, pan SHALL be shift+drag/right-drag, and zoom SHALL be the scroll wheel or pinch.

#### Scenario: Orbit does not change the record
- **WHEN** the camera is orbited
- **THEN** the pose and force numbers are unchanged and only the view matrix differs

#### Scenario: Force vector length
- **WHEN** a contact carries more force
- **THEN** its vector is drawn longer, scaled to bodyweight

## ADDED Requirements

### Requirement: Stage display controls use honest, unified labels and do not trigger CCTV grid on Modeler entry
Stage display controls across Studio and `/modeler` SHALL expose consistent `Skeleton` naming (replacing the divergent `Limb bones` label), label `stage.ghostPrev` and `stage.ghostNext` clearly as `Ghost · prev key` and `Ghost · next key`, label `shadowOn` as `Ground shadow` (or `Figurine shadow` tooltipped accurately as ground shadow), and entering `#modeler` SHALL NOT toggle `stage.grid` (`CCTV grid` 4-up split) on when `ana.grid` is changed or inspected.

#### Scenario: Opening Modeler leaves CCTV grid off
- **WHEN** the user navigates to `#modeler` with `CCTV grid` disabled
- **THEN** the single primary 3D stage renders and `ui.visible("stage.grid")` remains `false`

#### Scenario: Stage visual polish gates on mock and browser capture
- **WHEN** stage display changes are ready for visual review
- **THEN** a throwaway HTML/stage visual check (`docs/mocks/`) and before/after screenshots verify crisp silhouette, shadow grounding, ghost legibility, and zero double-skeleton artifacts in light and dark themes
