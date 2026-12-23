import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { startLab } from "./serve.mjs";
const dir = ".cache/grass-sea";
await mkdir(dir, { recursive: true });
const { server, url } = await startLab(5197);
let browser;
try {
  browser = await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  for (const touch of [false,true]) {
    const name = touch ? "touch" : "mouse";
    const page = await browser.newPage({hasTouch:touch, viewport:touch ? {width:390,height:844} : {width:1120,height:780}});
    const errors = [];
    page.on("pageerror", e=>{ console.error(e.message); errors.push(e.message); });
    await page.goto(new URL("grass-sea.html"+(touch?"?noFloat":""),url).href);
    await page.waitForFunction(()=>window.meadowLab?.probe(78,98).bend===1,null,{timeout:8000});
    const box = await page.locator("canvas").boundingBox();
    const click = (x,y)=>[box.x+x*box.width/320,box.y+y*box.height/180];
    await page.evaluate(()=>{
      const samples = window.samples = [];
      let last;
      requestAnimationFrame(function record(t){
        if (last) samples.push(t-last);
        last=t;
        if (samples.length<80) requestAnimationFrame(record);
      });
    });
    if (touch) await page.touchscreen.tap(...click(275,98));
    else {
      await page.mouse.move(...click(78,98));
      await page.mouse.down();
      await page.mouse.move(...click(275,98),{steps:6});
      await page.mouse.up();
    }
    await page.waitForFunction(()=>window.meadowLab.probe(78,98).x>175);
    const wake = await page.evaluate(()=>window.meadowLab.probe(150,98));
    assert.ok(wake.bend>0 && wake.bend<1);
    await page.screenshot({path:dir+"/"+name+".png"});
    await page.waitForFunction(()=>window.samples.length===80 && window.meadowLab.probe(150,98).x>271);
    const recovered = await page.evaluate(()=>window.meadowLab.probe(150,98));
    assert.ok(recovered.bend<wake.bend);
    assert.equal(recovered.error,0);
    assert.deepEqual(errors,[]);
    const intervals = await page.evaluate(()=>window.samples.slice(20));
    const sorted = [...intervals].sort((a,b)=>a-b);
    const report = {name,version:browser.version(),wake,recovered,p50:sorted[29],p95:sorted[56],intervals};
    await writeFile(dir+"/"+name+".json",JSON.stringify(report,null,2));
    console.log(name,report.p50,report.p95,wake,recovered.bend);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
