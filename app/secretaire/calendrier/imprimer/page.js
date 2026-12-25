import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { estJour, jourLong, libelleDuree, libelleHeure, motifCourt, remarqueMotif, situer } from "@/lib/calendrierVisuel";
import { nomVehicule } from "@/lib/clientsVisuel";
import { obtenirInfosEntreprise } from "@/lib/config";
import { rendezVousDuJour } from "@/lib/tableauCalendrier";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import BoutonFermerPage from "@/app/components/BoutonFermerPage";
import BoutonImprimer from "@/app/bons/[id]/imprimer/BoutonImprimer";

// La journée sur papier, pour l'atelier : ?date=<jour>, sinon aujourd'hui
export default async function ImprimerJournee(props) {
  const { date } = (await props.searchParams) || {};
  if (!(await aAccesSection(await obtenirSession(), "calendrier"))) redirect("/mecanicien");
  const jour = estJour(date) ? date : dateAujourdhuiQuebec();
  const [{ rdvs, noms }, { nomEntreprise }] = await Promise.all([rendezVousDuJour(jour), obtenirInfosEntreprise()]);
  const liste = rdvs.map(situer).filter((r) => !r.annule);
  const titre = { textAlign: "left", padding: "6px 8px 6px 0", fontSize: 11, color: "#666", borderBottom: "1px solid #17150f" }, cellule = { padding: "9px 8px 9px 0", verticalAlign: "top", borderBottom: "1px solid #ddd" };

  return (
    <div>
      <style>{`
        @media print { .cacher-impression { display: none !important; } body { background: white !important; } tr { break-inside: avoid; } }
        body { background: #f2f0ea; margin: 0; }
      `}</style>
      <div className="cacher-impression" style={{ padding: 16, textAlign: "center" }}>
        <BoutonFermerPage retour="/secretaire/calendrier" />
        <BoutonImprimer />
      </div>
      <div style={{ maxWidth: 760, margin: "0 auto 40px", background: "white", color: "#17150f", padding: "36px 40px", fontFamily: "Arial, sans-serif" }}>
        <div style={{ borderBottom: "2px solid #17150f", paddingBottom: 14, marginBottom: 18 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>{jourLong(jour)} {jour.slice(0, 4)}</h1>
          <p style={{ fontSize: 12.5, color: "#666", margin: "4px 0 0" }}>{nomEntreprise}, {liste.length} rendez-vous</p>
        </div>
        {liste.length === 0 ? <p style={{ fontSize: 14 }}>Aucun rendez-vous ce jour-là.</p> : (
          <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
            <thead><tr>{["Heure", "Client", "Véhicule", "Travail demandé", "Avec"].map((t) => <th key={t} style={titre}>{t}</th>)}</tr></thead>
            <tbody>
              {liste.map((r) => {
                const travail = motifCourt(r.motif), remarque = remarqueMotif(r.motif), taches = r.taches.filter((t) => t !== travail);
                return (
                  <tr key={r.id}>
                    <td style={{ ...cellule, whiteSpace: "nowrap" }}><b>{libelleHeure(r.debut)}</b><br />{libelleDuree(r.duree / 60)}</td>
                    <td style={cellule}><b>{r.nom}</b><br />{r.tel}</td>
                    <td style={cellule}>{[r.vehicule?.annee, nomVehicule(r.vehicule)].filter(Boolean).join(" ")}<br />{r.vehicule?.plaque}</td>
                    <td style={cellule}><b>{travail}</b>{taches.map((t, i) => <div key={i}>{t}</div>)}{remarque && <div>«&nbsp;{remarque}&nbsp;»</div>}{r.note && <div style={{ color: "#555" }}>{r.note}</div>}</td>
                    <td style={{ ...cellule, whiteSpace: "nowrap" }}>{noms.get(r.employeId) || "À assigner"}{r.bon && <><br /><span style={{ color: "#666" }}>Bon {r.bon.numero}</span></>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
