# Contributing

Clone the repository and install exactly the tree the lock pins:

```powershell
npm ci
npm test
```

Before a change:

- run `npm test` - it reads tracked files only and needs no media, model or network;
- commit with a Conventional Commits message, and add an entry to `CHANGELOG.md` in the same
  commit (see the rule at the top of that file);
- fill the pull request template.

A change that moves a document also moves the doc it makes stale, in the same commit.
