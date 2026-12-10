## ADDED Requirements

### Requirement: Clips are named spans stored per record
A record SHALL carry zero or more clips, each with a start frame and a name,
stored in the same edits envelope as keys and curves so they reload with the
record. A clip MUST be addable at the playhead, renamable, and deletable. The
timeline SHALL draw every clip as a labelled span from its start to the next
clip's start or the last frame.

#### Scenario: Add, rename, delete
- **WHEN** a clip is added at frame 30, renamed "windmill", then deleted
- **THEN** it appears at 30 labelled "windmill", and is gone after deletion

#### Scenario: Clips reload with the record
- **WHEN** a record with clips is closed and reopened
- **THEN** the same clips, starts and names are restored

#### Scenario: Spans do not overlap
- **WHEN** two clips start at 10 and 40
- **THEN** the first span ends at 40 and the second at the last frame
