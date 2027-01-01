"use client";

import { useEffect, useState } from "react";
import { UNITES_MESURE, LIMITES_GRILLES as L, nbPointsGrille, normaliserGrilles, nouvelleCleGrille, normaliserSeuils, SEUILS_DEFAUT, UNITES_AVEC_SEUILS } from "@/lib/grillesInspection";
import { pluriel } from "@/lib/bonsVisuel";
import { motsGrille } from "@/lib/reglagesVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { Page, Rang, Tuiles, clic } from "../../../components/CadrePage";
import { BarreEnregistrer, Case, Champ, Icone, Section, envoyer } from "../../../components/PiecesPage";

const VERT = "#2f8f4f", GRIS = "#7a828e", ROUGE = "#c0392b", AMBRE = "#b7791f", ADRESSE = "/api/parametres/grilles-inspection";

// Identifiants d'affichage des sections et des points (clés React), retirés
// à l'enregistrement
let compteur = 0;
const id = () => `e${++compteur}`;
const avecIds = (grilles) => grilles.map((g) => ({
  ...g,
  sections: g.sections.map((s) => ({ ...s, _id: id(), points: s.points.map((p) => ({ ...p, _id: id() })) })),
}));
const sansIds = (grilles) => grilles.map((g) => ({
  cle: g.cle, titre: g.titre, active: g.active, ...(g.mention?.trim() && { mention: g.mention }),
  sections: g.sections.map((s) => ({ titre: s.titre, points: s.points.map((p) => ({ libelle: p.libelle, unite: p.unite })) })),
}));
const empreinte = (grilles) => JSON.stringify(sansIds(grilles));

// Seuils en champs de formulaire (« 12,3 ») et retour
const LIBELLES_SEUILS = { mm: "Plaquettes de frein", "/32 po": "Usure des pneus", V: "Batterie au repos" };
const versChamp = (n) => (n == null ? "" : String(n).replace(".", ","));
const seuilsEnChamps = (seuils) => Object.fromEntries(UNITES_AVEC_SEUILS.map((u) => [u, { urgent: versChamp(seuils?.[u]?.urgent), surveiller: versChamp(seuils?.[u]?.surveiller) }]));

function deplacer(liste, i, sens) {
  const j = i + sens;
  if (j < 0 || j >= liste.length) return;
  [liste[i], liste[j]] = [liste[j], liste[i]];
}

