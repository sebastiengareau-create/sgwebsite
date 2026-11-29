import { NextResponse } from "next/server";
import { obtenirSession } from "@/lib/auth";
import { lireCle } from "@/lib/googlePlaces";
import { nivDepuisTexte } from "@/lib/vehicules";

// Lit le NIV sur la photo de la plaquette du pare-brise avec Google Cloud
// Vision (détection de texte), avec la clé de Google — adresses
// (Administrateur ; l'API « Cloud Vision API » doit y être activée).
//
//   POST /api/vehicules/niv/photo   { image: "<JPEG en base64>" }
//   → { niv, controle, source: "google" }  NIV trouvé (controle : chiffre de contrôle concordant)
//   → { niv: null, texte, source: "google" } texte lu, mais pas de NIV
//   → { releve: true, raison }              pas de clé ou Google en erreur :
//                                           le navigateur lit la photo lui-même
const TAILLE_MAX = 6 * 1024 * 1024; // base64, environ 4,5 Mo d'image

export async function POST(request) {
  if (!(await obtenirSession())) {
    return NextResponse.json({ erreur: "Non autorisé." }, { status: 401 });
  }
  const { image } = await request.json().catch(() => ({}));
  if (typeof image !== "string" || !image || image.length > TAILLE_MAX) {
    return NextResponse.json({ erreur: "Photo absente ou trop lourde." }, { status: 400 });
  }

  const cle = await lireCle().catch(() => "");
  if (!cle) return NextResponse.json({ releve: true, raison: "sans-cle" });

  let res;
  try {
    res = await fetch("https://vision.googleapis.com/v1/images:annotate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": cle },
      body: JSON.stringify({
        requests: [{
          image: { content: image.replace(/^data:image\/\w+;base64,/, "") },
          features: [{ type: "TEXT_DETECTION" }],
          imageContext: { languageHints: ["en"] },
        }],
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return NextResponse.json({ releve: true, raison: "reseau" });
  }
  const d = await res.json().catch(() => ({}));
  const reponse = d.responses?.[0];
  if (!res.ok || reponse?.error) {
    // Le plus souvent : API Cloud Vision pas activée sur la clé (403).
    console.warn("[niv/photo] Google Cloud Vision :", res.status, (d.error || reponse?.error)?.message);
    return NextResponse.json({ releve: true, raison: "google" });
  }

  const texte = reponse?.fullTextAnnotation?.text || reponse?.textAnnotations?.[0]?.description || "";
  const trouve = nivDepuisTexte(texte);
  if (!trouve) return NextResponse.json({ niv: null, texte: texte.slice(0, 300), source: "google" });
  return NextResponse.json({ ...trouve, source: "google" });
}
