// Bâtit l'appli une fois, puis la pose pour chaque télé :
//   dist/web       navigateur (essais)
//   dist/samsung   dossier à emballer en .wgt (Tizen)
//   dist/lg        dossier à emballer en .ipk (webOS)
//   dist/essai     démonstration avec une télécommande à l'écran, à publier
//   android/app/src/main/assets   Fire TV et Android TV
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const d = (...p) => join(ici, ...p);
const version = JSON.parse(readFileSync(d("package.json"))).version;
const web = d("dist/web");
rmSync(d("dist"), { recursive: true, force: true });
mkdirSync(join(web, "polices"), { recursive: true });

// Samsung 2018 (Chromium 56) et LG 2018 (Chromium 53)
const commun = { bundle: true, minify: true, format: "iife", target: ["chrome53"], legalComments: "none", absWorkingDir: ici };
await build({ ...commun, entryPoints: ["src/app.js"], outfile: join(web, "app.js"), banner: { js: `window.KT_VERSION="${version}";` } });
await build({ ...commun, stdin: { contents: 'import Hls from "hls.js"; window.KT_HLS = Hls;', resolveDir: ici }, outfile: join(web, "hls.js") });
await build({ ...commun, entryPoints: ["src/style.css"], outfile: join(web, "style.css"), external: ["*.woff2"] });
const police = (famille, poids, nom) => cpSync(d(`node_modules/@fontsource/${famille}/files/${famille}-latin-${poids}-normal.woff2`), join(web, "polices", nom + "-" + poids + ".woff2"));
police("barlow", 500, "barlow"); police("barlow", 700, "barlow");
police("barlow-semi-condensed", 500, "semi"); police("barlow-semi-condensed", 600, "semi");
cpSync(d("src/demo.mp4"), join(web, "demo.mp4"));
cpSync(d("src/demo.webm"), join(web, "demo.webm"));

const page = readFileSync(d("src/index.html"), "utf8");
const poser = (dossier, tete = "") => writeFileSync(join(dossier, "index.html"), page.replace("<!--PLATEFORME-->", tete));
poser(web);
const pour = (dossier, tete, extra) => {
  rmSync(dossier, { recursive: true, force: true });
  cpSync(web, dossier, { recursive: true });
  poser(dossier, tete);
  if (extra) cpSync(d(extra), dossier, { recursive: true });
};
pour(d("dist/samsung"), '<script src="$WEBAPIS/webapis/webapis.js"></script>', "tizen");
pour(d("dist/lg"), "", "webos");
pour(d("android/app/src/main/assets"), "");
pour(d("dist/essai"), "");
cpSync(d("src/essai.html"), d("dist/essai/index.html"));
for (const [f, motif] of [["dist/samsung/config.xml", /VERSION/], ["dist/lg/appinfo.json", /VERSION/]]) writeFileSync(d(f), readFileSync(d(f), "utf8").replace(motif, version));
console.log(`kontrolshop tv ${version} : web, Samsung, LG et Android prêts`);
