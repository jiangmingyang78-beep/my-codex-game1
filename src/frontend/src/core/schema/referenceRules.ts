export type Definition = readonly [
  domain: string,
  file: string,
  ...selectors: string[],
];
export type ForeignKeys = Readonly<
  Record<string, Readonly<Record<string, readonly string[]>>>
>;
