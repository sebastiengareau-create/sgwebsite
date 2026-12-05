"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter, usePathname } from "next/navigation";
import MenuNavigation, { CarteUtilisateur, lienActif } from "./MenuNavigation";
import CarteEntreprise from "./CarteEntreprise";
import { Icone } from "./StyleSection";

// Menu de cellulaire : même contenu que le menu de gauche (MenuNavigation),
// dans un panneau qui glisse depuis la gauche. Échap ou un toucher à côté
// le ferme. Rendu dans <body> : la bande du haut est floutée
// (backdrop-filter), ce qui ferait d'elle le cadre d'un panneau fixe.
export default function MenuHamburger({ liens, version, nomEntreprise, nom, role, date, moment }) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const nbBadges = liens.reduce((s, l) => s + (l.badge || 0), 0);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e) => { if (e.key === "Escape") setOuvert(false); };
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [ouvert]);

  async function seDeconnecter() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login?sortie=1"); // déconnexion voulue : la clé d'accès ne se relance pas toute seule
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setOuvert(true)}
        aria-label="Menu"
        className="bouton-hamburger"
      >
        <span style={{ width: 18, height: 2, background: "#fff", borderRadius: 2 }} />
        <span style={{ width: 18, height: 2, background: "#fff", borderRadius: 2 }} />
        <span style={{ width: 12, height: 2, background: "#fff", opacity: 0.75, borderRadius: 2, alignSelf: "flex-start", marginLeft: 12 }} />
        {nbBadges > 0 && <span style={{ position: "absolute", top: -3, right: -3, width: 10, height: 10, borderRadius: "50%", background: "var(--danger)", border: "2px solid var(--bg)" }} />}
      </button>

      {ouvert && createPortal(
        <div className="menu-fond" onClick={() => setOuvert(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 50, backdropFilter: "blur(2px)" }}>
          <nav
            className="menu-tiroir"
            aria-label="Menu principal"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "absolute", top: 0, left: 0, bottom: 0, width: "82%", maxWidth: 310,
              background: "var(--surface)", borderRight: "1px solid var(--border)",
              padding: "16px 12px", display: "flex", flexDirection: "column",
              boxShadow: "8px 0 24px rgba(0,0,0,0.25)",
            }}
          >
            <div style={{ position: "relative" }}>
              <CarteEntreprise nomEntreprise={nomEntreprise || "Menu"} date={date} moment={moment} />
              <button
                onClick={() => setOuvert(false)}
                aria-label="Fermer le menu"
                style={{ position: "absolute", top: 8, right: 8, width: 30, height: 30, borderRadius: 999, border: "1px solid rgba(255,255,255,0.35)", background: "rgba(0,0,0,0.25)", color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, backdropFilter: "blur(4px)" }}
              >
                ✕
              </button>
            </div>
            <div style={{ flex: 1, overflowY: "auto" }}>
              <MenuNavigation liens={liens} actif={lienActif(liens, pathname)} onNaviguer={() => setOuvert(false)} />
            </div>
            <CarteUtilisateur nom={nom} role={role} onDeconnexion={seDeconnecter} version={version} onNaviguer={() => setOuvert(false)} />
          </nav>
        </div>,
        document.body,
      )}
    </>
  );
}
