"use client";

// Les quatre vues de la Comptabilité : « À faire » (le plus pressant d'abord),
// « Résultats » (chaque mois d'une année), « Comptes » (le plan comptable et ses
// soldes à la fin d'un mois) et « Écritures » (celles d'un mois). Choisir une
// ligne ouvre son aperçu. Styles : .cpt, globals.css.

import { useState } from "react";
import { couleurGroupe, ETATS_MOIS, groupesAFaire, jourEcrit, nomMois, partsDuMois, sourceEcriture, totalMois, texteEcriture } from "@/lib/comptaVisuel";
import { estVr } from "@/lib/client";
import { Icone } from "../../components/StyleSection";
import { AMBRE, BLEU, GRIS, MAUVE, ORANGE, ROUGE, VERT } from "../paie/MorceauxPaie";
import { Bande, Montant, Part, Tuile } from "./MorceauxCompta";

const C = "/gerant/comptabilite", majuscule = (t) => t[0].toUpperCase() + t.slice(1);

// liste : listeAFaire ; prevision : lib/previsions.js ; conseil : du mois
export function VueAFaire({ liste, choisi, onChoisir, prevision, conseil, filtre }) {
  const projete = prevision.liquiditesProjetees, compte = [prevision.clientsARecevoir > 0 && "Clients à recevoir", prevision.fournisseursAPayer > 0 && "moins fournisseurs", prevision.paiePrevue > 0 && "moins la prochaine paie", prevision.taxesARemettre > 0 && "moins remises et taxes"].filter(Boolean);
  return (
    <div className="af">
      {liste.length > 0 && <div className="fdt-tete"><span>Quoi</span><span>Pour quand</span><span>Montant</span></div>}
      {groupesAFaire(liste).map((g) => (
        <div key={g.cle}>
          <p className="mois" style={{ "--c": g.couleur }}><i className="rond" />{g.nom} <span>{g.liste.length}</span></p>
          {g.liste.map((a) => (
            <button key={a.cle} id={`cpt-${a.cle}`} type="button" className="fdt-rang" aria-current={choisi === a.cle || undefined} onClick={() => onChoisir(a.cle)}>
              <Tuile icone={a.icone} couleur={couleurGroupe(a.groupe)} /><span className="qui"><b>{a.titre}</b><small>{a.sous}</small></span>
              <span className={`delai${a.delai.presse ? " presse" : ""}`}><b>{a.delai.gras}</b> {a.delai.reste}</span><span className="paye">{a.montant ? <b><Montant v={a.montant} /></b> : null}</span>
            </button>
          ))}
        </div>
      ))}
      {!filtre && (
        <>
          {!liste.length && <Bande icone="crochet" couleur={VERT} titre="Rien ne presse">Tes livres sont à jour. Les remises et la banque reviendront ici quand il y aura quelque chose à faire.</Bande>}
          {compte.length > 0 && <Bande icone="tendance" couleur={projete >= 0 ? VERT : ROUGE} bas titre={<>Si tout ça se réglait : <Montant v={projete} arrondi /> en banque</>} geste={{ texte: "Voir le calcul", page: `${C}/previsions` }}>{majuscule(compte.join(", "))}.</Bande>}
          {conseil && <Bande icone="calendrier" couleur={BLEU} bas titre={`Conseil de ${conseil.mois}`.replace(/de (?=[aào])/, "d'")} geste={{ texte: conseil.lien, page: conseil.href }}>{conseil.texte}</Bande>}
        </>
      )}
    </div>
  );
}

