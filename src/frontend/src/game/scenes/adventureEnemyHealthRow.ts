function formatHealth(value: number): string {
  return value > 0 && value < 0.01 ? "<0.01" : String(Number(value.toFixed(2)));
}

export function enemyHealthRow(
  current: number,
  maximum: number,
): [string, string] {
  return ["Health", `${formatHealth(current)} / ${formatHealth(maximum)}`];
}
