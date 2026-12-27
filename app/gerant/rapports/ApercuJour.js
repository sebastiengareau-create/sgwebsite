"use client";

// La journée de quelqu'un, à côté de la liste : son poinçon à vérifier (réglé
// d'un clic), ce qui est poinçonné de ses heures, ce qu'il rapporte et coûte, et
// chaque poinçon avec son bon. Les tâches internes s'ajustent, et ses heures se
// changent quand elles ne sont pas celles de l'horaire. Styles : .fdt-apercu,
// .prd, globals.css.

import Link from "next/link";
import { texteHeures, texteOubli } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { argent } from "@/lib/format";
import { COULEURS_RATIO, ETATS_JOUR, etatJour, nomEtat, PARTS_JOUR, poinconsDe, repartitionJour } from "@/lib/productiviteVisuel";
import { dateDite, jourComplet } from "@/lib/quartsVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { Icone } from "../../components/StyleSection";
import SortieOubliee, { envoyer, useSortieOubliee } from "../employes/SortieOubliee";
import { Cadre, Lignes, M } from "../paie/MorceauxPaie";
import { Frise, PAGE_RENTABILITE, peinture, plage, pourcent, useGeste } from "./MorceauxProductivite";

const SOURCES = { HORAIRE: "à l'horaire", POSTE: "pointées au poste", SAISIE: "entrées à la main" };
const parQui = (x, moi) => `${x.par ? ` par ${x.par === moi ? "toi" : x.par}` : ""}, le ${dateDite(cleJourQuebec(x.le))}`;

