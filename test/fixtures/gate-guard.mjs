// The two stand-ins for the gate's local checks.
//
// The gate takes the paths of its two local programs from its caller, so a test can hand it these
// files and read how the gate treats a check that ran. `test/package.test.js` stubs `spawn`, so
// neither is ever really run: one has to exist for the gate to choose it, and the other has to be a
// different path for a test to say which check answered red. Two files rather than one because the
// gate compares paths, not names.

process.exit(0);
