"use client";

// Les Paramètres : les chiffres dont toute l'appli se sert — taux, semaine,
// taxes, numéros d'employeur. Ils s'enregistrent ensemble, avec la barre du bas
// qui paraît dès qu'un champ change. Les tâches internes, les sites de pièces,
// PartsTech et les liens s'enregistrent chacun à leur place (Branchements.js,
// TachesInternes.js). Textes : lib/reglagesVisuel.js.

import { useState } from "react";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { JOURS_SEMAINE, heuresCourantes, joursOuverts, phraseParametres } from "@/lib/reglagesVisuel";
import CarteBarres from "../../components/CarteBarres";
import { Page, Tuiles } from "../../components/CadrePage";
import { BarreEnregistrer, Case, Champ, Link, Section, envoyer, useAgir } from "../../components/PiecesPage";
import { Calendriers, PartsTech, QuickBooks, SitesPieces } from "./Branchements";
import TachesInternes from "./TachesInternes";

const BLEU = "#2563a8", VERT = "#2f8f4f", VIOLET = "#7c5cc4", AMBRE = "#d98b1c", ROUGE = "#c0392b";
const nb = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
// Les heures d'ouverture telles que l'appli les lit : null un jour fermé
const ouvertures = (r) => Object.fromEntries(JOURS_SEMAINE.map(([j]) => [j, r[`ouverture_${j}`] && r[`fermeture_${j}`] ? { ouverture: r[`ouverture_${j}`], fermeture: r[`fermeture_${j}`] } : null]));