// p : la personne ; contexte : { jour, aujourdhui, fenetre, heures,
// nomsRoles } ; onInterne(poincon) : l'ajuster, ou en ajouter un ; onHeures :
// ses heures ; moi : le nom de la personne connectée ; onFait(texte)
export default function ApercuJour({ p, taux, contexte, acces, moi, ouvert, onFermer, avis, onFait, onInterne, onHeures }) {
  const { jour, aujourdhui, nomsRoles } = contexte, ceJour = jour === aujourdhui, etat = etatJour(p), prenom = prenomDe(p.nom);
  const { occupe, refus, agir } = useGeste(onFait), oubli = p.oublis[0], sortie = useSortieOubliee(oubli, agir);
  const parts = repartitionJour(p), poincons = poinconsDe(p), venir = p.heuresJour - p.payees, manque = p.nonPoinconne > 0.02;
  const principal = oubli ? { icone: "horloge", texte: texteOubli(oubli, aujourdhui).action, onClick: sortie.choisirHeure } : p.absent ? { icone: "horloge", texte: "Entrer ses heures", onClick: onHeures } : { icone: "plus", texte: "Ajouter un poinçon interne", onClick: () => onInterne(null) };
  const autres = [
    p.compte && (oubli || p.absent) && { icone: "plus", texte: "Poinçon interne", onClick: () => onInterne(null) }, 
    acces.rentabilite && !p.absent && { icone: "balance", texte: "Rentabilité", page: `${PAGE_RENTABILITE}?employe=${p.id}` }, acces.employes && { icone: "personne", texte: "Sa fiche", page: `/gerant/employes?voir=${p.id}` },
  ];
  return (
    <Cadre titre={p.nom} sous={`${nomsRoles[p.role]}, ${jourComplet(jour)}`} statut={{ ...ETATS_JOUR[etat], nom: nomEtat(etat, { ceJour }) }} {...{ ouvert, onFermer, avis, refus, principal, autres }}>
      {oubli && <SortieOubliee {...{ oublis: p.oublis, aujourdhui, sortie, occupe }} suite={!oubli.fin && <p>S&apos;il y travaille encore : <button type="button" disabled={occupe} onClick={() => agir(() => envoyer("/api/poincons-oublies", "PATCH", { type: oubli.genre, id: oubli.id, accepter: true }), "Vérifié : il y travaille encore. Si ce poinçon est encore ouvert demain, il reviendra ici.")}>C&apos;est correct</button></p>} />}
      {p.absent ? p.compte && (
        <div className="bloc prd-absent"><Icone nom="personne" taille={22} /><p><b>{ceJour ? "Rien de poinçonné aujourd'hui" : "Rien de poinçonné ce jour-là"}</b>Il ne compte pas dans les chiffres. S&apos;il a travaillé sans poinçonner, entre ses heures ou ajoute ses tâches internes.</p></div>
      ) : (
        <>
          <div className="bloc fdt-payer">
            <div className="gros"><b style={{ color: `color-mix(in srgb, ${COULEURS_RATIO[p.niveau]} 80%, var(--text))` }}>{p.ratio === null ? texteHeures(p.bons + p.internes) : pourcent(p.ratio)}</b><span>{p.ratio === null ? "poinçonnées" : `de ses ${texteHeures(p.payees)} poinçonnées`}</span></div>
            <div className="fdt-barre" aria-hidden="true">{parts.map((x) => <i key={x.cle} style={{ flexGrow: x.pour, "--c": PARTS_JOUR[x.cle].couleur }} />)}</div>
            <ul>
              {parts.map((x) => <li key={x.cle}><i style={{ "--c": PARTS_JOUR[x.cle].couleur }} />{PARTS_JOUR[x.cle].nom}<b>{texteHeures(x.heures)}</b></li>)}
              <li><Icone nom="horloge" taille={15} /><span>Sa journée <small>{texteHeures(p.heuresJour)} {SOURCES[p.source]}{venir > 0.02 ? `, dont ${texteHeures(venir)} à venir` : ""}</small></span><button type="button" onClick={onHeures}>Changer</button></li>
            </ul>
            {manque && <p className="prd-manque">{texteHeures(p.nonPoinconne)} sans poinçon : <M>{argent(p.nonPoinconne * taux.cout)}</M> de temps payé que rien n&apos;explique. <button type="button" onClick={() => onInterne(null)}>Ajouter un poinçon</button></p>}
            {p.heuresJour > 0 && p.bons + p.internes > p.payees + 0.25 && <p className="prd-manque">Ses poinçons dépassent ses heures payées de {texteHeures(p.bons + p.internes - p.payees)}{"\u00a0"}: un poinçon trop long, ou des heures à corriger. <button type="button" onClick={onHeures}>Ses heures</button></p>}
            {p.heuresJour === 0 && <p className="prd-manque">Rien n&apos;est prévu à l&apos;horaire ce jour-là, alors son temps ne coûte rien ici. <button type="button" onClick={onHeures}>Entrer ses heures</button></p>}
          </div>
          <div className="bloc prd-argent">
            <Lignes total={["Marge", <span key="m" className={p.marge < 0 ? "perte" : "gain"}><M>{argent(p.marge)}</M>{p.revenu > 0 && <small>{pourcent((p.marge / p.revenu) * 100)}</small>}</span>]}
              l={[["Revenu", `${texteHeures(p.bons)} à ${argent(taux.client)}`, p.revenu], ["Coût", `${texteHeures(p.payees)} à ${argent(taux.cout)}`, p.cout], p.internes > 0.005 && ["Dont l'interne", texteHeures(p.internes), p.coutInternes]]} />
          </div>
          {poincons.length > 0 && (
            <div className="bloc prd-journee">
              <h3>Sa journée</h3>
              <Frise p={p} {...contexte} heuresEcrites />
              <ul>
                {poincons.map((x) => (
                  <li key={x.id}>
                    <i {...peinture(x)} aria-hidden="true" />
                    <span>
                      {x.genre === "bon" ? <><Link href={`/bons/${x.bon.id}`}>Bon {x.bon.numero}{x.bon.client && `, ${x.bon.client}`}</Link><span>{x.nbTaches > 1 && `${x.rang}. `}{x.travail}</span></> : <><b>{x.travail}</b><span>Tâche interne, <M>{argent(x.heures * taux.cout)}</M></span></>}
                      <small className={x.suspect ? "voir" : undefined}>{plage(x)}</small>
                      {x.verifie && <small><Icone nom="crochet" taille={12} /> Vérifié{parQui(x.verifie, moi)}</small>}
                      {x.ajoute && <small>Ajouté{parQui(x.ajoute, moi)}</small>}
                      {x.ajuste && <small>Ajusté{parQui(x.ajuste, moi)}</small>}
                    </span>
                    <span className="duree"><b>{texteHeures(x.heures)}</b>{x.genre === "interne" && <button type="button" onClick={() => onInterne(x)} aria-label={`Ajuster ${x.travail}`}>Ajuster</button>}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!poincons.length && <p className="attente">{prenom} n&apos;a rien poinçonné : sa journée coûte, sans rien rapporter.</p>}
        </>
      )}
    </Cadre>
  );
}
