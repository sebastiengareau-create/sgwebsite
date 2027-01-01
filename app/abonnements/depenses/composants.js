"use client";

// Une dépense engagée pour des clients des abonnements (la facture d'un
// fournisseur, répartie entre eux) : son formulaire, commun à la page Dépenses et
// à la fiche d'un client.

import { useEffect, useRef, useState } from "react";
import { MODES_PAIEMENT } from "@/lib/modesPaiement";
import { CATEGORIES_DEPENSE_ABO, ajouterMois, argent, arrondi, aujourdhuiQuebec, completerParts, coutDepense, jourISO, lireMontant, trouver } from "@/lib/abonnementsCalculs";
import { Colonne, Tete } from "../../components/CarteDossier";
import ChampArgent from "../../components/ChampArgent";
import { Case, Champ, Icone, envoyer } from "../ui";

const texteDe = (n) => (n || n === 0 ? Number(n).toFixed(2) : "");

// Dépense enregistrée, ou modèle du mois suivant → valeurs du formulaire
function valeursDe(d, clientId, dupliquer) {
  if (!d) return { date: aujourdhuiQuebec(), categorie: "HEBERGEMENT", description: "", fournisseurId: "", payeA: "", reference: "", montant: "", tpsPayee: "", tvqPayee: "", note: "", parts: clientId ? [{ clientId, montant: "" }] : [], payee: false, modePaiement: "CARTE_CREDIT" };
  const seul = d.parts.length === 1 && arrondi(d.parts[0].montant) === coutDepense(d);
  return {
    date: dupliquer ? ajouterMois(jourISO(d.date), 1) : jourISO(d.date), categorie: d.categorie, description: d.description, fournisseurId: d.fournisseurId || "", payeA: d.fournisseurId ? "" : d.payeA || "",
    reference: dupliquer ? "" : d.reference || "", montant: texteDe(d.montant), tpsPayee: d.tpsPayee ? texteDe(d.tpsPayee) : "", tvqPayee: d.tvqPayee ? texteDe(d.tvqPayee) : "", note: dupliquer ? "" : d.note || "",
    // Une seule part qui prend tout : laissée vide, elle suit le montant
    parts: d.parts.map((p) => ({ clientId: p.clientId, montant: seul ? "" : texteDe(p.montant) })), payee: false, modePaiement: "CARTE_CREDIT",
  };
}

