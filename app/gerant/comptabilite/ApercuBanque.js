"use client";

// La banque à classer, dans l'aperçu de la Comptabilité : une transaction à la
// fois, avec ce que l'appli propose (l'écriture ou la facture du même montant,
// ou comme la dernière fois). « C'est ça » l'accepte, « Autre poste » ouvre les
// mêmes panneaux que la page Transactions bancaires, « Ignorer » la met de côté.
// Chaque geste peut s'annuler. Styles : .cpt-tx, globals.css.

import { useState } from "react";
import { jourAbrege, propositionBanque } from "@/lib/comptaVisuel";
import { Icone } from "../../components/StyleSection";
import { envoyer } from "../employes/SortieOubliee";
import { Cadre } from "../paie/MorceauxPaie";
import { Montant } from "./MorceauxCompta";
import { PanneauAjouter, PanneauTransfert, PanneauTrouver, accepterSuggestion } from "./transactions-bancaires/PanneauxTransaction";

const C = "/gerant/comptabilite", SUITE = 25; // transactions montrées sous la première
const reconnue = (t) => !!propositionBanque(t.suggestion)?.sure;

// banque : le compte ; transactions : les siennes, à classer ; classer : ce
// qu'il faut pour les autres postes ; autres : les autres comptes de banque ;
// avis : { texte, annuler } ; onFait(texte, { annuler }) ; onReconnues(liste)
export default function ApercuBanque({ banque, transactions, classer, autres, ouvert, onFermer, avis, onFait, onReconnues }) {
  const [passees, setPassees] = useState([]), [choix, setChoix] = useState(null), [mode, setMode] = useState(""), [occupe, setOccupe] = useState(false), [refus, setRefus] = useState("");
  // Celles qu'on vient de classer partent tout de suite, avant la relecture
  const liste = transactions.filter((t) => !passees.includes(t.id)), t = liste.find((x) => x.id === choix) || liste[0], suite = liste.filter((x) => x !== t), sures = liste.filter(reconnue), p = propositionBanque(t?.suggestion);
  const prendre = (id) => { setChoix(id); setMode(""); setRefus(""); };

  async function agir(corps, fait) {
    setOccupe(true); setRefus("");
    const id = t.id, nom = t.description;
    try {
      await envoyer(`/api/comptabilite/transactions-bancaires/${id}`, "POST", corps);
      setPassees((l) => [...l, id]); prendre(suite[Math.max(0, liste.indexOf(t))]?.id || null);
      onFait(`${nom} : ${fait}`, { annuler: async () => { await envoyer(`/api/comptabilite/transactions-bancaires/${id}`, "POST", { action: "annuler" }); setPassees((l) => l.filter((x) => x !== id)); prendre(id); } });
    } catch (err) { setRefus(err.message); }
    setOccupe(false);
  }
  const versPage = `${C}/transactions-bancaires?compte=${banque.id}`;
  return (
    <Cadre titre={transactions.length > 1 ? "Transactions à classer" : "Transaction à classer"} sous={`${banque.nom}${banque.releve ? `, relevé jusqu'au ${jourAbrege(banque.releve)}` : ""}`} statut={{ classe: "attente", icone: "echange", nom: String(liste.length) }}
      {...{ ouvert, onFermer, avis, refus }}
      principal={sures.length > 1 ? { icone: "crochet", texte: `Accepter les ${sures.length} reconnues`, vert: true, desactive: occupe, onClick: () => onReconnues(sures) } : { icone: "echange", texte: "Ouvrir la banque", page: versPage }}
      autres={[{ icone: "document", texte: "Importer", page: versPage }, { icone: "liste", texte: "Concilier", page: `${C}/rapprochement?compte=${banque.id}` }, { icone: "livre", texte: "Classées", page: `${versPage}&onglet=examinees` }]}>
      {!t && <p className="cpt-attente">Tout est classé. Un instant…</p>}
      {t && (
        <div className="bloc cpt-tx" aria-busy={occupe}>
          <div className="haut"><span>{jourAbrege(t.date)}{t.reference ? `, réf. ${t.reference}` : ""}</span><span>{liste.length > 1 ? `${liste.indexOf(t) + 1} de ${liste.length}` : "La dernière"}</span></div>
          <div className="quoi"><b>{t.description}</b><b><Montant v={t.montant} plus /></b></div>
          {p ? <div className={`propose${p.sure ? "" : " doute"}`}><i><Icone nom={p.sure ? "crochet" : "loupe"} taille={19} /></i><span>{p.titre}</span><small>{p.sous}</small></div> : <div className="propose rien"><i><Icone nom="crayon" taille={19} /></i><span>Pas encore reconnue</span><small>Dis à quoi elle correspond : la prochaine le sera.</small></div>}
          <div className="choix">
            {p && <button type="button" className="oui" disabled={occupe} onClick={() => agir(accepterSuggestion(t.suggestion), "c'est classé.")}>{occupe && !mode ? "Un instant…" : "C'est ça"}</button>}
            <button type="button" className={p ? undefined : "plein"} aria-expanded={!!mode} disabled={occupe} onClick={() => setMode(mode ? "" : "ajouter")}>{p ? "Autre poste" : "Choisir le poste"}</button>
            <button type="button" disabled={occupe} onClick={() => agir({ action: "exclure" }, "mise de côté.")}>Ignorer</button>
          </div>
          {mode && (
            <div className="autre" key={t.id}>
              <div className="genres" role="group" aria-label="Comment la classer">{[["ajouter", "Un poste"], ["trouver", "Déjà aux livres"], autres.length && ["transfert", "Un transfert"]].filter(Boolean).map(([cle, nom]) => <button key={cle} type="button" aria-pressed={mode === cle} onClick={() => setMode(cle)}>{nom}</button>)}</div>
              {mode === "ajouter" && <PanneauAjouter t={t} {...classer} enCours={occupe} onEnvoyer={(corps) => agir(corps, "c'est classé.")} />}
              {mode === "trouver" && <PanneauTrouver t={t} enCours={occupe} onEnvoyer={(corps) => agir(corps, "reliée à tes livres.")} />}
              {mode === "transfert" && <PanneauTransfert t={t} autresComptes={autres} enCours={occupe} onEnvoyer={(corps) => agir(corps, "transfert noté.")} />}
            </div>
          )}
        </div>
      )}
      {suite.length > 0 && (
        <div className="bloc cpt-liste">
          <p className="sem">Ensuite<b>{suite.length}</b></p>
          {suite.slice(0, SUITE).map((x) => { const q = propositionBanque(x.suggestion); return <button key={x.id} type="button" disabled={occupe} onClick={() => prendre(x.id)}><span>{x.description}</span><b><Montant v={x.montant} plus /></b><small className={q?.sure ? "oui" : undefined}>{q ? q.titre : "À classer toi-même"}{q && !q.sure ? ", à vérifier" : ""}</small></button>; })}
          {suite.length > SUITE && <p className="note">Et {suite.length - SUITE} autres ensuite.</p>}
        </div>
      )}
    </Cadre>
  );
}
