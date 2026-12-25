"use client";

// Les trois vues de l'accueil des Employés : l'équipe (ce que fait chacun, ses
// heures du jour et de la semaine), la journée heure par heure, et les heures
// jour par jour de la semaine. Styles : .emp-rang, .emp-jour et .emp-sem,
// globals.css.

import { heureDecimale, libelleHeure } from "@/lib/calendrierVisuel";
import {
  ETATS_EMPLOYE as ETATS, ORDRE_ETATS, enCours, fenetreJournee, groupeEmploye, heureDe, heuresJour, heuresJours, jourCourt, quantieme, texteFait, texteHeures, texteOubli, titreSemaine,
} from "@/lib/employesVisuel";
import { estVr } from "@/lib/client";
import { Icone } from "../../components/StyleSection";
import { AvatarEmploye, ImageFait, Jauge, Piste, SEMAINE_NORMALE } from "./VisuelEmploye";

const VERT = "#2f8f4f";
const PAYEES = (acces) => (acces.quarts ? "Heures payées, comme aux Feuilles de temps : arrondi, ouverture et dîner compris" : "Heures poinçonnées");
const id = (e) => `employe-${e.id}`;
const Nom = ({ e, moi }) => <b title={e.nom}>{e.nom}{e.id === moi && <em> (toi)</em>}</b>;

// Commun aux trois : liste (déjà triée par groupe), choisi, moi, acces,
// nomsRoles, aujourdhui, semaine et passee (les jours de la paie), temps :
// { charge, maintenant }, onChoisir

export function VueEquipe({ liste, choisi, moi, acces, nomsRoles, aujourdhui, semaine, temps, onChoisir }) {
  const role = (e) => [nomsRoles[e.role], e.assignation].filter(Boolean).join(", ");
  if (!acces.pointage) {
    return liste.map((e) => (
      <button key={e.id} id={id(e)} type="button" className={`emp-rang simple${e.actif ? "" : " off"}`} aria-current={e.id === choisi || undefined} onClick={() => onChoisir(e)}>
        <AvatarEmploye e={e} acces={acces} />
        <span><Nom e={e} moi={moi} /><small>{e.actif ? role(e) : "Compte désactivé"}</small></span>
        <span className="joindre"><b>{e.telephone || "Aucun téléphone"}</b><small>{e.courriel}</small></span>
      </button>
    ));
  }
  return (
    <div>
      <div className="emp-tete" aria-hidden="true"><span /><span>Employé</span><span>En ce moment</span><span title={PAYEES(acces)}>Aujourd&apos;hui</span><span title={PAYEES(acces)}>Cette semaine</span></div>
      {ORDRE_ETATS.map((groupe) => {
        const leurs = liste.filter((e) => groupeEmploye(e, acces) === groupe);
        return leurs.length > 0 && [
          <p key={groupe} className="mois" style={{ "--c": ETATS[groupe].couleur }}><i className="rond" />{ETATS[groupe].nom}<span>{leurs.length}</span></p>,
          ...leurs.map((e) => {
            const fait = texteFait(e, { quarts: acces.quarts, vr: estVr, maintenant: temps.maintenant }), jour = heuresJour(e, aujourdhui, temps), sem = heuresJours(e, semaine, temps);
            return (
              <button key={e.id} id={id(e)} type="button" className={`emp-rang${e.actif ? "" : " off"}`} aria-current={e.id === choisi || undefined} onClick={() => onChoisir(e)}>
                <AvatarEmploye e={e} acces={acces} />
                <span><Nom e={e} moi={moi} /><small>{role(e)}</small></span>
                <span className="fait"><ImageFait fait={fait} /><span><b>{fait.titre}</b>{groupe === "VOIR" ? <small className="danger">{texteOubli(e.oublis[0], aujourdhui).court}</small> : <small>{fait.sous}</small>}</span></span>
                <span className="jour"><b>{jour ? texteHeures(jour) : "—"}</b><small>{e.journee.length ? `${enCours(e) ? "depuis" : "dès"} ${heureDe(e.journee[0].debut)}` : "\u00a0"}</small></span>
                <span className="sem"><b>{sem ? texteHeures(sem) : "—"}</b><Jauge part={(sem / SEMAINE_NORMALE) * 100} couleur={VERT} /></span>
              </button>
            );
          }),
        ];
      })}
    </div>
  );
}

// Ceux qui n'ont rien poinçonné de la semaine ni de la semaine passée ne
// prennent pas une ligne vide chacun
const avecPoincons = (liste) => liste.filter((e) => e.dernier || e.prevus.length);
function SansPoincon({ liste }) {
  const sans = liste.filter((e) => e.actif && !e.dernier && !e.prevus.length);
  return sans.length > 0 && <p className="emp-sans">Aucun poinçon cette semaine ni la semaine passée : {sans.map((e) => e.nom).join(", ")}.</p>;
}

