const twoDigits = Array.from({ length: 60 }, (_, part) =>
  String(part).padStart(2, "0"),
);
const formatPart = (part: number) =>
  twoDigits[part] ?? String(part).padStart(2, "0");

export function timeOfDay(minutes: number) {
  return `${formatPart(Math.floor(minutes / 60))}:${formatPart(minutes % 60)}`;
}
