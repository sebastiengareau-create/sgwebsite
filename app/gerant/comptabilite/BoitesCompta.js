"use client";

// Les boîtes de la Comptabilité : accepter les transactions reconnues, fermer
// un mois, ajouter un compte, en renommer ou en retirer un, la fréquence des
// remises, supprimer une écriture. Styles : .fdt-boite, .cal-form, .cpt,
// globals.css.

import { useEffect, useState } from "react";
import { FREQUENCES, jourAbrege, nomMois, propositionBanque, sourceEcriture, texteEcriture } from "@/lib/comptaVisuel";
import { argent } from "@/lib/format";
import { envoyer } from "../employes/SortieOubliee";
import { Boite } from "../feuilles-temps/MorceauxFeuilles";
import { BoiteConfirmer } from "../paie/BoitesPaie";
import { Montant } from "./MorceauxCompta";
import { GENRES } from "./VuesCompta";

const API = "/api/comptabilite";

// Un geste envoyé au serveur : [occupe, erreur, agir(ce qu'il fait)]
function useGeste() {
  const [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const agir = async (faire) => { setOccupe(true); setErreur(""); try { await faire(); } catch (err) { setErreur(err.message); setOccupe(false); } };
  return [occupe, erreur, agir];
}
const Boutons = ({ occupe, erreur, texte, desactive, onFermer }) => (
  <>
    {erreur && <p className="large refus" role="alert">{erreur}</p>}
    <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="submit" className="plein" disabled={occupe || desactive}>{occupe ? "Un instant…" : texte}</button></div>
  </>
);

// Toutes les transactions reconnues, d'un coup ; chacune peut se décocher
export function BoiteReconnues({ transactions, onFermer, onFait }) {
  const [coches, setCoches] = useState(transactions.map((t) => t.id)), [occupe, erreur, agir] = useGeste(), choisies = transactions.filter((t) => coches.includes(t.id));
  const accepter = (e) => {
    e.preventDefault();
    agir(async () => {
      const { acceptees, erreurs } = await envoyer(`${API}/transactions-bancaires/associer-tout`, "POST", { suggestions: choisies.map((t) => ({ transactionId: t.id, ...t.suggestion })) });
      onFait(`${acceptees} transaction${acceptees > 1 ? "s classées" : " classée"}.${erreurs.length ? ` ${erreurs.length > 1 ? `${erreurs.length} restent` : "1 reste"} à classer : ${erreurs[0]}` : ""}`);
    });
  };
  return (
    <Boite titre="Accepter les transactions reconnues" sous="Celles déjà dans tes livres, et celles classées comme la dernière fois" onFermer={onFermer} large>
      <form className="cal-form corps" onSubmit={accepter}>
        <div className="large cpt-reconnues">
          {transactions.map((t) => (
            <label key={t.id}><input type="checkbox" checked={coches.includes(t.id)} onChange={() => setCoches((l) => (l.includes(t.id) ? l.filter((x) => x !== t.id) : [...l, t.id]))} /><span>{propositionBanque(t.suggestion).titre}<small>{t.description}, {jourAbrege(t.date)}</small></span><b><Montant v={t.montant} plus /></b></label>
          ))}
        </div>
        <Boutons {...{ occupe, erreur, onFermer }} texte={choisies.length > 1 ? `Accepter les ${choisies.length}` : "Accepter"} desactive={!choisies.length} />
      </form>
    </Boite>
  );
}

// etapes : ses étapes, pour rappeler celle, seulement conseillée, qui manque
export function BoiteFermer({ m, etapes = [], onFermer, onFait }) {
  const [annee, mois] = m.cle.split("-").map(Number), nom = nomMois(m.cle), [occupe, erreur, agir] = useGeste(), manque = etapes.filter((e) => !e.ok && !e.requis);
  return (
    <BoiteConfirmer titre={`Fermer ${nom} ${annee} ?`} bouton={`Fermer ${nom}`} {...{ occupe, erreur, onFermer }}
      texte={`${manque.length ? `Il manque encore : ${manque.map((e) => e.nom[0].toLowerCase() + e.nom.slice(1)).join(", ")}. C'est conseillé, pas obligatoire. ` : ""}Après la fermeture, les écritures de ce mois ne pourront plus être modifiées ni supprimées, et aucune nouvelle pièce datée de ce mois ne sera acceptée.`}
      onOui={() => agir(async () => { await envoyer(`${API}/periodes/${annee}/${mois}/fermer`, "POST"); onFait(`${nom[0].toUpperCase()}${nom.slice(1)} ${annee} est fermé.`); })} />
  );
}

// Un nouveau compte : le numéro est proposé selon son genre
export function BoiteCompte({ onFermer, onFait }) {
  const [v, setV] = useState({ type: "DEPENSE", nom: "", numero: "" }), [propose, setPropose] = useState(""), [occupe, erreur, agir] = useGeste();
  useEffect(() => {
    const arret = new AbortController();
    fetch(`${API}/comptes/prochain-numero?type=${v.type}`, { signal: arret.signal }).then((r) => r.json()).then((d) => setPropose(d.numero || "")).catch(() => {});
    return () => arret.abort();
  }, [v.type]);
  const numero = v.numero || propose, change = (cle) => (e) => setV({ ...v, [cle]: e.target.value });
  return (
    <Boite titre="Ajouter un compte" sous="Au plan comptable" onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={(e) => { e.preventDefault(); agir(async () => { await envoyer(`${API}/comptes`, "POST", { ...v, numero }); onFait(`Le compte ${numero}, ${v.nom.trim()}, est ajouté.`, numero.trim()); }); }}>
        <label className="large">Genre<select value={v.type} onChange={(e) => { setPropose(""); setV({ ...v, type: e.target.value, numero: "" }); }}>{GENRES.map(([cle, nom, sous]) => <option key={cle} value={cle}>{nom}{cle === "REVENU" || cle === "DEPENSE" ? "" : `, ${sous.toLowerCase()}`}</option>)}</select></label>
        <label className="large">Nom<input data-premier value={v.nom} placeholder="Publicité, frais de poste…" onChange={change("nom")} /></label>
        <label className="large">Numéro<input inputMode="numeric" value={numero} onChange={change("numero")} /></label>
        {v.type === "DEPENSE" && <p className="large aide">Il sera aussi offert comme poste de dépense dans les Comptes à payer.</p>}
        <Boutons {...{ occupe, erreur, onFermer }} texte="Ajouter" desactive={!v.nom.trim() || !numero.trim()} />
      </form>
    </Boite>
  );
}

// Renommer (le développeur) ou retirer (sans écriture) un compte
export function BoiteModifier({ c, peutRenommer, onFermer, onFait }) {
  const [nom, setNom] = useState(c.nom), [occupe, erreur, agir] = useGeste(), changer = (corps, texte) => agir(async () => { await envoyer(`${API}/comptes/${c.id}`, "PATCH", corps); onFait(texte); });
  if (!peutRenommer) return <BoiteConfirmer titre="Retirer ce compte ?" texte={`« ${c.nom} » n'a aucune écriture : il sera caché du plan comptable.`} bouton="Retirer" danger {...{ occupe, erreur, onFermer }} onOui={() => changer({ actif: false }, `« ${c.nom} » est retiré du plan comptable.`)} />;
  return (
    <Boite titre={`Compte ${c.numero}`} sous={c.nom} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={(e) => { e.preventDefault(); changer({ nom: nom.trim() }, "Le nom est changé partout."); }}>
        <label className="large">Nom<input data-premier value={nom} onChange={(e) => setNom(e.target.value)} /></label>
        {!c.nb && c.actif && <button type="button" className="large cpt-retirer" disabled={occupe} onClick={() => changer({ actif: false }, `« ${c.nom} » est retiré du plan comptable.`)}>Retirer du plan comptable (aucune écriture)</button>}
        <Boutons {...{ occupe, erreur, onFermer }} texte="Renommer" desactive={!nom.trim() || nom.trim() === c.nom} />
      </form>
    </Boite>
  );
}

// À quelle fréquence remettre. genre : retenues ou taxes
export function BoiteFrequence({ genre, valeur, onFermer, onFait }) {
  const [choix, setChoix] = useState(valeur), [occupe, erreur, agir] = useGeste(), taxes = genre === "taxes";
  return (
    <Boite titre={taxes ? "La TPS et la TVQ" : "Les retenues sur la paie"} sous="À quelle fréquence tu les remets" onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={(e) => { e.preventDefault(); agir(async () => { await envoyer("/api/parametres", "PATCH", { [FREQUENCES[genre].cle]: choix }); onFait("C'est réglé : les dates limites suivent."); }); }}>
        <div className="large cpt-choix">{Object.entries(FREQUENCES[genre].choix).map(([cle, nom]) => <label key={cle}><input type="radio" name="frequence" checked={choix === cle} onChange={() => setChoix(cle)} />{nom}<small>{{ retenues: { MENSUELLE: "Au plus tard le 15 du mois suivant", TRIMESTRIELLE: "Au plus tard le 15 du mois après le trimestre" }, taxes: { MENSUELLE: "Au plus tard à la fin du mois suivant", TRIMESTRIELLE: "Au plus tard un mois après le trimestre", ANNUELLE: "Au plus tard trois mois après l'année" } }[genre][cle]}</small></label>)}</div>
        <p className="large aide">Elle est écrite sur ton avis {taxes ? "de Revenu Québec" : "de l'ARC et de Revenu Québec"}. En cas de doute, demande à ton comptable.</p>
        <Boutons {...{ occupe, erreur, onFermer }} texte="Enregistrer" desactive={choix === valeur} />
      </form>
    </Boite>
  );
}

export function BoiteSupprimerEcriture({ e, onFermer, onFait }) {
  const [occupe, erreur, agir] = useGeste(), source = sourceEcriture(e.source);
  return (
    <BoiteConfirmer titre={`Supprimer l'écriture ${e.numero} ?`} bouton="Supprimer" danger {...{ occupe, erreur, onFermer }}
      texte={`« ${texteEcriture(e.description)} », ${argent(e.total)}. ${source.main ? "Elle disparaît de tes livres pour de bon." : `Attention : elle vient d'ailleurs (${source.nom.toLowerCase()}). La pièce restera, mais tes livres ne la compteront plus. Le mieux est de corriger la pièce elle-même.`}${e.conciliee ? " Elle est aussi reliée à ton relevé de banque." : ""}`}
      onOui={() => agir(async () => { await envoyer(`${API}/ecritures/${e.id}`, "DELETE"); onFait(`L'écriture ${e.numero} est supprimée.`); })} />
  );
}
