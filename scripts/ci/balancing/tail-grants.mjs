// Only the leader writes snapshots. A request number means all earlier work
// on that slot completed. Timeouts may assign only the unissued suffix.
import assert from "node:assert/strict";

export function latest(names, size) {
  const ordered = names.toSorted((a, b) => a.length - b.length);
  let prior = "";
  for (const name of ordered) {
    assert(/^[1-6]+$/.test(name) && name.length <= size);
    assert(name.startsWith(prior) && name !== prior, "Conflicting grants");
    prior = name;
  }
  return prior;
}

export function advance(previous, requests, size, expired) {
  assert.equal(new Set(requests).size, requests.length);
  let code = previous;
  for (const request of requests) {
    const [slot, seq] = request.split("-");
    assert(/^[1-6]-[1-9]\d*$/.test(request));
    if (code.length === size) break;
    const next = 1 + [...code].filter((s) => s === slot).length;
    // Never count two requests from one slot in the same snapshot.
    if (+seq === next && !code.slice(previous.length).includes(slot)) code += slot;
  }
  if (expired && code === previous) {
    while (code.length < size) code += 1 + code.length % 6;
  }
  return code;
}

export function checkDeadline(now, deadline) {
  assert(now < deadline, "Missing timely grant. Never switch locally");
}

export function verifyDelays() {
  const early = ["2-1", "3-1"];
  checkDeadline(8000, 90000);
  const first = advance("", early, 12, false);
  assert.equal(first, "23");
  const next = advance(first, [...early, "6-1", "2-2"], 12, false);
  assert.equal(next, "2362");
  assert.equal(advance(next, early, 12, true), "236256123456");
  assert.equal(advance("", [], 12, true), "123456123456");
  assert.equal(latest([next, first], 12), next);
  assert.throws(() => latest(["23", "14"], 12));
  assert.throws(() => advance("", ["2-1", "2-1"], 12, false));
  assert.throws(() => checkDeadline(90000, 90000));
}
