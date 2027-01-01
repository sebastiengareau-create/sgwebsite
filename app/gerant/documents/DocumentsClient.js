"use client";

// Les lettres prêtes à remplir, pour les employés et les clients : la liste et,
// à côté, la lettre choisie — son texte, ce qui se remplit tout seul, ce qui
// reste à compléter, à qui elle est partie. Rédiger, Modifier, Envoi groupé.
// Textes et calculs : lib/documentsVisuel.js.

import { useEffect, useMemo, useRef, useState } from "react";
import { CHAMPS, DESTINATAIRES } from "@/lib/documents";
import { COULEURS_DESTINATAIRES, barresMois, filtrerModeles, libelleDestinataires, parUsage, phraseDocuments, pluriel, quandLisible, resumeDocuments, resumeModele, usageDe, usageModeles } from "@/lib/documentsVisuel";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { Liste, Page, Rang, RienIci, clic } from "../../components/CadrePage";
import Panneau from "../../components/PanneauApercu";
import { Champ, Icone, Link, Refus, Section, envoyer, useAgir } from "../../components/PiecesPage";
import { MenuDocuments, papierLettre } from "./ui";

const BLEU = "#2563a8", VIOLET = "#7c5cc4", AMBRE = "#d98b1c", ROUGE = "#c0392b", VERT = "#2f8f4f";
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// pour : venu de la fiche d'un employé ou d'un client ; envois : les courriels
// de la dernière année, sans les destinataires ni le texte
export default function DocumentsClient({ modeles, destinataires, pour, envois }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [vue, setVue] = useState("");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [edition, setEdition] = useState(null); // « neuf », ou le modèle à modifier
  const haut = useRef(null);

  const usage = useMemo(() => usageModeles(envois), [envois]);
  const r = useMemo(() => resumeDocuments(modeles, envois, destinataires), [modeles, envois, destinataires]);
  const liste = filtrerModeles(modeles, { destinataire: vue, terme: recherche }), affiche = liste.find((m) => m.id === choix) || liste[0];
  const incompletes = modeles.filter((m) => resumeModele(m).aCompleter), jamais = modeles.filter((m) => !usageDe(usage, m).courriels);
  const plusEnvoyees = parUsage(modeles, usage);

  useEffect(() => { if (edition) haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [edition]);
  const ouvrir = (id) => { setMessage(null); setChoix(id); setOuvert(true); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const papiers = plusEnvoyees.slice(0, 3).map((m) => papierLettre(m, usageDe(usage, m), "/gerant/documents", clic(() => { setVue(""); setRecherche(""); ouvrir(m.id); })));

  return (
    <Page message={ouvert && message?.alerte ? null : message} menu={<MenuDocuments actif="/gerant/documents" />}
      bandeau={{ decor: "lettres", titre: "Documents", phrase: phraseDocuments(r, destinataires), papiers }}
      boutons={<button type="button" className="bouton-bandeau" onClick={() => setEdition("neuf")}><Icone nom="plus" taille={17} />Nouvelle lettre</button>}
      cartes={<>
        <CarteBarres icone="document" teinte={BLEU} titre="Lettres prêtes" valeur={String(r.total)} note={destinataires.map((d) => `${libelleDestinataires(d)} : ${r.parDestinataire[d]}`).join(", ")} barres={destinataires.map((d) => ({ cle: d, total: r.parDestinataire[d], couleur: COULEURS_DESTINATAIRES[d], titre: `${majuscule(libelleDestinataires(d))} : ${r.parDestinataire[d]}` }))} />
        <CarteBarres icone="courriel" teinte={VIOLET} titre="Courriels ce mois-ci" valeur={String(r.mois.courriels)} note={r.dernier ? `dernier envoi ${quandLisible(r.dernier.date)}` : "aucun envoi cette année"} barres={barresMois(envois, (e) => e.nbEnvoyes, VIOLET)} href="/gerant/documents/historique" aide="Voir les courriels envoyés" />
        <CarteBarres icone="alerte" teinte={r.mois.echecs ? ROUGE : VERT} titre="Pas rendus ce mois-ci" valeur={String(r.mois.echecs)} note={r.mois.echecs ? "adresse refusée ou invalide" : "tout s'est rendu"} barres={barresMois(envois, (e) => e.nbEchecs, ROUGE)} href="/gerant/documents/historique" aide="Voir les courriels envoyés" />
        <CarteBarres icone="crayon" teinte={AMBRE} titre="Avec un mot à écrire" valeur={String(incompletes.length)} note={incompletes.length ? "à compléter avant l'envoi" : "toutes se remplissent seules"} barres={[]} />
      </>}>
      {pour && <p className="abo-avis" style={{ "--c": COULEURS_DESTINATAIRES[destinataires[0]] }}><Icone nom="personne" taille={20} /><span><b>Lettre pour {pour.nom}</b><small>Choisis la lettre, puis « Rédiger » : sa fiche la remplit.</small></span><Link className="bon-bouton" href="/gerant/documents">Toutes les lettres</Link></p>}
      <div ref={haut} className="abo-ajout">
        {edition && <FormulaireModele key={edition.id || "neuf"} modele={edition.id ? edition : null} destinataires={destinataires} defaut={vue} onFait={(texte, id) => { setEdition(null); setMessage({ texte }); if (id) setChoix(id); }} onAnnuler={() => setEdition(null)} />}
      </div>
      <Liste nom="Lettres" vue={vue} onVue={(v) => { setVue(v); setChoix(null); }}
        vues={[["", "Toutes", r.total], ...(destinataires.length > 1 ? destinataires.map((d) => [d, majuscule(libelleDestinataires(d)), r.parDestinataire[d]]) : [])]}
        recherche={<ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); }} placeholder="Nom ou mot de la lettre…" label="Chercher une lettre" />}
        apercu={affiche && <ApercuLettre key={affiche.id} m={affiche} u={usageDe(usage, affiche)} {...{ pour, ouvert, occupe, message, agir }} onFermer={fermer} onModifier={() => { setOuvert(false); setEdition(affiche); }} />}>
        {liste.map((m) => {
          const s = resumeModele(m), u = usageDe(usage, m), couleur = COULEURS_DESTINATAIRES[m.destinataire];
          return <Rang key={m.id} choisi={affiche.id === m.id} onClick={() => ouvrir(m.id)} icone={m.destinataire === "EMPLOYE" ? "personne" : "document"} couleur={couleur} titre={m.nom} sous={s.objet}
            etat={s.aCompleter ? pluriel(s.aCompleter, "passage") + " à écrire" : "Se remplit seule"} etatCouleur={s.aCompleter ? AMBRE : VERT} etatSous={DESTINATAIRES[m.destinataire]?.libelle}
            montant={u.courriels ? pluriel(u.courriels, "envoi") : "–"} montantSous={u.dernier ? quandLisible(u.dernier) : ""} />;
        })}
        {!liste.length && <RienIci icone={recherche.trim() ? "loupe" : "document"}>{recherche.trim() ? `Rien ne correspond à « ${recherche.trim()} ».` : "Aucune lettre ici. « Nouvelle lettre » pour en écrire une."}</RienIci>}
        {!recherche && jamais.length > 0 && jamais.length < modeles.length && <p className="note">{pluriel(jamais.length, "lettre")} jamais envoyée{jamais.length > 1 ? "s" : ""} par courriel cette année.</p>}
      </Liste>
    </Page>
  );
}

