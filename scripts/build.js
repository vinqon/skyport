import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
const bundle = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  write: false,
  loader: { ".jpg": "dataurl", ".png": "dataurl" },
  target: "es2022",
  plugins: [
    {
      name: "terrain",
      setup(ctx) {
        ctx.onLoad({ filter: /\.bin$/ }, (a) => ({
          contents: deflateSync(readFileSync(a.path), { level: 9 }),
          loader: "base64",
        }));
      },
    },
  ],
});
const credits =
  ["three", "fflate"]
    .map((name) => readFileSync("node_modules/" + name + "/LICENSE", "utf8"))
    .join("\n") +
  "\n" +
  readFileSync("data/city-CDLA-Permissive-2.0.txt", "utf8");
writeFileSync(
  "Skyport.html",
  readFileSync("src/shell.html", "utf8").replace(
    "/*GAME*/",
    () =>
      "/*!\n" +
      credits +
      "\n*/\n" +
      bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  ),
);
