import { lignesSoldeBon } from "@/lib/depots";
import { notFound, redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import BoutonImprimer from "./BoutonImprimer";
import { libelleVehicule, lignesIdentifiantsVehicule } from "@/lib/vehicules";
import { image, CLIENT } from "@/lib/client";
import { lignesAdresse } from "@/lib/adresse";
import { LIBELLE_MATERIEL_ATELIER, montantMaterielAtelier } from "@/lib/materielAtelier";
import { montantEscompte, libelleEscompte } from "@/lib/escompte";
import { heuresFacturablesTache, libelleContenuKit } from "@/lib/kits";
import BoutonFermerPage from "@/app/components/BoutonFermerPage";
import { nomClientBon } from "@/lib/nomClient";
import PiedFacture, { LibelleTaxe } from "@/app/components/PiedFacture";
import ConditionsGenerales from "@/app/components/ConditionsGenerales";
import { separerPiecesSoumission, ligneDePieceSoumission, totauxLignesFixes, estLigneMainOeuvreFixe, ligneComptoirVide } from "@/lib/piecesSoumission";
import { nomPieceFacture } from "@/lib/numeroPieceFacture";
import { argent } from "@/lib/format";
import { formaterQte, montantLigne } from "@/lib/quantites";
import { ORDRE_TACHES } from "@/lib/ordreTaches";

function fmtHeures(h) {
  const heures = Math.floor(h);
  const min = Math.round((h - heures) * 60);
  return `${heures}h${String(min).padStart(2, "0")}`;
}

const STATUTS = { EN_ATTENTE: "En attente", EN_COURS: "En cours", TERMINE: "Facturé" };
const STATUTS_FACTURE = { IMPAYEE: "Impayée", PAYEE: "Payée", ANNULEE: "Annulée" };
const COLONNES_TRAVAUX = "1fr 55px 45px 65px 75px"; // description | hrs | qté | prix | total

export default async function ImprimerBon(props) {
  const params = await props.params;
  const session = await obtenirSession();
  const infosEntreprise = await obtenirInfosEntreprise();
  const { nomEntreprise } = infosEntreprise;
  if (!session) redirect("/login");

  const [bon, parametres] = await Promise.all([
    prisma.bonTravail.findUnique({
      where: { id: params.id },
      include: {
        client: true,
        vehicule: true,
        problemes: { orderBy: ORDRE_TACHES, include: { photos: CLIENT.photosTachesImprimees, pieces: { include: { piece: true } }, entreesTemps: true } },
        facture: { include: { paiements: { select: { montant: true, modePaiement: true, depot: { select: { id: true } } } } } },
        depots: { select: { montant: true } },
      },
    }),
    prisma.parametre.findMany(),
  ]);
  if (!bon) notFound();

  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  const { pieces: piecesSoumission, taches: tachesAffichees } = separerPiecesSoumission(bon.problemes);
  // Pièces dans leur section : profil piecesEnHautDuBon, et toujours sur une
  // facture comptoir — au début, et sa ligne « Vente au comptoir » qui les
  // porte n'est pas imprimée ; les services et la main-d'œuvre ajoutés à la
  // main deviennent les points 1, 2…
  const piecesAPart = CLIENT.piecesEnHautDuBon || bon.comptoir;
  const tachesImprimees = bon.comptoir ? tachesAffichees.filter((pr) => !ligneComptoirVide(pr, false)) : tachesAffichees;
  const sectionPieces = piecesAPart && tachesAffichees.some((pr) => pr.pieces.length > 0) ? (
    <div style={{ marginBottom: 14, pageBreakInside: "avoid" }}>
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>Pièces</div>
      {tachesAffichees.flatMap((pr) => pr.pieces).map((l) => <LignePiece key={l.id} l={l} />)}
    </div>
  ) : null;

  // Temps total seulement : le nom des employés qui ont poinçonné n'apparaît
  // pas sur la facture du client
  const heuresPoinconnees = bon.problemes.reduce((s, pr) => s + heuresFacturablesTache(pr), 0);

  // Si une facture officielle existe, on utilise ses montants FIGÉS (le vrai
  // document légal). Sinon, on calcule les montants en direct : le document
  // s'intitule alors « BON DE COMMANDE » (pas « FACTURE »), avec son statut.
  const estFacturee = !!bon.facture;
  const totalPieces = estFacturee
    ? bon.facture.totalPieces
    : totauxLignesFixes(bon.problemes).pieces + bon.problemes.reduce((s, pr) => s + pr.pieces.reduce((s2, l) => s2 + montantLigne(l.qte, l.prix), 0), 0);
  const tauxHoraireClient = estFacturee ? bon.facture.tauxHoraireUtilise : (bon.tauxHoraireOverride ?? Number(dict.taux_horaire_client || 195));
  // Plus la main-d'œuvre à prix fixe (compte 4000, lib/piecesSoumission.js)
  const lignesFixes = totauxLignesFixes(bon.problemes);
  const totalHeures = estFacturee ? bon.facture.heuresFacturees : heuresPoinconnees + lignesFixes.heuresMainOeuvre;
  const totalMainOeuvre = estFacturee ? bon.facture.totalMainOeuvre : heuresPoinconnees * tauxHoraireClient + lignesFixes.mainOeuvre;
  const totalAutresRevenus = estFacturee
    ? (bon.facture.totalAutresRevenus || 0)
    : totauxLignesFixes(bon.problemes).autres;
  const totalMaterielAtelier = estFacturee ? (bon.facture.totalMaterielAtelier || 0) : montantMaterielAtelier(heuresPoinconnees);
  const sousTotalAvantEscompte = estFacturee
    ? bon.facture.totalFacture + (bon.facture.escompteApplique || 0)
    : totalPieces + totalMainOeuvre + totalAutresRevenus + totalMaterielAtelier;
  const escompteApplique = estFacturee
    ? (bon.facture.escompteApplique || 0)
    : montantEscompte(bon, sousTotalAvantEscompte);
  const totalFacture = estFacturee ? bon.facture.totalFacture : sousTotalAvantEscompte - escompteApplique;

  // Bon interne sur un véhicule à vendre : sans taxes
  const tpsTaux = bon.vehiculeVenteId ? 0 : Number(dict.tps_taux || 5);
  const tvqTaux = bon.vehiculeVenteId ? 0 : Number(dict.tvq_taux || 9.975);
  const tpsMontant = estFacturee ? bon.facture.tpsMontant : totalFacture * (tpsTaux / 100);
  const tvqMontant = estFacturee ? bon.facture.tvqMontant : totalFacture * (tvqTaux / 100);
  const totalAvecTaxes = estFacturee ? bon.facture.totalAvecTaxes : totalFacture + tpsMontant + tvqMontant;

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

      <div style={{ maxWidth: 720, margin: "0 auto 40px", background: "white", color: "#17150f", padding: "36px 40px", fontFamily: "Arial, sans-serif", position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #17150f", paddingBottom: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img src={image("logo.png")} alt={nomEntreprise} style={{ width: 50, height: 50, objectFit: "contain" }} />
            <div>
              <h1 style={{ fontSize: 22, margin: 0 }}>{nomEntreprise}</h1>
              <p style={{ fontSize: 11.5, color: "#666", margin: "3px 0 0", lineHeight: 1.4 }}>
                {lignesEnteteEntreprise(infosEntreprise).map((ligne) => <span key={ligne} style={{ display: "block" }}>{ligne}</span>)}
              </p>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{bon.comptoir ? "FACTURE COMPTOIR" : estFacturee ? "FACTURE" : "BON DE COMMANDE"}</div>
            <div style={{ fontSize: 15, fontWeight: 700, fontFamily: "monospace", marginTop: 2 }}>
              #{estFacturee ? bon.facture.numero : bon.numero}
            </div>
            <div style={{ fontSize: 12, color: "#666" }}>
              {new Date(estFacturee ? bon.facture.dateEmission : bon.creeLe).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })}
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>
              {estFacturee ? STATUTS_FACTURE[bon.facture.statut] : STATUTS[bon.statut]}
            </div>
            {estFacturee && bon.vehiculeVenteId && (
              <div style={{ fontSize: 11, color: "#666" }}>Bon interne — ajouté au coûtant du véhicule</div>
            )}
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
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

        <div style={{ display: "grid", gridTemplateColumns: COLONNES_TRAVAUX, alignItems: "end", marginBottom: 8 }}>
          <div style={{ fontSize: 11, textTransform: "uppercase", color: "#888" }}>{bon.comptoir ? "Détail" : "Détail des travaux"}</div>
          <div style={{ fontSize: 9, textTransform: "uppercase", color: "#aaa", textAlign: "right" }}>Hrs</div>
          <div style={{ fontSize: 9, textTransform: "uppercase", color: "#aaa", textAlign: "right" }}>Qté</div>
          <div style={{ fontSize: 9, textTransform: "uppercase", color: "#aaa", textAlign: "right" }}>Prix</div>
          <div style={{ fontSize: 9, textTransform: "uppercase", color: "#aaa", textAlign: "right" }}>Total</div>
        </div>
        {/* Pièces d'une soumission facturée : au début, avant les tâches */}
        {piecesSoumission.length > 0 && (
          <div style={{ marginBottom: 14, pageBreakInside: "avoid" }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>Pièces</div>
            {piecesSoumission.map(ligneDePieceSoumission).map((l) => (
              <LigneTravail key={l.id} description={nomPieceFacture(l.nom, l.numero)} qte={l.qte} prix={l.prix} total={l.total} />
            ))}
          </div>
        )}
        {/* Facture comptoir : ses pièces d'abord, puis les points 1, 2… */}
        {bon.comptoir && sectionPieces}
        {tachesImprimees.map((pr, idx) => {
          const estMainOeuvre = (pr.categorieRevenu || "MAIN_OEUVRE") === "MAIN_OEUVRE";
          const heuresTache = heuresFacturablesTache(pr);
          const montantManuel = !estMainOeuvre ? montantLigne(pr.factureQte ?? 1, pr.facturePrixUnitaire || 0) : 0;
          return (
          <div key={pr.id} style={{ marginBottom: 14, pageBreakInside: "avoid" }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{idx + 1}. {pr.description}</div>
            {pr.notes && (
              <div style={{ fontSize: 12, fontStyle: "italic", color: "#444", whiteSpace: "pre-wrap", margin: "0 0 5px 14px" }}>{pr.notes}</div>
            )}

            {heuresTache > 0.005 && (
              <LigneTravail description="Main-d'œuvre" hrs={fmtHeures(heuresTache)} prix={tauxHoraireClient} total={heuresTache * tauxHoraireClient} />
            )}
            {!estMainOeuvre && montantManuel > 0.005 && (
              estLigneMainOeuvreFixe(pr)
                ? <LigneTravail description={pr.factureDescription || "Main-d'œuvre"} hrs={fmtHeures(pr.factureQte ?? 1)} prix={pr.facturePrixUnitaire || 0} total={montantManuel} />
                : <LigneTravail description={pr.factureDescription || "Service"} qte={pr.factureQte ?? 1} prix={pr.facturePrixUnitaire || 0} total={montantManuel} />
            )}
            {!piecesAPart && pr.pieces.map((l) => <LignePiece key={l.id} l={l} />)}

            {CLIENT.photosTachesImprimees && pr.photos.length > 0 && (
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                {pr.photos.map((p) => (
                  <img key={p.id} src={p.url} alt="" style={{ width: 90, height: 90, objectFit: "cover", border: "1px solid #ddd", borderRadius: 4 }} />
                ))}
              </div>
            )}
          </div>
          );
        })}

        {/* Profil piecesEnHautDuBon : toutes les pièces du bon dans une section à part */}
        {!bon.comptoir && CLIENT.piecesEnHautDuBon && sectionPieces}

        {/* Au bas des travaux : heures facturées × taux (lib/materielAtelier.js) */}
        {totalMaterielAtelier > 0.005 && (
          <div style={{ marginBottom: 14, pageBreakInside: "avoid" }}>
            {/* Même caractère que le titre « Pièces » ; le montant seul, sans les heures ni le taux */}
            <div style={{ display: "grid", gridTemplateColumns: COLONNES_TRAVAUX, alignItems: "baseline" }}>
              <span style={{ gridColumn: "1 / 5", fontSize: 14, fontWeight: 600 }}>{LIBELLE_MATERIEL_ATELIER}</span>
              <span style={{ fontSize: 12, textAlign: "right", fontWeight: 600 }}>{argent(totalMaterielAtelier)}</span>
            </div>
          </div>
        )}

        {/* Facture comptoir : pas de main-d'œuvre, sauf du temps entré quand même */}
        {!(bon.comptoir && totalHeures <= 0.005) && <div style={{ borderTop: "1px solid #ddd", marginTop: 20, paddingTop: 16 }}>
          <div style={{ fontSize: 11, textTransform: "uppercase", color: "#888", marginBottom: 4 }}>Temps de main-d'œuvre (taux : {argent(tauxHoraireClient)}/h)</div>
          {totalHeures > 0.005 ? (
            <div style={{ fontSize: 13 }}>{fmtHeures(totalHeures)}</div>
          ) : (
            <div style={{ fontSize: 13, color: "#888" }}>Aucun temps enregistré</div>
          )}
        </div>}

        <div style={{ marginTop: 16, marginLeft: "auto", width: 320, maxWidth: "100%" }}>
          {!(bon.comptoir && totalMainOeuvre <= 0.005) && <LigneTotal label="Main-d'œuvre" valeur={totalMainOeuvre} />}
          {totalAutresRevenus > 0 && <LigneTotal label="Autres services" valeur={totalAutresRevenus} />}
          <LigneTotal label="Pièces" valeur={totalPieces} />
          {totalMaterielAtelier > 0 && <LigneTotal label={LIBELLE_MATERIEL_ATELIER} valeur={totalMaterielAtelier} />}
          <LigneTotal label="Sous-total" valeur={sousTotalAvantEscompte} gras={escompteApplique === 0} bordureHaut />
          {escompteApplique > 0 && (
            <>
              <LigneTotal label={libelleEscompte(bon)} valeur={-escompteApplique} petit />
              <LigneTotal label="Sous-total après escompte" valeur={totalFacture} gras />
            </>
          )}
          <LigneTotal label={<LibelleTaxe libelle={`TPS (${tpsTaux}%)`} numero={dict.tps_numero} />} valeur={tpsMontant} petit />
          <LigneTotal label={<LibelleTaxe libelle={`TVQ (${tvqTaux}%)`} numero={dict.tvq_numero} />} valeur={tvqMontant} petit />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, paddingTop: 10, borderTop: "2px solid #17150f" }}>
            <span style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase" }}>Total {estFacturee ? "" : "estimé "}(taxes incl.)</span>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{argent(totalAvecTaxes)}</span>
          </div>
          {/* Dépôt et paiements déjà reçus (lib/depots.js, lib/paiementsFactures.js) : le solde */}
          {lignesSoldeBon(bon, totalAvecTaxes).map((l) => (
            <LigneTotal key={l.label} label={l.label} valeur={l.valeur} petit={l.petit} gras={l.gras} bordureHaut={l.gras} />
          ))}
        </div>

        <ConditionsGenerales texte={infosEntreprise.conditionsGenerales} />
        <PiedFacture nomEntreprise={nomEntreprise} />
      </div>
    </div>
  );
}

