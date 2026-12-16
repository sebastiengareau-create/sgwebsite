import { notFound, redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lireParametres } from "@/lib/parametres";
import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { inspectionActive } from "@/lib/inspections";
import { ETATS_POINT, parSection, resume, pointsRecommandes, totauxRecommandes, avecUnite } from "@/lib/grillesInspection";
import { libelleVehicule, lignesIdentifiantsVehicule } from "@/lib/vehicules";
import { nomClientBon } from "@/lib/nomClient";
import { lignesAdresse } from "@/lib/adresse";
import { image } from "@/lib/client";
import { argent } from "@/lib/format";
import BoutonImprimer from "../../../imprimer/BoutonImprimer";
import BoutonFermerPage from "@/app/components/BoutonFermerPage";

// Rapport d'inspection à imprimer (bouton « 🖨 Imprimer le rapport » du
// panneau Rapport au client) : même mise en page que le bon imprimé —
// en-tête de l'entreprise, client et véhicule, résumé, travaux recommandés
// avec leur prix et la réponse du client, puis chaque point par section avec
// son état, sa mesure, le constat et ses photos ; signature et mention.

// Couleurs fixes sur papier blanc (les variables du thème suivent le mode
// sombre de l'écran)
const COULEURS = { OK: "#1e8a4c", SURVEILLER: "#c27a00", URGENT: "#c62828", NA: "#888" };
const DATE = { timeZone: "America/Toronto", day: "numeric", month: "long", year: "numeric" };
const DATE_HEURE = { ...DATE, hour: "2-digit", minute: "2-digit" };

