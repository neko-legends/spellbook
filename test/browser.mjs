import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

// Exercise the built, static demo, not the dev server. No external assets.
const server = await preview({ build: { outDir: "site" }, preview: { host: "127.0.0.1", port: 0 } });
const url = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  p.on("response", (r) => {
    if (!r.url().startsWith(url) || r.status() >= 400) errors.push(r.url());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.casts = [];
    window.addEventListener("spellcast", (e) => window.casts.push(e.detail));
  });
  const shot = async (name) => {
    if (process.env.SCREENSHOTS) await p.screenshot({ path: `${process.env.SCREENSHOTS}/${name}.png` });
  };
  // Read alpha from the transparent WebGL layer alone. A blank page, missing
  // model, or lost context can't pass by drawing the DOM and star chart.
  const bounds = () =>
    p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => {
            const c = document.querySelector("#stage"),
              tmp = document.createElement("canvas");
            tmp.width = 160;
            tmp.height = 100;
            const ctx = tmp.getContext("2d");
            ctx.drawImage(c, 0, 0, 160, 100);
            const pixels = ctx.getImageData(0, 0, 160, 100).data;
            let min = 160,
              max = 0,
              count = 0;
            for (let i = 3; i < pixels.length; i += 4) {
              if (pixels[i] > 120) {
                const x = ((i - 3) / 4) % 160;
                min = Math.min(x, min);
                max = Math.max(x, max);
                count++;
              }
            }
            resolve({ min, max, count });
          }),
        ),
    );
  await p.goto(url);
  await p.waitForSelector("nav button");
  await p.waitForTimeout(300);
  const rest = await bounds();
  console.log("Gallery:", rest);
  assert.ok(rest.count > 3000);
  await shot("cover");
  await p.click("#sound");
  await p.click("button[aria-label=Lightning]");
  await p.click("#cast");
  await p.waitForFunction(() => window.casts.length === 1);
  const cast = await p.evaluate(() => window.casts[0]);
  assert.equal(cast.element, "lightning");
  assert.equal(cast.hand, "right");
  assert.equal(cast.power, 1.75);
  await p.keyboard.press("j");
  await p.keyboard.down("g");
  await p.keyboard.press("8");
  await p.keyboard.up("g");
  await p.reload();
  await p.waitForSelector("nav button");
  await p.keyboard.press("8");
  await p.waitForSelector("nav button:nth-child(4)[aria-current=true][aria-label=Lightning]");
  await p.waitForTimeout(900);
  await shot("lightning");
  await p.click("#edit");
  await p.click("#later");
  await p.selectOption("#bind", "9");
  await shot("notes");
  await p.keyboard.press("Escape");
  await p.keyboard.press("q");
  await p.keyboard.press("9");
  await p.waitForSelector("nav button:nth-child(5)[aria-label=Lightning][aria-current=true]");
  await p.click("#mode");
  await p.waitForTimeout(400);
  const low = await bounds();
  console.log("Carry:", low);
  assert.ok(low.count > 100 && low.max < 80);
  await shot("carry");
  await p.mouse.move(430, 360);
  await p.mouse.down({ button: "middle" });
  await p.waitForTimeout(900);
  const raised = await bounds();
  console.log("Read:", raised);
  assert.ok(raised.count > low.count * 2 && raised.max < 80);
  await shot("read");
  await p.keyboard.press("Space");
  await p.waitForFunction(() => window.casts.length === 1);
  await p.mouse.up({ button: "middle" });
  await p.click("#mode");
  await p.keyboard.press("1");
  await p.waitForTimeout(1200);
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(200);
    const visible = await bounds();
    console.log(`${width}×${height}`, visible);
    assert.ok(visible.count > 650 && visible.min > 0 && visible.max < 159);
    assert.ok(
      await p.evaluate(() =>
        Array.from(document.querySelectorAll("nav button, header button,#cast")).every((el) => {
          const b = el.getBoundingClientRect();
          return b.left >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1;
        }),
      ),
    );
    await shot(`view-${width}`);
  }
  assert.deepEqual(errors, []);
  console.log("Browser checks passed.");
} finally {
  await browser?.close();
  await server.close();
}
