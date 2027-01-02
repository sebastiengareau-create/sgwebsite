// Faux fournisseur Xtream Codes, pour essayer l'appli sans abonnement : 3000
// chaînes, horaire en base64, films, séries, et un vrai flux HLS en direct
// (ffmpeg requis). Il imite aussi les bizarreries des vrais panneaux.
//
//   node tests/faux-serveur.mjs --web     puis http://localhost:8099/appli/
//   --ts : direct en MPEG-TS continu (Fire TV, Android TV) ; --journal : les demandes
//   KT_VIDEO=fichier.mp4 : une autre vidéo pour le direct en TS
//   Serveur http://localhost:8099, utilisateur « essai », mot de passe « 1234 »
import { createServer } from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const b64 = (t) => Buffer.from(t).toString("base64");
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", m3u8: "application/vnd.apple.mpegurl", m4s: "video/mp4" };

export function demarrerFauxServeur(port = 8099, { enTs = false, decalage = 0 } = {}) {
  const heure = () => Date.now() + decalage; // celle que le fournisseur dit avoir
  const journal = [], panne = { flux: 0 }, ajouts = {}; // ajouts : épisodes de plus, { série: nombre }
  const flux = mkdtempSync(join(tmpdir(), "kt-flux-"));
  execFileSync("ffmpeg", ["-v", "error", "-i", join(racine, "src/demo.webm"), "-c", "copy", "-f", "hls", "-hls_time", "2", "-hls_segment_type", "fmp4", "-hls_playlist_type", "vod", join(flux, "v.m3u8")]);
  const morceaux = readdirSync(flux).filter((f) => f.endsWith(".m4s")).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]);
  const durees = readFileSync(join(flux, "v.m3u8"), "utf8").match(/EXTINF:[\d.]+/g).map((x) => Number(x.slice(7)));
  const depart = Date.now();
  // Fenêtre de direct qui avance en boucle sur la même vidéo
  const direct = () => {
    const n = Math.floor((Date.now() - depart) / 1000 / (durees.reduce((a, b) => a + b) / durees.length));
    let t = `#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:${Math.ceil(Math.max(...durees))}\n#EXT-X-MEDIA-SEQUENCE:${n}\n#EXT-X-DISCONTINUITY-SEQUENCE:${Math.floor((n + morceaux.length - 1) / morceaux.length)}\n`;
    for (let i = n; i < n + 4; i++) { const k = i % morceaux.length; if (!k) t += "#EXT-X-DISCONTINUITY\n"; if (i === n || !k) t += '#EXT-X-MAP:URI="/flux/init.mp4"\n'; t += `#EXTINF:${durees[k]},\n/flux/${morceaux[k]}\n`; }
    return t;
  };
  const cats = (n, nom) => Array.from({ length: n }, (_, i) => ({ category_id: String(i + 1), category_name: `${nom} ${i + 1}`, parent_id: 0 }));
  const chaines = Array.from({ length: 3000 }, (_, i) => ({ num: i + 1, name: i === 1 ? "Télé <b>Québec</b> & cie" : `FR: Chaîne ${i + 1}`, stream_type: "live", stream_id: 5000 + i, stream_icon: i % 3 ? "" : "/absent.png", category_id: String((i % 20) + 1), tv_archive: i % 4 ? 0 : 1, tv_archive_duration: i % 4 ? "0" : "3" }));
  function horaire(id) {
    const debut = Math.floor(heure() / 3600000) * 3600 - 72 * 3600;
    if (id % 7 === 0) return { epg_listings: [] };
    return { epg_listings: Array.from({ length: 120 }, (_, i) => { const d = debut + i * 3600; return { id: i, title: b64(`Émission ${i} du ${id}`), description: b64("Résumé à l’essai, avec des accents."), start: new Date((d - 18000) * 1000).toISOString().slice(0, 19).replace("T", " "), end: new Date((d - 14400) * 1000).toISOString().slice(0, 19).replace("T", " "), ...(id % 2 ? { start_timestamp: String(d), stop_timestamp: String(d + 3600) } : {}) }; }) };
  }
  const serveur = createServer((req, res) => {
    const u = new URL(req.url, "http://x"), p = decodeURIComponent(u.pathname), q = u.searchParams;
    journal.push(req.url);
    const dire = (corps, type = "application/json", statut = 200) => { res.writeHead(statut, { "content-type": type, "access-control-allow-origin": "*" }); res.end(corps); };
    const json = (o) => dire(JSON.stringify(o));
    if (p === "/player_api.php") {
      if (q.get("username") === "expire") return json({ user_info: { auth: 1, status: "Expired", exp_date: "1600000000" }, server_info: {} });
      if (q.get("username") !== "essai" || q.get("password") !== "1234") return json({ user_info: { auth: 0 } });
      const t = Math.floor(heure() / 1000);
      switch (q.get("action")) {
        case null: return json({ user_info: { username: "essai", auth: 1, status: "Active", exp_date: String(t + 90 * 86400), is_trial: "0", active_cons: "0", max_connections: "1", allowed_output_formats: ["m3u8", "ts"] }, server_info: { timezone: "America/Toronto", timestamp_now: t, time_now: new Date((t - 18000) * 1000).toISOString().slice(0, 19).replace("T", " ") } });
        case "get_live_categories": return json(cats(20, "Groupe"));
        case "get_vod_categories": return json(cats(8, "Films"));
        case "get_series_categories": return json(cats(4, "Séries"));
        case "get_live_streams": return json(chaines);
        case "get_vod_streams": return json(Object.fromEntries(Array.from({ length: q.get("category_id") ? 90 : 720 }, (_, i) => [i, { stream_id: i + 1, name: `Film ${i + 1}`, stream_icon: null, rating: "7.2", category_id: q.get("category_id") || String(i % 8 + 1), container_extension: "webm", added: String(1700000000 + (i * 37 % 90) * 86400), year: i % 5 ? String(2000 + i * 7 % 25) : null }])));
        case "get_series": return json(Array.from({ length: 30 }, (_, i) => ({ series_id: i + 1, name: `Série ${i + 1}`, cover: "", rating: "", category_id: "1", releaseDate: i % 4 ? `20${10 + i % 15}-0${1 + i % 9}-15` : "", last_modified: String(1700000000 + (i * 11 % 30) * 86400 + (ajouts[i + 1] || 0)) })));
        case "get_vod_info": return json({ info: { plot: "Une histoire d’essai.", releasedate: "2024-05-01", duration_secs: 5400, rating: 7.2, genre: "Drame", cast: "Une actrice, Un acteur", backdrop_path: [] }, movie_data: { stream_id: Number(q.get("vod_id")), container_extension: "webm" } });
        case "get_series_info": { const sid = q.get("series_id"), ep = (s, n, plus) => ({ id: `${sid}90${s}${n}`, season: s, episode_num: n, title: `S${s} E${n}`, container_extension: "webm", info: [], ...plus }); return json({ info: { plot: "Une série d’essai.", releaseDate: "2020-01-01" }, episodes: { 2: Array.from({ length: 1 + (ajouts[sid] || 0) }, (_, i) => ep(2, i + 1)), 1: [2, 1].map((n) => ep(1, n, { title: `Épisode ${n}`, info: { duration_secs: 1500 } })) } }); }
        case "get_simple_data_table": return json(horaire(Number(q.get("stream_id"))));
        case "get_short_epg": return json({ epg_listings: [] });
        default: return json([]);
      }
    }
    if (/^\/(live|timeshift)\/essai\/1234\/.*\.(m3u8|ts)$/.test(p)) {
      if (enTs && p.endsWith(".ts")) {
        // Le vrai flux continu d'un fournisseur : MPEG-TS, H.264 et AAC, sans fin
        const f = spawn("ffmpeg", ["-v", "error", "-re", "-stream_loop", "-1", "-i", process.env.KT_VIDEO || join(racine, "src/demo.mp4"), "-f", "lavfi", "-i", "sine=440", "-c:v", "copy", "-c:a", "aac", "-f", "mpegts", "-"], { stdio: ["ignore", "pipe", "ignore"] });
        res.writeHead(200, { "content-type": "video/mp2t" });
        f.stdout.pipe(res);
        return res.on("close", () => { journal.push("FERMÉ " + req.url); f.kill(); });
      }
      if (panne.flux-- > 0 || p.endsWith(".ts")) return dire("", "text/plain", 404);
      return dire(direct(), TYPES.m3u8);
    }
    let f = null;
    if (/^\/(movie|series)\/essai\/1234\//.test(p)) f = join(racine, "src/demo.webm");
    else if (p.startsWith("/flux/")) f = join(flux, normalize(p.slice(6)));
    else if (p.startsWith("/appli/")) f = join(racine, "dist/web", normalize(p.slice(7)) === "." ? "index.html" : normalize(p.slice(7)) || "index.html");
    if (!f || f.includes("..") || !existsSync(f) || !statSync(f).isFile()) return dire("", "text/plain", 404);
    const corps = readFileSync(f), m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ""), type = TYPES[f.split(".").pop()] || "application/octet-stream";
    if (!m) { res.writeHead(200, { "content-type": type, "content-length": corps.length, "accept-ranges": "bytes", "access-control-allow-origin": "*" }); return res.end(corps); }
    const a = Number(m[1]), z = m[2] ? Number(m[2]) : corps.length - 1;
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${a}-${z}/${corps.length}`, "content-length": z - a + 1, "accept-ranges": "bytes", "access-control-allow-origin": "*" });
    res.end(corps.subarray(a, z + 1));
  });
  return new Promise((ok) => serveur.listen(port, () => ok({ port: serveur.address().port, journal, panne, ajouts, fermer: () => serveur.close() })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await demarrerFauxServeur(8099, { enTs: process.argv.includes("--ts") });
  if (process.argv.includes("--journal")) setInterval(() => { for (const l of s.journal.splice(0)) console.log(new Date().toISOString().slice(11, 19), l); }, 500);
  console.log(`Appli : http://localhost:${s.port}/appli/\nServeur d’essai : http://localhost:${s.port}  utilisateur : essai  mot de passe : 1234`);
}