// Le texte du modèle : ses {champs} par leur nom, ses [passages] à écrire
function TexteModele({ m }) {
  const noms = CHAMPS[m.destinataire] || {};
  return <div className="doc-lettre">{m.contenu.split(/(\{[a-z_]+\}|\[[^\]\n]+\])/g).map((t, i) => (i % 2 === 0 ? t : t[0] === "[" ? <mark key={i}>{t}</mark> : <em key={i}>{noms[t.slice(1, -1)] || t}</em>))}</div>;
}

function ApercuLettre({ m, u, pour, ouvert, occupe, message, agir, onFermer, onModifier }) {
  const r = resumeModele(m), couleur = COULEURS_DESTINATAIRES[m.destinataire], lien = `/gerant/documents/rediger?modele=${m.id}${pour ? `&pour=${pour.id}` : ""}`;
  const supprimer = () => window.confirm(`Supprimer la lettre « ${m.nom} » ?`) && agir("suppr", () => envoyer(`/api/documents/modeles/${m.id}`, "DELETE"), `« ${m.nom} » est supprimée.`);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={m.nom} sous={`Pour un ${DESTINATAIRES[m.destinataire]?.libelle.toLowerCase()}`} couleur={couleur} classe="abo-apercu">
      <div className="corps">
        <section><TexteModele m={m} /></section>
        {(r.champs.length > 0 || r.aCompleter > 0) && <section><h3>Ce qui se remplit</h3>{r.champs.length > 0 && <p>{r.libellesChamps.join(", ")}.</p>}{r.aCompleter > 0 && <p>{r.aCompleter > 1 ? `${r.aCompleter} passages restent` : "Un passage reste"} à écrire à la main, en jaune.</p>}</section>}
        <section><p>{u.courriels ? `${pluriel(u.courriels, "courriel")} depuis un an, le dernier ${quandLisible(u.dernier)}.` : "Pas encore envoyée par courriel cette année."}</p></section>
      </div>
      <div className="pied">
        {message?.alerte && <p className="refus" role="alert">{message.texte}</p>}
        <Link className="principal" href={lien}><Icone nom="crayon" taille={18} />{pour ? `Rédiger pour ${pour.nom}` : "Rédiger"}</Link>
        <div className="autres">
          <button type="button" onClick={onModifier}><Icone nom="reglages" taille={16} />Modifier</button>
          {m.destinataire === "CLIENT" && !pour && <Link href={`/gerant/documents/envoi-groupe?modele=${m.id}`}><Icone nom="utilisateurs" taille={16} />À plusieurs</Link>}
        </div>
        <div className="liens"><button type="button" onClick={supprimer} disabled={!!occupe}>Supprimer</button></div>
      </div>
    </Panneau>
  );
}