export default async function ImprimerInspection(props) {
  const { id: bonId, inspectionId } = await props.params;
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await inspectionActive())) redirect(`/bons/${bonId}`);

  const [inspection, dict, infosEntreprise] = await Promise.all([
    prisma.inspection.findFirst({
      where: { id: inspectionId, bonId },
      include: {
        points: { orderBy: { ordre: "asc" }, include: { photos: { select: { id: true }, orderBy: { ajouteeLe: "asc" } } } },
        bon: { select: { id: true, numero: true, kilometrage: true, clientNomAffiche: true, client: true, vehicule: true } },
      },
    }),
    lireParametres(["tps_taux", "tvq_taux"]),
    obtenirInfosEntreprise(),
  ]);
  if (!inspection) notFound();

  const { bon, points } = inspection;
  const { nomEntreprise } = infosEntreprise;
  const r = resume(points);
  const recommandes = pointsRecommandes(points);
  const repondu = !!inspection.reponseClient;
  const retenus = repondu ? recommandes.filter((p) => p.approbation === "APPROUVE") : recommandes;
  const totaux = totauxRecommandes(retenus, { tpsTaux: Number(dict.tps_taux || 5), tvqTaux: Number(dict.tvq_taux || 9.975) });
  const date = inspection.termineeLe || inspection.creeLe;
  const km = inspection.kilometrage ?? bon.kilometrage;

  return (
    <div>
      <style>{`
        @media print {
          .cacher-impression { display: none !important; }
          body { background: white !important; }
          @page { margin: 12mm; }
        }
        body { background: #f2f0ea; margin: 0; }
      `}</style>

      <div className="cacher-impression" style={{ padding: 16, textAlign: "center" }}>
        <BoutonFermerPage retour={`/bons/${bonId}/inspection/${inspectionId}`} />
        <BoutonImprimer />
      </div>

      <div style={{ maxWidth: 720, margin: "0 auto 40px", background: "white", color: "#17150f", padding: "36px 40px", fontFamily: "Arial, sans-serif" }}>
        {/* En-tête */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #17150f", paddingBottom: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image("logo.png")} alt={nomEntreprise} style={{ width: 50, height: 50, objectFit: "contain" }} />
            <div>
              <h1 style={{ fontSize: 22, margin: 0 }}>{nomEntreprise}</h1>
              <p style={{ fontSize: 11.5, color: "#666", margin: "3px 0 0", lineHeight: 1.4 }}>
                {lignesEnteteEntreprise(infosEntreprise).map((ligne) => <span key={ligne} style={{ display: "block" }}>{ligne}</span>)}
              </p>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>RAPPORT D&apos;INSPECTION</div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{inspection.titre}</div>
            <div style={{ fontSize: 12, color: "#666" }}>Bon #{bon.numero}</div>
            <div style={{ fontSize: 12, color: "#666" }}>{new Date(date).toLocaleDateString("fr-CA", DATE)}</div>
            {inspection.statut !== "TERMINEE" && <div style={{ fontSize: 12, fontWeight: 700, color: COULEURS.SURVEILLER, marginTop: 4 }}>En cours — rapport partiel</div>}
          </div>
        </div>

        {/* Client et véhicule */}
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginBottom: 20 }}>
          <div style={{ flex: "1 1 220px" }}>
            <div style={petitTitre}>Client</div>
            <div style={{ fontWeight: 600 }}>{nomClientBon(bon)}</div>
            {bon.client?.telephone && <div style={{ fontSize: 13 }}>{bon.client.telephone}</div>}
            {bon.client && lignesAdresse(bon.client).map((ligne) => <div key={ligne} style={{ fontSize: 13 }}>{ligne}</div>)}
          </div>
          {bon.vehicule && (
            <div style={{ flex: "1 1 220px" }}>
              <div style={petitTitre}>Véhicule</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{libelleVehicule(bon.vehicule) || "—"}</div>
              {lignesIdentifiantsVehicule({ ...bon.vehicule, kilometrage: km }).map((ligne) => (
                <div key={ligne} style={{ fontSize: 12, fontFamily: "monospace" }}>{ligne}</div>
              ))}
            </div>
          )}
        </div>

        {/* Résumé */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          {["URGENT", "SURVEILLER", "OK", "NA"].map((cle) => (
            <div key={cle} style={{ flex: "1 1 120px", border: `1px solid ${COULEURS[cle]}`, borderLeft: `5px solid ${COULEURS[cle]}`, borderRadius: 6, padding: "6px 10px" }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{r[cle]}</div>
              <div style={{ fontSize: 11.5, color: "#555" }}>{ETATS_POINT[cle].libelleClient}</div>
            </div>
          ))}
        </div>
        {(inspection.technicienNom || inspection.noteGenerale) && (
          <div style={{ fontSize: 13, marginBottom: 18 }}>
            {inspection.technicienNom && <div><span style={{ color: "#666" }}>Technicien :</span> {inspection.technicienNom}</div>}
            {inspection.noteGenerale && <div style={{ marginTop: 6, padding: "8px 10px", background: "#f6f5f1", borderRadius: 6, whiteSpace: "pre-wrap" }}>{inspection.noteGenerale}</div>}
          </div>
        )}

        {/* Travaux recommandés */}
        {recommandes.length > 0 && (
          <div style={{ marginBottom: 22, pageBreakInside: "avoid" }}>
            <div style={sectionTitre}>Travaux recommandés</div>
            {recommandes.map((p) => (
              <div key={p.id} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "5px 0", borderBottom: "1px solid #eee", fontSize: 13 }}>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: COULEURS[p.etat], flexShrink: 0, alignSelf: "center" }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{p.recommandation}</div>
                  <div style={{ fontSize: 11.5, color: "#666" }}>
                    {ETATS_POINT[p.etat].libelleClient} · {p.libelle}
                    {repondu && p.approbation === "APPROUVE" ? " · ✓ approuvé" : ""}
                    {repondu && p.approbation !== "APPROUVE" ? " · non retenu" : ""}
                  </div>
                </div>
                <div style={{ fontWeight: 600, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{p.prixEstime != null ? argent(p.prixEstime) : "Prix à confirmer"}</div>
              </div>
            ))}
            {retenus.length > 0 && (
              <div style={{ marginTop: 8, marginLeft: "auto", maxWidth: 300, fontSize: 13 }}>
                <LigneMontant libelle={repondu ? "Travaux approuvés (avant taxes)" : "Sous-total (avant taxes)"} montant={totaux.sousTotal} />
                <LigneMontant libelle="TPS" montant={totaux.tps} />
                <LigneMontant libelle="TVQ" montant={totaux.tvq} />
                <LigneMontant libelle="Total estimé" montant={totaux.total} gras />
              </div>
            )}
          </div>
        )}

        {/* Détail par section */}
        <div style={sectionTitre}>Détail de l&apos;inspection</div>
        {parSection(points).map((s) => (
          <div key={s.titre} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, background: "#f6f5f1", padding: "4px 8px", borderRadius: 4, marginBottom: 2 }}>{s.titre}</div>
            {s.points.map((p) => (
              <div key={p.id} style={{ padding: "5px 8px", borderBottom: "1px solid #eee", pageBreakInside: "avoid", fontSize: 12.5 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                  <div style={{ flex: 1 }}>{p.libelle}</div>
                  {p.mesure && <div style={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>{avecUnite(p.mesure, p.unite)}</div>}
                  <div style={{ width: 110, textAlign: "right", fontWeight: 700, color: p.etat ? COULEURS[p.etat] : "#999" }}>
                    {p.etat ? ETATS_POINT[p.etat].libelleClient : "Non vérifié"}
                  </div>
                </div>
                {p.constat && <div style={{ fontSize: 11.5, color: "#555", marginTop: 2 }}>{p.constat}</div>}
                {p.photos.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
                    {p.photos.map((ph) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={ph.id} src={`/api/inspections/${inspection.id}/photos/${ph.id}`} alt={p.libelle} style={{ width: 140, height: 105, objectFit: "cover", borderRadius: 4, border: "1px solid #ddd" }} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}

        {/* Réponse du client */}
        {repondu && (
          <div style={{ marginTop: 20, paddingTop: 12, borderTop: "1px solid #ccc", fontSize: 13, pageBreakInside: "avoid" }}>
            <div style={{ fontWeight: 700 }}>
              {inspection.reponseClient === "APPROUVEE"
                ? `Travaux approuvés par ${inspection.signataireNom || "le client"}`
                : "Le client a répondu « pas maintenant »"}
              {inspection.reponseLe ? ` — ${new Date(inspection.reponseLe).toLocaleString("fr-CA", DATE_HEURE)}` : ""}
            </div>
            {inspection.noteClient && <div style={{ marginTop: 4 }}>Message du client : « {inspection.noteClient} »</div>}
            {inspection.signatureClient && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={inspection.signatureClient} alt="Signature du client" style={{ display: "block", marginTop: 8, width: 240, height: "auto", borderBottom: "1px solid #17150f" }} />
            )}
          </div>
        )}

        {inspection.mention && (
          <p style={{ marginTop: 20, fontSize: 10.5, color: "#666", whiteSpace: "pre-wrap", lineHeight: 1.4 }}>{inspection.mention}</p>
        )}
      </div>
    </div>
  );
}

function LigneMontant({ libelle, montant, gras }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 0", fontWeight: gras ? 700 : 400, borderTop: gras ? "1px solid #17150f" : "none", marginTop: gras ? 3 : 0 }}>
      <span>{libelle}</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{argent(montant)}</span>
    </div>
  );
}

const petitTitre = { fontSize: 11, textTransform: "uppercase", color: "#888", marginBottom: 4 };
const sectionTitre = { fontSize: 12, textTransform: "uppercase", color: "#888", fontWeight: 700, marginBottom: 8, letterSpacing: "0.04em" };
