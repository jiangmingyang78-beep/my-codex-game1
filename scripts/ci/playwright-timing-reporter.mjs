import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, cpus, platform, arch } from "node:os";
import { relative, sep } from "node:path";

// An allowlist keeps titles, URLs, assertion payloads and browser state out of telemetry.
export function measurement(root, test, result) {
  const failure = result.errors[0]?.location;
  const file = (path) => relative(root, path).split(sep).join("/");
  const stages = result.steps
    .filter((step) => step.category === "test.step" && /^ci:[a-z-]+$/.test(step.title))
    .map(({ title, duration }) => ({ name: title.slice(3), duration }));
  return {
    id: test.id,
    file: file(test.location.file),
    line: test.location.line,
    start: result.startTime.getTime(),
    duration: result.duration,
    status: result.status,
    retry: result.retry,
    stages,
    failure: failure && { file: file(failure.file), line: failure.line },
  };
}

export default class TimingReporter {
  tests = [];
  onBegin(_config, suite) {
    this.expected = suite.allTests().length;
  }

  onTestEnd(test, result) {
    this.tests.push(measurement(process.cwd(), test, result));
  }

  onEnd(result) {
    const { CI_SHARD, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_SHA } = process.env;
    if (!this.expected || !/^production-\d+$|^visual-snapshots$/.test(CI_SHARD)) {
      throw new Error("Missing suite or invalid shard identity");
    }
    const peak = "/sys/fs/cgroup/memory.peak";
    const report = {
      version: 1,
      run: GITHUB_RUN_ID,
      sha: GITHUB_SHA,
      attempt: Number(GITHUB_RUN_ATTEMPT),
      shard: CI_SHARD,
      runner: {
        os: platform(), arch: arch(), cpu: cpus()[0]?.model, cores: availableParallelism(),
        cgroupPeakBytes: existsSync(peak) ? Number(readFileSync(peak, "utf8")) : null,
      },
      start: result.startTime.getTime(),
      duration: result.duration,
      status: result.status,
      expected: this.expected,
      tests: this.tests,
    };
    mkdirSync("ci-timings", { recursive: true });
    writeFileSync("ci-timings/" + CI_SHARD + "-" + report.attempt + ".json", JSON.stringify(report));
  }
}
