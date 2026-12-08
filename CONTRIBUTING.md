# Contributing

## Before you change anything

Read [docs/writing-guide.md](docs/writing-guide.md). Its vocabulary and
labelling rules apply to every page.

## Making a change

1. Create a branch from `main`.
2. Make the change. Wording and scenario values live in `data/`.
3. Run `npm test`.
4. Open the site locally (`python3 -m http.server 8000`) and walk through the
   stress test for any scenario you touched.
5. Open a pull request that says what changed and why.

## Checks before merging

- Tests pass.
- Every new value is labelled observed, modelled or illustrative.
- New wording follows the writing guide.
- The stress test can be completed using only the keyboard.

## Commit messages

One short line in the imperative ("Add port closure scenario"), then a blank
line and more detail if needed.
