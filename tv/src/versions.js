// « 0.10.0 » est plus récente que « 0.9.3 »
export function plusRecente(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
// tv.json : une annonce incomplète, mal écrite ou pas plus récente est ignorée
export function lireAnnonce(r, version) {
  if (!r || !/^\d+\.\d+\.\d+$/.test(r.version) || !/^[0-9a-f]{64}$/i.test(r.sha256) || !plusRecente(r.version, version)) return null;
  return { version: r.version, sha256: r.sha256, nouveautes: (Array.isArray(r.nouveautes) ? r.nouveautes : []).map(String).slice(0, 6) };
}
