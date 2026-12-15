"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../components/BandeauSection";
import CaseSignature from "../../components/CaseSignature";
import { FREQUENCES, trouver, argent, montantPeriode, revenuMensuel, jourISO, libellePeriode, soldeFacture, etatFacture, periodeAFacturer, lignesPeriode, dateLongue, repriseApresAvance } from "@/lib/abonnementsCalculs";
import { ChoixNouveauContrat } from "../nouveau/NouvelAbonnementClient";
import { texteBienvenue, MODELE_BIENVENUE } from "@/lib/ententeAbonnement";
import { STATUTS_PRELEVEMENT, STATUTS_DEBIT, libelleDebit } from "@/lib/prelevementCalculs";
import { Pastille } from "../../components/StyleSection";
import {
  NavAbo, Section, Champ, champStyle, Erreur, Succes, EditeurLignes, lignesEditeur, lireLignes, BoutonTexte, boutonPrincipal, bouton, boutonContour,
  PastilleStatut, PastilleEtat, CarteListe, Vide, Details, dateCourte, couleurEtat, useApi, lien, Link, NoteFacturation,
} from "../ui";

const STATUTS_ENTENTE = {
  BROUILLON: ["En préparation", "var(--text-muted)"],
  ENVOYEE: ["En attente de signature", "#2b6cb0"],
  SIGNEE: ["Signée", "var(--success)"],
  REFUSEE: ["Refusée", "var(--danger)"],
  ANNULEE: ["Annulée", "var(--text-muted)"],
};
const jourQc = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(d));
const dateHeure = (d) => (d ? new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(d)) : "");