// mois : ceux de l'année montrée, du plus ancien au plus récent ; tous : sans la
// recherche (le total)
export function VueMois({ mois, tous, annee, choisi, onChoisir }) {
  const max = Math.max(1, ...tous.map((m) => Math.max(m.revenus, m.depenses))), total = totalMois(tous), legende = ["salaires", "pieces", "autres", "benefice"].map((cle) => tous.flatMap((m) => partsDuMois(m, estVr)).find((p) => p.cle === cle)).filter(Boolean);
  return (
    <div className="re">
      <div className="fdt-tete"><span>Mois</span><span className="gauche">Où va chaque dollar</span><span>Revenus</span><span>Dépenses</span><span>Bénéfice</span></div>
      {[...mois].reverse().map((m) => {
        const etat = ETATS_MOIS[m.etat], vide = m.etat === "VIDE";
        return (
          <button key={m.cle} id={`cpt-${m.cle}`} type="button" className="fdt-rang" aria-current={choisi === m.cle || undefined} onClick={() => onChoisir(m.cle)}>
            <span className={`cpt-mois${m.etat === "A_FERMER" ? " ouvert" : ""}`}><Icone nom={etat.icone} taille={15} /></span>
            <span className="qui"><b>{majuscule(nomMois(m.cle))}</b><small className={m.etat === "A_FERMER" ? "verif" : undefined}>{etat.nom}</small></span>
            <span className="paye">{vide ? <span className="rien">—</span> : <b className={m.benefice < 0 ? "perte" : undefined}><Montant v={m.benefice} arrondi /></b>}</span>
            <Part parts={partsDuMois(m, estVr)} max={max} /><span className="chiffre c-h">{!vide && <Montant v={m.revenus} arrondi />}</span><span className="chiffre c-b">{!vide && <Montant v={m.depenses} arrondi />}</span>
          </button>
        );
      })}
      <div className="fdt-rang fdt-pied"><span className="nom">Année {annee}</span><span className="paye"><b className={total.benefice < 0 ? "perte" : undefined}><Montant v={total.benefice} arrondi /></b></span><span className="chiffre c-h"><b><Montant v={total.revenus} arrondi /></b></span><span className="chiffre c-b"><b><Montant v={total.depenses} arrondi /></b></span></div>
      {legende.length > 0 && <p className="pai-legende">{legende.map((p) => <span key={p.cle}><i style={{ "--c": p.couleur }} />{p.nom}</span>)}</p>}
    </div>
  );
}

