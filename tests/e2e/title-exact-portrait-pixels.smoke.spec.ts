import { expect, test } from "./browser-fixture";

const exact = {
  Alvin: [
    "alvin_scribe",
    "3bce6d5960a05eeeece3ccde0c2ba9c426b4a1d09f458717574f54c950f739f6",
  ],
  Corvus: [
    "corvus_hunt",
    "c7f87f227755654d5c0c504cd0a3638326d003ae12c23664e9e2f9f198e8d9bc",
  ],
  Gale: [
    "gale_smith",
    "b6c4940d77faa5d884b1c00df395218ff1bca903bcb140d9d7ddd0ccc6333490",
  ],
  Lin: [
    "lin_tinder",
    "b2891360d3d17422ae7a8577f3af7c1eb35cbed5ff5351f3e65b33c87dfc7a98",
  ],
  Suheng: [
    "suheng_herb",
    "6000711548b439860dd1a4e547e177de352599f5a2b6ca57e71379dc06f574d4",
  ],
};

test("All five actual title portraits keep their decoded pixels and sizes", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  const roster = page.locator('[aria-label="Choose a hero"]');
  const current = roster.locator("img");
  for (const [name, [id, sha]] of Object.entries(exact)) {
    await roster
      .getByRole("button", { name: new RegExp("^" + name + " ") })
      .click();
    await expect(current).toHaveCount(1);
    await expect
      .poll(() =>
        current.evaluate((img: HTMLImageElement) => [
          new URL(img.src).pathname.split("/").at(-1),
          img.naturalWidth,
          img.naturalHeight,
        ]),
      )
      .toEqual([id + ".webp", 288, 288]);
    const rgba = await current.evaluate(async (img: HTMLImageElement) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 288;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const bytes = ctx.getImageData(0, 0, 288, 288).data;
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    });
    expect(rgba).toBe(sha);
  }
});
