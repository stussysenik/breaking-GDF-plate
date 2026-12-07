# Licensing

## This project's own work

The workbench (`apps/web`), the `bf` package and the authored moves in
`apps/web/records.json` are this project's own work. No dataset is required to
run them.

## BRACE-derived motion

BRACE (the Breakdown Competition Dataset) is released under **S-Lab 1.0**,
which is **non-commercial**. Anything derived from it inherits that term.

- `bf brace motion` lifts a BRACE segment into a motion file tagged
  `license: "S-Lab-1.0 (non-commercial)"`.
- `bf motion export` from a BRACE-solved record carries the same tag.
- The tag travels with the file: `bf motion inspect` prints it, the web
  workbench shows a `non-commercial` chip, and **Export motion** writes it
  back out.
- Non-commercial use (research, evaluation, personal study) is what the
  dataset licence allows. Shipping, selling or using it inside a commercial
  product is not.

**Commercial use needs a licence from the BRACE authors.** That is the only
track that clears it; this repo cannot grant it. Request it from the BRACE
maintainers through the dataset's official page or repository, and keep the
signed terms with the motion files they cover.

## What is published

The web app ships authored records only. No BRACE data or BRACE-derived motion
is committed to `apps/web` or deployed.
