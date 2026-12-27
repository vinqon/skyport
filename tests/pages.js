// Exercise the Pages subdirectory rather than file:// so broken asset paths,
// loader failures and accidental dependencies on local files are visible.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
const remote = process.env.PAGES_URL;
let url = remote,
  server;
if (!url) {
  const root = resolve("dist");
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".txt": "text/plain",
  };
  server = createServer((req, res) => {
    const path = new URL(req.url, "http://localhost/").pathname;
    if (!path.startsWith("/skyport/")) return res.writeHead(404).end();
    const file = resolve(root, path.slice(9) || "index.html");
    if (
      !file.startsWith(root + sep) ||
      !statSync(file, { throwIfNoEntry: false })?.isFile()
    )
      return res.writeHead(404).end();
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
    });
    createReadStream(file).pipe(res);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port + "/skyport/";
}
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.HEADLESS_SHELL,
    args: [
      "--use-mock-keychain",
      "--password-store=basic",
      "--disable-background-networking",
      ...(process.platform === "darwin"
        ? ["--enable-gpu", "--use-angle=metal"]
        : ["--enable-unsafe-swiftshader"]),
    ],
  });
  const p = await browser.newPage({
    locale: "en-GB",
    viewport: { width: 1440, height: 880 },
  });
  const issues = [],
    seen = [];
  p.on("pageerror", (e) => {
    console.error(e.message.slice(0, 275));
    issues.push(e.message.slice(0, 200));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.status(), r.url()]);
    else seen.push(r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error" || /unavailable|Unable to load/.test(m.text())) {
      issues.push(m.text().slice(0, 170));
      console.log("Browser", m.text().slice(0, 210));
    }
  });
  const shot = async (name) =>
    p.screenshot({
      path: "cache/" + (remote ? "online" : "localweb") + "-" + name + ".jpg",
      quality: 92,
    });
  const start = Date.now();
  const response = await p.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  assert.ok(response.ok());
  assert.equal(await p.locator("html").getAttribute("lang"), "en");
  assert.equal(await p.locator("#language").inputValue(), "auto");
  assert.match(
    await p.locator("#splash").textContent(),
    /Fly from San Francisco/,
  );
  await shot("splash");
  await p.waitForFunction(
    () =>
      document.querySelector("#splash").hidden ||
      !document.querySelector("#retryLoad")?.hidden ||
      /无法加载|Unable to load/.test(
        document.querySelector("#splash").textContent,
      ),
    null,
    { timeout: 240000 },
  );
  assert.ok(
    await p.locator("#splash").isHidden(),
    (await p.locator("#splash").innerText()).slice(0, 190),
  );
  console.log("Ready", url, (Date.now() - start) / 1000, "seconds");
  await p.waitForTimeout(900);
  assert.equal(await p.locator("#timeMode").innerText(), "Day");
  await p.locator("#language").selectOption("zh");
  assert.match(await p.locator("#jumpAir").innerText(), /立即飞行/);
  await shot("stand");
  await p.locator("#jumpRunway").click();
  await p.waitForFunction(() =>
    document.querySelector("#flight").innerText.includes("28R"),
  );
  await shot("runway");
  await p.keyboard.press("t");
  for (let i = 0; i < 3; i++) await p.keyboard.press("v");
  await p.waitForFunction(
    () =>
      document.querySelector("#flight").innerText.includes("爬升") ||
      document.querySelector("#flight").innerText.includes("飞往金门") ||
      document.querySelector("#flight").innerText.includes("航段"),
    null,
    { timeout: 80000 },
  );
  await p.keyboard.press("2");
  await p.waitForTimeout(550);
  console.log("Departure", await p.locator("#flight").innerText());
  await p.locator("#language").selectOption("en");
  await p.waitForFunction(() =>
    document.querySelector("#flight").textContent.includes("circuit"),
  );
  assert.equal(await p.locator("#viewName").innerText(), "Chase");
  await shot("air");
  await p.keyboard.press("m");
  assert.equal(await p.locator("button.field").count(), 23);
  const region = p
    .waitForResponse(
      (r) =>
        r.url().includes("diego-") && r.url().includes("/assets/") && r.ok(),
      { timeout: 40000 },
    )
    .catch(() => null);
  await p.getByRole("button", { name: "San Diego Bay", exact: true }).click();
  assert.ok(await region);
  await p.waitForTimeout(2300);
  await shot("diego");
  assert.ok(
    seen.some((f) => /diego-(corridor|bay|coast)-/.test(f)),
    "Missing distant imagery",
  );
  assert.ok(
    seen.every((s) => s.startsWith(url)),
    "Unexpected request outside game",
  );
  assert.deepEqual(issues, []);
  console.log("Checked", seen.length, "responses and 23 destinations");
} finally {
  await browser?.close();
  server?.close();
}
