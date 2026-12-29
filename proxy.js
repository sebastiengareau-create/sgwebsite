import { NextResponse } from "next/server";
import { verifierJeton, COOKIE_NAME } from "./lib/auth";

// Vérifie seulement que la personne est bien connectée — la décision de QUI
// a accès à quelle section se fait maintenant dans chaque page elle-même
// (via aAccesSection, configurable dans Administrateur → Rôles et accès).
// Le middleware ne peut pas interroger la base de données facilement, donc
// il ne fait plus ce choix — il ne fait que garder les visiteurs non
// connectés en dehors de tout, ce que chaque page vérifie de toute façon en
// double, par sécurité.
const SECTIONS_PROTEGEES = ["/gerant", "/secretaire", "/mecanicien", "/bons", "/mes-taches", "/notifications", "/elevage", "/copropriete", "/immobilier", "/pneus", "/textos", "/abonnements", "/mon-compte"];

// Fiche d'un bon restée ouverte après la fin de la connexion (12 heures,
// lib/sessionConnexion.js) : le dire, plutôt que « Accès refusé. », qui fait
// croire à un problème de rôle. La page garde ce qui y est écrit.
const API_BONS = "/api/bons";
const MESSAGE_CONNEXION_EXPIREE = "Ta connexion est terminée. Reconnecte-toi dans un autre onglet, puis réessaie ici : ce que tu as écrit est gardé.";

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith(API_BONS)) {
    if (await verifierJeton(request.cookies.get(COOKIE_NAME)?.value)) return NextResponse.next();
    return NextResponse.json({ erreur: MESSAGE_CONNEXION_EXPIREE }, { status: 401 });
  }
  const protegee = SECTIONS_PROTEGEES.some((prefixe) => pathname.startsWith(prefixe));
  if (!protegee) return NextResponse.next();

  const jeton = request.cookies.get(COOKIE_NAME)?.value;
  const session = await verifierJeton(jeton);

  if (!session) {
    // Journal (Railway) : pourquoi on est renvoyé à la connexion
    console.log(`[connexion] ${pathname} → /login : ${jeton ? "témoin de session refusé" : "aucun témoin de session"} · ${(request.headers.get("user-agent") || "").slice(0, 160)}`);
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/bons/:path*", "/gerant/:path*", "/secretaire/:path*", "/mecanicien/:path*", "/bons/:path*", "/mes-taches/:path*", "/notifications/:path*", "/elevage/:path*", "/copropriete/:path*", "/immobilier/:path*", "/pneus/:path*", "/textos/:path*", "/abonnements/:path*", "/mon-compte/:path*"],
};
