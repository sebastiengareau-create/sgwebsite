"use client";

// Travaux confiés à un fournisseur — commun aux bons de travail de la
// Copropriété (app/copropriete/travaux/[id]) et aux réparations de
// l'Immobilier (app/immobilier/reparations/[id]) :
//   - SectionBonCommande : le bon de commande (contrat) remis au
//     fournisseur — montant autorisé, date, conditions propres, PDF et envoi
//     par courriel (<base>/bon-commande) ;
//   - SectionFacture : la facture du fournisseur — n°, date, montant taxes
//     incluses, poste ; aux comptes à payer quand le module est relié à la
//     comptabilité (<base>/facture), « déjà payée » au besoin.
// base : adresse de l'API de l'élément (« /api/copropriete/travaux/<id> »),
// qui accepte aussi PATCH pour le montant autorisé, la date et les conditions.
import { useState } from "react";
import Link from "next/link";
import ChampArgent, { lireMontant } from "@/app/components/ChampArgent";
import { LigneInfo } from "@/app/components/ui";
import { argent } from "@/lib/format";
import { Section, Formulaire, BoutonTexte, valeursDe, useApi, Erreur, champStyle, aujourdhui } from "@/app/copropriete/ui";

const TAXES_QC = 0.14975; // TPS 5 % + TVQ 9,975 %
const dateLisible = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d));
const bouton = { padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700 };
const boutonContour = { ...bouton, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" };
const etiquette = { display: "block", fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 };

// e : { numero, coutEstime, datePrevue, conditions, bonEnvoyeLe, bonEnvoyeA }
// fournisseur : { nom, courriel } ou null ; manque : où le choisir
export function SectionBonCommande({ base, e, fournisseur, manque = "À choisir (Modifier)", courriel = false, donneur = "le syndicat" }) {
  const [edition, setEdition] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const champs = [
    { nom: "coutEstime", label: "Montant autorisé, avant taxes ($)", type: "argent" },
    { nom: "datePrevue", label: "Date prévue", type: "date" },
    { nom: "conditions", label: "Conditions propres à ce bon (s'ajoutent aux conditions générales)", type: "long", lignes: 3, pleineLargeur: true },
  ];
  return (
    <Section titre="Bon de commande au fournisseur" droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : "Modifier"}</BoutonTexte>}>
      {edition ? (
        <Formulaire cadre={false} champs={champs} initial={valeursDe(e, champs)} url={base} methode="PATCH" onFini={() => setEdition(false)} />
      ) : (
        <>
          <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>
            Le contrat remis au fournisseur : les travaux, l'endroit, la date, le montant autorisé et les conditions, avec une place pour la signature de chacun. Il lui demande de rappeler le numéro {e.numero} sur sa facture.
          </p>
          <LigneInfo label="Fournisseur" valeur={fournisseur ? `${fournisseur.nom}${fournisseur.courriel ? ` · ${fournisseur.courriel}` : ""}` : <span style={{ color: "var(--danger)" }}>{manque}</span>} />
          <LigneInfo label="Montant autorisé" valeur={e.coutEstime != null ? `${argent(e.coutEstime)}, taxes en sus` : "Selon la soumission (à préciser)"} />
          <LigneInfo label="Date prévue" valeur={e.datePrevue ? dateLisible(e.datePrevue) : `À convenir avec ${donneur}`} />
          {e.conditions && <LigneInfo label="Conditions propres" valeur={<span style={{ whiteSpace: "pre-wrap" }}>{e.conditions}</span>} />}
          <LigneInfo label="Envoyé" valeur={e.bonEnvoyeLe ? `le ${dateLisible(e.bonEnvoyeLe)} à ${e.bonEnvoyeA}` : "Pas encore"} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <a href={`${base}/bon-commande`} target="_blank" rel="noreferrer" className="bouton-3d" style={{ ...bouton, textDecoration: "none" }}>📄 Bon de commande (PDF)</a>
            {courriel && fournisseur && !envoi && (
              <button type="button" onClick={() => setEnvoi(true)} style={boutonContour}>✉️ {e.bonEnvoyeLe ? "Renvoyer" : "Envoyer"} à {fournisseur.nom}</button>
            )}
          </div>
          {envoi && <EnvoiBon base={base} a={fournisseur?.courriel || e.bonEnvoyeA || ""} onFini={() => setEnvoi(false)} />}
        </>
      )}
    </Section>
  );
}

