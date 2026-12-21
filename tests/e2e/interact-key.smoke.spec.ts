import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure retains short E and Escape presses and gives pause priority", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 85,
    weather: "clear",
    hero: { x: 2503.5, y: 1143.5, invulnerableSec: 60 },
    inventory: { ember_dust: 0 },
  });
  const lamp = page.getByRole("button", { name: /Light the brass mirror lamp/ });
  const dust = page.getByRole("button", { name: /Collect Ember Dust/ });
  const resume = button(page, "Resume");
  await expect(lamp).toBeVisible({ timeout: 15_000 });

  // Dispatch each batch synchronously so no Phaser poll can split a tap.
  const tap = (...keys: string[]) =>
    page.evaluate(async (keys) => {
      for (const entry of keys) {
        const [key, flag] = entry.split("/");
        for (const type of ["keydown", "keyup"]) {
          const event = new KeyboardEvent(type, {
            key,
            code: key === "e" ? "KeyE" : "Escape",
            keyCode: key === "e" ? 69 : 27,
            bubbles: true,
            cancelable: true,
            repeat: flag === "repeat",
            isComposing: flag === "ime",
          });
          if (flag === "consumed") event.preventDefault();
          window.dispatchEvent(event);
        }
      }
      for (let i = 0; i < 5; i++)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }, keys);

  await tap("e/repeat", "Escape/ime", "e/consumed", "Escape/repeat", "e/ime");
  await expect(resume).toBeHidden();
  await expect(lamp).toBeVisible();
  for (const keys of [["e", "Escape"], ["Escape", "e"]]) {
    await tap(...keys);
    await expect(resume).toBeVisible();
    await resume.click();
    await tap("Escape/consumed");
    await expect(lamp).toBeVisible();
  }
  await tap("e");
  await expect(dust).toBeVisible();
  await tap("Escape");
  await expect(resume).toBeVisible();
});
