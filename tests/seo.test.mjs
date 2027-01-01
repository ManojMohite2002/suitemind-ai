import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read = (name) => fs.readFileSync(name, "utf8");
const html = read("index.html");
test("static landing page, canonical and app schema match", () => {
  const base = "https://manojmohite2002.github.io/suitemind-ai/";
  assert.match(html, /<h1>Learn NetSuite/);
  assert.ok(html.includes('rel="canonical" href="' + base + '"'));
  assert.ok(html.includes('property="og:url" content="' + base + '"'));
  const schema = JSON.parse(
    html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
  );
  assert.equal(schema.url, base);
  assert.equal(schema["@type"], "WebApplication");
  assert.match(html, /summary_large_image/);
  assert.ok(read("seo/sitemap.xml").includes("<loc>" + base + "</loc>"));
});
test("social card dimensions match metadata", () => {
  const png = fs.readFileSync("public/suitemind-social.png");
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  for (const tag of ['property="og:image"', 'name="twitter:image"'])
    assert.ok(
      html.includes(
        tag +
          ' content="https://manojmohite2002.github.io/suitemind-ai/suitemind-social.png"',
      ),
    );
});
test("beta and account pages stay unindexed", () => {
  for (const page of ["index.html", "workspace.html", "public/admin.html"])
    assert.match(read(page), /name="robots" content="noindex/);
  assert.ok(!html.includes("src/main.jsx"));
  assert.ok(!html.includes("/admin"));
});
