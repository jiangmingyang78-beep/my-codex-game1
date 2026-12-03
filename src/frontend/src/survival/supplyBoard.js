import {
  settleSupplyOrder,
  supplyOffers,
} from "../systems/survival/supplyRoutes.ts";
import { itemIcon } from "./itemSprites.js";
import { materialShortfall } from "./materialShortfall.js";

export function createSupplyBoard(deps, saveAndRefreshTech) {
  const { $, getState, costLabel, stockLabels, canReachCell, getSurvivalCamp } =
    deps;
  function materials(stock) {
    return Object.entries(stock)
      .map(([id, n]) => `<span>${itemIcon(id)} ${stockLabels[id]} ×${n}</span>`)
      .join(" · ");
  }
  function paint() {
    const { survival, dailyClock } = getState();
    const ledger = survival.supplyLedger;
    const today = dailyClock.day;
    const filled = ledger.lastDay >= today;
    const day = filled ? today + 1 : today;
    const near = canReachCell(getSurvivalCamp());
    $("supplyStatus").textContent = filled
      ? `Today's delivery is complete. Tomorrow’s orders (day ${day}).`
      : `Day ${day} · Choose one delivery at the campfire. Both caravans return tomorrow.`;
    $("supplyOrders").innerHTML = supplyOffers(survival.seed ?? 0, day, ledger)
      .map((offer) => {
        const { order } = offer;
        const missing = materialShortfall(
          order.cost,
          survival.stock,
          stockLabels,
        );
        const locked = filled || !near || !!missing;
        const label = filled
          ? "Tomorrow"
          : !near
            ? "Return to camp"
            : missing || "Deliver";
        const standing = offer.nextRankAt
          ? `${offer.deliveries} / ${offer.nextRankAt} deliveries to next rank`
          : `${offer.deliveries} deliveries · highest rank`;
        return `<article class="tech-node"><h4>${offer.route} · Rank ${offer.rank}</h4><small>${standing}</small><p>${order.name}</p><p>Bring ${materials(order.cost)}<br>Receive ${materials(order.reward)}</p><button type="button" data-route="${offer.id}" data-day="${day}" ${locked ? "disabled" : ""}>${label}</button></article>`;
      })
      .join("");
  }
  function deliver(route, postedDay) {
    const { mode, phase, survival, dailyClock } = getState();
    if (
      mode !== "survival" ||
      phase !== "tech" ||
      dailyClock.day !== postedDay ||
      !canReachCell(getSurvivalCamp())
    )
      return;
    const offer = settleSupplyOrder(
      survival.seed ?? 0,
      postedDay,
      survival.supplyLedger,
      survival.stock,
      route,
    );
    if (!offer) return;
    $("techStatus").textContent =
      `${offer.route} received ${offer.order.name}. You received ${costLabel(offer.order.reward)}.`;
    saveAndRefreshTech();
    $("supplyStatus").focus({ preventScroll: true });
  }
  return { paint, deliver };
}