export default function AbonnementClient({ abonnement: a, bienvenue, signataire, prelevement, auto, aujourdhui, taxes, courriel }) {
  const router = useRouter();
  const [modifier, setModifier] = useState(false);
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [message, setMessage] = useState("");
  const [envoyer, setEnvoyer] = useState(courriel && Boolean(a.contactCourriel || a.client.courriel));

  const freq = trouver(FREQUENCES, a.frequence);
  const prochaine = jourISO(a.prochaineFacturation);
  const termine = a.dateFin && prochaine > jourISO(a.dateFin);
  const periode = !termine ? periodeAFacturer(prochaine, a) : null;
  const reprise = repriseApresAvance(a);
  const montantProchaine = periode ? lignesPeriode(a.lignes, periode).reduce((s, l) => s + l.montant, 0) : 0;
  const solde = a.factures.reduce((s, f) => s + soldeFacture(f), 0);
  const enRetard = a.factures.some((f) => etatFacture(f, aujourdhui) === "EN_RETARD");

  async function facturer() {
    setMessage("");
    const debutLisible = periode ? libellePeriode(periode.debut, periode.fin) : "";
    if (prochaine > aujourdhui && !window.confirm(`Facturer d'avance la période du ${debutLisible} ?`)) return;
    const data = await appeler(`/api/abonnements/${a.id}/facturer`, "POST", { envoyer });
    if (data) {
      setMessage(`Facture ${data.numero} émise${envoyer && !data.avertissement ? " et envoyée" : ""}.`);
      router.push(`/abonnements/factures/${data.id}`);
    }
  }

  async function changerStatut(statut, question) {
    if (question && !window.confirm(question)) return;
    const data = await appeler(`/api/abonnements/${a.id}`, "PATCH", { statut });
    if (data) setMessage(statut === "ACTIF" ? "Abonnement réactivé." : statut === "SUSPENDU" ? "Abonnement suspendu : plus aucune facture tant qu'il l'est." : "Abonnement terminé.");
  }

  async function supprimer() {
    if (!window.confirm("Supprimer cet abonnement ? Il n'a aucune facture.")) return;
    const data = await appeler(`/api/abonnements/${a.id}`, "DELETE");
    if (data) router.push("/abonnements");
  }

  return (
    <div className="conteneur-page">
      <BandeauSection icone="🔁" titre={a.client.nom} sousTitre={a.titre} />
      <NavAbo actif="/abonnements" />

      <div className="carte" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.01em" }}>{argent(montantPeriode(a.lignes))} <span style={{ fontSize: 14, color: "var(--text-muted)", fontWeight: 600 }}>par {freq?.court}{taxes ? ", avant taxes" : ""}</span></div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
              <PastilleStatut statut={a.statut} />
              {a.frequence === "ANNUEL" && <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>soit {argent(revenuMensuel(a))} par mois</span>}
            </div>
            <div style={{ marginTop: 6 }}>
              <NoteFacturation abonnement={a} auto={auto} aujourdhui={aujourdhui} style={{ fontSize: 12.5 }} />{" "}
              <Link href="/abonnements/reglages#automatisations" style={{ ...lien, fontSize: 12 }}>régler</Link>
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: 13 }}>
            <div style={{ color: "var(--text-muted)" }}>Solde du client sur cet abonnement</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: solde <= 0.005 ? "var(--success)" : enRetard ? "var(--danger)" : "#b7791f" }}>{argent(solde)}</div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <Details paires={[
            ["Client", <Link key="c" href={`/abonnements/clients/${a.client.id}`} style={lien}>{a.client.nom}</Link>],
            ["Personne-ressource", a.contactNom],
            ["Factures envoyées à", a.contactCourriel || a.client.courriel || "— aucun courriel —"],
            ["Textos au", a.contactTelephone || a.client.telephone || null],
            ["Facturation", a.frequence === "MENSUEL" ? `le ${a.jourFacturation === 1 ? "1er" : a.jourFacturation} de chaque mois` : `chaque année, le ${dateLongue(jourISO(a.dateDebut)).replace(/ \d{4}$/, "")}`],
            ["Début du service", dateLongue(jourISO(a.dateDebut))],
            ["Fin du service", a.dateFin ? dateLongue(jourISO(a.dateFin)) : null],
            ["Délai de paiement", `${a.delaiPaiement} jours`],
            ["Nouveau contrat", reprise ? `${a.moisAvance} premiers mois payés d'avance (${argent(montantPeriode(a.lignes) * a.moisAvance)}), facturation reprise le ${dateLongue(reprise)}` : null],
            ["Prochaine facture", a.statut !== "ACTIF" ? "— aucune (abonnement " + (a.statut === "SUSPENDU" ? "suspendu" : "terminé") + ") —" : termine ? "— service terminé —" : `${dateLongue(prochaine)} : ${argent(montantProchaine)} pour le ${libellePeriode(periode.debut, periode.fin)}${periode.mois ? ` (${periode.mois} mois payés d'avance)` : periode.facteur < 0.99999 ? " (au prorata)" : ""}`],
          ]} />
        </div>

        <Erreur texte={erreur} />
        <Succes texte={message} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
          {a.statut === "ACTIF" && !termine && (
            <>
              <button type="button" onClick={facturer} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : prochaine > aujourdhui ? "Facturer d'avance" : "Facturer maintenant"}</button>
              {courriel && (
                <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12.5, cursor: "pointer" }}>
                  <input type="checkbox" checked={envoyer} onChange={(e) => setEnvoyer(e.target.checked)} /> et l&apos;envoyer par courriel
                </label>
              )}
            </>
          )}
          <Link href={`/abonnements/factures/nouvelle?client=${a.client.id}&abonnement=${a.id}`} style={boutonContour}>+ Facture ponctuelle</Link>
          <button type="button" onClick={() => setModifier((x) => !x)} style={boutonContour}>✏️ Modifier</button>
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 10 }}>
          {a.statut === "ACTIF" && <BoutonTexte onClick={() => changerStatut("SUSPENDU", "Suspendre l'abonnement ? Aucune facture ne sera émise tant qu'il est suspendu.")} couleur="#b7791f">Suspendre</BoutonTexte>}
          {a.statut !== "ACTIF" && <BoutonTexte onClick={() => changerStatut("ACTIF")}>Réactiver</BoutonTexte>}
          {a.statut !== "TERMINE" && <BoutonTexte onClick={() => changerStatut("TERMINE", "Terminer l'abonnement ? Plus aucune facture ne sera émise. Les factures déjà émises restent dues.")} couleur="var(--danger)">Terminer</BoutonTexte>}
          {a.factures.length === 0 && <BoutonTexte onClick={supprimer} couleur="var(--danger)">Supprimer</BoutonTexte>}
        </div>
      </div>

      {modifier && <Modification a={a} onFini={() => { setModifier(false); setMessage("Abonnement enregistré."); }} />}

      <Section titre="Forfait" droite={!modifier && <BoutonTexte onClick={() => setModifier(true)}>Modifier</BoutonTexte>}>
        {a.lignes.map((l) => (
          <div key={l.id} className="ligne-info" style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5 }}>
            <span style={{ color: "var(--text)" }}>{l.description}{Number(l.quantite) !== 1 ? ` (${String(l.quantite).replace(".", ",")} × ${argent(l.prixUnitaire)})` : ""}</span>
            <strong>{argent(l.quantite * l.prixUnitaire)}</strong>
          </div>
        ))}
        {a.note && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0" }}>Note sur les factures : {a.note}</p>}
        {a.notesInternes && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "6px 0 0", whiteSpace: "pre-wrap" }}>🔒 {a.notesInternes}</p>}
      </Section>

      <Entente a={a} courriel={courriel} signataire={signataire} />
      {bienvenue && <Bienvenue a={a} {...bienvenue} courriel={courriel} />}
      {prelevement && <PrelevementAbo a={a} {...prelevement} courriel={courriel} />}

      <Section titre="Factures" sousTitre={`${a.factures.length} facture${a.factures.length > 1 ? "s" : ""}`}>
        {a.factures.length === 0 ? <Vide>Aucune facture encore.</Vide> : (
          <div style={{ display: "grid", gap: 8 }}>
            {a.factures.map((f) => (
              <CarteListe
                key={f.id} href={`/abonnements/factures/${f.id}`} couleur={couleurEtat(f)}
                titre={`${f.numero}${f.periodeDebut ? ` — ${libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin))}` : " — facture ponctuelle"}`}
                sousTitre={`Émise le ${dateCourte(jourISO(f.dateEmission))}${f.statut !== "ANNULEE" ? ` · échéance ${dateCourte(jourISO(f.dateEcheance))}` : ""}${f.envoyeeLe ? " · envoyée" : ""}`}
                droite={<><div style={{ fontWeight: 800 }}>{argent(f.total)}</div><PastilleEtat facture={f} /></>}
              />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

// Prélèvement automatique (lib/prelevements.js, module « ABO ») : chaque
// facture de l'abonnement prélevée à son échéance, au compte de banque du
// client (accord de DPA signé sur la page de Stripe)
function PrelevementAbo({ a, offert, adhesion, debits, lien: lienDepart, courriel }) {
  const { appeler, enCours, erreur } = useApi();
  const [message, setMessage] = useState("");
  const [adresse, setAdresse] = useState(lienDepart);
  const actif = adhesion?.statut === "ACTIF";
  const verification = adhesion?.statut === "VERIFICATION";
  const s = adhesion && trouver(STATUTS_PRELEVEMENT, adhesion.statut);
  if (!offert && !adhesion) {
    return (
      <Section titre="Prélèvement automatique" sousTitre="Chaque facture prélevée dans le compte de banque du client à son échéance (accord de débit préautorisé, Stripe).">
        <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>
          Pas encore offert : <Link href="/abonnements/reglages#prelevement" style={lien}>active-le dans Réglages</Link> (exige le paiement en ligne, Stripe).
        </p>
      </Section>
    );
  }
  async function copier() {
    const data = adresse ? { lien: adresse } : await appeler(`/api/abonnements/${a.id}/prelevement`, "POST", { action: "lien" });
    if (!data?.lien) return;
    setAdresse(data.lien);
    try {
      await navigator.clipboard.writeText(data.lien);
      setMessage("Lien d'adhésion copié.");
    } catch {
      window.prompt("Copiez le lien d'adhésion :", data.lien);
    }
  }
  async function inviter() {
    const data = await appeler(`/api/abonnements/${a.id}/prelevement`, "POST", { action: "envoyer" });
    if (data) setMessage(`Invitation envoyée à ${data.a}.`);
  }
  async function annuler() {
    if (!window.confirm(`Annuler le prélèvement automatique de ${a.client.nom} ? Aucun autre débit ne sera fait ; ses factures se paieront autrement.`)) return;
    if (await appeler(`/api/prelevements/${adhesion.id}`, "POST", { action: "annuler" })) setMessage("Prélèvement annulé.");
  }
  return (
    <Section
      id="prelevement" titre="🏦 Prélèvement automatique"
      sousTitre="Chaque facture de l'abonnement prélevée dans le compte de banque du client à son échéance — le solde de la facture, rien d'autre."
      droite={s && <Pastille couleur={s.couleur} fond={`${s.couleur}22`}>{s.label}</Pastille>}
    >
      {actif && (
        <p style={{ fontSize: 13.5, margin: "0 0 8px" }}>
          ✅ <strong>Actif</strong>{adhesion.activeLe ? ` depuis le ${dateHeure(adhesion.activeLe)}` : ""}{adhesion.banque ? ` · ${adhesion.banque}` : ""} · accord signé par {adhesion.nom.replace(/\.+$/, "")}.
          <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>
            Une facture échue avant l&apos;adhésion, ou dont le prélèvement a été refusé, se prélève d&apos;un clic sur sa fiche (« Prélever maintenant »).
          </span>
        </p>
      )}
      {verification && (
        <p style={{ fontSize: 13.5, margin: "0 0 8px" }}>
          🏦 <strong>Vérification du compte de banque en cours</strong> ({adhesion.nom}) : deux petits dépôts à confirmer par le client avec le lien reçu de Stripe.
        </p>
      )}
      {adhesion && !actif && !verification && (
        <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 8px" }}>
          {adhesion.statut === "ANNULE" ? `Annulé${adhesion.annuleLe ? ` le ${dateHeure(adhesion.annuleLe)}` : ""}${adhesion.annulePar ? ` par ${adhesion.annulePar}` : ""}.` : `Adhésion non complétée${adhesion.erreur ? ` : ${adhesion.erreur}` : "."}`}
        </p>
      )}
      {!actif && !verification && (
        <>
          <p style={{ fontSize: 13, margin: "0 0 8px" }}>
            Le client adhère en quelques minutes depuis le lien d&apos;adhésion, ou depuis la page de paiement de n&apos;importe quelle facture de l&apos;abonnement : compte de banque sur la page de Stripe, accord de débit préautorisé signé en ligne.
          </p>
          {offert ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {courriel && <button type="button" onClick={inviter} disabled={enCours || a.statut !== "ACTIF"} className="bouton-3d" style={bouton}>{enCours ? "…" : "✉️ Envoyer l'invitation"}</button>}
              <button type="button" onClick={copier} disabled={enCours} style={boutonContour}>🔗 Copier le lien d&apos;adhésion</button>
            </div>
          ) : (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0 }}>Plus offert : <Link href="/abonnements/reglages#prelevement" style={lien}>Réglages</Link>.</p>
          )}
        </>
      )}
      {(actif || verification) && (
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
          {offert && <BoutonTexte onClick={copier}>🔗 Copier le lien d&apos;adhésion</BoutonTexte>}
          <BoutonTexte onClick={annuler} couleur="var(--danger)">Annuler le prélèvement</BoutonTexte>
        </div>
      )}
      <Erreur texte={erreur} />
      <Succes texte={message} />
      {debits.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-muted)", marginBottom: 2 }}>Derniers prélèvements</div>
          {debits.map((d) => {
            const sd = trouver(STATUTS_DEBIT, d.statut);
            return (
              <div key={d.id} className="ligne-info" style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
                <span>
                  {d.factureAboId ? <Link href={`/abonnements/factures/${d.factureAboId}`} style={lien}>{libelleDebit(d.periode)}</Link> : libelleDebit(d.periode)}
                  {" · "}{argent(d.montant)} · {dateCourte(jourQc(d.creeLe))}
                  {d.erreur && <span style={{ display: "block", fontSize: 12, color: "var(--danger)" }}>{d.erreur}</span>}
                </span>
                <Pastille couleur={sd?.couleur} fond={`${sd?.couleur}22`}>{sd?.label}</Pastille>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

function Modification({ a, onFini }) {
  const router = useRouter();
  const [v, setV] = useState({
    titre: a.titre, contactNom: a.contactNom || "", contactCourriel: a.contactCourriel || "", contactTelephone: a.contactTelephone || "", frequence: a.frequence, jourFacturation: String(a.jourFacturation),
    dateDebut: jourISO(a.dateDebut), dateFin: a.dateFin ? jourISO(a.dateFin) : "", proratiser: a.proratiser, delaiPaiement: String(a.delaiPaiement),
    prochaineFacturation: jourISO(a.prochaineFacturation), note: a.note || "", notesInternes: a.notesInternes || "",
    nouveauContrat: a.moisAvance > 0, moisAvance: String(a.moisAvance > 0 ? a.moisAvance : 3),
  });
  const [lignes, setLignes] = useState(lignesEditeur(a.lignes));
  const { appeler, enCours, erreur } = useApi();
  const maj = (n, x) => setV((y) => ({ ...y, [n]: x }));
  const dejaFacture = a.factures.length > 0;

  async function enregistrer() {
    const { nouveauContrat, ...reste } = v;
    const corps = { ...reste, jourFacturation: Number(v.jourFacturation), delaiPaiement: Number(v.delaiPaiement), moisAvance: nouveauContrat && v.frequence === "MENSUEL" ? Number(v.moisAvance) : 0, lignes };
    if (!dejaFacture) delete corps.prochaineFacturation;
    else delete corps.moisAvance; // fixé à la première facture
    const data = await appeler(`/api/abonnements/${a.id}`, "PATCH", corps);
    if (data) {
      onFini();
      router.refresh();
    }
  }

  const apercu = lireLignes(lignes).reduce((s, l) => s + l.quantite * l.prixUnitaire, 0);
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--accent)", borderRadius: 16, padding: 16, marginBottom: 14 }}>
      <h2 style={{ fontSize: 16, margin: "0 0 10px" }}>Modifier l&apos;abonnement</h2>
      <Champ label="Titre"><input value={v.titre} onChange={(e) => maj("titre", e.target.value)} style={champStyle} /></Champ>
      <EditeurLignes lignes={lignes} onChange={setLignes} suffixe={v.frequence === "ANNUEL" ? "par année" : "par mois"} />
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "6px 0 10px" }}>Un changement du forfait s&apos;applique à la prochaine facture ; les factures déjà émises ne changent pas.{apercu !== montantPeriode(a.lignes) && ` Nouveau total : ${argent(apercu)}.`}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8 }}>
        <Champ label="Personne-ressource"><input value={v.contactNom} onChange={(e) => maj("contactNom", e.target.value)} style={champStyle} /></Champ>
        <Champ label="Courriel de facturation"><input type="email" value={v.contactCourriel} onChange={(e) => maj("contactCourriel", e.target.value)} style={champStyle} /></Champ>
        <Champ label="Cellulaire pour les textos"><input type="tel" inputMode="tel" value={v.contactTelephone} onChange={(e) => maj("contactTelephone", e.target.value)} placeholder={a.client.telephone || "514 555-1234"} style={champStyle} /></Champ>
        <Champ label="Fréquence">
          <select value={v.frequence} onChange={(e) => maj("frequence", e.target.value)} style={champStyle}>
            {FREQUENCES.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
          </select>
        </Champ>
        {v.frequence === "MENSUEL" && (
          <Champ label="Jour de facturation">
            <select value={v.jourFacturation} onChange={(e) => maj("jourFacturation", e.target.value)} style={champStyle}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((j) => <option key={j} value={j}>{j === 1 ? "Le 1er" : `Le ${j}`}</option>)}
            </select>
          </Champ>
        )}
        <Champ label="Début du service"><input type="date" value={v.dateDebut} onChange={(e) => maj("dateDebut", e.target.value)} style={champStyle} /></Champ>
        <Champ label="Fin du service (facultatif)"><input type="date" value={v.dateFin} onChange={(e) => maj("dateFin", e.target.value)} style={champStyle} /></Champ>
        <Champ label="Délai de paiement (jours)"><input inputMode="numeric" value={v.delaiPaiement} onChange={(e) => maj("delaiPaiement", e.target.value)} style={champStyle} /></Champ>
        {dejaFacture && <Champ label="Prochaine période à facturer, à partir du"><input type="date" value={v.prochaineFacturation} onChange={(e) => maj("prochaineFacturation", e.target.value)} style={champStyle} /></Champ>}
      </div>
      {v.frequence === "MENSUEL" && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
          <input type="checkbox" checked={v.proratiser} onChange={(e) => maj("proratiser", e.target.checked)} /> Période partielle au prorata des jours
        </label>
      )}
      {v.frequence === "MENSUEL" && !dejaFacture && <ChoixNouveauContrat v={v} maj={maj} />}
      <Champ label="Note imprimée sur chaque facture"><textarea value={v.note} onChange={(e) => maj("note", e.target.value)} rows={2} style={{ ...champStyle, resize: "vertical" }} /></Champ>
      <Champ label="Notes internes"><textarea value={v.notesInternes} onChange={(e) => maj("notesInternes", e.target.value)} rows={2} style={{ ...champStyle, resize: "vertical" }} /></Champ>
      <Erreur texte={erreur} />
      <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "…" : "Enregistrer"}</button>
    </div>
  );
}