function LignePiece({ l }) {
  const nom = nomPieceFacture(l.piece.nom, l.piece.numero);
  const description = l.retourDeId
    ? `↩ Retour : ${nom} (facture ${l.retourFacture})${l.defectueuse ? " — défectueuse" : ""}`
    : l.bo ? `${nom} (B/O — en commande)` : l.kit ? `${nom} — comprend : ${libelleContenuKit(l.kit)}` : nom;
  return <LigneTravail description={description} qte={l.qte} prix={l.prix} total={montantLigne(l.qte, l.prix)} />;
}

function LigneTravail({ description, hrs, qte, prix, total }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: COLONNES_TRAVAUX, fontSize: 12, padding: "2px 0" }}>
      <span style={{ color: "#444" }}>{description}</span>
      <span style={{ textAlign: "right" }}>{hrs || ""}</span>
      <span style={{ textAlign: "right" }}>{typeof qte === "number" ? formaterQte(qte, { decimalesMax: 2 }) : (qte ?? "")}</span>
      <span style={{ textAlign: "right" }}>{argent(prix)}</span>
      <span style={{ textAlign: "right", fontWeight: 600 }}>{argent(total)}</span>
    </div>
  );
}

function LigneTotal({ label, valeur, gras, petit, bordureHaut }) {
  return (
    <div style={{
      display: "flex", justifyContent: "space-between",
      fontSize: petit ? 12 : 13, fontWeight: gras ? 700 : 400, color: petit ? "#666" : "#17150f",
      padding: "3px 0", borderTop: bordureHaut ? "1px solid #ddd" : "none", marginTop: bordureHaut ? 4 : 0,
    }}>
      <span>{label}</span>
      <span>{argent(valeur)}</span>
    </div>
  );
}
