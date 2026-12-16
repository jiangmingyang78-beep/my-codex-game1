import { expect, test } from "./browser-fixture";

test("Survival quickbar updates selection and visible stock without serializing slots", async ({
  page,
}) => {
  const key = "emberwood-survival-1:g6-52";
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    const { survival } = save;
    survival.hunger = 60;
    for (const id of Object.keys(survival.stock))
      if (id.startsWith("shiwu-")) survival.stock[id] = 0;
    survival.stock["shiwu-0004"] = 2;
    survival.quickbar[7] = "shiwu-0004";
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.goto("/survival.html");
  const slots = page.locator("#quickSlots");
  const berrySlot = slots.locator('[data-quick-slot="7"]');
  await expect(berrySlot).toHaveAccessibleName(/Wild Berries.*2/);
  await expect(slots.locator('[data-quick-slot="0"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const result = await page.evaluate(() => {
    const hand = document.querySelector<HTMLButtonElement>(
      '#quickSlots [data-quick-slot="0"]',
    );
    if (!hand) throw new Error("Missing Hand slot");
    const stringify = JSON.stringify;
    let signatures = 0;
    JSON.stringify = (value: unknown, ...options: unknown[]) => {
      if (
        Array.isArray(value) &&
        value.length === 3 &&
        Array.isArray(value[1]) &&
        value[1][7] === "shiwu-0004" &&
        Array.isArray(value[2])
      )
        signatures++;
      return Reflect.apply(stringify, JSON, [value, ...options]);
    };
    try {
      for (let i = 0; i < 24; i++) hand.click();
      const keptNode = hand.isConnected;
      const slots = hand.parentElement;
      if (!slots) throw new Error("Missing quickbar");
      const select = (index: number) => {
        const slot = document.querySelector<HTMLButtonElement>(
          `#quickSlots [data-quick-slot="${index}"]`,
        );
        if (!slot) throw new Error("Missing quick slot");
        slot.click();
        if (
          slots.querySelectorAll('[aria-pressed="true"]').length !== 1 ||
          slots
            .querySelector('[aria-pressed="true"]')
            ?.getAttribute("data-quick-slot") !== String(index)
        )
          throw new Error("Incorrect selected shortcut");
      };
      const before = Array.from(slots.children);
      const mutations = new MutationObserver(() => {});
      mutations.observe(slots, { childList: true });
      hand.focus();
      for (let i = 0; i < 24; i++) {
        select(7);
        select(0);
      }
      const replacements = mutations.takeRecords().length;
      mutations.disconnect();
      return {
        signatures,
        keptNode,
        replacements,
        preserved: before.every(
          (child, index) => child === slots.children[index],
        ),
        focusPreserved: document.activeElement === hand,
      };
    } finally {
      JSON.stringify = stringify;
    }
  });
  expect(result).toEqual({
    signatures: 0,
    keptNode: true,
    replacements: 0,
    preserved: true,
    focusPreserved: true,
  });

  await page.locator("#game").focus();
  await page.keyboard.press("f");
  await expect(page.locator("#message")).toHaveText(/Ate Wild Berries/);
  await expect(berrySlot).toHaveAccessibleName(/Wild Berries.*1/);
  await berrySlot.click();
  await expect(berrySlot).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(berrySlot).toHaveAccessibleName(/Wild Berries.*1/);
});