// Écrire une lettre (modele nul) ou changer son texte
function FormulaireModele({ modele, destinataires, defaut, onFait, onAnnuler }) {
  const { agir, occupe, message } = useAgir();
  const [v, setV] = useState({ nom: modele?.nom || "", destinataire: modele?.destinataire || defaut || destinataires[0], contenu: modele?.contenu || "" });
  const zone = useRef(null);

  // Le champ s'écrit là où est le curseur
  function inserer(cle) {
    const debut = zone.current?.selectionStart ?? v.contenu.length, fin = zone.current?.selectionEnd ?? v.contenu.length, jeton = `{${cle}}`;
    setV({ ...v, contenu: v.contenu.slice(0, debut) + jeton + v.contenu.slice(fin) });
    requestAnimationFrame(() => { zone.current?.focus(); zone.current?.setSelectionRange(debut + jeton.length, debut + jeton.length); });
  }
  async function enregistrer(e) {
    e.preventDefault();
    const d = await agir("lettre", () => envoyer(modele ? `/api/documents/modeles/${modele.id}` : "/api/documents/modeles", modele ? "PATCH" : "POST", v));
    if (d) onFait(`« ${v.nom.trim()} » est enregistrée.`, d.modele?.id);
  }

  return (
    <Section icone="crayon" titre={modele ? `Modifier « ${modele.nom} »` : "Nouvelle lettre"} droite={<button type="button" className="bon-bouton" onClick={onAnnuler}>Fermer</button>}>
      <form onSubmit={enregistrer}>
        <div className="abo-champs">
          <Champ label="Nom de la lettre"><input className="champ" value={v.nom} onChange={(e) => setV({ ...v, nom: e.target.value })} placeholder="Lettre de référence" /></Champ>
          {destinataires.length > 1 && <Champ label="Pour qui"><select className="champ" value={v.destinataire} onChange={(e) => setV({ ...v, destinataire: e.target.value })}>{destinataires.map((d) => <option key={d} value={d}>{DESTINATAIRES[d].libelle}</option>)}</select></Champ>}
          <Champ label="Texte" large><textarea ref={zone} className="champ" rows={14} value={v.contenu} onChange={(e) => setV({ ...v, contenu: e.target.value })} /></Champ>
        </div>
        <p className="doux doc-aide">Touche un champ pour l&apos;ajouter au texte : il se remplira avec la fiche. Mets entre [crochets] ce qui s&apos;écrit à la main.</p>
        <div className="doc-champs">{Object.entries(CHAMPS[v.destinataire]).map(([cle, nom]) => <button key={cle} type="button" onClick={() => inserer(cle)} title={`{${cle}}`}><Icone nom="plus" taille={13} />{nom}</button>)}</div>
        <Refus texte={message?.alerte && message.texte} />
        <div className="bon-boutons"><button type="submit" className="bon-bouton plein grand" disabled={!!occupe || !v.nom.trim() || !v.contenu.trim()}>{occupe ? "Un instant…" : "Enregistrer"}</button><button type="button" className="bon-bouton grand" onClick={onAnnuler}>Annuler</button></div>
      </form>
    </Section>
  );
}
