import { type DataIssue, type IssueReporter, checkData } from "./schemaChecks";

function entryId(
  input: Record<string, unknown>,
  path: string,
): string | undefined {
  const file = /^(\w+)\.json/.exec(path);
  if (!file) return undefined;
  let entry = input[file[1]];
  let id: string | undefined;
  for (const match of path
    .slice(file[0].length)
    .matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)) {
    if (typeof entry !== "object" || entry === null) break;
    const key = match[1] ?? match[2];
    if (!Object.hasOwn(entry, key)) break;
    entry = (entry as Record<string, unknown>)[key];
    if (typeof entry !== "object" || entry === null) continue;
    const row = entry as Record<string, unknown>;
    const keyId = row.id ?? row.encounterId ?? row.item;
    if (typeof keyId === "string") id = keyId;
  }
  return id;
}

export class DataValidationError extends Error {
  constructor(
    readonly issues: readonly DataIssue[],
    input: Record<string, unknown>,
  ) {
    super(
      issues
        .map((issue) => {
          const id = entryId(input, issue.path);
          return `${issue.message}${id === undefined ? "" : ` (entry ${id})`}`;
        })
        .join("\n"),
    );
    this.name = "DataValidationError";
  }
}

export class DataIssues {
  private readonly issues: DataIssue[] = [];
  readonly report: IssueReporter = (issue) => this.issues.push(issue);

  check(action: () => void): void {
    checkData(action, this.report);
  }

  finish(input: Record<string, unknown>): void {
    if (this.issues.length > 0)
      throw new DataValidationError(this.issues, input);
  }
}
