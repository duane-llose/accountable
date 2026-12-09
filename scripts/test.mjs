// `npm test`: every suite, even after one fails, then a summary. Exits 1 if
// any suite failed. A stray `.only` counts as a failure, so a focused test
// can't quietly skip the rest.
import { runSteps, testSuites } from './steps.mjs';

process.exit(runSteps(testSuites()));
