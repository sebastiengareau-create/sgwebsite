"use client";

// La bibliothèque de PDF à envoyer aux clients (marche à suivre, guide,
// conditions) : la liste et, à côté, le document choisi — l'ouvrir, l'envoyer,
// le remplacer, à qui il est parti. Chaque envoi paraît sur la fiche du client.

import { useEffect, useRef, useState } from "react";
import { jourISO, tailleLisible, empreinteCourte } from "@/lib/abonnementsCalculs";
import { C, clientsServis, courte, phraseDocuments } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import Panneau from "../../components/PanneauApercu";
import { ListeAbo, PageAbo, Rang, RienIci, clic } from "../PageAbo";
import { Champ, Icone, Link, Refus, Section, dateHeure, envoyer, useAgir } from "../ui";
import { EnvoiDocuments } from "./composants";

// Un PDF part en formulaire, pas en JSON
async function deposer(adresse, methode, donnees) {
  const res = await fetch(adresse, { method: methode, body: donnees }).catch(() => null), d = await res?.json().catch(() => ({}));
  if (!res?.ok) throw new Error(d?.erreur || (res?.status === 413 ? "Fichier trop volumineux : 15 Mo au plus." : "Pas de réponse du serveur. Réessaie."));
  return d;
}

export default function DocumentsClient({ documents, clients, courriel, aujourdhui }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [fait, setFait] = useState(null); // « ajout » ou « envoi » : ouvert au-dessus de la liste
  const haut = useRef(null), mots = motsRecherche(recherche);
  const liste = mots.length ? documents.filter((d) => correspondRecherche(mots, d.titre, d.description, d.nomFichier, ...clientsServis(d).map((c) => c.nom))) : documents;
  const affiche = liste.find((d) => d.id === choix) || liste[0];

  const actifs = clients.filter((c) => c.actif), envois = documents.flatMap((d) => d.envois), duMois = envois.filter((e) => jourISO(e.envoyeLe).startsWith(aujourdhui.slice(0, 7)));
  const servis = new Set(envois.map((e) => e.client.id)), sans = actifs.filter((c) => !servis.has(c.id));
  const parDoc = (de, couleur) => documents.slice(0, 7).map((d) => ({ cle: d.id, total: de(d), couleur, titre: `${d.titre} : ${de(d)}` }));

  useEffect(() => { if (fait) haut.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [fait]);
  const ouvrir = (id) => { setMessage(null); setChoix(id); setOuvert(true); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const envoyerDoc = (d) => { setChoix(d.id); setOuvert(false); setFait("envoi"); };
  const papiers = documents.slice(0, 3).map((d) => { const n = clientsServis(d).length; return { id: d.id, href: "/abonnements/documents", onClick: clic(() => { setRecherche(""); ouvrir(d.id); }), entete: "Document", numero: "", nom: d.titre, detail: d.description, note: tailleLisible(d.taille), tampon: n ? pluriel(n, "client") : "Pas envoyé", couleur: n ? "#24713c" : "#9a6208", texte: `${d.titre}, ${n ? `envoyé à ${pluriel(n, "client")}` : "pas encore envoyé"}` }; });

  return (
    <PageAbo actif="documents" message={ouvert && message?.alerte ? null : message}
      bandeau={{ decor: "ententes", titre: "Documents", phrase: phraseDocuments(documents, actifs), papiers }}
      boutons={<button type="button" className="bouton-bandeau" onClick={() => setFait("ajout")}><Icone nom="plus" taille={17} />Ajouter un PDF</button>}
      cartes={<>
        <CarteBarres icone="livre" teinte={C.BLEU} titre="Bibliothèque" valeur={String(documents.length)} note={documents.length ? tailleLisible(documents.reduce((t, d) => t + d.taille, 0)) : "aucun document"} barres={parDoc((d) => d.taille, C.BLEU).map((b, i) => ({ ...b, titre: `${documents[i].titre} : ${tailleLisible(documents[i].taille)}` }))} />
        <CarteBarres icone="courriel" teinte={C.VIOLET} titre="Envoyés ce mois-ci" valeur={String(duMois.length)} note={envois.length ? `${envois.length} en tout` : "aucun envoi"} barres={parDoc((d) => d.envois.filter((e) => duMois.includes(e)).length, C.VIOLET)} />
        <CarteBarres icone="utilisateurs" teinte={C.VERT} titre="Clients servis" valeur={String(servis.size)} note={servis.size ? "ont reçu un document" : "aucun encore"} barres={parDoc((d) => clientsServis(d).length, C.VERT)} />
        <CarteBarres icone="personne" teinte={sans.length ? C.AMBRE : C.GRIS} titre="Sans document" valeur={String(sans.length)} note={sans.length ? `${sans[0].nom}${sans.length > 1 ? ` et ${sans.length - 1} autre${sans.length > 2 ? "s" : ""}` : ""}` : "tous en ont reçu"} barres={[]} />
      </>}>
      <div ref={haut}>
        {fait === "ajout" && <Ajout onAnnuler={() => setFait(null)} onFait={(titre) => { setFait(null); setMessage({ texte: `« ${titre} » est dans la bibliothèque.` }); }} />}
        {fait === "envoi" && affiche && <Section icone="courriel" titre={`Envoyer « ${affiche.titre} »`} droite={<button type="button" className="bon-bouton" onClick={() => setFait(null)}>Fermer</button>}><EnvoiDocuments key={affiche.id} documents={[affiche]} documentFixe={affiche.id} clients={clients} courriel={courriel} onFini={(d) => { setFait(null); setMessage({ texte: `Envoyé à ${d.envoyes.map((x) => x.nom).join(", ").replace(/\.$/, "")}.` }); }} /></Section>}
      </div>
      <ListeAbo nom="Bibliothèque" vues={[["tous", "Bibliothèque", documents.length]]} vue="tous" onVue={() => setRecherche("")}
        recherche={documents.length > 4 && <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); }} placeholder="Titre, client…" label="Chercher un document" />}
        apercu={affiche && <ApercuDocument key={affiche.id} d={affiche} {...{ ouvert, occupe, message, courriel, agir }} onFermer={fermer} onEnvoyer={() => envoyerDoc(affiche)} />}>
        {liste.map((d) => { const n = clientsServis(d).length; return <Rang key={d.id} choisi={affiche.id === d.id} onClick={() => ouvrir(d.id)} icone="document" couleur={n ? C.BLEU : C.AMBRE} titre={d.titre} sous={d.description || d.nomFichier} etat={n ? "Envoyé" : "Pas envoyé"} etatCouleur={n ? C.VERT : C.AMBRE} etatSous={n ? `le ${courte(d.envois[0].envoyeLe)}` : null} montant={n ? pluriel(n, "client") : "–"} montantSous={tailleLisible(d.taille)} />; })}
        {!liste.length && <RienIci icone={mots.length ? "loupe" : "livre"}>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : "Aucun document encore. Ajoute ton premier PDF."}</RienIci>}
      </ListeAbo>
    </PageAbo>
  );
}

