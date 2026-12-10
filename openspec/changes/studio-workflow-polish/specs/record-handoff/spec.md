## ADDED Requirements

### Requirement: A record id can be handed to the Studio by URL
The Studio SHALL read a `record` query parameter from its URL and open the
record with that id once the bundle has loaded. An unknown id MUST leave the
default selection in place and MUST NOT fail the session. The web library's
Studio action for a record SHALL open the Studio with that record's id.

#### Scenario: Deep link opens the record
- **WHEN** the Studio is opened at `/?record=cmu-85-10`
- **THEN** the record `cmu-85-10` is selected and its motion is loaded

#### Scenario: Unknown id falls back
- **WHEN** the `record` id matches nothing in the bundle
- **THEN** the first record stays selected and a note names the miss

#### Scenario: The web library hands off
- **WHEN** the Studio button of a library row is used
- **THEN** the Studio app opens with that record's id in the URL