// sections : ce que l'installation offre (page.js) — { atelier, calendrier,
// horodateur } ; depart : les réglages de /api/parametres, tels que dans la base
export default function ParametresClient({ sections, liens, depart, moisPasse, taches, grilles, sites, partstech, quickbooks, flux, aPropos }) {
  const [base, setBase] = useState(depart);
  const [r, setR] = useState(depart);
  const { agir, occupe, message, setMessage } = useAgir();
  const maj = (x) => { setR((avant) => ({ ...avant, ...x })); setMessage(null); };
  const change = Object.keys(r).filter((c) => r[c] !== base[c]);
  const avecHeures = sections.calendrier || sections.horodateur;

  async function enregistrer() {
    const jour = JOURS_SEMAINE.find(([j]) => r[`ouverture_${j}`] && !(r[`ouverture_${j}`] < r[`fermeture_${j}`]));
    if (jour) return setMessage({ texte: `${jour[1]} : la fermeture doit être après l'ouverture.`, alerte: true });
    if (r.diner_debut && !(r.diner_debut < r.diner_fin)) return setMessage({ texte: "Dîner : la fin doit être après le début.", alerte: true });
    if (!(Number(r.taux_horaire_client) >= 0) || !(Number(r.cout_horaire_mecanicien) >= 0) || r.taux_horaire_client === "" || r.cout_horaire_mecanicien === "") return setMessage({ texte: "Inscris les taux horaires.", alerte: true });
    const numero = (x) => x.replace(/\s+/g, "").toUpperCase();
    const propre = { ...r, entreprise_personne_responsable: r.entreprise_personne_responsable.trim(), entreprise_numero_arc: numero(r.entreprise_numero_arc), entreprise_numero_rq: numero(r.entreprise_numero_rq) };
    if (await agir("parametres", () => envoyer("/api/parametres", "PATCH", Object.fromEntries(Object.entries(propre).filter(([c]) => sections.calendrier || !c.startsWith("diner_")))), "Enregistré.")) { setBase(propre); setR(propre); }
  }

  const semaine = JOURS_SEMAINE.reduce((s, [j]) => s + (Number(r[`heures_${j}`]) || 0), 0), heures = ouvertures(r);
  const marge = (Number(r.taux_horaire_client) || 0) - (Number(r.cout_horaire_mecanicien) || 0);
  const taxes = !!(r.tps_numero && r.tvq_numero), heuresInternes = (taches || []).reduce((s, t) => s + t.heuresMois, 0);
  // Taux réel : dépenses du mois passé ÷ heures disponibles ce mois-là (selon
  // la semaine ci-dessous) ÷ employés facturables
  const disponibles = JOURS_SEMAINE.reduce((s, [j]) => s + moisPasse.jours[j] * (Number(r[`heures_${j}`]) || 0), 0), facturables = Number(r.employes_facturables) || 0;
  const tauxReel = disponibles > 0 && facturables > 0 ? moisPasse.depenses / disponibles / facturables : null;

  const papier = (id, nom, detail, tampon, oui) => ({ id, genre: "tablette", href: `#${id}`, nom, detail, tampon, couleur: oui ? "#1f7a3d" : "#a05f00", texte: `${nom} : ${detail}, ${tampon}` });
  const papiers = [
    papier("taux", "Taux", `${argent(Number(sections.atelier ? r.taux_horaire_client : r.cout_horaire_mecanicien) || 0)}/h`, sections.atelier ? "Au client" : "De paie", true),
    avecHeures ? papier("semaine", "Ouvert", joursOuverts(heures), heuresCourantes(heures) || "Fermé", !!heuresCourantes(heures)) : papier("semaine", "Semaine", `${nb(semaine)} h`, "De travail", true),
    papier("taxes", "Taxes", "TPS et TVQ", taxes ? "Inscrites" : "À inscrire", taxes),
  ];

  return (
    <Page bandeau={{ decor: "reglages", titre: "Paramètres", phrase: phraseParametres({ atelier: sections.atelier, ouverture: avecHeures, taux: r.taux_horaire_client, cout: r.cout_horaire_mecanicien, heuresSemaine: semaine, heures, taxes }), papiers }}
      menu={<Tuiles nom="Configuration" actif="/gerant/parametres" liens={liens} />}
      cartes={<>
        {sections.atelier
          ? <CarteBarres icone="tendance" teinte={marge >= 0 ? VERT : ROUGE} titre="Marge de l'heure" valeur={argent(marge)} note={`${argent(Number(r.taux_horaire_client) || 0)} facturés, ${argent(Number(r.cout_horaire_mecanicien) || 0)} de coût`} href="#taux" barres={[]} />
          : <CarteBarres icone="monnaie" teinte={VERT} titre="Taux de paie par défaut" valeur={argent(Number(r.cout_horaire_mecanicien) || 0)} note="de l'heure" href="#taux" barres={[]} />}
        <CarteBarres icone="horloge" teinte={BLEU} titre="Semaine de travail" valeur={`${nb(semaine)} h`} note="par employé" href="#semaine" barres={JOURS_SEMAINE.map(([j, nom]) => ({ cle: j, total: Number(r[`heures_${j}`]) || 0, couleur: BLEU, titre: `${nom} : ${r[`heures_${j}`] || 0} h` }))} />
        {taches
          ? <CarteBarres icone="outils" teinte={AMBRE} titre="Tâches internes" valeur={pluriel(taches.filter((t) => t.actif).length, "tâche")} note={`${nb(heuresInternes)} h ce mois-ci`} href="#taches" barres={[...taches].sort((a, b) => b.heuresMois - a.heuresMois).slice(0, 6).map((t) => ({ cle: t.id, total: t.heuresMois, couleur: AMBRE, titre: `${t.nom} : ${nb(t.heuresMois)} h` }))} />
          : <CarteBarres icone="crayon" teinte={r.entreprise_personne_responsable ? AMBRE : "#7a828e"} titre="Signe les lettres" valeur={r.entreprise_personne_responsable ? r.entreprise_personne_responsable.split(",")[0] : "Personne"} note="section Documents" href="#employeur" barres={[]} />}
        <CarteBarres icone="banque" teinte={taxes ? VIOLET : ROUGE} titre="Taxes" valeur={taxes ? `${nb((Number(r.tps_taux) || 0) + (Number(r.tvq_taux) || 0)).slice(0, 6)} %` : "À inscrire"} note={taxes ? "TPS et TVQ, sur les factures" : "numéros de TPS et de TVQ"} href="#taxes" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div>
          <Section id="taux" icone="calculatrice" titre={sections.atelier ? "Taux horaires" : "Coût horaire des employés"}>
            <div className="abo-champs">
              {sections.atelier && <Champ label="Facturé au client ($/h)"><input className="champ" type="number" min={0} step="0.01" value={r.taux_horaire_client} onChange={(e) => maj({ taux_horaire_client: e.target.value })} /></Champ>}
              <Champ label={sections.atelier ? "Coût d'un mécanicien ($/h)" : "Taux de paie par défaut ($/h)"}><input className="champ" type="number" min={0} step="0.01" value={r.cout_horaire_mecanicien} onChange={(e) => maj({ cout_horaire_mecanicien: e.target.value })} /></Champ>
            </div>
            <p className="doux apres">{sections.atelier ? "Le coût comprend les avantages. Il compte pour toutes les heures, facturées ou non." : `Payé aux employés à l'heure qui n'ont pas de taux sur leur fiche${sections.horodateur ? ", et coût des heures pointées" : ""}.`}</p>
            {sections.atelier && (
              <div className="abo-encadre">
                <h3>Ce que l&apos;heure t&apos;a vraiment coûté en {moisPasse.nom}</h3>
                <div className="par-reel"><div><small>Dépenses du mois</small><b>{argent(moisPasse.depenses)}</b></div><div><small>Heures possibles</small><b>{nb(disponibles)} h</b></div><Champ label="Mécaniciens"><input className="champ" type="number" min={0} step="1" value={r.employes_facturables} onChange={(e) => maj({ employes_facturables: e.target.value })} /></Champ><div><small>Taux réel</small><b>{tauxReel === null ? "–" : `${argent(tauxReel)}/h`}</b></div></div>
              </div>
            )}
          </Section>
          <Semaine {...{ r, maj, sections, avecHeures, semaine }} />
          <Section id="taxes" icone="banque" titre="Taxes" sous="Les numéros et les taux imprimés sur les factures.">
            <div className="abo-champs">
              <Champ label="Numéro de TPS"><input className="champ" value={r.tps_numero} onChange={(e) => maj({ tps_numero: e.target.value })} placeholder="123456789RT0001" /></Champ>
              <Champ label="Taux de TPS (%)"><input className="champ" type="number" min={0} step="0.001" value={r.tps_taux} onChange={(e) => maj({ tps_taux: e.target.value })} /></Champ>
              <Champ label="Numéro de TVQ"><input className="champ" value={r.tvq_numero} onChange={(e) => maj({ tvq_numero: e.target.value })} placeholder="1234567890TQ0001" /></Champ>
              <Champ label="Taux de TVQ (%)"><input className="champ" type="number" min={0} step="0.001" value={r.tvq_taux} onChange={(e) => maj({ tvq_taux: e.target.value })} /></Champ>
            </div>
          </Section>
          <Section id="employeur" icone="crayon" titre="Signature et numéros d'employeur">
            <div className="abo-champs">
              <Champ label="Personne qui signe les lettres de la section Documents" large><input className="champ" value={r.entreprise_personne_responsable} onChange={(e) => maj({ entreprise_personne_responsable: e.target.value })} placeholder="Marc Tremblay, propriétaire" /></Champ>
              <Champ label="Numéro d'employeur de l'ARC (T4)"><input className="champ" value={r.entreprise_numero_arc} onChange={(e) => maj({ entreprise_numero_arc: e.target.value })} placeholder="123456789RP0001" /></Champ>
              <Champ label="Numéro de Revenu Québec (RL-1)"><input className="champ" value={r.entreprise_numero_rq} onChange={(e) => maj({ entreprise_numero_rq: e.target.value })} placeholder="1234567890RS0001" /></Champ>
            </div>
          </Section>
        </div>
        <div>
          {taches && <TachesInternes taches={taches} />}
          {grilles && (
            <Section id="grilles" icone="liste" titre="Grilles d'inspection" droite={<Link className="bon-bouton" href="/gerant/parametres/grilles-inspection">Modifier</Link>}>
              <dl>{grilles.map((g) => <div key={g.cle}><dt>{g.titre}</dt><dd>{pluriel(g.points, "point")}{!g.active && <small>retirée des bons</small>}</dd></div>)}</dl>
            </Section>
          )}
          {flux && <Calendriers adresse={flux} />}
          {sites && <SitesPieces depart={sites} />}
          {partstech && <PartsTech depart={partstech} />}
          {quickbooks !== null && <QuickBooks connecte={quickbooks} />}
          {aPropos}
        </div>
      </div>
      <BarreEnregistrer n={change.length} occupe={occupe === "parametres"} message={message} onEnregistrer={enregistrer} onAnnuler={() => { setR(base); setMessage(null); }} />
    </Page>
  );
}

// La semaine : quand c'est ouvert (le calendrier, la réservation en ligne, les
// poinçons oubliés) et les heures de travail prévues, qui peuvent exclure le dîner
function Semaine({ r, maj, sections, avecHeures, semaine }) {
  const sous = avecHeures ? (sections.calendrier ? "Quand on donne des rendez-vous, et les heures de travail prévues pour chacun." : "Quand on travaille sur place, et les heures prévues pour chacun. Le rappel des poinçons oubliés part à la fermeture.") : "Les heures prévues par jour : la paie s'en sert pour chaque journée travaillée.";
  const heure = (cle, nom) => <input className="champ" type="time" value={r[cle]} aria-label={nom} onChange={(e) => maj({ [cle]: e.target.value })} />;
  return (
    <Section id="semaine" icone="calendrier" titre="La semaine" sous={sous} droite={<em className="abo-etat" style={{ "--c": BLEU }}>{nb(semaine)} h par semaine</em>}>
      <div className={`par-semaine${avecHeures ? "" : " simple"}`}>
        {JOURS_SEMAINE.map(([j, nom]) => {
          const ouvert = !!r[`ouverture_${j}`];
          return (
            <div key={j}>
              {avecHeures ? <label className="jour"><input type="checkbox" checked={ouvert} onChange={(e) => maj(e.target.checked ? { [`ouverture_${j}`]: "08:00", [`fermeture_${j}`]: "17:00" } : { [`ouverture_${j}`]: "", [`fermeture_${j}`]: "" })} />{nom}</label> : <span className="jour">{nom}</span>}
              {avecHeures && <span className="ouvert">{ouvert ? <>{heure(`ouverture_${j}`, `${nom}, ouverture`)}<i>à</i>{heure(`fermeture_${j}`, `${nom}, fermeture`)}</> : <small>Fermé</small>}</span>}
              <label className="prevu"><input className="champ" type="number" min={0} max={24} step="0.5" value={r[`heures_${j}`]} aria-label={`${nom}, heures de travail`} onChange={(e) => maj({ [`heures_${j}`]: e.target.value })} />h</label>
            </div>
          );
        })}
      </div>
      {sections.calendrier && (
        <div className="abo-encadre">
          <Case coche={!!r.diner_debut} onChange={(x) => maj(x ? { diner_debut: "12:00", diner_fin: "13:00" } : { diner_debut: "", diner_fin: "" })} aide="Ces heures ne sont pas offertes en rendez-vous. Au calendrier, tu peux quand même en placer un.">Fermé pour le dîner</Case>
          {r.diner_debut && <div className="par-diner">{heure("diner_debut", "Début du dîner")}<i>à</i>{heure("diner_fin", "Fin du dîner")}</div>}
          <div className="abo-champs">
            <Champ label="Un rendez-vous possible aux"><select className="champ" value={r.reservation_intervalle_minutes} onChange={(e) => maj({ reservation_intervalle_minutes: e.target.value })}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">heures</option></select></Champ>
            <Champ label="En même temps, au plus"><select className="champ" value={r.reservation_capacite} onChange={(e) => maj({ reservation_capacite: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={String(n)}>{n} rendez-vous</option>)}</select></Champ>
          </div>
        </div>
      )}
    </Section>
  );
}
