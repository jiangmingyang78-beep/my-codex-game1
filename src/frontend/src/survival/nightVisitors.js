import {
  NIGHT_VISITOR_NAMES,
  offerNightVisitor,
  peacefulVisitors,
} from "../systems/survival/raidSpawn.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { SIZE, distance } from "./config.js";

const OFFER_REACH = SIZE * 1.75;

const setIfChanged = (element, key, value) => {
  if (element[key] !== value) element[key] = value;
};

export function createNightVisitors({
  $,
  stockLabels,
  getState,
  validCell,
  clearAt,
  worldCell,
  sparks,
  writeSave,
  setMessage,
  actionAt,
  updatePickupBar,
  survivalHud,
  heldQuickItem,
  clearCombatPath,
}) {
  let visitorRetryAt = 0;
  const coarsePointer = globalThis.matchMedia?.("(any-pointer: coarse)");
  const offeringChoices = () => `${stockLabels.berry} or ${stockLabels.wood}`;

  function nightGuests() {
    const { survival, dailyClock, dayTime } = getState();
    return survival?.peacefulNight &&
      survival.peacefulVisit.day === dailyClock.day &&
      winterPhase(dailyClock, dayTime) === "night"
      ? survival.peacefulVisit.visitors
      : [];
  }

  function nearNightVisitor() {
    const { player } = getState();
    let nearest = null;
    let reach = OFFER_REACH;
    for (const guest of nightGuests()) {
      const d = distance(guest, player);
      if (d <= reach && clearCombatPath(player, guest, d)) {
        nearest = guest;
        reach = d;
      }
    }
    return nearest;
  }

  function guestOffering() {
    const { survival } = getState();
    const held = heldQuickItem()?.key;
    const s = survival.stock;
    if ((held === "berry" || held === "wood") && s[held] > 0) return held;
    return s.berry > 0 ? "berry" : s.wood > 0 ? "wood" : null;
  }

  function paintVisitorOffer() {
    const guest = nearNightVisitor();
    const button = $("visitorOffer");
    setIfChanged(button, "hidden", !guest);
    if (!guest) return;
    const item = guestOffering();
    const name = NIGHT_VISITOR_NAMES[guest.kind];
    const shortcut = coarsePointer?.matches ? "" : "E · ";
    const label = item
      ? `${shortcut}Offer ${stockLabels[item]} ×1 to ${name}`
      : `${name} · Bring ${offeringChoices()}`;
    setIfChanged(button, "textContent", label);
  }

  function feedNightGuest(guest) {
    const { phase, survival, player, craftJob } = getState();
    if (phase !== "play" || craftJob) return;
    if (
      !nightGuests().includes(guest) ||
      distance(guest, player) > OFFER_REACH ||
      !clearCombatPath(player, guest)
    ) {
      setMessage("Move closer to the visitor.");
      return;
    }
    const item = guestOffering();
    if (!item) {
      setMessage(`Bring ${offeringChoices()} for the visitor.`);
      return;
    }
    const gift = offerNightVisitor(
      survival.peacefulVisit,
      guest.id,
      survival.seed ?? 0,
      player,
      OFFER_REACH,
      survival.stock,
      item,
    );
    if (!gift) return;
    actionAt("reach", guest, "hand");
    updatePickupBar([[gift, 1]]);
    setMessage(
      `${NIGHT_VISITOR_NAMES[guest.kind]} left you ${stockLabels[gift]}.`,
    );
    sparks(guest.x, guest.y - 3, "#efe0ae", 6, "ember");
    paintVisitorOffer();
    survivalHud();
    writeSave();
  }

  function updatePeacefulVisitors(night, fire) {
    const { survival, dailyClock } = getState();
    if (!survival.peacefulNight || !night) {
      setIfChanged($("visitorOffer"), "hidden", true);
      return;
    }
    const day = dailyClock.day;
    if (
      survival.peacefulVisit.day !== day &&
      fire.radius > 0 &&
      survival.age >= visitorRetryAt
    ) {
      visitorRetryAt = survival.age + 1;
      const guests = peacefulVisitors(
        survival.seed ?? 0,
        day,
        fire,
        SIZE,
        (x, y) => {
          const cell = worldCell({ x, y });
          return validCell(cell.x, cell.y) && clearAt(x, y, 3);
        },
      );
      if (guests.length) {
        survival.peacefulVisit = { day, visitors: guests };
        setMessage(
          `Quiet visitors are watching the fire. Offer ${offeringChoices()}.`,
        );
        writeSave();
      }
    }
    paintVisitorOffer();
  }

  const resetVisitorRetry = () => {
    visitorRetryAt = 0;
  };

  return {
    nightGuests,
    nearNightVisitor,
    guestOffering,
    paintVisitorOffer,
    feedNightGuest,
    updatePeacefulVisitors,
    resetVisitorRetry,
  };
}
