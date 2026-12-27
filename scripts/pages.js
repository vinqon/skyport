import { build } from "esbuild";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { basename, join } from "node:path";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  existsSync,
} from "node:fs";

// Only the contents of dist are published. Never copy the checkout, cache,
// or the large, self-contained offline build to the web branch.
const out = "dist";
mkdirSync(join(out, "assets"), { recursive: true });
const write = (name, bytes) => writeFileSync(join(out, name), bytes);
const read = (name) => readFileSync(name, "utf8");
const manifest = [];
const tileModules = new Set([
  "city-close.js",
  "city-tile-cache.js",
  "coast.js",
  "yosemite.js",
  "angeles-imagery.js",
  "field-imagery.js",
  "diego-imagery.js",
  "sierra-imagery.js",
]);
function publish(file, bytes) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const path = "assets/" + basename(file, ".bin") + "-" + hash + ".bin";
  const target = join(out, path);
  if (!existsSync(target)) write(path, bytes);
  return path;
}
const output = await build({
  entryPoints: ["src/main.js"],
  outdir: out,
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  loader: { ".jpg": "file", ".png": "file" },
  metafile: true,
  entryNames: "flight-[hash]",
  assetNames: "assets/[name]-[hash]",
  plugins: [
    {
      name: "pages-data",
      setup(ctx) {
        ctx.onResolve({ filter: /\.bin$/ }, (args) => {
          const from = basename(args.importer);
          const lazy =
            tileModules.has(from) ||
            (from === "angeles-streets.js" &&
              args.path.includes("angeles-close-"));
          if (!lazy) return;
          return { namespace: "tiles", path: basename(args.path) };
        });
        ctx.onLoad({ filter: /.*/, namespace: "tiles" }, ({ path }) => {
          const bytes = readFileSync(join("data", path));
          const url = publish(path, bytes);
          return {
            loader: "js",
            contents:
              'export default ()=>globalThis.skyportLoad("' +
              url +
              '",' +
              bytes.length +
              ")",
          };
        });
        ctx.onLoad({ filter: /\.bin$/, namespace: "file" }, ({ path }) => {
          const bytes = deflateSync(readFileSync(path), { level: 9 });
          const url = publish(path, bytes);
          manifest.push([url, bytes.length]);
          return {
            loader: "js",
            contents:
              'export default globalThis.skyportData.get("' + url + '")',
          };
        });
      },
    },
  ],
});
const entry = basename(
  Object.keys(output.metafile.outputs).find((k) => k.endsWith(".js")),
);
const shell = read("src/shell.html");
const credits =
  ["three", "fflate"]
    .map((n) => read("node_modules/" + n + "/LICENSE"))
    .join("\n") +
  "\n" +
  read("data/city-CDLA-Permissive-2.0.txt");
write("licenses.txt", credits);
write(".nojekyll", "");
copyFileSync("previews/welcome.jpg", join(out, "welcome.jpg"));
manifest.sort((a, b) => b[1] - a[1]);
const loader = read("scripts/pages-loader.js")
  .replace("__MANIFEST__", JSON.stringify(manifest))
  .replace("__MODULE__", JSON.stringify("./" + entry));
const html = shell
  .replace(
    "</head>",
    () =>
      '<link rel="modulepreload" href="./' +
      entry +
      '">' +
      read("scripts/pages-head.html") +
      "</head>",
  )
  .replace(/<div id="splash">.*?<\/div>/s, () =>
    read("scripts/pages-splash.html"),
  )
  .replace(
    /<script>\s*\/\*GAME\*\/\s*<\/script>/,
    () => '<script type="module">' + loader + "</script>",
  );
if (
  !html.includes("skyportLoad") ||
  !html.includes("startProgress") ||
  html.includes("/*GAME*/")
)
  throw Error("Missing page entry");
write("index.html", html);
console.log(
  "Pages entry",
  entry,
  manifest.length,
  "core files",
  manifest.reduce((s, [, n]) => s + n, 0),
  "bytes",
);
