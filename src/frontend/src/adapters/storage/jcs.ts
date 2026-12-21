// RFC 8785, section 3.2. Input is a JSON value, never untrusted JSON text.
// Compare unescaped UTF-16 code units, including inside objects in arrays.
function quote(text: string) {
  if (/[\uD800-\uDFFF]/u.test(text)) throw new Error("unpaired surrogate");
  return JSON.stringify(text);
}

export function canonicalize(value: unknown): string {
  const ancestors = new Set<object>();
  function encode(v: unknown): string {
    if (typeof v === "string") return quote(v);
    if (v === null || typeof v === "boolean" || Number.isFinite(v))
      return JSON.stringify(v);
    if (typeof v !== "object") throw new Error("invalid JSON value");
    if (ancestors.has(v)) throw new Error("cyclic JSON");
    ancestors.add(v);
    const array = Array.isArray(v);
    const proto = Object.getPrototypeOf(v);
    if (!array && proto !== Object.prototype && proto !== null)
      throw new Error("expected JSON record");
    const keys = Object.keys(v);
    if (Reflect.ownKeys(v).length !== keys.length + Number(array))
      throw new Error("non-JSON property");
    if (array && keys.length !== v.length) throw new Error("invalid array");
    if (!array) keys.sort();
    const parts = keys.map((key, i) => {
      const field = Object.getOwnPropertyDescriptor(v, key);
      if (!field || !("value" in field) || (array && key !== String(i)))
        throw new Error("invalid JSON field");
      const item = encode(field.value);
      return array ? item : `${quote(key)}:${item}`;
    });
    ancestors.delete(v);
    return array ? `[${parts.join(",")}]` : `{${parts.join(",")}}`;
  }
  return encode(value);
}