// Éditeur des grilles d'inspection du garage (Paramètres → Grilles d'inspection)
export default function EditeurGrilles({ grillesInitiales, personnalisees: personnaliseesInit, seuilsInitiaux, liens }) {
  const [grilles, setGrilles] = useState(() => avecIds(grillesInitiales));
  const [sauvegarde, setSauvegarde] = useState(() => empreinte(grillesInitiales));
  const [seuils, setSeuils] = useState(() => seuilsEnChamps(seuilsInitiaux));
  const [seuilsSauvegardes, setSeuilsSauvegardes] = useState(() => JSON.stringify(seuilsEnChamps(seuilsInitiaux)));
  const [personnalisees, setPersonnalisees] = useState(personnaliseesInit);
  const [ouverte, setOuverte] = useState(grillesInitiales[0]?.cle); // cle de la grille à l'écran
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState(null); // { texte, alerte }

  const grillesModifiees = empreinte(grilles) !== sauvegarde;
  const seuilsModifies = JSON.stringify(seuils) !== seuilsSauvegardes;
  const modifie = grillesModifiees || seuilsModifies;

  // Changements pas enregistrés : le navigateur demande avant de quitter
  useEffect(() => {
    if (!modifie) return;
    const avertir = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  // Modifie une copie des grilles (petites données : la copie complète suffit)
  function modifier(fn) {
    setGrilles((avant) => {
      const copie = structuredClone(avant);
      fn(copie);
      return copie;
    });
    setMessage(null);
  }
  const modifierGrille = (cle, fn) => modifier((gs) => fn(gs.find((g) => g.cle === cle), gs));

  function ajouterGrille(modele) {
    const cle = nouvelleCleGrille();
    const titre = modele ? `${modele.titre} (copie)`.slice(0, L.titreGrille) : "Nouvelle grille";
    const sections = modele
      ? structuredClone(modele.sections).map((s) => ({ ...s, _id: id(), points: s.points.map((p) => ({ ...p, _id: id() })) }))
      : [{ _id: id(), titre: "Général", points: [{ _id: id(), libelle: "", unite: "" }] }];
    modifier((gs) => gs.push({ cle, titre, active: true, ...(modele?.mention && { mention: modele.mention }), sections }));
    setOuverte(cle);
  }

  // N'envoie que ce qui a changé : changer les seuils seulement ne fait pas
  // des grilles d'origine les « grilles du garage »
  async function enregistrer() {
    setMessage(null);
    const corps = {};
    if (grillesModifiees) {
      const verif = normaliserGrilles(sansIds(grilles));
      if (verif.erreur) return setMessage({ texte: verif.erreur, alerte: true });
      corps.grilles = verif.grilles;
    }
    if (seuilsModifies) {
      const verif = normaliserSeuils(seuils);
      if (verif.erreur) return setMessage({ texte: verif.erreur, alerte: true });
      corps.seuils = verif.seuils;
    }
    setEnCours(true);
    const data = await envoyer(ADRESSE, "PUT", corps).catch((e) => setMessage({ texte: e.message, alerte: true }));
    setEnCours(false);
    if (!data) return;
    if (data.grilles) {
      setGrilles(avecIds(data.grilles));
      setSauvegarde(empreinte(data.grilles));
      setPersonnalisees(true);
    }
    if (data.seuils) {
      const champs = seuilsEnChamps(data.seuils);
      setSeuils(champs);
      setSeuilsSauvegardes(JSON.stringify(champs));
    }
    setMessage({ texte: "Enregistré. Les changements servent aux prochaines inspections." });
  }

  function changerSeuil(unite, niveau, valeur) {
    setSeuils((avant) => ({ ...avant, [unite]: { ...avant[unite], [niveau]: valeur } }));
    setMessage(null);
  }

  async function retablir() {
    if (!window.confirm("Remplacer les grilles du garage par celles d'origine ? Les inspections déjà faites ne changent pas.")) return;
    setEnCours(true);
    const data = await envoyer(ADRESSE, "DELETE").catch((e) => setMessage({ texte: e.message, alerte: true }));
    setEnCours(false);
    if (!data) return;
    setGrilles(avecIds(data.grilles));
    setSauvegarde(empreinte(data.grilles));
    setPersonnalisees(false);
    setOuverte(data.grilles[0]?.cle);
    setMessage({ texte: "Grilles d'origine rétablies." });
  }
  function supprimer(g) {
    if (!window.confirm(`Supprimer la grille « ${g.titre} » ? Les inspections déjà faites ne changent pas.`)) return;
    modifier((gs) => gs.splice(gs.findIndex((x) => x.cle === g.cle), 1));
    setOuverte(grilles.find((x) => x.cle !== g.cle)?.cle);
  }
  function annuler() {
    const avant = JSON.parse(sauvegarde);
    setGrilles(avecIds(avant));
    setSeuils(JSON.parse(seuilsSauvegardes));
    if (!avant.some((g) => g.cle === ouverte)) setOuverte(avant[0]?.cle);
    setMessage(null);
  }

  const grille = grilles.find((g) => g.cle === ouverte) || grilles[0], offertes = grilles.filter((g) => g.active);
  const remplis = (g) => nbPointsGrille({ sections: g.sections.map((s) => ({ points: s.points.filter((p) => p.libelle.trim()) })) });
  const points = offertes.reduce((n, g) => n + remplis(g), 0), mesures = offertes.reduce((n, g) => n + g.sections.reduce((m, s) => m + s.points.filter((p) => p.unite).length, 0), 0);
  const papiers = [grille, ...grilles.filter((g) => g !== grille)].slice(0, 3).map((g) => ({ id: g.cle, genre: "planchette", href: "#grille", entete: "Grille", nom: g.titre || "Sans nom", detail: pluriel(remplis(g), "point"), note: motsGrille(g), tampon: g.active ? "Offerte" : "Retirée", couleur: g.active ? "#1f7a3d" : "#5b6470", texte: `${g.titre} : ${pluriel(remplis(g), "point")}`, onClick: clic(() => setOuverte(g.cle)) }));

  return (
    <Page bandeau={{ decor: "bons", titre: "Grilles d'inspection", phrase: `Ce que le technicien vérifie sur un bon. ${personnalisees ? "Un changement vaut pour les prochaines inspections." : "Ce sont les grilles d'origine : change-les pour en faire les tiennes."}`, papiers }}
      boutons={grilles.length < L.grilles && <button type="button" className="bouton-bandeau" onClick={() => ajouterGrille(null)}><Icone nom="plus" taille={17} /><span>Nouvelle grille</span></button>}
      menu={<Tuiles nom="Configuration" actif="/gerant/parametres/grilles-inspection" liens={liens} />}
      cartes={<>
        <CarteBarres icone="liste" teinte={VERT} titre="Offertes sur les bons" valeur={pluriel(offertes.length, "grille")} note={grilles.length > offertes.length ? pluriel(grilles.length - offertes.length, "retirée") : "toutes"} barres={[]} />
        <CarteBarres icone="crochet" teinte="#2563a8" titre="Points à vérifier" valeur={points} note="dans ces grilles" barres={offertes.map((g) => ({ cle: g.cle, total: remplis(g), couleur: "#2563a8", titre: `${g.titre} : ${remplis(g)}` }))} />
        <CarteBarres icone="balance" teinte={AMBRE} titre="Avec une mesure" valeur={mesures} note="mm, /32 po, volts…" href="#mesures" barres={[]} />
        <CarteBarres icone="outils" teinte={personnalisees ? VERT : GRIS} titre="Grilles" valeur={personnalisees ? "Les tiennes" : "D'origine"} note={personnalisees ? "adaptées au garage" : "pas encore changées"} barres={[]} />
      </>}>
      <div className="cadre-deux gri">
        <div id="grille" className="adm-ancre"><Grille key={grille.cle} grille={grille} onModifier={(fn) => modifierGrille(grille.cle, fn)} /></div>
        <div className="gri-cote">
          <section className="factures-liste bons-liste" aria-label="Grilles">
            {grilles.map((g) => <Rang key={g.cle} choisi={g === grille} onClick={() => setOuverte(g.cle)} icone="liste" couleur={g.active ? VERT : GRIS} titre={g.titre || "Sans nom"} sous={`${pluriel(remplis(g), "point")}, ${pluriel(g.sections.length, "section")}`} montantSous={g.active ? "Offerte" : "Retirée"} />)}
          </section>
          <div className="bon-boutons gri-gestes">
            <button type="button" className="bon-bouton" disabled={grilles.length >= L.grilles} onClick={() => ajouterGrille(grille)}>Copier cette grille</button>
            {grilles.length > 1 && <button type="button" className="bon-bouton" onClick={() => supprimer(grille)}>Supprimer</button>}
            {personnalisees && <button type="button" className="bon-bouton" disabled={enCours} onClick={retablir}>Remettre celles d&apos;origine</button>}
          </div>
          <Section id="mesures" icone="balance" titre="États proposés" sous="Selon la mesure entrée, l'état est proposé. Le technicien peut toujours le changer. Vide : rien n'est proposé.">
            <div className="gri-seuils">
              <span /><b style={{ color: ROUGE }}>Urgent dès</b><b style={{ color: AMBRE }}>À surveiller dès</b>
              {UNITES_AVEC_SEUILS.map((u) => [<span key={u}>{LIBELLES_SEUILS[u]}<small>{u}</small></span>, ...["urgent", "surveiller"].map((niveau) => <input key={u + niveau} className="champ" inputMode="decimal" value={seuils[u][niveau]} aria-label={`${LIBELLES_SEUILS[u]} (${u}) : ${niveau === "urgent" ? "urgent" : "à surveiller"} à ou sous`} onChange={(e) => changerSeuil(u, niveau, e.target.value)} />)])}
            </div>
            <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => { setSeuils(seuilsEnChamps(SEUILS_DEFAUT)); setMessage(null); }}>Valeurs conseillées</button></div>
          </Section>
        </div>
      </div>
      <BarreEnregistrer n={modifie ? 1 : 0} occupe={enCours} message={message} onEnregistrer={enregistrer} onAnnuler={annuler} />
    </Page>
  );
}

function Grille({ grille, onModifier }) {
  return (
    <>
      <Section icone="liste" titre={grille.titre || "Sans nom"}>
        <div className="abo-champs"><Champ label="Nom de la grille" large><input className="champ" value={grille.titre} maxLength={L.titreGrille} onChange={(e) => onModifier((g) => { g.titre = e.target.value; })} /></Champ></div>
        <Case coche={grille.active} onChange={(x) => onModifier((g) => { g.active = x; })}>Offerte sur les bons</Case>
        <details open={!!grille.mention}><summary>Mention au bas du rapport</summary><textarea className="champ gri-mention" rows={2} value={grille.mention || ""} maxLength={L.mention} aria-label="Mention au bas du rapport" placeholder="Une précision ou une décharge, montrée au technicien et au client" onChange={(e) => onModifier((g) => { g.mention = e.target.value; })} /></details>
      </Section>
      {grille.sections.map((s, i) => (
        <SectionGrille key={s._id} section={s} premiere={i === 0} derniere={i === grille.sections.length - 1} onModifier={(fn) => onModifier((g) => fn(g.sections[i]))} onDeplacer={(sens) => onModifier((g) => deplacer(g.sections, i, sens))}
          onRetirer={() => (!s.points.some((p) => p.libelle.trim()) || window.confirm(`Retirer la section « ${s.titre} » et ses points ?`)) && onModifier((g) => { g.sections.splice(i, 1); })} />
      ))}
      {grille.sections.length < L.sections && <button type="button" className="gri-ajout" onClick={() => onModifier((g) => { g.sections.push({ _id: id(), titre: "", points: [{ _id: id(), libelle: "", unite: "" }] }); })}><Icone nom="plus" taille={16} />Une section</button>}
    </>
  );
}

const Geste = ({ nom, signe, ...props }) => <button type="button" className="gri-geste" aria-label={nom} title={nom} {...props}>{signe}</button>;

function SectionGrille({ section, premiere, derniere, onModifier, onDeplacer, onRetirer }) {
  const dernier = section.points.length - 1;
  return (
    <section className="bon-carte gri-section">
      <header><input className="champ" value={section.titre} maxLength={L.titreSection} placeholder="Nom de la section, comme Freins" aria-label="Nom de la section" onChange={(e) => onModifier((s) => { s.titre = e.target.value; })} /><small>{pluriel(section.points.length, "point")}</small><Geste nom="Monter la section" signe="↑" disabled={premiere} onClick={() => onDeplacer(-1)} /><Geste nom="Descendre la section" signe="↓" disabled={derniere} onClick={() => onDeplacer(1)} /><Geste nom="Retirer la section" signe="×" onClick={onRetirer} /></header>
      {section.points.map((p, j) => (
        <div key={p._id} className="gri-point">
          <input className="champ" value={p.libelle} maxLength={L.libelle} placeholder="Point à vérifier" aria-label="Point à vérifier" onChange={(e) => onModifier((s) => { s.points[j].libelle = e.target.value; })} />
          <select className="champ" value={p.unite} aria-label={`Mesure : ${p.libelle || "point"}`} onChange={(e) => onModifier((s) => { s.points[j].unite = e.target.value; })}>{UNITES_MESURE.map((u) => <option key={u} value={u}>{u || "sans mesure"}</option>)}</select>
          <span><Geste nom="Monter le point" signe="↑" disabled={j === 0} onClick={() => onModifier((s) => deplacer(s.points, j, -1))} /><Geste nom="Descendre le point" signe="↓" disabled={j === dernier} onClick={() => onModifier((s) => deplacer(s.points, j, 1))} /><Geste nom="Retirer le point" signe="×" onClick={() => onModifier((s) => { s.points.splice(j, 1); })} /></span>
        </div>
      ))}
      {section.points.length < L.points && <button type="button" className="gri-ajout" onClick={() => onModifier((s) => { s.points.push({ _id: id(), libelle: "", unite: "" }); })}><Icone nom="plus" taille={15} />Un point</button>}
    </section>
  );
}
