import type { Page } from "@playwright/test";

export async function holdKey(page: Page, key: string, verify: () => Promise<void>) {
  await page.keyboard.down(key);
  try {
    await verify();
  } finally {
    await page.keyboard.up(key);
  }
}
