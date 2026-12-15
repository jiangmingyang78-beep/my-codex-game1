// Page-local. A source retained in the back/forward cache stays frozen until
// the session explicitly recovers the source or the document is discarded.
const frozen = new Set<symbol>();
export function freezeSource() {
  const token = Symbol();
  frozen.add(token);
  return () => frozen.delete(token);
}
export function sourceFrozen() {
  return frozen.size > 0;
}
