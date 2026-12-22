import { expect, test } from "./browser-fixture";

test("The Adventure roster fetches WebP hero portraits only as they are selected", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/assets/portraits/")) requests.push(path);
  });
  const portraits = new Map<string, string>();
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (path.includes("/assets/portraits/") && response.ok()) {
      portraits.set(
        path.split("/").at(-1) ?? "",
        response.headers()["content-type"],
      );
    }
  });
  await page.goto("/");
  const manage = page.locator('[data-ocid="title.manage_saves"]');
  await expect(manage).toBeVisible();
  expect(requests).toHaveLength(0);
  expect(portraits.size).toBe(0);
  await manage.click();
  const imgs = page.locator('[aria-label="Choose a hero"] img');
  await expect(imgs).toHaveCount(1);
  await expect.poll(() => [...portraits.keys()]).toEqual(["lin_tinder.webp"]);
  expect(requests).toEqual([expect.stringMatching(/\/lin_tinder\.webp$/)]);
  const heroes = { Alvin: "alvin_scribe", Corvus: "corvus_hunt", Gale: "gale_smith", Lin: "lin_tinder", Suheng: "suheng_herb" };
  for (const [name, id] of Object.entries(heroes)) {
    await page.locator('[aria-label="Choose a hero"]').getByRole("button", {
      name: new RegExp("^" + name + " "),
    }).click();
    await expect(imgs).toHaveCount(1);
    await expect
      .poll(() =>
        imgs.evaluate((image: HTMLImageElement) => [
          new URL(image.src).pathname.split("/").at(-1),
          image.naturalWidth,
          image.naturalHeight,
        ]),
      )
      .toEqual([`${id}.webp`, 192, 192]);
    expect(portraits.get(`${id}.webp`)).toContain("image/webp");
  }
});

for (const unavailable of [false, true]) {
  test(`Hero names stay readable ${unavailable ? "when portrait decoding fails" : "with portrait files"}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1100, height: 850 });
    if (unavailable)
      await page.route("**/assets/portraits/*.webp", (route) =>
        route.fulfill({ contentType: "image/webp", body: "Invalid WebP" }),
      );
    await page.goto("/");
    await page.locator('[data-ocid="title.manage_saves"]').click();
    const roster = page.locator('[aria-label="Choose a hero"]');
    const lin = roster.getByRole("button").filter({
      has: page.getByText("Lin", { exact: true }),
    });
    const gale = roster.getByRole("button").filter({
      has: page.getByText("Gale", { exact: true }),
    });
    if (unavailable) {
      await expect(lin.getByText("L", { exact: true })).toBeVisible();
      await expect(gale.getByText("G", { exact: true })).toBeVisible();
    } else await expect(gale.locator("img")).toHaveCount(0);
    await expect(lin).toHaveAccessibleName("Lin Ember Gatherer Unlocked", {
      timeout: 2500,
    });
    await expect(gale).toHaveAccessibleName("Gale Blacksmith Locked");
    const newGame = page.getByRole("button", { name: "New Game", exact: true });
    await expect(lin).toHaveAttribute("aria-pressed", "true");
    await expect(newGame).toBeEnabled();
    await gale.focus();
    await page.keyboard.press("Enter");
    await expect(gale).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("heading", { name: "Gale · Veteran Mill Blacksmith" }),
    ).toBeVisible();
    await expect(page.locator("#hero-unlock-condition")).toBeVisible();
    if (unavailable) await expect(gale.getByText("G", { exact: true })).toBeVisible();
    else await expect.poll(() => gale.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(192);
    await expect(newGame).toBeDisabled();
    await expect(page.getByRole("img", { name: "gale_smith" })).toHaveCount(0);
    await lin.focus();
    await page.keyboard.press("Space");
    await expect(lin).toHaveAttribute("aria-pressed", "true");
    await expect(newGame).toBeEnabled();
  });
}
