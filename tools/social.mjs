import { chromium } from "playwright-core";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  const data = (f, type) =>
    "data:" + type + ";base64," + fs.readFileSync(f).toString("base64");
  const font = (name) =>
    data(
      "node_modules/@fontsource-variable/" +
        name +
        "/files/" +
        name +
        "-latin-wght-normal.woff2",
      "font/woff2",
    );
  await page.setContent(`<!doctype html><meta charset=utf-8><style>
@font-face{font-family:Manrope;src:url("${font("manrope")}");font-weight:200 800}
@font-face{font-family:Source;src:url("${font("source-serif-4")}");font-weight:200 900}
body{margin:0;padding:62px 68px;background:radial-gradient(ellipse 68% 100% at 80% 40%,#daefdc,transparent),#f8f9f3;color:#163c35;font:600 27px Manrope;height:630px;box-sizing:border-box}
header{display:flex;align-items:center;gap:15px;font-size:38px;font-weight:800;letter-spacing:-1px}span{color:#33775e}
h1{font:460 82px/1.1 Source;letter-spacing:-4px;margin:68px 0 28px}em{font-family:Georgia;color:#33775e}
p{margin:0;color:#456458;font-size:26px;line-height:1.5}
.art{position:absolute;right:26px;top:77px;width:555px}
</style><header><img width=57 src="${data("public/mark.svg", "image/svg+xml")}"><div>SuiteMind <span>AI</span></div></header>
<h1>Learn NetSuite.<br><em>Build with AI.</em></h1><p>SuiteScript review · Workflows<br>Integration design · Interview practice</p>
<img class="art" src="${data("public/layers.svg", "image/svg+xml")}">`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (i) => i.decode()));
  });
  await page.screenshot({ path: "public/suitemind-social.png" });
} finally {
  await browser.close();
}