// Lettre d'entente : préparer (texte modifiable), envoyer pour signature,
// suivre ; la copie signée reste au dossier
function Entente({ a, courriel, signataire }) {
  const { appeler, enCours, erreur } = useApi();
  const [signer, setSigner] = useState(false);
  const [texte, setTexte] = useState(null); // texte en modification
  const [envoi, setEnvoi] = useState(null); // { nom, courriel, message }
  const [message, setMessage] = useState("");
  const [lienCopie, setLienCopie] = useState("");
  const actuelle = a.ententes.find((e) => ["BROUILLON", "ENVOYEE", "SIGNEE"].includes(e.statut)) || null;
  const anciennes = a.ententes.filter((e) => e !== actuelle);

  async function preparer(contenu) {
    const data = await appeler(`/api/abonnements/${a.id}/entente`, "POST", contenu ? { contenu } : {});
    if (data) {
      setTexte(null);
      setMessage(contenu ? "Texte de l'entente enregistré." : "Entente préparée à partir de la fiche : relisez-la, puis envoyez-la pour signature.");
    }
  }
  async function envoyer() {
    const data = await appeler(`/api/abonnements/ententes/${actuelle.id}`, "POST", { action: "envoyer", ...envoi });
    if (data) {
      setEnvoi(null);
      setLienCopie(data.lien);
      setMessage(data.envoye ? `Lien de signature envoyé à ${data.a}.` : "Lien de signature créé : copiez-le pour l'envoyer au client.");
    }
  }
  async function retirerSignature() {
    if (!window.confirm("Retirer votre signature de l'entente ?")) return;
    if (await appeler(`/api/abonnements/ententes/${actuelle.id}`, "POST", { action: "retirerSignature" })) setMessage("Signature retirée.");
  }
  async function annuler() {
    if (!window.confirm("Annuler la demande de signature ? Le lien ne fonctionnera plus.")) return;
    if (await appeler(`/api/abonnements/ententes/${actuelle.id}`, "POST", { action: "annuler" })) setMessage("Demande annulée.");
  }
  async function copier(l) {
    try {
      await navigator.clipboard.writeText(l);
      setMessage("Lien copié.");
    } catch {
      window.prompt("Copiez le lien :", l);
    }
  }

  const [libelleStatut, couleurStatut] = actuelle ? STATUTS_ENTENTE[actuelle.statut] : [];
  return (
    <Section titre="Lettre d'entente" sousTitre="Signée en ligne par le client, au doigt ou à la souris. Texte type à adapter dans Réglages.">
      <Erreur texte={erreur} />
      <Succes texte={message} />
      {!actuelle && (
        <>
          <Vide>Aucune entente en cours pour cet abonnement.</Vide>
          <button type="button" onClick={() => preparer()} disabled={enCours} className="bouton-3d" style={{ ...bouton, marginTop: 8 }}>{enCours ? "…" : "✍️ Préparer l'entente"}</button>
        </>
      )}
      {actuelle && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
            <strong style={{ fontSize: 14 }}>{actuelle.titre}</strong>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: couleurStatut }}>{libelleStatut}</span>
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.6 }}>
            Préparée le {dateHeure(actuelle.creeLe)}
            {actuelle.demandeLe && <> · envoyée le {dateHeure(actuelle.demandeLe)} à {actuelle.signataireNom}{actuelle.courriel ? ` (${actuelle.courriel})` : ""}</>}
            {actuelle.vuLe && actuelle.statut === "ENVOYEE" && <> · ouverte le {dateHeure(actuelle.vuLe)}</>}
            {actuelle.reponduLe && actuelle.statut === "SIGNEE" && <> · signée par {actuelle.nomInscrit} le {dateHeure(actuelle.reponduLe)}</>}
          </div>
          {actuelle.fournisseurSigneLe ? (
            <div style={{ fontSize: 12.5, marginTop: 6, color: "var(--success)", fontWeight: 700 }}>
              ✍️ Signée de notre côté par {actuelle.fournisseurNom} le {dateHeure(actuelle.fournisseurSigneLe)}
              {actuelle.statut === "BROUILLON" && <> · <button type="button" onClick={retirerSignature} disabled={enCours} style={{ ...lien, fontSize: 12.5, background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--danger)" }}>retirer</button></>}
            </div>
          ) : actuelle.statut === "BROUILLON" && (
            <div style={{ fontSize: 12.5, marginTop: 6, color: "var(--text-muted)" }}>Pas encore signée de notre côté : signez-la avant de l&apos;envoyer pour que votre signature paraisse dans la case « Le fournisseur ».</div>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <a href={`/api/abonnements/ententes/${actuelle.id}/pdf`} target="_blank" rel="noreferrer" style={boutonContour}>📄 {actuelle.statut === "SIGNEE" ? "Copie signée" : "Voir le PDF"}</a>
            {actuelle.statut === "BROUILLON" && (
              <>
                {!actuelle.fournisseurSigneLe && <button type="button" onClick={() => { setSigner(true); setEnvoi(null); setTexte(null); }} className="bouton-3d" style={bouton}>✍️ Signer l&apos;entente</button>}
                <button type="button" onClick={() => { setEnvoi({ nom: actuelle.signataireNom || "", courriel: actuelle.courriel || "", message: "" }); setSigner(false); }} className="bouton-3d" style={actuelle.fournisseurSigneLe ? bouton : boutonContour}>Envoyer pour signature</button>
                <button type="button" onClick={() => { setTexte(actuelle.contenu); setSigner(false); }} style={boutonContour}>✏️ Modifier le texte</button>
                <button type="button" onClick={() => preparer()} disabled={enCours} style={boutonContour}>↻ Refaire d&apos;après la fiche</button>
              </>
            )}
            {actuelle.statut === "ENVOYEE" && (
              <>
                {actuelle.lien && <button type="button" onClick={() => copier(actuelle.lien)} style={boutonContour}>🔗 Copier le lien</button>}
                {courriel && actuelle.courriel && <button type="button" onClick={() => setEnvoi({ nom: actuelle.signataireNom || "", courriel: actuelle.courriel || "", message: "" })} style={boutonContour}>📧 Renvoyer</button>}
                <button type="button" onClick={annuler} disabled={enCours} style={{ ...boutonContour, color: "var(--danger)" }}>Annuler la demande</button>
              </>
            )}
            {actuelle.statut === "SIGNEE" && <a href={`/api/abonnements/ententes/${actuelle.id}/pdf?version=originale`} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 12.5, alignSelf: "center" }}>version présentée</a>}
            {actuelle.statut === "SIGNEE" && <button type="button" onClick={() => preparer()} disabled={enCours} style={boutonContour}>Nouvelle entente (forfait changé)</button>}
          </div>
          {lienCopie && <p style={{ fontSize: 12.5, wordBreak: "break-all", margin: "8px 0 0" }}>Lien : <a href={lienCopie} target="_blank" rel="noreferrer" style={lien}>{lienCopie}</a></p>}
          {actuelle.statut === "SIGNEE" && actuelle.empreinteSignee && <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: "8px 0 0", wordBreak: "break-all" }}>Empreinte SHA-256 de la copie signée : {actuelle.empreinteSignee}</p>}
        </div>
      )}

      {signer && actuelle?.statut === "BROUILLON" && !actuelle.fournisseurSigneLe && (
        <SignerEntente
          ententeId={actuelle.id}
          signataire={signataire}
          onFini={(ok) => { setSigner(false); if (ok) setMessage("Entente signée de votre côté : votre signature est dans le PDF. Envoyez-la maintenant au client."); }}
        />
      )}

      {texte !== null && (
        <div style={{ marginTop: 12 }}>
          {actuelle?.fournisseurSigneLe && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>Changer le texte retire votre signature : il faudra signer de nouveau.</p>}
          <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={18} style={{ ...champStyle, fontFamily: "inherit", resize: "vertical", lineHeight: 1.5 }} />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => preparer(texte)} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : "Enregistrer le texte"}</button>
            <button type="button" onClick={() => setTexte(null)} style={boutonContour}>Annuler</button>
          </div>
        </div>
      )}

      {envoi && (
        <div style={{ marginTop: 12, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
            <Champ label="Qui signe pour le client"><input value={envoi.nom} onChange={(e) => setEnvoi({ ...envoi, nom: e.target.value })} style={champStyle} /></Champ>
            <Champ label={courriel ? "Courriel (le lien y est envoyé)" : "Courriel"}><input type="email" value={envoi.courriel} onChange={(e) => setEnvoi({ ...envoi, courriel: e.target.value })} style={champStyle} /></Champ>
          </div>
          <Champ label="Message (facultatif)"><textarea value={envoi.message} onChange={(e) => setEnvoi({ ...envoi, message: e.target.value })} rows={2} style={{ ...champStyle, resize: "vertical" }} /></Champ>
          {!courriel && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>L&apos;envoi de courriel n&apos;est pas configuré : le lien sera créé, à copier et à envoyer vous-même.</p>}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : courriel && envoi.courriel ? "Envoyer le lien" : "Créer le lien"}</button>
            <button type="button" onClick={() => setEnvoi(null)} style={boutonContour}>Annuler</button>
          </div>
        </div>
      )}

      {anciennes.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ fontSize: 12.5, color: "var(--text-muted)", cursor: "pointer" }}>Ententes précédentes ({anciennes.length})</summary>
          {anciennes.map((e) => (
            <div key={e.id} className="ligne-info" style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
              <span>{dateCourte(jourISO(e.creeLe))} — {STATUTS_ENTENTE[e.statut][0]}{e.note ? ` : ${e.note}` : ""}</span>
              <a href={`/api/abonnements/ententes/${e.id}/pdf`} target="_blank" rel="noreferrer" style={lien}>PDF</a>
            </div>
          ))}
        </details>
      )}
    </Section>
  );
}

