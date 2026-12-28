"use client";

// La feuille de quelqu'un, à côté de la liste : ce qui est à corriger (réglé
// d'un clic quand c'est une sortie ou un dîner sans fin, ou accepté tel quel),
// ce qui ne correspond plus à sa paie déjà faite (SaPaie),
// ses heures à payer et sa prime, chaque jour avec ses pointages, et où va son
// temps. Styles : .fdt-apercu, globals.css.

import { Fragment, useState } from "react";
import Link from "next/link";
import { libelleHeure, enHeures } from "@/lib/calendrierVisuel";
import { finChoisie, heureDe, numeroCourt, texteHeures, texteOubli } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import {
  COULEURS_QUART, ETATS_FEUILLE as ETATS, LIBELLES_QUART, caseDuJour, etatFeuille, fenetreChronologie, ferieDuJour, heuresAPayer, heuresDuJourAPayer, heuresNormalesFaites, jourDit,
  ecartEnClair, oubliDeSortie, partDuTravail, problemesFeuille, quantieme, retoursProposes,
} from "@/lib/quartsVisuel";
import { numeroTexto } from "@/lib/textos";
import BoutonTexto from "../../components/BoutonTexto";
import { Icone } from "../../components/StyleSection";
import { usePanneauApercu } from "../../components/usePanneauApercu";
import SortieOubliee, { envoyer, useSortieOubliee } from "../employes/SortieOubliee";
import { Piste, Plage } from "./MorceauxFeuilles";
import { lienPaie, lienRefaire } from "./SignePaie";

const VERT = "#2f8f4f", ORANGE = "#c2611f", BLEU = "#3b74c9", GRIS = "#b9bfc8";
const JOUR_COURT = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", weekday: "short" });
const argent = (n) => `${n.toLocaleString("fr-CA", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}\u00a0$`;
const minutes = (n) => texteHeures(n / 60);