export function VueJournee({ liste, choisi, moi, acces, nomsRoles, aujourdhui, regles, temps, onChoisir }) {
  const montres = avecPoincons(liste), { maintenant } = temps;
  const fenetre = fenetreJournee(aujourdhui, regles, montres, maintenant), { debut, fin } = fenetre, ici = heureDecimale(maintenant);
  const pct = (h) => `${((h - debut) / (fin - debut)) * 100}%`, genres = new Set(montres.flatMap((e) => e.journee.map((s) => s.genre)));
  return (
    <>
      <div className="emp-jour">
        <div className="heures" aria-hidden="true">
          {Array.from({ length: fin - debut }, (_, i) => debut + i).map((h) => <span key={h} style={{ left: pct(h) }}>{h > debut && Math.abs(h - ici) >= 0.75 && libelleHeure(h)}</span>)}
          {ici >= debut && ici <= fin && <span className="mnt" style={{ left: pct(ici) }}>{heureDe(maintenant)}</span>}
        </div>
        {montres.map((e) => {
          const jour = heuresJour(e, aujourdhui, temps);
          return (
            <button key={e.id} id={id(e)} type="button" className="emp-ligne" aria-current={e.id === choisi || undefined} onClick={() => onChoisir(e)}>
              <span className="qui"><AvatarEmploye e={e} acces={acces} /><span><Nom e={e} moi={moi} /><small>{e.assignation || nomsRoles[e.role]}</small></span></span>
              <Piste e={e} fenetre={fenetre} maintenant={maintenant} textes />
              <span className="total" title={PAYEES(acces)}>{jour ? texteHeures(jour) : "—"}</span>
            </button>
          );
        })}
      </div>
      <p className="emp-legende">
        {acces.bons && <span><i className="bon" />Sur un bon</span>}
        {genres.has("interne") && <span><i className="interne" />Tâche interne</span>}
        {acces.quarts && <span><i className="poste" />En poste</span>}
        {acces.quarts && <span><i className="pause" />Pause</span>}
        {fenetre.diner && <span><i className="diner" />Dîner</span>}
        {montres.some((e) => e.prevus.length) && <span><i className="prevu" />Prévu au calendrier</span>}
      </p>
      <SansPoincon liste={liste} />
    </>
  );
}

const enPlus = (heures) => Math.max(0, heures - SEMAINE_NORMALE);

// jours : ceux à montrer (joursMontres)
export function VueSemaine({ liste, jours, choisi, moi, acces, aujourdhui, semaine, passee, temps, onChoisir }) {
  const montres = avecPoincons(liste);
  const somme = (cles) => montres.reduce((t, e) => t + heuresJours(e, cles, temps), 0), dit = (h) => (h ? texteHeures(h) : "—");
  const Passe = ({ e }) => { const h = heuresJours(e, passee, temps); return <>{h ? texteHeures(h) : <span className="rien">—</span>}{enPlus(h) > 1 / 120 && <small>{texteHeures(enPlus(h))} en plus</small>}</>; };
  return (
    <>
      <div className="emp-defile">
        <table className="emp-sem">
          <thead>
            <tr>
              <th scope="col">{titreSemaine(jours)}</th>
              {jours.map((j) => <th key={j} scope="col" className={`${j > aujourdhui ? "futur" : ""}${j === aujourdhui ? " auj" : j < aujourdhui ? " avant" : ""}`.trim()}>{jourCourt(j)} <b>{quantieme(j)}</b></th>)}
              <th scope="col" className="tot">Total</th><th scope="col" className="passee">Semaine passée</th>
            </tr>
          </thead>
          <tbody>
            {montres.map((e) => {
              const total = heuresJours(e, semaine, temps);
              return (
                <tr key={e.id} aria-current={e.id === choisi || undefined} onClick={() => onChoisir(e)}>
                  <td><button type="button" id={id(e)} className="qui"><AvatarEmploye e={e} acces={acces} /><Nom e={e} moi={moi} /></button></td>
                  {jours.map((j) => {
                    const h = heuresJour(e, j, temps), oubli = e.oublis.find((o) => o.jour === j), vif = e.jours[j]?.vif;
                    return (
                      <td key={j} className={j > aujourdhui ? "futur" : j < aujourdhui ? "avant" : undefined}>
                        {oubli ? <span className="case voir" title={texteOubli(oubli, aujourdhui).court}><Icone nom="alerte" taille={13} />{h ? texteHeures(h) : "?"}</span>
                          : h ? <span className={`case${vif ? " vif" : ""}`} title={vif ? "Encore en cours" : undefined} style={{ "--f": `${Math.round(Math.min(h, 10) * 3)}%` }}>{texteHeures(h)}</span> : <span className="rien">—</span>}
                      </td>
                    );
                  })}
                  <td className="tot"><b>{dit(total)}{enPlus(total) > 1 / 120 && <small> dont {texteHeures(enPlus(total))} en plus</small>}</b><Jauge part={(total / SEMAINE_NORMALE) * 100} couleur={enPlus(total) ? "#c98a0c" : VERT} /></td>
                  <td className="passee"><Passe e={e} /></td>
                </tr>
              );
            })}
          </tbody>
          {montres.length > 1 && (
            <tfoot><tr>
              <td>Au total</td>
              {jours.map((j) => <td key={j} className={j > aujourdhui ? "futur" : j < aujourdhui ? "avant" : undefined}>{j > aujourdhui ? "" : dit(somme([j]))}</td>)}
              <td className="tot">{dit(somme(semaine))}</td><td className="passee">{dit(somme(passee))}</td>
            </tr></tfoot>
          )}
        </table>
      </div>
      <p className="emp-legende">{acces.quarts && "Heures payées, comme aux Feuilles de temps. "}La semaine va du dimanche au samedi, comme pour la paie. « En plus » : au-delà de {SEMAINE_NORMALE} heures.{montres.some((e) => e.oublis.some((o) => jours.includes(o.jour))) && " En rouge : un poinçon à vérifier."}</p>
      <SansPoincon liste={liste} />
    </>
  );
}
