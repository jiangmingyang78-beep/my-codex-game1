// Optional Playwright reporter for targeted runs only. No titles, arguments or page state.
import { mkdirSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

export default class PhaseProfile {
  rows = [];

  onTestEnd(test, result) {
    const origin = result.startTime.getTime();
    const spans = [];
    function visit(steps) {
      for (const step of steps) {
        if (["pw:api", "expect"].includes(step.category) && step.location && step.duration > 0) {
          const start = step.startTime.getTime() - origin;
          const end = Math.min(start + step.duration, result.duration);
          if (end > Math.max(start, 0)) spans.push({
            file: basename(step.location.file), line: step.location.line,
            start: Math.max(start, 0), end, category: step.category,
          });
        }
        visit(step.steps);
      }
    }
    visit(result.steps);
    this.rows.push({ file: basename(test.location.file), id: test.id, status: result.status,
      retry: result.retry, duration: result.duration, spans });
  }

  onEnd() {
    // Merge overlapping calls within a site. Different sites can still overlap.
    const sites = new Map();
    for (const row of this.rows) {
      const groups = Map.groupBy(row.spans, (s) => s.file + ":" + s.line);
      for (const [site, calls] of groups) {
        let end = 0;
        let ms = 0;
        for (const call of calls.sort((a, b) => a.start - b.start)) {
          ms += Math.max(0, call.end - Math.max(call.start, end));
          end = Math.max(call.end, end);
        }
        sites.set(site, (sites.get(site) ?? 0) + ms);
      }
    }
    mkdirSync(".cache", { recursive: true });
    writeFileSync(".cache/phase-profile.json", JSON.stringify(this.rows));
    console.table([...sites].sort((a, b) => b[1] - a[1]).slice(0, 15));
  }
}