// depense : à corriger, ou modèle (dupliquer) ; clientId : client choisi d'avance
export function FormulaireDepense({ depense, dupliquer, clients, fournisseurs, taxes, lienActif, clientId, onFini, onAnnuler }) {
  const corriger = depense && !dupliquer, cadre = useRef(null);
  const [v, setV] = useState(() => valeursDe(depense, clientId, dupliquer));
  const [autre, setAutre] = useState(Boolean(depense && !depense.fournisseurId && depense.payeA));
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const maj = (cle, x) => setV((a) => ({ ...a, [cle]: x })), majPart = (i, cle, x) => setV((a) => ({ ...a, parts: a.parts.map((p, j) => (j === i ? { ...p, [cle]: x } : p)) }));
  const champ = (cle) => ({ className: "champ", value: v[cle], onChange: (e) => maj(cle, e.target.value) });
  useEffect(() => { if (window.innerWidth >= 1100) cadre.current.querySelector("[data-premier]")?.focus({ preventScroll: true }); }, []);

  // Les parts laissées vides se partagent le reste, comme au serveur
  const cout = coutDepense({ montant: lireMontant(v.montant) || 0, tpsPayee: lireMontant(v.tpsPayee) || 0, tvqPayee: lireMontant(v.tvqPayee) || 0 });
  const finales = completerParts(Number.isNaN(cout) ? 0 : cout, v.parts).map((p) => ({ clientId: p.clientId, montant: String(p.montant) }));
  let k = 0;
  const calcule = v.parts.map((p) => (p.clientId ? finales[k++]?.montant : null));
  const attribue = arrondi(finales.reduce((s, p) => s + (lireMontant(p.montant) || 0), 0)), generaux = arrondi(cout - attribue), actifs = clients.filter((c) => c.actif);

  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    try {
      onFini(await envoyer(`/api/abonnements/depenses${corriger ? `/${depense.id}` : ""}`, corriger ? "PATCH" : "POST", { ...v, parts: finales, fournisseurId: autre ? "" : v.fournisseurId, payeA: autre ? v.payeA : "", ...(corriger ? { payee: undefined, modePaiement: undefined } : {}) }));
    } catch (err) {
      setErreur(err.message);
      setEnCours(false);
    }
  }
  return (
    <form ref={cadre} className="bon-carte emp-nouveau abo-depense" onSubmit={enregistrer}>
      <Tete icone="etiquette" titre={corriger ? "Corriger la dépense" : dupliquer ? "La dépense du mois suivant" : "Nouvelle dépense"} />
      <div className="colonnes trois">
        <Colonne icone="document" titre="La facture" cle="facture">
          <Champ label="Ce que c'est" large><input data-premier {...champ("description")} placeholder={v.categorie === "HEBERGEMENT" ? "Hébergement Railway, novembre" : "Ce qui a été acheté"} /></Champ>
          <Champ label="Genre"><select {...champ("categorie")} title={trouver(CATEGORIES_DEPENSE_ABO, v.categorie)?.aide}>{CATEGORIES_DEPENSE_ABO.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select></Champ>
          <Champ label="Date"><input type="date" max="9999-12-31" {...champ("date")} /></Champ>
          <Champ label="Fournisseur" large groupe>
            {autre ? <div className="avec-bouton"><input aria-label="Nom du fournisseur" autoFocus={!depense} {...champ("payeA")} placeholder="Nom du fournisseur" /><button type="button" className="bon-bouton" onClick={() => setAutre(false)} aria-label="Choisir dans la liste" title="Choisir dans la liste"><Icone nom="liste" taille={17} /></button></div>
              : <select aria-label="Fournisseur" className="champ" value={v.fournisseurId} onChange={(e) => (e.target.value === "__autre" ? setAutre(true) : maj("fournisseurId", e.target.value))}><option value="">Choisir…</option>{fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}<option value="__autre">Nouveau fournisseur…</option></select>}
            {autre && <small className="mot">Sa fiche sera créée dans Fournisseurs, ou retrouvée si elle existe.</small>}
          </Champ>
        </Colonne>
        <Colonne icone="monnaie" titre="Combien" cle="montants">
          <Champ label={taxes ? "Total, taxes comprises" : "Total"} large><ChampArgent {...champ("montant")} placeholder="0,00 $" /></Champ>
          {taxes && <Champ label="TPS payée"><ChampArgent {...champ("tpsPayee")} placeholder="0,00 $" /></Champ>}
          {taxes && <Champ label="TVQ payée"><ChampArgent {...champ("tvqPayee")} placeholder="0,00 $" /></Champ>}
          <Champ label="Numéro de la facture" large><input {...champ("reference")} placeholder="Facultatif" /></Champ>
          <Champ label="Note" large><textarea rows={2} {...champ("note")} placeholder="Facultatif" /></Champ>
          {!corriger && lienActif && <div className="large"><Case coche={v.payee} onChange={(x) => maj("payee", x)} aide={v.payee ? "Inscrite payée aux comptes à payer." : "Sinon, elle attend aux comptes à payer."}>Déjà payée</Case>{v.payee && <select aria-label="Mode de paiement" {...champ("modePaiement")}>{MODES_PAIEMENT.map((m) => <option key={m.valeur} value={m.valeur}>{m.label}</option>)}</select>}</div>}
        </Colonne>
        <Colonne icone="utilisateurs" titre="Pour quels clients" cle="clients">
          <div className="large abo-parts">
            {v.parts.map((p, i) => (
              <div key={i}>
                <select className="champ" aria-label={`Client ${i + 1}`} value={p.clientId} onChange={(e) => majPart(i, "clientId", e.target.value)}><option value="">Choisir…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.actif ? "" : " (inactif)"}</option>)}</select>
                <ChampArgent className="champ" aria-label={`Sa part, client ${i + 1}`} value={p.montant} onChange={(e) => majPart(i, "montant", e.target.value)} placeholder={calcule[i] && cout > 0 ? argent(lireMontant(calcule[i])) : "Le reste"} />
                <button type="button" aria-label={`Retirer le client ${i + 1}`} title="Retirer" onClick={() => maj("parts", v.parts.filter((_, j) => j !== i))}><Icone nom="poubelle" taille={16} /></button>
              </div>
            ))}
            {!v.parts.length && <small className="mot">Aucun client : elle reste aux frais généraux.</small>}
            <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => maj("parts", [...v.parts, { clientId: "", montant: "" }])}><Icone nom="plus" taille={15} />Un client</button>{actifs.length > 1 && <button type="button" className="bon-bouton" onClick={() => maj("parts", actifs.map((c) => ({ clientId: c.id, montant: "" })))}>Tous les actifs ({actifs.length})</button>}</div>
            {v.parts.length > 0 && <small className="mot">Une part laissée vide partage le reste également.{taxes && " La TPS et la TVQ récupérables ne se répartissent pas."}</small>}
            {cout > 0 && v.parts.length > 0 && <small className={`mot${generaux < -0.004 ? " trop" : ""}`}>{generaux < -0.004 ? `Les parts dépassent le coût de ${argent(-generaux)}.` : <>Attribué : <b>{argent(attribue)}</b>{generaux > 0.004 && <>, frais généraux : <b>{argent(generaux)}</b></>}</>}</small>}
          </div>
        </Colonne>
      </div>
      <footer>
        {erreur && <p role="alert"><Icone nom="alerte" taille={17} />{erreur}</p>}
        <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="bon-bouton plein" disabled={enCours}>{enCours ? "Un instant…" : corriger ? "Enregistrer" : "Ajouter la dépense"}</button>
      </footer>
    </form>
  );
}