function EnvoiBon({ base, a: aInitial, onFini }) {
  const { appeler, enCours, erreur } = useApi();
  const [a, setA] = useState(aInitial);
  const [message, setMessage] = useState("");
  async function envoyer(ev) {
    ev.preventDefault();
    if (await appeler(`${base}/bon-commande`, "POST", { a, message })) onFini();
  }
  return (
    <form onSubmit={envoyer} style={{ marginTop: 10, border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
      <label style={etiquette}>Courriel du fournisseur</label>
      <input type="email" value={a} onChange={(ev) => setA(ev.target.value)} required style={champStyle} />
      <label style={etiquette}>Message (facultatif)</label>
      <textarea value={message} onChange={(ev) => setMessage(ev.target.value)} rows={2} placeholder="Accès par la porte arrière, clé au concierge…" style={{ ...champStyle, resize: "vertical" }} />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" onClick={onFini} disabled={enCours} style={{ ...boutonContour, background: "none" }}>Annuler</button>
        <button type="submit" disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Envoi…" : "✉️ Envoyer le bon de commande"}</button>
      </div>
    </form>
  );
}

// e : { fournisseurId, numeroFacture, dateFacture, coutReel, coutEstime }
// fournisseur : { id, nom } ou null ; fournisseurs : liste à choisir (null :
// pas de choix, le module n'est pas relié) ; postes : [{ code, numero, label }] ;
// poste : poste actuel (code) ; facture : statut aux comptes à payer
// (« IMPAYEE », « PAYEE », null) ; modes : modes de paiement ; mentionTaxes : texte
export function SectionFacture({ base, e, fournisseur, fournisseurs, postes, poste, facture, compta, modes, annule = false, mentionTaxes, note }) {
  const inscrite = Boolean(e.numeroFacture && e.coutReel > 0);
  const [ouvert, setOuvert] = useState(false);
  const ecart = e.coutReel != null && e.coutEstime != null ? Math.round((e.coutReel - e.coutEstime * (1 + TAXES_QC)) * 100) / 100 : null;
  const libellePoste = postes.find((p) => p.code === poste)?.label;
  return (
    <Section titre="Facture du fournisseur" droite={!annule && <BoutonTexte onClick={() => setOuvert((v) => !v)}>{ouvert ? "Annuler" : inscrite ? "Corriger" : "Inscrire la facture"}</BoutonTexte>}>
      {ouvert ? (
        <FormulaireFacture base={base} e={e} fournisseurs={fournisseurs} postes={postes} poste={poste} compta={compta} modes={modes} mentionTaxes={mentionTaxes} onFini={() => setOuvert(false)} />
      ) : (
        <>
          {!inscrite && e.coutReel == null && (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>
              Quand la facture arrive, inscris son numéro, sa date et son montant{compta ? " : elle va aux comptes à payer, chez ce fournisseur et au poste choisi, et se paie là (ou tout de suite si elle l'est déjà)" : ""}.
            </p>
          )}
          <LigneInfo label="Fournisseur" valeur={fournisseur && (fournisseur.id ? <Link href={`/gerant/fournisseurs/${fournisseur.id}`} style={{ color: "var(--accent)" }}>{fournisseur.nom}</Link> : fournisseur.nom)} />
          <LigneInfo label="N° de facture" valeur={e.numeroFacture} />
          <LigneInfo label="Date de la facture" valeur={e.dateFacture && dateLisible(e.dateFacture)} />
          <LigneInfo label="Montant (taxes incluses)" valeur={e.coutReel != null && <strong>{argent(e.coutReel)}</strong>} />
          {ecart != null && (
            <LigneInfo
              label="Écart avec le montant autorisé"
              valeur={<span style={{ color: ecart > 0.005 ? "var(--danger)" : undefined }} title={`Autorisé : ${argent(e.coutEstime)} + taxes = ${argent(e.coutEstime * (1 + TAXES_QC))}`}>{ecart > 0.005 ? "+" : ""}{argent(ecart)} <span style={{ fontSize: 11.5, fontWeight: 400, color: "var(--text-muted)" }}>(taxes comprises)</span></span>}
            />
          )}
          {(inscrite || compta) && libellePoste && <LigneInfo label="Poste" valeur={libellePoste} />}
          {compta && (
            <LigneInfo
              label="Comptes à payer"
              valeur={facture ? <Link href="/gerant/comptabilite/comptes-a-payer" style={{ color: "var(--accent)" }}>{facture === "PAYEE" ? "✅ Facture payée" : "Facture à payer"}</Link> : "Pas encore inscrite"}
            />
          )}
          {note}
        </>
      )}
    </Section>
  );
}

function FormulaireFacture({ base, e, fournisseurs, postes, poste, compta, modes, mentionTaxes, onFini }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [v, setV] = useState({
    fournisseurId: e.fournisseurId || "",
    numeroFacture: e.numeroFacture || "",
    dateFacture: String(e.dateFacture || "").slice(0, 10) || aujourdhui(),
    montant: e.coutReel != null ? String(e.coutReel).replace(".", ",") : "",
    poste,
    payee: false,
    modePaiement: "CHEQUE",
  });
  const maj = (nom) => (ev) => setV((o) => ({ ...o, [nom]: ev.target.type === "checkbox" ? ev.target.checked : ev.target.value }));
  const montant = lireMontant(v.montant);
  async function inscrire(ev) {
    ev.preventDefault();
    if (!(Number.isFinite(montant) && montant > 0)) { setErreur("Indique le montant de la facture, taxes incluses."); return; }
    const r = await appeler(`${base}/facture`, "POST", { ...v, montant: montant.toFixed(2) });
    if (r && !r.avertissement) onFini(); // un écart aux livres reste affiché
  }
  const petit = { ...champStyle, marginBottom: 0 };
  return (
    <form onSubmit={inscrire}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        {fournisseurs && (
          <label><span style={etiquette}>Fournisseur</span>
            <select value={v.fournisseurId} onChange={maj("fournisseurId")} required={compta} style={petit}>
              <option value="">—</option>
              {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
          </label>
        )}
        <label><span style={etiquette}>N° de facture</span><input value={v.numeroFacture} onChange={maj("numeroFacture")} required style={petit} autoFocus /></label>
        <label><span style={etiquette}>Date de la facture</span><input type="date" value={v.dateFacture} onChange={maj("dateFacture")} required style={petit} /></label>
        <label><span style={etiquette}>Montant, taxes incluses</span><ChampArgent value={v.montant} onChange={maj("montant")} placeholder={e.coutEstime != null ? argent(e.coutEstime * (1 + TAXES_QC)) : "0,00 $"} negatif={false} style={petit} /></label>
        <label style={{ gridColumn: "1 / -1" }}><span style={etiquette}>Poste{compta ? " (compte de dépenses)" : ""}</span>
          <select value={v.poste} onChange={maj("poste")} style={petit}>
            {postes.map((p) => <option key={p.code} value={p.code}>{p.numero} — {p.label}</option>)}
          </select>
        </label>
      </div>
      {compta && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={v.payee} onChange={maj("payee")} /> Déjà payée
          </label>
          {v.payee && (
            <select value={v.modePaiement} onChange={maj("modePaiement")} aria-label="Mode de paiement" style={{ ...champStyle, width: "auto", marginBottom: 0 }}>
              {modes.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}
            </select>
          )}
        </div>
      )}
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "10px 0 0" }}>
        {compta
          ? `La facture va aux comptes à payer, chez ce fournisseur, au poste choisi.${mentionTaxes ? ` ${mentionTaxes}` : ""}`
          : "Le module n'est pas relié à la comptabilité : la facture est notée ici (historique des travaux)."}
      </p>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
        <button type="submit" disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : compta ? "Inscrire aux comptes à payer" : "Inscrire la facture"}</button>
      </div>
    </form>
  );
}
