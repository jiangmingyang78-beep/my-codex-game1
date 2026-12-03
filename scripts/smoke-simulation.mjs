import { runUnitTests } from "../tests/run-unit-tests.mjs";

await runUnitTests(["tests/simulation.test.ts", "tests/simulationDataGate.test.ts"]);
