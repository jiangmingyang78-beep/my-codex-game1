import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// The Linux validation job checks out full history. Resolve the event base
// rather than comparing a synthetic PR merge to its own content.
export function comparisonRef(event) {
  const sha = event.pull_request?.base?.sha ?? event.merge_group?.base_sha ?? event.before;
  if (!sha || /^0+$/.test(sha)) return undefined;
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Invalid content comparison SHA");
  return sha;
}

export function previousContent(root) {
  let paths;
  let ref;
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: "pipe" });
  function read(path) {
    if (!paths) {
      const event = process.env.GITHUB_EVENT_PATH;
      ref = event ? comparisonRef(JSON.parse(readFileSync(event, "utf8"))) : "HEAD";
      paths = new Set(ref ? git("ls-tree", "-r", "-z", "--name-only", ref, "--",
        "src/frontend/src/data").split("\0") : []);
    }
    const name = "src/frontend/src/data/" + path;
    if (paths.has(name)) return JSON.parse(git("show", ref + ":" + name));
  }
  return path => {
    try {
      return read(path);
    } catch (error) {
      // A missing checkout must not turn a C4 advisory into a build failure.
      console.warn("[validate:data] C4 comparison unavailable for", path, error.name);
      return undefined;
    }
  };
}
