import {
  boolean,
  count,
  invalid,
  list,
  number,
  oneOf,
  optional,
  positive,
  record,
  shape,
  string,
} from "@/core/schemaChecks";

export function validateOmenReadings(
  value: unknown,
  path: string,
  rules: unknown,
) {
  const domains = Object.keys(
    record(record(rules, "omenRules.json").domains, "omenRules.json.domains"),
  );
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  const row = shape({
    id: string,
    domain: oneOf(...domains),
    tier: number(1, 3, true),
    good: boolean,
    tags: list(string, 1),
    tradition: optional(oneOf("cn", "in", "jp")),
    name: string,
    verse: string,
    source: string,
    sourceUrl: (url, field) => {
      if (
        typeof url !== "string" ||
        !URL.canParse(url) ||
        new URL(url).protocol !== "https:"
      )
        invalid(field, "expected an HTTPS source URL");
    },
    reading: string,
    strength: positive,
  });
  list(
    (entry, field) => {
      row(entry, field);
      const { id, domain, tradition = "cn", good } = record(entry, field);
      const prefix =
        tradition === "cn" ? `${domain}.` : `${domain}.${tradition}.`;
      if (typeof id !== "string" || !id.startsWith(prefix) || ids.has(id))
        invalid(
          `${field}.id`,
          "expected a unique ID for the domain and tradition",
        );
      ids.add(id);
      const key = `${domain}.${tradition}.${good}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    },
    48,
    48,
  )(value, path);
  for (const domain of domains) {
    const countFor = (tradition: string, good: boolean) =>
      counts.get(`${domain}.${tradition}.${good}`) ?? 0;
    if (countFor("cn", true) + countFor("cn", false) !== 8)
      invalid(path, `expected eight Chinese readings for ${domain}`);
    for (const tradition of ["in", "jp"]) {
      if (countFor(tradition, true) !== 1 || countFor(tradition, false) !== 1)
        invalid(
          path,
          `expected one favorable and one warning reading for ${domain}.${tradition}`,
        );
    }
  }
}

export function validateOmenPerks(value: unknown, path: string) {
  shape({
    cn: shape({ dailyResolve: count }),
    in: shape({
      hearthFuelMultiplier: number(0.1, 1),
      freeAltarBatchEvery: number(2, 100, true),
    }),
    jp: shape({
      travelMultiplier: number(1, 1.5),
      fogThreshold: number(0.01, 1),
    }),
  })(record(value, path).traditionPerks, `${path}.traditionPerks`);
}
