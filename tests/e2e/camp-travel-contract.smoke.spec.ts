import { expect, test } from "./browser-fixture";

for (const [label, shard] of [["Past", "adventure"], ["Future · Deer", "forest"]] as const) {
  test(`Camp travel to ${label} survives repeated input and committed URLs`, async ({page}) => {
    test.setTimeout(120_000);
    const trips: string[] = [];
    page.on("request", request => {
      if (request.isNavigationRequest() && new URL(request.url()).searchParams.has("ticket"))
        trips.push(request.url());
    });
    const read = () => page.evaluate(() => {
      const id = localStorage.getItem("emberwood:v6:recent");
      const current = JSON.parse(localStorage.getItem("emberwood:v6:release:" + id + ":manifest")!).data;
      return { id, active:current.active, receipts:current.receipts, relics:current.relics, events:current.events };
    });
    const button = (name:string) => page.getByRole("button",{name,exact:true});
    await page.goto("./?launch=new_world");
    await button("Repair dais · 1 wood").click();
    await button(label).waitFor();
    const initial = await read();
    const back = "Return to present";
    for(const [from,to,active,count] of [[label,back,shard,1],[back,label,"survival",2]] as const){
      await button(from).evaluate(el => {
        if (!(el instanceof HTMLButtonElement)) throw new Error("Missing travel control");
        el.click();
        el.click();
      });
      await button(to).waitFor();
      const arrived = await read();
      expect(arrived.id).toBe(initial.id);
      expect(arrived.active).toBe(active);
      expect(arrived.receipts).toHaveLength(count);
      expect(trips).toHaveLength(1);
      const url = trips.pop()!;
      expect(new URL(url).searchParams.get("txId")).toBe(arrived.receipts.at(-1).request.txId);
      await page.goto(url);
      await button(to).waitFor();
      expect(await read()).toEqual(arrived);
      trips.length=0;
      await page.reload();
      await button(to).waitFor();
      expect(await read()).toEqual(arrived);
    }
    expect((await read()).relics).toEqual(initial.relics);
  });
}
