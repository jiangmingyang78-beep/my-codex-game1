import config from "@/data/survivalCampProjects.json";
import { chunkHash } from "./survivalNoise";

type Stock = Record<string, number>;
const routes = config.supplyRoutes;
const thresholds = [0, 2, 5];

export function readSupplyLedger(
  saved?: { lastDay?: number; deliveries?: Stock } | null,
) {
  const count = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : 0;
  const deliveries: Stock = {};
  for (const route of routes)
    deliveries[route.id] = count(saved?.deliveries?.[route.id]);
  return { lastDay: count(saved?.lastDay), deliveries };
}
type Ledger = ReturnType<typeof readSupplyLedger>;

export function supplyOffers(seed: number, day: number, ledger: Ledger) {
  return routes.map((route, index) => {
    const deliveries = ledger.deliveries[route.id];
    const rank =
      deliveries >= thresholds[2] ? 3 : deliveries >= thresholds[1] ? 2 : 1;
    const pool = route.tiers[rank - 1];
    const offset = chunkHash(seed, index, rank, 614);
    const order = pool[(offset + day - 1) % pool.length];
    return {
      id: route.id,
      route: route.name,
      rank,
      deliveries,
      nextRankAt: thresholds[rank],
      order,
    };
  });
}

export function settleSupplyOrder(
  seed: number,
  day: number,
  ledger: Ledger,
  stock: Stock,
  routeId: string,
) {
  if (!Number.isSafeInteger(day) || day <= ledger.lastDay) return null;
  const offer = supplyOffers(seed, day, ledger).find((o) => o.id === routeId);
  if (!offer) return null;
  const { cost, reward } = offer.order;
  if (!Object.entries(cost).every(([id, n]) => (stock[id] ?? 0) >= n))
    return null;
  for (const [id, n] of Object.entries(cost)) stock[id] -= n;
  for (const [id, n] of Object.entries(reward))
    stock[id] = (stock[id] ?? 0) + n;
  ledger.lastDay = day;
  ledger.deliveries[routeId]++;
  return offer;
}
