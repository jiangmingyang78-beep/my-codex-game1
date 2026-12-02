import { expect, test } from "./browser-fixture";

test("The Adventure roster loads all five lossless hero portraits", async ({ page }) => {
  const portraits = new Map<string, string>();
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (path.includes("/assets/portraits/") && response.ok()) {
      portraits.set(path.split("/").at(-1) ?? "", response.headers()["content-type"]);
    }
  });
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  const imgs = page.locator('[aria-label="Choose a hero"] img');
  await expect(imgs).toHaveCount(5);
  const heroes = ["alvin_scribe", "corvus_hunt", "gale_smith", "lin_tinder", "suheng_herb"];
  await expect.poll(async () =>
    imgs.evaluateAll((images) => images.map((node) => {
      const image = node as HTMLImageElement;
      return [image.alt, image.naturalWidth, image.naturalHeight];
    }).sort()),
  ).toEqual(heroes.map((id) => [id, 512, 512]));
  for (const id of heroes) expect(portraits.get(id + ".webp")).toContain("image/webp");
});
