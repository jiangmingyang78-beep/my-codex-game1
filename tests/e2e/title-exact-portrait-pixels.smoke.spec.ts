import { expect, test } from "./browser-fixture";

const exact = {
  Alvin: [
    "alvin_scribe",
    "3b3f965997e012727125f01733a0c5921c0705e3393ef4963c340a0dc4c9c355",
  ],
  Corvus: [
    "corvus_hunt",
    "fdaa812936c33deea320a8a19b82de42d74c4b813e0821effff8bd7041156e90",
  ],
  Gale: [
    "gale_smith",
    "fb9945df4a312c32b379902140e7281902f4bf305f06f0674523d9e97ed926fb",
  ],
  Lin: [
    "lin_tinder",
    "7076e6fa08703ba865fca7ca80145d040dd44997e189b1431e91f4bee7c80bc1",
  ],
  Suheng: [
    "suheng_herb",
    "975453003b53320cb02617f11206d035ed4c7ba49f39f756307684e7416435fd",
  ],
};

test("All five actual title portraits keep their decoded pixels and sizes", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.manage_saves"]').click();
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
      .toEqual([id + ".webp", 192, 192]);
    const rgba = await current.evaluate(async (img: HTMLImageElement) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      // Use CPU readback to avoid GPU-dependent YUV conversion for lossy WebP.
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const bytes = ctx.getImageData(0, 0, 192, 192).data;
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    });
    expect(rgba).toBe(sha);
  }
});