// Accès du client à son appli et lettre de bienvenue (lib/abonnements.js,
// envoyerBienvenue) : envoyée par courriel quand l'entente revient signée,
// si c'est coché, ou tout de suite. Le mot de passe n'est jamais réaffiché ;
// il est effacé dès que la lettre est partie.
function Bienvenue({ a, acces, modele, entreprise, courriel }) {
  const { appeler, enCours, erreur } = useApi();
  const [v, setV] = useState({ adresse: acces.adresse, utilisateur: acces.utilisateur, motDePasse: "" });
  const [voir, setVoir] = useState(false);
  const [apercu, setApercu] = useState(false);
  const [message, setMessage] = useState("");
  const maj = (k, x) => { setMessage(""); setV((o) => ({ ...o, [k]: x })); };
  const signee = a.ententes.some((e) => e.statut === "SIGNEE");
  const destinataire = a.contactCourriel || a.client.courriel;
  const corps = () => ({ adresse: v.adresse, utilisateur: v.utilisateur, ...(v.motDePasse ? { motDePasse: v.motDePasse } : {}) });

  async function enregistrer() {
    if (await appeler(`/api/abonnements/${a.id}/bienvenue`, "POST", corps())) {
      setV((o) => ({ ...o, motDePasse: "" }));
      setMessage("Accès enregistrés.");
    }
  }
  async function basculerAuto(envoiAuto) {
    if (await appeler(`/api/abonnements/${a.id}/bienvenue`, "POST", { ...corps(), envoiAuto })) setMessage(envoiAuto ? "La lettre partira quand l'entente reviendra signée." : "Envoi automatique retiré.");
  }
  async function envoyer() {
    if (!window.confirm(`Envoyer la lettre de bienvenue avec ses accès à ${destinataire} ?`)) return;
    const data = await appeler(`/api/abonnements/${a.id}/bienvenue`, "POST", { ...corps(), envoyer: true });
    if (data) {
      setV((o) => ({ ...o, motDePasse: "" }));
      setMessage(`Lettre de bienvenue envoyée à ${data.a}. Le mot de passe n'est plus gardé.`);
    }
  }

  const mdpApercu = v.motDePasse || (acces.motDePasseInscrit ? "••••••••" : "");
  const lettre = texteBienvenue(modele || MODELE_BIENVENUE, { entreprise, client: a.client, abonnement: a, acces: v, motDePasse: mdpApercu });
  const pret = v.adresse && v.utilisateur && (v.motDePasse || acces.motDePasseInscrit);
  return (
    <Section titre="Accès à l'appli et lettre de bienvenue" sousTitre="Le client reçoit un mot de remerciement avec l'adresse de son appli, son nom d'utilisateur et son mot de passe. Texte type à adapter dans Réglages.">
      <Erreur texte={erreur} />
      <Succes texte={message} />
      {acces.envoyeeLe && (
        <p style={{ fontSize: 13, margin: "0 0 10px", color: "var(--success)", fontWeight: 700 }}>
          ✅ Envoyée le {dateHeure(acces.envoyeeLe)} à {acces.envoyeeA}{acces.envoyeePar ? ` (${acces.envoyeePar})` : ""}
        </p>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
        <Champ label="Adresse web de son appli"><input value={v.adresse} onChange={(e) => maj("adresse", e.target.value)} placeholder="https://client.up.railway.app" inputMode="url" autoComplete="off" style={champStyle} /></Champ>
        <Champ label="Nom d'utilisateur"><input value={v.utilisateur} onChange={(e) => maj("utilisateur", e.target.value)} autoComplete="off" autoCapitalize="none" style={champStyle} /></Champ>
        <Champ label={acces.motDePasseInscrit ? "Mot de passe (inscrit — à retaper pour le changer)" : "Mot de passe"}>
          <div style={{ display: "flex", gap: 6 }}>
            <input type={voir ? "text" : "password"} value={v.motDePasse} onChange={(e) => maj("motDePasse", e.target.value)} placeholder={acces.motDePasseInscrit ? "••••••••" : acces.envoyeeLe ? "effacé après l'envoi" : ""} autoComplete="new-password" autoCapitalize="none" style={{ ...champStyle, flex: 1 }} />
            <button type="button" onClick={() => setVoir((x) => !x)} title={voir ? "Cacher" : "Afficher"} style={{ ...boutonContour, padding: "0 10px", marginBottom: 8 }}>{voir ? "🙈" : "👁"}</button>
          </div>
        </Champ>
      </div>
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 10px" }}>
        Le mot de passe est gardé chiffré et n&apos;est jamais réaffiché ; il est effacé dès que la lettre est partie.
      </p>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, margin: "0 0 12px", cursor: "pointer" }}>
        <input type="checkbox" checked={acces.envoiAuto} disabled={enCours || Boolean(acces.envoyeeLe)} onChange={(e) => basculerAuto(e.target.checked)} style={{ marginTop: 3 }} />
        <span>
          <strong>Envoyer la lettre quand l&apos;entente revient signée</strong>
          <span style={{ display: "block", color: "var(--text-muted)", fontSize: 12.5 }}>
            {acces.envoyeeLe ? "Déjà envoyée." : signee ? "L'entente est déjà signée : envoyez la lettre maintenant." : !pret ? "Inscrivez d'abord l'adresse, le nom d'utilisateur et le mot de passe, sinon la lettre ne pourra pas partir (vous en serez avisé)." : `Elle partira toute seule à ${destinataire || "— aucun courriel —"}, juste après la signature.`}
          </span>
        </span>
      </label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : "Enregistrer les accès"}</button>
        <button type="button" onClick={() => setApercu((x) => !x)} style={boutonContour}>{apercu ? "Cacher l'aperçu" : "👁 Aperçu de la lettre"}</button>
        {courriel && destinataire && <button type="button" onClick={envoyer} disabled={enCours || !pret} style={boutonContour}>📧 {acces.envoyeeLe ? "Renvoyer" : "Envoyer"} maintenant</button>}
      </div>
      {!courriel && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0" }}>L&apos;envoi de courriel n&apos;est pas configuré pour cette installation.</p>}
      {courriel && !destinataire && <p style={{ fontSize: 12.5, color: "var(--danger)", margin: "8px 0 0" }}>Aucun courriel pour ce client : ajoutez le courriel de facturation ou celui de sa fiche.</p>}
      {apercu && (
        <div style={{ marginTop: 12, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 8 }}>À : {destinataire || "—"} · Objet : <strong style={{ color: "var(--text)" }}>{lettre.sujet}</strong></div>
          <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.55 }}>{lettre.corps}</div>
        </div>
      )}
    </Section>
  );
}

