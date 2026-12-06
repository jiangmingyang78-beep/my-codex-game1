export class DataIssue extends Error {
  constructor(
    readonly path: string,
    readonly detail: string,
  ) {
    super(`${path}: ${detail}`);
  }
}

export type IssueReporter = (issue: DataIssue) => void;
export type Check = (
  value: unknown,
  path: string,
  report?: IssueReporter,
) => void;

export function checkData(action: () => void, report?: IssueReporter): void {
  if (!report) {
    action();
    return;
  }
  try {
    action();
  } catch (error) {
    if (!(error instanceof DataIssue)) throw error;
    report(error);
  }
}

export function invalid(path: string, message: string): never {
  throw new DataIssue(path, message);
}
export function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    invalid(path, "expected an object");
  return value as Record<string, unknown>;
}
export const string: Check = (v, p) => {
  if (typeof v !== "string" || !v.trim())
    invalid(p, "expected a nonempty string");
};
export const boolean: Check = (v, p) => {
  if (typeof v !== "boolean") invalid(p, "expected a boolean");
};
export function number(
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  integer = false,
): Check {
  return (v, p) => {
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      v < min ||
      v > max ||
      (integer && !Number.isSafeInteger(v))
    )
      invalid(
        p,
        `expected a finite ${integer ? "integer" : "number"} in [${min}, ${max}]`,
      );
  };
}
export const positive = number(Number.MIN_VALUE);
export const nonnegative = number(0);
export const count = number(1, Number.POSITIVE_INFINITY, true);
export const natural = number(0, Number.POSITIVE_INFINITY, true);
export const ratio = number(0, 1);
export const optional =
  (check: Check): Check =>
  (v, p, report) => {
    if (v !== undefined) check(v, p, report);
  };
export const nullable =
  (check: Check): Check =>
  (v, p, report) => {
    if (v !== null) check(v, p, report);
  };
export function list(
  check: Check,
  min = 0,
  max = Number.POSITIVE_INFINITY,
): Check {
  return (v, p, report) => {
    if (!Array.isArray(v) || v.length < min || v.length > max)
      invalid(p, "invalid array or length");
    v.forEach((entry, i) =>
      checkData(() => check(entry, `${p}[${i}]`, report), report),
    );
  };
}
export function dict(check: Check): Check {
  return (v, p, report) => {
    for (const [k, entry] of Object.entries(record(v, p)))
      checkData(() => check(entry, `${p}.${k}`, report), report);
  };
}
export function oneOf(...choices: string[]): Check {
  return (v, p) => {
    if (typeof v !== "string" || !choices.includes(v))
      invalid(p, `expected one of ${choices.join(", ")}`);
  };
}
export function fields(names: string, check: Check): Record<string, Check> {
  return Object.fromEntries(names.split(" ").map((k) => [k, check]));
}
export function shape(fields: Record<string, Check>): Check {
  return (v, p, report) => {
    const obj = record(v, p);
    for (const [k, check] of Object.entries(fields))
      checkData(() => check(obj[k], `${p}.${k}`, report), report);
    for (const k of Object.keys(obj))
      if (!Object.hasOwn(fields, k))
        checkData(() => invalid(`${p}.${k}`, "unknown field"), report);
  };
}
export function variant(
  key: string,
  branches: Record<string, Record<string, Check>>,
): Check {
  return (v, p, report) => {
    const kind = record(v, p)[key];
    if (typeof kind !== "string" || !Object.hasOwn(branches, kind))
      invalid(`${p}.${key}`, `unknown variant ${kind}`);
    shape({ [key]: string, ...branches[kind] })(v, p, report);
  };
}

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
