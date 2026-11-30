import { notFound, redirect } from "next/navigation";
import { nomClientBon } from "@/lib/nomClient";
import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import BoutonImprimer from "../imprimer/BoutonImprimer";
import { libelleVehicule, lignesIdentifiantsVehicule } from "@/lib/vehicules";
import { lignesAdresse } from "@/lib/adresse";
import BoutonFermerPage from "@/app/components/BoutonFermerPage";
import { CLIENT } from "@/lib/client";
import ConditionsGenerales from "@/app/components/ConditionsGenerales";
import { ORDRE_TACHES } from "@/lib/ordreTaches";

export default async function BonDeCommande(props) {
  const params = await props.params;
  const session = await obtenirSession();
  const { nomEntreprise, conditionsGenerales } = await obtenirInfosEntreprise();
  if (!session) redirect("/login");

  const bon = await prisma.bonTravail.findUnique({
    where: { id: params.id },
    include: { client: true, vehicule: true, problemes: { orderBy: ORDRE_TACHES } },
  });
  if (!bon) notFound();

  return (
    <div>
      <style>{`
        @media print {
          .cacher-impression { display: none !important; }
          body { background: white !important; }
        }
        body { background: #f2f0ea; margin: 0; }
      `}</style>

      <div className="cacher-impression" style={{ padding: 16, textAlign: "center" }}>
        <BoutonFermerPage retour={`/bons/${params.id}`} />
        <BoutonImprimer />
      </div>

      <div style={{ maxWidth: 720, margin: "0 auto 40px", background: "white", color: "#17150f", padding: "36px 40px", fontFamily: "Arial, sans-serif" }}>
        <div style={{ borderBottom: "2px solid #17150f", paddingBottom: 16, marginBottom: 20 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>BON DE TRAVAIL</h1>
          <p style={{ fontSize: 12, color: "#666", margin: "4px 0 0" }}>Document interne — {nomEntreprise}</p>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 11, textTransform: "uppercase", color: "#888", marginBottom: 4 }}>Client</div>
            <div style={{ fontWeight: 600 }}>{nomClientBon(bon)}</div>
            {bon.client.telephone && <div style={{ fontSize: 13 }}>{bon.client.telephone}</div>}
            {lignesAdresse(bon.client).map((ligne) => <div key={ligne} style={{ fontSize: 13 }}>{ligne}</div>)}
            {bon.client.garantieProlongee && (
              <div style={{ fontSize: 12, marginTop: 6, padding: "4px 8px", background: "#f2f0ea", borderRadius: 4, display: "inline-block" }}>
                🛡️ Garantie prolongée — #{bon.client.garantieProlongee}
              </div>
            )}
            {bon.vehicule && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, textTransform: "uppercase", color: "#888", marginBottom: 2 }}>Véhicule</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{libelleVehicule(bon.vehicule) || "—"}</div>
                {/* Kilométrage du bon (à l'arrivée), pas celui du véhicule aujourd'hui */}
                {lignesIdentifiantsVehicule({ ...bon.vehicule, kilometrage: bon.kilometrage }).map((ligne) => (
                  <div key={ligne} style={{ fontSize: 12, fontFamily: "monospace" }}>{ligne}</div>
                ))}
              </div>
            )}
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 15, fontWeight: 700, fontFamily: "monospace" }}>#{bon.numero}</div>
            <div style={{ fontSize: 12, color: "#666" }}>{new Date(bon.creeLe).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })}</div>
          </div>
        </div>

        <div style={{ fontSize: 11, textTransform: "uppercase", color: "#888", marginBottom: 8 }}>Tâches à effectuer</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {bon.problemes.map((pr, idx) => (
            <div key={pr.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", paddingBottom: 10, borderBottom: "1px solid #eee" }}>
              <div style={{ width: 18, height: 18, border: "2px solid #17150f", borderRadius: 4, flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontSize: 14 }}><strong>{idx + 1}.</strong> {pr.description}</div>
              </div>
            </div>
          ))}
        </div>

        <ConditionsGenerales texte={conditionsGenerales} />

        {/* Profil signatureFacture : une ligne pour signer, comme sur la facture */}
        {CLIENT.signatureFacture && (
          <div style={{ marginTop: 50, display: "flex", alignItems: "flex-end", gap: 10, fontSize: 13, pageBreakInside: "avoid" }}>
            <span style={{ fontWeight: 600 }}>Signature :</span>
            <span style={{ flex: 1, maxWidth: 360, borderBottom: "1px solid #17150f", height: 28 }} />
          </div>
        )}

        <p style={{ fontSize: 10, color: "#999", marginTop: 40, textAlign: "center" }}>
          Document à usage interne — ne pas remettre au client
        </p>
      </div>
    </div>
  );
}
