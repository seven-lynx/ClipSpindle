# Contributing

Clone the repository and install exactly the tree the lock pins:

```powershell
npm ci
```

Before a change, run the gate. It is one command and it runs the checks a commit is held to: the
suite, the changelog, and - where the tree carries them - the two checks that read a maintainer's
own plan. It prints one line per check and exits 1 on the first that did not return clean.

```powershell
node scripts/gate.mjs
npm test
```

- `node scripts/gate.mjs` is the gate from a clone: the suite plus the changelog, with the plan
checks reported as skipped and the reason printed. `--help` lists the flags, including the one that
names where those two checks live on a maintainer's machine.
- `npm test` is the suite on its own: it reads tracked files only and needs no media, model or
  network, so it is the half that runs anywhere.

Two more commands are worth knowing before a slice is closed:

```powershell
node scripts/retro-check.mjs
gate --segment <id>
```

- `node scripts/retro-check.mjs` reads `docs/retro-ledger.jsonl` - the mistakes this repository wrote
  down - and refuses a row missing what the fold reads, or an id used twice.
- `node scripts/gate.mjs --segment <id>` reads a segment page's Definition of done before the slice
  closes, and refuses the sentence the scaffold writes.

Then:

- commit with a Conventional Commits message, and add an entry to `CHANGELOG.md` in the same
  commit (see the rule at the top of that file);
- fill the pull request template, including the `Verify:` command and its output each step records.

A change that moves a document also moves the doc it makes stale, in the same commit.
