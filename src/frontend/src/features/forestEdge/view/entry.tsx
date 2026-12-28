import { launchIntent } from "@/adapters/launchIntent";

import { preload } from "../../../../tidal/engine/resources.js";

const root = document.getElementById("root")!;
if (launchIntent(new URL(location.href)).kind === "direct_legacy") {
  document.title = "Emberwood · Tidal 2.4";
  root.textContent = "Preparing the valley…";
  try {
    const [, { explore }, { getPlayerFeedback }] = await Promise.all([
      preload(import.meta.env.BASE_URL),
      import("../../../../tidal/index.js"),
      import("@/core/playerFeedback"),
    ]);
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
} else if (await (await import("@/adapters/enterWorld")).enterWorld("forest")) {
  const [{ ForestEdge }, { createRoot }, { createElement }] = await Promise.all(
    [
      import("./ForestEdge"),
      import("react-dom/client"),
      import("react"),
      import("./forestEdge.css"),
    ],
  );
  createRoot(root).render(createElement(ForestEdge));
}
