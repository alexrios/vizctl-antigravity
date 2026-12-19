import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const result = await Bun.build({
  entrypoints: [resolve("src/main.ts")],
  target: "browser",
  format: "iife",
  minify: true,
});

if (!result.success) {
  console.error(result.logs);
  process.exit(1);
}

const js = await result.outputs[0].text();
const tpl = readFileSync(resolve("src/template.html"), "utf8");
const html = tpl.replace("__APP_BUNDLE__", () => js.replaceAll("</script>", "<\\/script>"));
const out = resolve("../dist/app.html");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html, "utf8");
console.log(`Built ${out} (${(Buffer.byteLength(html, "utf8") / 1024).toFixed(1)} KiB)`);
