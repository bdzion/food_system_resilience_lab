# Contributing

## Before you change anything

Read [docs/content-guide.md](docs/content-guide.md). The plain-language and
labelling rules apply to every page.

## Making a change

1. Create a branch from `main`.
2. Make the change. Wording and scenario values live in `data/`.
3. Run `npm test`.
4. Open the site locally (`python3 -m http.server 8000`) and walk through the
   tour for any scenario you touched.
5. Open a pull request that says what changed and why.

## Checks before merging

- Tests pass.
- Every new number is labelled observed, modelled or example.
- New wording follows the content guide.
- The tour can be completed using only the keyboard.

## Commit messages

One short line in the imperative ("Add port closure scenario"), then a blank
line and more detail if needed.
