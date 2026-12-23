import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";

export async function checkCampTraceGraph(page: Page) {
  const graph = page.getByRole("button", { name: "Trace graph", exact: true });
  await page.goto("./?launch=new_world");
  await page.getByText("Four Signs Dais", { exact: true }).waitFor();
  await expect(graph).toHaveCount(0);
  // Only this Playwright page receives the enabled Vite module. No client override.
  await page.route("**/core/features/flags.ts*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("const graph = false");
    await route.fulfill({ response, body: source.replace("const graph = false", "const graph = true") });
  });
  await page.reload();
  await graph.waitFor();
  const history = () => page.evaluate(async () => {
    const { recent, worldKey } = await import("/src/adapters/worldMenu.ts");
    const id = localStorage.getItem(recent);
    if (!id) throw new Error("Missing camp world");
    const raw = localStorage.getItem(worldKey(id) + ":manifest");
    if (!raw) throw new Error("Missing camp manifest");
    return JSON.parse(raw).data.events;
  });
  const before = await history();
  await page.setViewportSize({ width: 740, height: 360 });
  await graph.click();
  const panel = page.getByRole("dialog", { name: "Trace graph" });
  const title = panel.getByRole("heading", { name: "Trace graph", level: 2, exact: true });
  await expect(title).toBeVisible();
  await expect(panel.getByText("Undiscovered")).toHaveCount(3);
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: /Past.*Undiscovered/ })).toHaveCSS("outline-style", "solid");
  const future = panel.getByRole("button", { name: /Future.*Undiscovered/ });
  await expect(future).toHaveCSS("border-top-style", "dashed");
  await future.click();
  await expect(future).toHaveAttribute("aria-pressed", "true");
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(panel.getByRole("listitem")).toHaveText("No entry yet.");
  await panel.getByRole("listitem").scrollIntoViewIfNeeded();
  await expect(panel.getByRole("button", { name: "Close" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await graph.click();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);
  await graph.click();
  await title.click();
  await expect(panel).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(panel).toHaveCount(0);
  expect(await history()).toEqual(before);
  // Felling and a separate canal record must not create a solid causal link.
  // Use the camp menu's keydown boundary so Escape reaches the native dialog.
  await page.locator("[data-world-menu]").evaluate(async bar => {
    const { showTraceGraph } = await import("/src/adapters/traceGraphPanel.ts");
    const { newWorld, dispatch, commitDescent } = await import("/src/timeline/events.ts");
    const camp = { era: "present", kind: "survivor" } as const;
    const deer = { era: "future", kind: "deer" } as const;
    const device = { unlockedHeroes: [], metaUnlocks: [] };
    const base = { worldId: "bank", zone: "valley", presentDay: 1 } as const;
    const home = dispatch(newWorld(base.worldId), [{ ...base, kind: "present.fell", commandId: "tree", amount: 1 }]);
    const away = commitDescent(home, { txId: "east", route: { activeForm: camp, targetForm: deer } }, device);
    const seen = dispatch(away, [{ ...base, kind: "future.observe", landmark: "canal", commandId: "observe:east" }]);
    showTraceGraph(bar, commitDescent(seen, {
      txId: "back", route: { activeForm: deer, targetForm: camp },
    }, device));
  });
  await expect(panel.getByText("Recorded", { exact: true })).toHaveCount(2);
  const separators = panel.locator("button[data-status] + div");
  await expect(separators).toHaveCount(2);
  for (const line of await separators.all()) await expect(line).toHaveCSS("border-left-style", "dashed");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
}