const DEPUIS = "Depuis le 1er janvier";
export const GENRES = [["ACTIF", "Actif", "Ce que tu as", BLEU], ["PASSIF", "Passif", "Ce que tu dois", AMBRE], ["CAPITAUX_PROPRES", "Capitaux propres", "Ta part", MAUVE], ["REVENU", "Revenus", DEPUIS, VERT], ["DEPENSE", "Dépenses", DEPUIS, ORANGE]];
// comptes : ceux trouvés ; soldes : soldesAu ; balance : equilibre ; complet :
// sans recherche (les comptes à zéro restent alors cachés)
export function VueComptes({ comptes, soldes, balance, complet, choisi, onChoisir, onResultats }) {
  const [plis, setPlis] = useState({}), [zeros, setZeros] = useState({});
  return (
    <div className="co">
      {complet && (balance.juste
        ? <Bande icone="balance" couleur={VERT} titre="Tes livres balancent" geste={{ texte: "Bilan", page: `${C}/bilan` }}>Actif <Montant v={balance.actif} arrondi /> = passif <Montant v={balance.passif} arrondi /> + ta part <Montant v={balance.part} arrondi /></Bande>
        : <Bande icone="alerte" couleur={ROUGE} titre={<>Tes livres ne balancent pas : écart de <Montant v={Math.abs(balance.ecart)} /></>} geste={{ texte: "Vérifier", page: `${C}/rapports/balance-verification` }}>Une écriture a sans doute un débit sans son crédit.</Bande>)}
      {GENRES.map(([type, nom, sous, couleur]) => {
        const siens = comptes.filter((c) => c.type === type), propres = type === "CAPITAUX_PROPRES" && complet;
        if (!siens.length && !propres) return null;
        const actifs = siens.filter((c) => !complet || zeros[type] || Math.abs(soldes[c.numero]) > 0.005), caches = siens.length - actifs.length, garde = propres ? balance.part - siens.reduce((t, c) => t + soldes[c.numero], 0) : 0;
        const max = Math.max(1, Math.abs(garde), ...siens.map((c) => Math.abs(soldes[c.numero]))), total = propres ? balance.part : siens.reduce((t, c) => t + soldes[c.numero], 0), ouvert = !plis[type];
        return (
          <div key={type}>
            <button type="button" className="mois" style={{ "--c": couleur }} aria-expanded={ouvert} onClick={() => setPlis({ ...plis, [type]: ouvert })}><i className="rond" />{nom} <span>{sous}</span><span className="total"><Montant v={total} /></span></button>
            {ouvert && (
              <>
                {actifs.map((c) => (
                  <button key={c.id} id={`cpt-${c.numero}`} type="button" className="fdt-rang" aria-current={choisi === c.numero || undefined} onClick={() => onChoisir(c.numero)}>
                    <span className="cpt-no">{c.numero}</span>
                    <span className="qui"><b>{c.nom}{type === "DEPENSE" && c.actif && <span className="cpt-genre">{c.typeCharge === "VARIABLE" ? "Variable" : "Fixe"}</span>}{!c.actif && <span className="cpt-genre">Retiré</span>}</b></span>
                    <span className="paye"><b><Montant v={soldes[c.numero]} /></b></span><Part parts={[{ cle: "part", nom: c.nom, montant: Math.abs(soldes[c.numero]), couleur: soldes[c.numero] < 0 ? GRIS : couleur }]} max={max} />
                  </button>
                ))}
                {propres && Math.abs(garde) > 0.005 && (
                  <button type="button" className="fdt-rang" onClick={onResultats}>
                    <span className="cpt-no">{"\u00a0"}</span><span className="qui"><b>{garde < 0 ? "Pertes jusqu'ici" : "Bénéfices jusqu'ici"}</b></span>
                    <span className="paye"><b><Montant v={garde} /></b></span><Part parts={[{ cle: "part", nom: "Bénéfices", montant: Math.abs(garde), couleur: garde < 0 ? GRIS : couleur }]} max={max} />
                  </button>
                )}
                {caches > 0 && <button type="button" className="cpt-plus" onClick={() => setZeros({ ...zeros, [type]: true })}>{caches > 1 ? `${caches} autres comptes, à zéro` : "1 autre compte, à zéro"}</button>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Le compte qui dit le mieux de quoi parle l'écriture : pas la banque, les
// clients, les fournisseurs ni les taxes, s'il y a autre chose
const COMMUNS = /^(10|11|2000|2010|21)/;
const enTexte = (nom = "") => (/^[A-Z]{2}/.test(nom) ? nom : nom.charAt(0).toLowerCase() + nom.slice(1)); // « TVQ à payer » garde ses majuscules
export const ligneParlante = (e) => e.lignes.find((l) => !COMMUNS.test(l.numero)) || e.lignes[0];
const PREMIERES = 60;
// ecritures : celles trouvées, la plus récente d'abord
export function VueEcritures({ ecritures, choisi, onChoisir }) {
  const [toutes, setToutes] = useState(false), rang = ecritures.findIndex((e) => e.id === choisi), montrees = toutes || rang >= PREMIERES ? ecritures : ecritures.slice(0, PREMIERES);
  const jours = [...new Set(montrees.map((e) => e.date))];
  return (
    <div className="ec">
      <div className="fdt-tete"><span>Écriture</span><span>Numéro</span><span>Montant</span></div>
      {jours.map((jour) => {
        const siennes = montrees.filter((e) => e.date === jour);
        return (
          <div key={jour}>
            <p className="mois">{jourEcrit(jour)} <span>{siennes.length}</span></p>
            {siennes.map((e) => {
              const source = sourceEcriture(e.source);
              return (
                <button key={e.id} id={`cpt-${e.id}`} type="button" className="fdt-rang" aria-current={choisi === e.id || undefined} onClick={() => onChoisir(e.id)}>
                  <Tuile icone={source.icone} couleur={source.couleur} /><span className="qui"><b>{texteEcriture(e.description)}</b><small>{source.nom}, {enTexte(ligneParlante(e)?.nom)}</small></span>
                  <span className="chiffre c-h">{e.numero}</span><span className="paye"><b><Montant v={e.total} /></b></span>
                </button>
              );
            })}
          </div>
        );
      })}
      {montrees.length < ecritures.length && <button type="button" className="cpt-plus" onClick={() => setToutes(true)}>Voir les {ecritures.length - montrees.length} autres</button>}
    </div>
  );
}
