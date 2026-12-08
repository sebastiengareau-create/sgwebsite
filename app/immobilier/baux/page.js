import EnTete from "../../components/EnTete";
import { comptesDesBaux, soldesDe } from "@/lib/immobilier";
import { donneesBaux } from "@/lib/immobilierRenouvellements";
import { saisonRenouvellements, loyerSuggere, etatFinBail, datesRenouvellement } from "@/lib/immobilierCalculs";
import { exigerAccesImmo, simple } from "../acces";
import BauxClient from "./BauxClient";

// Baux en cours et saison des renouvellements (lib/immobilierRenouvellements.js)
export default async function BauxImmo(props) {
  const session = await exigerAccesImmo();
  const params = await props.searchParams;
  const [{ baux, inscrits, avisDe }, comptes] = await Promise.all([donneesBaux(), comptesDesBaux({ bail: { statut: "ACTIF" } })]);
  const maintenant = new Date();
  const saison = saisonRenouvellements(baux, maintenant);
  // Loyer suggéré (pourcentage de base du TAL) des avis à préparer, et dates
  // du bail suivant de ceux à renouveler
  const lignes = saison.lignes.map((l) => ({
    ...l,
    suggere: ["A_PREPARER", "A_ENVOYER"].includes(l.code) ? loyerSuggere(l.bail, inscrits, maintenant) : null,
    suivant: l.renouvelable ? datesRenouvellement(l.bail) : null,
  }));
  const tous = baux.map((b) => ({ ...b, fin: etatFinBail(b, maintenant) }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BauxClient
        courriel={Boolean(process.env.RESEND_API_KEY)}
        {...simple({ lignes, parEtape: saison.parEtape, tous, avisDe, soldes: soldesDe(comptes), comptes, onglet: params?.onglet === "TOUS" ? "TOUS" : "SAISON" })}
      />
    </div>
  );
}