function Ajout({ onFait, onAnnuler }) {
  const { agir, occupe, message } = useAgir();
  const [fichier, setFichier] = useState(null);
  const [v, setV] = useState({ titre: "", description: "" });
  function choisir(f) {
    setFichier(f || null);
    if (f && !v.titre) setV({ ...v, titre: f.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ") });
  }
  async function ajouter(e) {
    e.preventDefault();
    const donnees = new FormData();
    donnees.append("fichier", fichier);
    donnees.append("titre", v.titre);
    donnees.append("description", v.description);
    if (await agir("ajout", () => deposer("/api/abonnements/documents", "POST", donnees))) onFait(v.titre || fichier.name);
  }
  return (
    <Section icone="plus" titre="Ajouter un PDF">
      <form onSubmit={ajouter}>
        <div className="abo-champs">
          <label className="abo-fichier"><Icone nom="document" taille={20} /><span>{fichier ? fichier.name : "Choisir un PDF…"}<small>{fichier ? tailleLisible(fichier.size) : "15 Mo au plus"}</small></span><input type="file" accept="application/pdf,.pdf" onChange={(e) => choisir(e.target.files?.[0])} /></label>
          <Champ label="Titre"><input className="champ" value={v.titre} onChange={(e) => setV({ ...v, titre: e.target.value })} placeholder="Marche à suivre, Immobilier" /></Champ>
          <Champ label="Description (facultatif)"><input className="champ" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="Pour qui, à quel moment l'envoyer" /></Champ>
        </div>
        <Refus texte={message?.alerte && message.texte} />
        <div className="bon-boutons"><button type="submit" className="bon-bouton plein grand" disabled={!fichier || !!occupe}>{occupe ? "Ajout…" : "Ajouter à la bibliothèque"}</button><button type="button" className="bon-bouton grand" onClick={onAnnuler}>Annuler</button></div>
      </form>
    </Section>
  );
}

function ApercuDocument({ d, ouvert, occupe, message, courriel, agir, onFermer, onEnvoyer }) {
  const [v, setV] = useState(null); // titre et description en modification
  const remplacer = useRef(null), api = `/api/abonnements/documents/${d.id}`, servis = clientsServis(d);
  async function nouveauPdf(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const donnees = new FormData();
    donnees.append("fichier", f);
    await agir("pdf", () => deposer(api, "PATCH", donnees), "Le PDF est remplacé.");
    if (remplacer.current) remplacer.current.value = "";
  }
  const supprimer = () => window.confirm(`Retirer « ${d.titre} » de la bibliothèque ?${d.envois.length ? "\n\nLes envois déjà faits restent notés sur la fiche des clients (titre et empreinte), sans le PDF." : ""}`) && agir("suppr", () => envoyer(api, "DELETE"), `« ${d.titre} » est retiré.`);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={d.titre} sous={tailleLisible(d.taille)} couleur={servis.length ? C.BLEU : C.AMBRE} classe="abo-apercu" badge={<span className={`facture-statut ${servis.length ? "payee" : "attente"}`}>{servis.length ? "Envoyé" : "Pas envoyé"}</span>}>
      <div className="corps">
        {v ? (
          <section><form id="modifier-document" onSubmit={async (e) => { e.preventDefault(); if (await agir("fiche", () => envoyer(api, "PATCH", v), "Document enregistré.")) setV(null); }}>
            <Champ label="Titre"><input className="champ" autoFocus value={v.titre} onChange={(e) => setV({ ...v, titre: e.target.value })} /></Champ>
            <Champ label="Description"><textarea className="champ" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Champ>
          </form></section>
        ) : d.description && <section><p>{d.description}</p></section>}
        <section><h3>À qui il est parti</h3>{d.envois.length ? <ul className="abo-factures">{d.envois.slice(0, 12).map((e) => <li key={e.id}><Link href={`/abonnements/clients/${e.client.id}`} title={`${dateHeure(e.envoyeLe)}, à ${e.a}`}><b>{e.client.nom}</b><small>{e.a}</small><span>{courte(e.envoyeLe)}</span></Link></li>)}</ul> : <p>Personne encore.</p>}</section>
        <section><p>{d.nomFichier}, ajouté le {courte(d.creeLe)}{d.creePar && ` par ${d.creePar}`}. Empreinte {empreinteCourte(d.empreinte)}.</p></section>
      </div>
      <div className="pied">
        {message?.alerte && <p className="refus" role="alert">{message.texte}</p>}
        {v ? <button type="submit" form="modifier-document" className="principal" disabled={!!occupe}>{occupe ? "Un instant…" : "Enregistrer"}</button>
          : courriel ? <button type="button" className="principal" onClick={onEnvoyer}><Icone nom="courriel" taille={18} />Envoyer à des clients</button>
            : <a className="principal" href={`${api}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={18} />Ouvrir le PDF</a>}
        <div className="autres">
          {courriel && <a href={`${api}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={16} />Ouvrir</a>}
          <button type="button" onClick={() => setV(v ? null : { titre: d.titre, description: d.description || "" })}><Icone nom="crayon" taille={16} />{v ? "Annuler" : "Modifier"}</button>
          <button type="button" disabled={!!occupe} onClick={() => remplacer.current.click()}><Icone nom="echange" taille={16} />{occupe === "pdf" ? "Un instant…" : "Remplacer"}</button>
        </div>
        <input ref={remplacer} type="file" accept="application/pdf,.pdf" onChange={nouveauPdf} hidden />
        <div className="liens"><button type="button" onClick={supprimer} disabled={!!occupe}>Supprimer</button></div>
      </div>
    </Panneau>
  );
}
