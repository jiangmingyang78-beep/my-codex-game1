import { enterWorld } from "@/adapters/enterWorld";
import { launchIntent } from "@/adapters/launchIntent";
import { getPlayerFeedback } from "@/core/playerFeedback";
import { createRoot } from "react-dom/client";

const root = document.getElementById("root")!;
if (launchIntent(new URL(location.href)).kind === "direct_legacy") {
  document.title = "Emberwood · Tidal 2.4";
  root.textContent = "Preparing the valley…";
  try {
    const { explore } = await import("../../../../tidal/index.js");
    await explore(root, getPlayerFeedback().heroFlashes);
  } catch (error) {
    console.error("Tidal could not open", error);
    const home = document.createElement("a");
    home.href = "./";
    home.textContent = "Return to menu";
    root.replaceChildren(
      "Could not open this valley. Saved data was kept. ",
      home,
    );
  }
} else if (await enterWorld("forest")) {
  const { ForestEdge } = await import("./ForestEdge");
  await import("./forestEdge.css");
  createRoot(root).render(<ForestEdge />);
}
