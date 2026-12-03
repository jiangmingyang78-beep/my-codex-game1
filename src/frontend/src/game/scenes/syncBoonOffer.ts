import { boonRank } from "@/systems/combat/emberBoons";
import type { RunSession } from "../session/RunSession";
import { uiStore } from "../ui/store";
import type { PlayScreen } from "./bindSceneCommands";

export function syncBoonOffer(
  session: RunSession,
  screen: PlayScreen,
  setScreen: (screen: PlayScreen) => void,
  flushKeys: () => void,
): void {
  if (!session.playing) return;
  const { state, sys } = session;
  const progress = state.emberBoons;
  const offer = progress?.offers[0];
  if (offer && progress) {
    setScreen("boon");
    uiStore.set({
      boonOffer: {
        source: offer.source,
        cards: offer.ids.map((id) => ({
          boon: sys.data.emberBoons.get(id)!,
          rank: boonRank(progress, id),
        })),
      },
    });
  } else if (screen === "boon") {
    flushKeys();
    uiStore.set({ boonOffer: null });
    setScreen("playing");
  }
}
