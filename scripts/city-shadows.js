import { chromium } from "playwright";
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";
import zones from "../data/shadow-zones.json" with { type: "json" };
const bundle = await build({
  entryPoints: ["scripts/shadow-pass.js"],
  bundle: true,
  minify: true,
  write: false,
  loader: { ".jpg": "dataurl", ".png": "dataurl" },
  plugins: [
    {
      name: "terrain",
      setup(c) {
        c.onLoad({ filter: /\.bin$/ }, (a) => ({
          contents: deflateSync(readFileSync(a.path)),
          loader: "base64",
        }));
      },
    },
  ],
});
mkdirSync("cache", { recursive: true });
const path = resolve("cache/shadow-pass.html");
writeFileSync(
  path,
  "<body><script>" +
    bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
    "</script>",
);
const b = await chromium.launch({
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
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(pathToFileURL(path).href);
  const raster = Buffer.alloc(4096 * 4096);
  for (const zone of zones) {
    const [name, , , , X, Z, n] = zone;
    const raw = Buffer.from(
      await p.evaluate((a) => window.capture(a), zone),
      "base64",
    );
    if (errors.length) throw Error(String(errors[0]));
    const nonzero = raw.reduce((s, v) => s + Number(v > 0), 0);
    console.log(name, nonzero);
    if (nonzero < 500 || nonzero > n * n * 0.97)
      throw Error("Invalid shadow coverage in " + name);
    for (let j = 0; j < n; j++)
      raw.copy(raster, (Z + j) * 4096 + X, j * n, (j + 1) * n);
  }
  writeFileSync("data/region-shadows.bin", raster);
} finally {
  await b.close();
}
