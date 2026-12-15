import { fields, id, integer, keys, record, sameData } from "./records";
import type { CrossEraRelic, RelicSlots, Slot, SlotInput } from "./types";

export type RelicAction = Readonly<
  { txId: string; instanceId: string } & (
    | { kind: "acquire"; slot: Slot; itemId: string }
    | { kind: "transform"; itemId: string }
    | { kind: "consume" }
  )
>;
export type RelicReceipt = Readonly<{
  action: RelicAction;
  slot: Slot;
  itemId: string;
}>;
export type RelicLedger = Readonly<{
  capacity: 1 | 2 | 3;
  slots: RelicSlots;
  receipts: readonly RelicReceipt[];
}>;
export function emptyRelics(capacity: 1 | 2 | 3 = 1): RelicLedger {
  integer(capacity, 1, 3);
  return { capacity, slots: {} as RelicSlots, receipts: [] };
}

export function validateRelicAction(
  action: unknown,
): asserts action is RelicAction {
  record(action);
  id(action.txId);
  id(action.instanceId);
  switch (action.kind) {
    case "acquire":
      keys(action, "txId instanceId kind itemId slot");
      integer(action.slot, 0, 2);
      id(action.itemId);
      break;
    case "transform":
      keys(action, "txId instanceId kind itemId");
      id(action.itemId);
      break;
    case "consume":
      keys(action, "txId instanceId kind");
      break;
    default:
      throw new Error("unknown relic action");
  }
}
// Check feasibility before PREPARE without creating settlement evidence.
export function availableSlot(ledger: RelicLedger, action: RelicAction): Slot {
  const { instanceId } = action;
  const slots: SlotInput = ledger.slots;
  const previous = ledger.receipts.find(
    (r) => r.action.instanceId === instanceId && r.action.kind === action.kind,
  );
  if (previous) throw new Error("duplicate instance operation");
  const slot =
    action.kind === "acquire"
      ? action.slot
      : ([0, 1, 2] as const).find((k) => slots[k]?.instanceId === instanceId);
  if (slot === undefined || slot >= ledger.capacity)
    throw new Error("unavailable slot");
  const current = slots[slot];
  if (action.kind === "acquire" && current) throw new Error("occupied slot");
  if (action.kind !== "acquire" && !current) throw new Error("missing relic");
  return slot;
}
export function settleRelic(ledger: RelicLedger, action: unknown) {
  validateRelicAction(action);
  integer(ledger.capacity, 1, 3);
  const prior = ledger.receipts.find((r) => r.action.txId === action.txId);
  if (prior) {
    if (!sameData(prior.action, action)) throw new Error("txId conflict");
    return { ledger, receipt: prior, replayed: true };
  }
  const slot = availableSlot(ledger, action);
  const slots: Partial<Record<Slot, CrossEraRelic>> = { ...ledger.slots };
  const { instanceId } = action;
  const itemId =
    action.kind === "consume"
      ? (slots[slot] as CrossEraRelic).itemId
      : action.itemId;
  if (action.kind === "consume") delete slots[slot];
  else
    slots[slot] = {
      instanceId,
      itemId,
      stage: action.kind === "acquire" ? "acquired" : "transformed",
    };
  const receipt = { action: { ...action }, slot, itemId };
  return {
    ledger: {
      ...ledger,
      slots: slots as RelicSlots,
      receipts: [...ledger.receipts, receipt],
    },
    receipt,
    replayed: false,
  };
}

// Reconstruct from receipts to reject tampered slots, reused IDs and forged transitions.
export function validateRelics(ledger: unknown): asserts ledger is RelicLedger {
  fields(ledger, "capacity slots receipts");
  fields(ledger.slots, "0 1 2");
  if (ledger.capacity !== 1 && ledger.capacity !== 2 && ledger.capacity !== 3)
    throw new Error("invalid capacity");
  if (!Array.isArray(ledger.receipts)) throw new Error("invalid receipts");
  let verified = emptyRelics(ledger.capacity);
  for (const receipt of ledger.receipts) {
    fields(receipt, "action slot itemId");

    const result = settleRelic(verified, receipt.action);
    if (result.replayed || !sameData(result.receipt, receipt))
      throw new Error("invalid receipt");
    verified = result.ledger;
  }
  if (!sameData(verified.slots, ledger.slots))
    throw new Error("invalid relic slot");
}
