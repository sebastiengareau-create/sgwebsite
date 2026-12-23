import { NextResponse } from "next/server";
import { obtenirSession } from "@/lib/auth";
import { ipDeLaRequete } from "@/lib/protectionConnexion";
import { noterErreurNavigateur } from "@/lib/plantages";
import { aIgnorer, estPagePublique, pageDuChemin } from "@/lib/plantagesCalculs";

const MAX_PAR_HEURE = 20;
const envois = new Map(); // adresse IP → heures des derniers envois (en mémoire)

function trop(ip) {
  const depuis = Date.now() - 3600000;
  const recents = (envois.get(ip) || []).filter((t) => t > depuis);
  if (recents.length >= MAX_PAR_HEURE) return true;
  if (envois.size > 1000) envois.clear();
  envois.set(ip, [...recents, Date.now()]);
  return false;
}

// Page plantée dans le navigateur (app/error.js). Sans connexion (portails),
// n'importe qui pourrait écrire ici : seule la sorte de page est notée, rien
// de ce qui est envoyé.
export async function POST(req) {
  const fini = new NextResponse(null, { status: 204 });
  if (trop(ipDeLaRequete(req))) return fini;
  const b = await req.json().catch(() => null);
  if (!b || typeof b.chemin !== "string") return fini;
  const session = await obtenirSession();
  if (session) {
    if (!aIgnorer({ name: b.type, message: String(b.message || "") })) await noterErreurNavigateur({ page: pageDuChemin(b.chemin), type: b.type, message: String(b.message || "").slice(0, 2000) });
  } else if (estPagePublique(b.chemin)) {
    await noterErreurNavigateur({ page: `/${b.chemin.split("/")[1]}/…`, type: "Erreur", message: "" });
  }
  return fini;
}
