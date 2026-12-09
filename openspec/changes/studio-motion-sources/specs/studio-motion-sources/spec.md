## ADDED Requirements

### Requirement: One adapter contract for every 3D source
The Studio SHALL animate the skeleton from any source that produces frames of 25 named joints in millimetres, and each source adapter MUST emit a `motion-1` record carrying fps, source and licence. The Studio MUST NOT branch on which dataset a record came from.

#### Scenario: Any capture animates the same skeleton
- **WHEN** a record arrives from CMU JSON, AIST++ SMPL or a BVH conversion
- **THEN** the stage plays it with the canonical 25-joint order and shows its source and licence

#### Scenario: Missing source degrades gracefully
- **WHEN** one capture file fails to load
- **THEN** that clip is skipped, the rest still load, and the failure is visible in the status area

### Requirement: CMU breaking opens the Studio
The Studio SHALL load the five local CMU Subject-85 breaking captures at startup and select the first one by default.

#### Scenario: Default record is a breaking capture
- **WHEN** the Studio boots with the captures served
- **THEN** the selected record is a CMU breaking clip and the Library lists all five

### Requirement: fps travels with the capture
Playback SHALL use each record's own fps and MUST NOT silently resample a capture to another rate.

#### Scenario: 120 fps capture plays at its own rate
- **WHEN** a CMU capture at ~120 fps is played
- **THEN** one frame advances every 1/120 s and the transport reports the record's fps

### Requirement: Licences are carried and visible
Every record SHALL carry its licence, and the Studio MUST show it next to the record name. Research-only sources (AIST++) MUST keep their tag in the motion metadata and MUST NOT be written into `apps/web/records.json`.

#### Scenario: Research-only data stays tagged
- **WHEN** an AIST++ sequence is converted
- **THEN** its record metadata says AIST-research and the file is not added to the bundled records

#### Scenario: Attribution is visible
- **WHEN** a CMU record is selected
- **THEN** the Studio shows the CMU attribution chip with the record name
