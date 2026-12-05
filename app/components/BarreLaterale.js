"use client";

import { usePathname, useRouter } from "next/navigation";
import MenuNavigation, { CarteUtilisateur, lienActif } from "./MenuNavigation";
import CarteEntreprise from "./CarteEntreprise";

// Menu permanent à gauche sur ordinateur (masqué sous 1100 px par le CSS —
// voir .barre-laterale dans globals.css). Mêmes liens, mêmes groupes que le
// menu hamburger (MenuNavigation).
export default function BarreLaterale({ liens, nomEntreprise, version, nom, role, date, moment }) {
  const pathname = usePathname();
  const router = useRouter();

  async function seDeconnecter() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login?sortie=1"); // déconnexion voulue : la clé d'accès ne se relance pas toute seule
    router.refresh();
  }

  return (
    <nav className="barre-laterale" aria-label="Menu principal">
      <CarteEntreprise nomEntreprise={nomEntreprise} date={date} moment={moment} />
      <div style={{ flex: 1, overflowY: "auto", margin: "0 -4px", padding: "0 4px" }}>
        <MenuNavigation liens={liens} actif={lienActif(liens, pathname)} />
      </div>
      <CarteUtilisateur nom={nom} role={role} onDeconnexion={seDeconnecter} version={version} />
    </nav>
  );
}