// Le fournisseur signe l'entente avant de l'envoyer : signature enregistrée
// d'un clic (la même que « Ma signature » de l'Immobilier), ou tracée ici
function SignerEntente({ ententeId, signataire, onFini }) {
  const { appeler, enCours, erreur } = useApi();
  const ma = signataire?.maSignature || null;
  const [avecMa, setAvecMa] = useState(Boolean(ma));
  const [nom, setNom] = useState(signataire?.nomDefaut || "");
  const [image, setImage] = useState(null);
  const [retenir, setRetenir] = useState(!ma);
  const [consentement, setConsentement] = useState(false);

  async function signer() {
    const corps = avecMa ? { maSignature: true, nom, consentement } : { signature: image, nom, consentement, retenir };
    if (await appeler(`/api/abonnements/ententes/${ententeId}`, "POST", { action: "signer", ...corps })) onFini(true);
  }

  return (
    <div style={{ marginTop: 12, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
      <Champ label="Nom de la personne qui signe pour l'entreprise"><input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} style={champStyle} /></Champ>
      {ma && (
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", margin: "0 0 8px", fontSize: 13 }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}><input type="radio" checked={avecMa} onChange={() => setAvecMa(true)} /> Ma signature enregistrée</label>
          <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}><input type="radio" checked={!avecMa} onChange={() => setAvecMa(false)} /> Signer à la main</label>
        </div>
      )}
      {avecMa && ma ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ma.image} alt="Ma signature" style={{ display: "block", width: "100%", maxWidth: 320, height: "auto", background: "#fff", border: "1px solid var(--border)", borderRadius: 10, marginBottom: 8 }} />
      ) : (
        <>
          <div style={{ maxWidth: 520 }}><CaseSignature onChange={setImage} /></div>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, margin: "8px 0", cursor: "pointer" }}>
            <input type="checkbox" checked={retenir} onChange={(e) => setRetenir(e.target.checked)} style={{ marginTop: 2 }} />
            <span>Retenir cette signature pour signer d&apos;un clic la prochaine fois{ma ? " (remplace celle enregistrée)" : ""} — elle se gère dans <Link href="/mon-compte#ma-signature" style={lien}>Mon compte</Link></span>
          </label>
        </>
      )}
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, margin: "8px 0", cursor: "pointer" }}>
        <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} style={{ marginTop: 2 }} />
        <span>J&apos;ai lu l&apos;entente et je consens à la signer électroniquement pour l&apos;entreprise.</span>
      </label>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={signer} disabled={enCours || !consentement || (!avecMa && !image)} className="bouton-3d" style={bouton}>{enCours ? "…" : "✍️ Signer"}</button>
        <button type="button" onClick={() => onFini(false)} style={boutonContour}>Annuler</button>
      </div>
    </div>
  );
}
