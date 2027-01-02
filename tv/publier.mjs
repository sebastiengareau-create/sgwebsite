// Prépare une nouvelle version pour kontrolshop.com : vérifie l'.apk, puis pose
// tv.apk, tv.json et tv/ (page du téléphone) dans le dossier du site (dépôt kontrolshop.com), à publier.
//
//   npm run publier -- <chemin de app-release.apk> <dossier du site>
//
// Refuse un .apk signé d'une autre clé que la clé permanente (android/empreinte.txt) :
// les télés ne pourraient plus se mettre à jour. ANDROID_HOME requis.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, rmSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { plusRecente } from "./src/versions.js";

const ici = dirname(fileURLToPath(import.meta.url));
const [apk, site] = process.argv.slice(2);
const arret = (t) => { console.error(t); process.exit(1); };
if (!apk || !site || !existsSync(apk) || !existsSync(join(site, "index.html"))) arret("npm run publier -- <app-release.apk> <dossier du site>");
const outils = join(process.env.ANDROID_HOME || "", "build-tools");
if (!existsSync(outils)) arret("ANDROID_HOME doit mener au SDK Android (build-tools).");
const outil = (nom, ...a) => execFileSync(join(outils, readdirSync(outils).sort().pop(), nom), a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

const version = JSON.parse(readFileSync(join(ici, "package.json"))).version;
const nouveautes = JSON.parse(readFileSync(join(ici, "nouveautes.json")))[version];
if (!nouveautes) arret(`Ajoute les nouveautés de la version ${version} dans nouveautes.json.`);
const fiche = outil("aapt", "dump", "badging", apk);
if (!fiche.includes(`versionName='${version}'`)) arret(`Cet .apk n'est pas la version ${version} : rebâtis-le.`);
if (fiche.includes("application-debuggable")) arret("C'est une version d'essai (debug) : il faut assembleRelease.");
const cles = [...outil("apksigner", "verify", "--print-certs", apk).matchAll(/certificate SHA-256 digest: ([0-9a-f]+)/g)].map((m) => m[1].toUpperCase());
if (cles.length !== 1 || cles[0] !== readFileSync(join(ici, "android/empreinte.txt"), "utf8").trim()) arret("Cet .apk n'est pas signé de la clé permanente : les télés refuseraient la mise à jour.");
if (!execFileSync("unzip", ["-p", apk, "classes.dex"], { maxBuffer: 1e8 }).includes("https://www.kontrolshop.com/")) arret("Cet .apk cherche ses mises à jour ailleurs (KT_SITE) : rebâtis-le sans cette variable.");
const avant = existsSync(join(site, "tv.json")) ? JSON.parse(readFileSync(join(site, "tv.json"))).version : "0.0.0";
if (!plusRecente(version, avant)) arret(`La version ${avant} est déjà sur le site : augmente celle de package.json.`);

const telephone = join(ici, "dist/site/tv");
if (!existsSync(telephone) || !readFileSync(join(telephone, "index.html"), "utf8").includes(`?v=${version}"`)) arret("Page du téléphone absente ou d'une autre version : npm run construire.");

const sha256 = createHash("sha256").update(readFileSync(apk)).digest("hex");
copyFileSync(apk, join(site, "tv.apk"));
rmSync(join(site, "tv"), { recursive: true, force: true });
cpSync(telephone, join(site, "tv"), { recursive: true });
writeFileSync(join(site, "tv.json"), JSON.stringify({ version, sha256, nouveautes }, null, 2) + "\n");
console.log(`kontrolshop tv ${version} (après ${avant}) prêt dans ${site} : tv.apk, tv.json, tv/`);