// f : la feuille ; onglet : { semaines, etat, options, acces, regles } ; jour :
// celui déplié ; formulaire : { ajouter, corriger, ajuster } (FormulairePointage) ;
// onFait(texte) : après un changement ; onRetiree(texte) : sa feuille à 0 h est retirée ; avis : ce qu'on vient de faire
export default function ApercuFeuille({ f, chronos, semaines, etat, options, acces, regles, nomsRoles, periode, signe, jour, onJour, formulaire, ouvert, onFermer, onFait, onRetiree, avis }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const e = f.employe, fige = etat.code === "VERROUILLEE", statut = ETATS[etatFeuille(f, etat)], prenom = prenomDe(e.nom);
  const problemes = fige ? [] : problemesFeuille(f), souci = problemes[0] || null;
  const [occupe, setOccupe] = useState(""), [refus, setRefus] = useState("");
  async function agir(quoi, geste, texte, suite = onFait) {
    if (occupe) return false;
    setOccupe(quoi); setRefus("");
    try { await geste(); suite(texte); return true; } catch (err) { setRefus(err.message); return false; } finally { setOccupe(""); }
  }
  const oubli = souci?.geste === "SORTIE" ? oubliDeSortie(souci, regles.heures, chronos) : null;
  const sortie = useSortieOubliee(oubli, (geste, texte) => agir("sortie", geste, texte));
  const [retour, setRetour] = useState(null); // l'heure de retour choisie à la main
  const corrigerSouci = () => (souci.code === "SANS_QUART" ? formulaire.ajouter(f, souci.jour, souci.j.tranchesTaches) : formulaire.corriger(f, souci.pointage || souci.j.quarts[souci.j.quarts.length - 1], souci.jour));

  // Ce qui vient après, quand il reste plus d'un point à régler
  const suite = problemes.length > 1 && <p>Ensuite : {problemes[1].court.charAt(0).toLowerCase()}{problemes[1].court.slice(1)}{problemes.length > 2 && `, et ${problemes.length - 2} de plus`}.</p>;
  let bloc = null, principal;
  if (souci?.geste === "SORTIE") {
    bloc = <SortieOubliee {...{ oublis: [oubli], aujourdhui: options.aujourdhui, sortie, occupe: !!occupe, doux: !souci.bloquante, suite }} />;
    principal = [texteOubli(oubli, options.aujourdhui).action, "horloge", sortie.choisirHeure];
  } else if (souci?.geste === "RETOUR") {
    bloc = <RetourOublie key={souci.cle} {...{ souci, regles, occupe: !!occupe, suite, heure: retour, setHeure: setRetour }} onRetour={(h) => agir("retour", () => envoyer(`/api/quarts/${souci.pointage.id}`, "PATCH", { sortie: h && finChoisie({ ...souci.pointage, poincons: [] }, h) }), h ? `Fin mise à ${libelleHeure(enHeures(h))}.` : `Fin de ${heureDe(souci.pointage.fin)} confirmée.`)} />;
    principal = [`Corriger ${souci.pointage.type === "PAUSE" ? "sa pause" : "son dîner"} de ${jourDit(souci.jour)}`, "horloge", () => setRetour((h) => h ?? (retoursProposes(souci.pointage, regles)[0] || ""))];
  } else if (souci) {
    bloc = (
      <div className={`bloc voir${souci.bloquante ? "" : " doux"}`}>
        <b>{souci.titre}</b><Explication souci={souci} />
        <div>
          {!souci.bloquante && <button type="button" disabled={!!occupe} onClick={() => agir("accepter", () => envoyer("/api/feuilles-temps/accepter", "POST", { employeId: e.id, jour: souci.jour, code: souci.code }), `${jourDit(souci.jour).replace(/^./, (c) => c.toUpperCase())} vérifié, rien de changé.`)}>C&apos;est correct</button>}
          <button type="button" disabled={!!occupe} onClick={corrigerSouci}>{souci.bouton}</button>
        </div>
        {suite}
      </div>
    );
    principal = [souci.action, "crayon", corrigerSouci];
  } else if (!fige) principal = ["Ajouter un pointage", "plus", () => formulaire.ajouter(f, null)];

  const tel = (e.telephone || "").replace(/[^\d+]/g, "");
  return (
    <>
      {ouvert && superpose && <div className="facture-voile" onClick={onFermer} aria-hidden="true" />}
      <aside ref={cadre} className={`facture-apercu bon-apercu fdt-apercu${ouvert ? " ouvert" : ""}`} aria-label={`Feuille de temps de ${e.nom}`} {...(superpose && { role: "dialog", "aria-modal": true })}>
        <header>
          <div><h2>{e.nom}</h2><span>{[e.assignation || nomsRoles[e.role] || e.role, e.numeroEmploye && `no ${numeroCourt(e.numeroEmploye)}`].filter(Boolean).join(", ")}</span></div>
          <span className={`facture-statut ${statut.classe}`}><Icone nom={statut.icone} taille={13} />{statut.nom}</span>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>
        <div className="corps">
          {avis && !refus && <p className="message" role="status"><Icone nom="crochet" taille={16} /><span>{avis}</span></p>}
          {refus && <p className="message alerte" role="alert"><Icone nom="alerte" taille={16} /><span>{refus}</span></p>}
          {bloc}
          {signe && <SaPaie {...{ f, signe, acces, occupe: !!occupe }} onReglee={() => agir("reglee", () => envoyer(`/api/paie/${f.paie.paieId}/ecart`, "POST"), "Écart réglé, c'est noté au journal.")}
            onAjouter={() => agir("ajouter", () => envoyer(`/api/paie/lots/${signe.lotId}/paies`, "POST", { employeId: e.id }), `${prenom} est dans la paie en préparation.`)} />}
          {f.retirable && !fige && (
            <div className="bloc voir neutre">
              <b>Aucune heure à payer</b>Retiré du calcul, {prenom} ne paraît plus dans la période ni dans ses rapports. Sa feuille revient toute seule si on lui met des heures ou s&apos;il y a un autre poinçon.
              <div><button type="button" disabled={!!occupe} onClick={() => agir("retirer", () => envoyer("/api/feuilles-temps/periode", "POST", { debut: periode.debut, fin: periode.fin, action: "retirer", employeId: e.id }), `${e.nom} est hors du calcul de cette période.`, onRetiree)}>{occupe === "retirer" ? "Un instant…" : "Retirer du calcul"}</button></div>
            </div>
          )}
          <APayer {...{ f, fige, occupe, periode, agir }} />
          <Jours {...{ f, semaines, options, periode, regles, jour, onJour, fige, formulaire, occupe: !!occupe, soucis: problemes.slice(1) }} />
          <OuVaSonTemps f={f} bons={acces.bons} />
        </div>
        <div className="pied">
          {fige ? <a className="principal" href={`/api/feuilles-temps/pdf?debut=${periode.debut}&fin=${periode.fin}&employe=${e.id}`} target="_blank" rel="noreferrer"><Icone nom="document" taille={18} />Sa feuille en PDF</a>
            : <button type="button" className="principal" disabled={!!occupe} onClick={principal[2]}><Icone nom={principal[1]} taille={18} />{principal[0]}</button>}
          <div className="autres">
            {tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à sa fiche"><Icone nom="telephone" taille={16} />Appeler</button>}
            {numeroTexto(e.telephone) ? <BoutonTexto telephone={e.telephone} message={`Bonjour ${prenom}, `} type="MESSAGE" libelle={<><Icone nom="bulle" taille={16} />Écrire</>} />
              : <a href={`mailto:${e.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>}
            <Link href={`/gerant/employes/${e.id}`}><Icone nom="personne" taille={16} />Sa fiche</Link>
          </div>
          {!fige && (
            <div className="liens">
              {souci && <button type="button" onClick={() => formulaire.ajouter(f, null)}>Ajouter un pointage</button>}
              <a href={`/api/feuilles-temps/pdf?debut=${periode.debut}&fin=${periode.fin}&employe=${e.id}`} target="_blank" rel="noreferrer">Sa feuille en PDF</a>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

// Ses heures ont changé après sa paie, ou elle n'est pas dans la paie : la
// corriger, ou dire que c'est réglé (avec l'accès à la page Paie)
function SaPaie({ f, signe, acces, occupe, onReglee, onAjouter }) {
  const { code } = f.paie || {}, pour = heuresAPayer(f) > 0 && `${texteHeures(heuresAPayer(f))} à payer`;
  if (code === "ECART") {
    const { titre, texte } = ecartEnClair(f.paie);
    return (
      <div className="bloc voir doux">
        <b>{titre}</b>{texte}
        {f.paie.paieId && signe.etat !== "PREPARATION" && <div><Link href={`${lienPaie(f.paie, f.paie.paieId)}&corriger=1`}>Corriger sa paie</Link><button type="button" disabled={occupe} onClick={onReglee}>C&apos;est réglé</button></div>}
        {f.paie.paieId && signe.etat === "PREPARATION" && <div><Link href={lienPaie(f.paie, f.paie.paieId)}>Mettre sa paie à jour</Link></div>}
        {f.paie.paieId && signe.etat !== "PREPARATION" && <p>« C&apos;est réglé » : par exemple, la différence ira dans sa prochaine paie.</p>}
      </div>
    );
  }
  if (code === "OUBLIEE") return <div className="bloc voir doux"><b>Pas dans la paie de cette période</b>{pour}, et aucune paie à son nom pour ces dates.{acces.paie && <div>{signe.etat === "PREPARATION" && signe.lotId ? <button type="button" className="plein" disabled={occupe} onClick={onAjouter}>L&apos;ajouter à la paie</button> : <Link href={lienRefaire(signe, f.employe.id)}>Faire sa paie</Link>}</div>}</div>;
  if (code === "REFAIRE") return <div className="bloc voir doux"><b>Sa paie est annulée</b>{pour ? `${pour} : i` : "I"}l reste à la refaire.{acces.paie && <div><Link href={lienRefaire(signe, f.employe.id)}>Refaire sa paie</Link></div>}</div>;
  return null;
}

// Un dîner (ou une pause) sans fin : l'heure de retour d'un clic
function RetourOublie({ souci, regles, occupe, suite, heure, setHeure, onRetour }) {
  const p = souci.pointage, pause = p.type === "PAUSE", choix = retoursProposes(p, regles), auto = !!p.fin;
  return (
    <div className={`bloc voir${souci.bloquante ? "" : " doux"}`}>
      <b>{pause ? "Sa pause" : "Son dîner"} de {jourDit(souci.jour)} n&apos;a pas de fin</b>Commencé{pause ? "e" : ""} à {heureDe(p.debut)}. {auto ? `La fin a été mise à ${heureDe(p.fin)}, toute seule.` : "Aucun retour poinçonné ensuite."}
      {heure === null ? (
        <div>
          {choix.map((h) => <button key={h} type="button" disabled={occupe} onClick={() => onRetour(h)}>{libelleHeure(enHeures(h))}</button>)}
          {auto && <button type="button" disabled={occupe} onClick={() => onRetour(null)}>{heureDe(p.fin)}, c&apos;est bon</button>}
          <button type="button" disabled={occupe} onClick={() => setHeure(choix[0] || "")}>Autre heure</button>
        </div>
      ) : (
        <form onSubmit={(ev) => { ev.preventDefault(); if (heure) onRetour(heure); }}>
          <label>De retour à<input type="time" required autoFocus value={heure} onChange={(ev) => setHeure(ev.target.value)} /></label>
          <button type="submit" className="plein" disabled={occupe || !heure}>{occupe ? "Un instant…" : "Enregistrer"}</button>
          <button type="button" disabled={occupe} onClick={() => setHeure(null)}>Annuler</button>
        </form>
      )}
      {suite}
    </div>
  );
}

function Explication({ souci: { code, j, pointage, texte } }) {
  if (code === "SANS_QUART") {
    const t = j.tranchesTaches || [];
    return <>Payé selon ses travaux, {t.length > 2 ? `${t.length} poinçons de ${heureDe(t[0].debut)} à ${heureDe(t[t.length - 1].fin)}` : t.map((x) => `de ${heureDe(x.debut)} à ${heureDe(x.fin)}`).join(", et ")}.</>;
  }
  if (code === "CHEVAUCHEMENT") return <>{j.quarts.map((q) => `${heureDe(q.debut)} à ${q.fin ? heureDe(q.fin) : "?"}`).join(", et ")}. Corrige ou supprime l&apos;une des deux.</>;
  return <>{pointage && `De ${heureDe(pointage.debut)}${pointage.fin ? ` à ${heureDe(pointage.fin)}` : ""}. `}{texte}</>;
}

// Ses heures à payer, ce qui les compose, et sa prime
function APayer({ f, fige, occupe, periode, agir }) {
  const [prime, setPrime] = useState(null); // le montant en train d'être écrit
  const [mise, setMise] = useState(null), montree = mise?.avant === f.prime ? mise.montant : f.prime; // le temps que la page se relise
  const parts = [
    { cle: "n", nom: "Heures régulières", h: heuresNormalesFaites(f), couleur: VERT },
    { cle: "s", nom: "En plus, au-delà de 40 h", h: f.heuresSupplementaires, couleur: ORANGE },
    ...f.feries.filter((x) => x.heures > 0).map((x) => ({ cle: x.dateStr, nom: x.nom.charAt(0).toUpperCase() + x.nom.slice(1), h: x.heures, ferie: true, travaille: x.travaille })),
  ].filter((p) => p.h > 0);
  async function enregistrer(ev) {
    ev.preventDefault();
    const montant = Math.round((Number(String(prime).replace(",", ".").replace(/[^\d.]/g, "")) || 0) * 100) / 100;
    if (montant === montree) { setPrime(null); return; }
    if (await agir("prime", () => envoyer("/api/feuilles-temps/periode", "POST", { debut: periode.debut, fin: periode.fin, action: "prime", employeId: f.employe.id, prime: montant }), montant ? `Prime de ${argent(montant)} inscrite.` : "Prime retirée.")) { setMise({ avant: f.prime, montant }); setPrime(null); }
  }
  return (
    <div className="bloc fdt-payer">
      <div className="gros"><b>{texteHeures(heuresAPayer(f))}</b><span>à payer</span></div>
      {parts.length > 0 && <div className="fdt-barre" aria-hidden="true">{parts.map((p) => <i key={p.cle} className={p.ferie ? "hachure" : undefined} style={{ flexGrow: p.h, "--c": p.couleur }} />)}</div>}
      <ul>
        {parts.map((p) => <li key={p.cle}><i className={p.ferie ? "hachure" : undefined} style={{ "--c": p.couleur }} /><span>{p.nom}{p.travaille && <small>, en plus du travail</small>}</span><b>{texteHeures(p.h)}</b></li>)}
        <li>
          <Icone nom="cadeau" taille={14} />Prime
          {fige ? <b>{montree ? argent(montree) : "aucune"}</b> : prime === null
            ? <button type="button" onClick={() => setPrime(montree ? String(montree).replace(".", ",") : "")}>{montree ? <>{argent(montree)}<Icone nom="crayon" taille={14} /></> : "Ajouter"}</button>
            : (
              <form onSubmit={enregistrer}>
                <input inputMode="decimal" autoFocus value={prime} onChange={(ev) => setPrime(ev.target.value)} onKeyDown={(ev) => { if (ev.key === "Escape") { ev.stopPropagation(); setPrime(null); } }} placeholder="0" aria-label={`Prime de ${f.employe.nom}, en dollars`} />$
                <button type="submit" disabled={!!occupe}>{occupe === "prime" ? "…" : "OK"}</button>
              </form>
            )}
        </li>
      </ul>
    </div>
  );
}

// Chaque semaine, puis chaque jour ; un jour touché montre ses pointages
// soucis : ce qu'il reste à régler, sauf le premier (déjà dit en haut)
function Jours({ f, semaines, options, periode, regles, jour, onJour, fige, formulaire, occupe, soucis }) {
  const maintenant = new Date(options.charge), fenetre = fenetreChronologie(f.jours, { heures: regles.heures, maintenant });
  const jourDe = (cle) => f.jours.find((j) => j.dateStr === cle);
  // Un jour ouvert sans rien reste montré : c'est là qu'on ajoute un oubli
  const montres = (s) => s.jours.filter((cle) => cle <= options.aujourdhui || ferieDuJour(f, cle)?.heures > 0 || jourDe(cle)?.quarts.length);
  const miennes = semaines.map((s) => ({ ...s, jours: montres(s) })).filter((s) => s.jours.length);
  // Ouvertes au départ : celle du jour choisi, sinon la dernière
  const [ouvertes, setOuvertes] = useState({});
  const ouverte = (s, i) => ouvertes[s.dimanche] ?? (s.jours.includes(jour) || i === miennes.length - 1);
  return (
    <div className="bloc">
      {miennes.map((s, i) => {
        const h = s.jours.reduce((t, cle) => t + (jourDe(cle) ? heuresDuJourAPayer(f, jourDe(cle)) : 0), 0), x = f.semaines.find((y) => y.dimanche === s.dimanche), la = ouverte(s, i);
        return (
          <Fragment key={s.dimanche}>
            <button type="button" className="sem" aria-expanded={la} onClick={() => setOuvertes({ ...ouvertes, [s.dimanche]: !la })}>
              <Icone nom="chevron" taille={14} /><span>{s.titre}</span>{x?.complete && x.supplementaires > 0 && <small>{texteHeures(x.supplementaires)} en plus</small>}<b>{texteHeures(h)}</b>
            </button>
            {la && s.jours.map((cle) => {
              const c = caseDuJour(f, cle, options), deplie = jour === cle;
              return (
                <Fragment key={cle}>
                  <button type="button" id={`jour-${cle}`} className="jour" aria-expanded={deplie} onClick={() => onJour(deplie ? null : cle)}>
                    <span>{JOUR_COURT.format(new Date(`${cle}T12:00:00Z`))} {quantieme(cle)}</span><Piste jour={c.j} ferie={c.ferie?.heures > 0} fenetre={fenetre} maintenant={maintenant} />
                    <b className={c.ton === "rouge" ? "r" : c.ton === "jaune" ? "j" : c.heures > 0 ? undefined : "rien"}>{c.dit}</b>
                  </button>
                  {deplie && <Detail {...{ f, c, options, regles, fige, formulaire, occupe, soucis: soucis.filter((p) => p.jour === cle) }} />}
                </Fragment>
              );
            })}
            {la && x && <ACheval s={x} periode={periode} />}
          </Fragment>
        );
      })}
    </div>
  );
}
// Une semaine coupée par la période : où se règlent ses heures en plus
function ACheval({ s, periode }) {
  const plus = s.supplementaires > 0;
  if (!s.complete) return <p className="cheval">Semaine à cheval : ses heures en plus{plus ? ` (${texteHeures(s.supplementaires)} pour l'instant)` : ""} se règlent à la période suivante.</p>;
  return s.dimanche < periode.debut && plus ? <p className="cheval">Semaine commencée dans la période d&apos;avant : {texteHeures(s.heures)} en tout, dont {texteHeures(s.supplementaires)} en plus réglées ici.</p> : null;
}

// Les pointages d'un jour, ce qui en est payé, et ce qu'on peut y faire
function Detail({ f, c, options, regles, fige, formulaire, occupe, soucis }) {
  const { j, cle, ferie } = c, points = [...j.quarts, ...j.segments].sort((a, b) => new Date(a.debut) - new Date(b.debut)), finis = j.quarts.filter((q) => q.fin && q.debutPaye);
  const payes = finis.filter((q) => q.finPaye !== q.debutPaye), diner = j.dinerDeduit > 0 ? `, dîner déduit (${texteHeures(j.dinerDeduit)})` : j.diner > 0 && regles.dinerPaye ? ", dîner payé" : "";
  const notes = [];
  if (payes.length) notes.push(`Payé ${payes.map((q) => `de ${heureDe(q.debutPaye)} à ${heureDe(q.finPaye)}`).join(", et ")}${diner}.`);
  if (j.selonTaches && j.tranchesTaches?.length) notes.push(`Payé selon ses travaux : ${j.tranchesTaches.map((t) => `${heureDe(t.debut)} à ${heureDe(t.fin)}`).join(", ")}${diner}.`);
  if (j.bons + j.internes > 0) notes.push([j.bons > 0 && `${texteHeures(j.bons)} sur les bons`, j.internes > 0 && `${texteHeures(j.internes)} à l'interne`].filter(Boolean).join(", ") + ".");
  if (ferie?.heures > 0) notes.push(`${ferie.nom.charAt(0).toUpperCase()}${ferie.nom.slice(1)} : ${texteHeures(ferie.heures)} de congé payé${j.payees > 0 ? ", en plus du travail" : ""}.`);
  if (!points.length && !notes.length) notes.push(cle > options.aujourdhui ? "Ce jour n'est pas encore arrivé." : "Rien de poinçonné ce jour-là.");
  for (const q of points) {
    const quoi = points.length > 1 ? `${LIBELLES_QUART[q.type]} de ${heureDe(q.debut)}` : LIBELLES_QUART[q.type], e = q.type === "PAUSE" ? "e" : "";
    if (q.payeAjuste) notes.push(`Temps payé ajusté par ${q.payeAjustePar}.`);
    if (q.ouvertAuto) notes.push("Son arrivée n'est pas poinçonnée : c'est son premier travail qui l'a mise.");
    if (q.ajoutePar) notes.push(`${quoi} ajouté${e} par ${q.ajoutePar}.`);
    if (q.modifiePar) notes.push(`${quoi} corrigé${e} par ${q.modifiePar}${q.debutOriginal || q.finOriginal ? ` (poinçonné ${heureDe(q.debutOriginal || q.debut)} à ${q.finOriginal ? heureDe(q.finOriginal) : "sans sortie"})` : ""}.`);
  }
  for (const p of soucis) notes.push({ ton: p.bloquante ? "r" : "j", texte: `${p.titre}.` });
  for (const a of j.anomalies.filter((x) => x.verifie || fige)) notes.push(`${a.verifie ? `Vérifié par ${a.verifie.par} : ` : ""}${a.texte.replace(/\s*À vérifier\.$/, "").replace(/^./, (x) => (a.verifie ? x.toLowerCase() : x))}`);
  return (
    <div className="detail">
      {points.length > 0 && (
        <ul>
          {points.map((q) => (
            <li key={q.id}>
              <i style={{ "--c": COULEURS_QUART[q.type] }} /><span>{LIBELLES_QUART[q.type]}</span><span><Plage x={q} enCours={cle === options.aujourdhui} manque={q.type === "TRAVAIL" ? "pas de sortie" : "jamais fini"} /></span>
              {!fige && <button type="button" disabled={occupe} onClick={() => formulaire.corriger(f, q, cle)} aria-label={`Corriger ${LIBELLES_QUART[q.type].toLowerCase()} de ${heureDe(q.debut)}`} title="Corriger ou supprimer"><Icone nom="crayon" taille={16} /></button>}
            </li>
          ))}
        </ul>
      )}
      {notes.map((n) => (n.texte ? <p key={n.texte} className={n.ton}>{n.texte}</p> : <p key={n}>{n}</p>))}
      {!fige && finis.filter((q) => q.payeApresTaches > 0 && !q.payeAjuste).map((q) => (
        <p key={`a${q.id}`} className="apres">Dernier travail fini à {heureDe(q.derniereTache)}, payé {minutes(q.payeApresTaches)} après. <button type="button" disabled={occupe} onClick={() => formulaire.ajuster(f, q, cle, q.derniereTache)}>Payer jusqu&apos;à {heureDe(q.derniereTache)}</button></p>
      ))}
      {!fige && cle <= options.aujourdhui && (
        <div className={`gestes${finis.length ? "" : " seul"}`}>
          <button type="button" disabled={occupe} onClick={() => formulaire.ajouter(f, cle, points.length ? null : j.tranchesTaches)}>Ajouter</button>
          {finis.map((q) => <button key={q.id} type="button" disabled={occupe} onClick={() => formulaire.ajuster(f, q, cle)}>{finis.length > 1 ? `Temps payé, ${heureDe(q.debut)}` : "Ajuster le temps payé"}</button>)}
        </div>
      )}
    </div>
  );
}

// Sur les bons, à l'interne, et ce que rien n'explique — chez ceux qui
// poinçonnent leurs travaux
function OuVaSonTemps({ f, bons }) {
  const { part } = partDuTravail([f], bons);
  if (part === null) return null;
  const temps = [bons && ["Sur les bons", f.total.bons, BLEU], ["Tâches internes", f.total.internes, VERT], ["Pas attribué", f.total.nonAttribue, GRIS]].filter((t) => t && t[1] > 0);
  return (
    <div className="bloc fdt-payer">
      <div className="gros petit">Où va son temps<span><b>{part}{"\u00a0"}%</b> {bons ? "sur les bons" : "aux tâches"}</span></div>
      <div className="fdt-barre" aria-hidden="true">{temps.map(([t, h, c]) => <i key={t} style={{ flexGrow: h, "--c": c }} />)}</div>
      <ul>{temps.map(([t, h, c]) => <li key={t}><i style={{ "--c": c }} />{t}<b>{texteHeures(h)}</b></li>)}</ul>
    </div>
  );
}
