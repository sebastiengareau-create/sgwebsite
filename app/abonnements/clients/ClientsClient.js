"use client";

// Les clients des abonnements : leurs chemises dans le bandeau, les chiffres, la
// liste et, à côté, le client choisi — ses forfaits, ce qu'il doit, comment le
// joindre. Textes et états : lib/abonnementsVisuel.js.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { argent, montantPeriode, soldeFacture, joursRetard } from "@/lib/abonnementsCalculs";
import { C, clientsPressants, courte, etatClientAbo, papierClient, phraseClients, rond } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import ModifierCoordonnees from "../../components/ModifierCoordonnees";
import Panneau from "../../components/PanneauApercu";
import { Avatar } from "../../components/StyleSection";
import { Composer } from "../ApercuAbo";
import { ListeAbo, PageAbo, Rang, RienIci, Suite, clic } from "../PageAbo";
import { Icone, Link, useCoordonnees } from "../ui";

const PAR = 60;
const somme = (l, de) => l.reduce((s, c) => s + de(c), 0);

export default function ClientsClient({ clients, aujourdhui, nouveau, vue: vueDepart }) {
  const router = useRouter();
  const tous = clients.map((c) => ({ ...c, etat: etatClientAbo(c, aujourdhui) }));
  const VUES = {
    abonnes: ["Abonnés", tous.filter((c) => c.etat.actifs.length)], solde: ["À recevoir", clientsPressants(tous.filter((c) => c.etat.solde > 0))],
    retard: ["En retard", clientsPressants(tous.filter((c) => c.etat.retard > 0))], tous: ["Tous", tous],
  };
  const [vue, setVue] = useState(VUES[vueDepart] ? vueDepart : VUES.abonnes[1].length ? "abonnes" : "tous");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [ajout, setAjout] = useState(nouveau);
  const [nb, setNb] = useState(PAR);
  const grille = useRef(null);

  const mots = motsRecherche(recherche);
  const liste = mots.length ? tous.filter((c) => correspondRecherche(mots, c.nom, c.courriel, c.telephone, c.ville, c.numero, ...c.abonnements.map((a) => a.titre))) : VUES[vue][1];
  const affiche = liste.find((c) => c.id === choix) || liste[0];
  const abonnes = VUES.abonnes[1], dus = VUES.solde[1], retards = VUES.retard[1];

  function choisir(code, defiler) {
    setVue(code);
    setRecherche("");
    setChoix(null);
    setOuvert(false);
    setNb(PAR);
    if (defiler) requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function ouvrir(id) {
    setChoix(id);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true });
  }
  const montrer = (c) => { if (!liste.includes(c)) { setRecherche(""); setVue("tous"); } ouvrir(c.id); };
  const papiers = clientsPressants(abonnes.length || dus.length ? tous.filter((c) => c.etat.actifs.length || c.etat.solde > 0) : tous).slice(0, 3).map((c) => ({ ...papierClient(c), onClick: clic(() => montrer(c)) }));
  const barres = (l, de, couleur) => l.slice(0, 7).map((c) => ({ cle: c.id, total: de(c), couleur, titre: `${c.nom} : ${rond(de(c))}` }));
  const gros = [...abonnes].sort((a, b) => b.etat.mensuel - a.etat.mensuel);

  return (
    <PageAbo actif="clients"
      bandeau={{ decor: "dossiers", titre: "Clients", phrase: phraseClients(tous), papiers }}
      boutons={<><button type="button" className="bouton-bandeau" onClick={() => setAjout(true)}><Icone nom="utilisateurPlus" taille={17} />Nouveau client</button><Link className="bouton-bandeau second" href="/abonnements/nouveau"><Icone nom="plus" taille={17} /><span>Abonnement</span></Link></>}
      cartes={<>
        <CarteBarres icone="utilisateurs" teinte={C.VERT} titre="Clients abonnés" valeur={String(abonnes.length)} note={pluriel(somme(abonnes, (c) => c.etat.actifs.length), "abonnement")} actif={vue === "abonnes"} onClick={() => choisir("abonnes", true)} barres={barres(gros, (c) => c.etat.actifs.length, C.VERT)} />
        <CarteBarres icone="echange" teinte={C.BLEU} titre="Revenu par mois" valeur={argent(somme(abonnes, (c) => c.etat.mensuel))} note={abonnes.length ? `${rond(somme(abonnes, (c) => c.etat.mensuel) / abonnes.length)} par client` : "aucun abonnement"} href="/abonnements/rentabilite" barres={barres(gros, (c) => c.etat.mensuel, C.BLEU)} />
        <CarteBarres icone="document" teinte={dus.length ? C.AMBRE : C.GRIS} titre="À recevoir" valeur={argent(somme(dus, (c) => c.etat.solde))} note={dus.length ? pluriel(dus.length, "client") : "rien"} actif={vue === "solde"} onClick={() => choisir("solde", true)} barres={barres(dus, (c) => c.etat.solde, C.AMBRE)} />
        <CarteBarres icone="horloge" teinte={retards.length ? C.ROUGE : C.GRIS} titre="En retard" valeur={String(retards.length)} note={retards.length ? argent(somme(retards, (c) => c.etat.solde)) : "aucun client"} actif={vue === "retard"} onClick={() => choisir("retard", true)} barres={barres(retards, (c) => c.etat.solde, C.ROUGE)} />
      </>}>
      {ajout && <div className="abo-ajout"><Nouveau onCree={(c) => { router.push(`/abonnements/clients/${c.id}`); router.refresh(); }} onAnnuler={() => setAjout(false)} /></div>}
      <ListeAbo grille={grille} nom={mots.length ? "Résultats" : VUES[vue][0]} vue={mots.length ? null : vue} onVue={choisir}
        vues={Object.entries(VUES).filter(([code, [, l]]) => code !== "retard" || l.length).map(([code, [nom, l]]) => [code, nom, l.length])}
        recherche={<ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); setNb(PAR); }} placeholder="Nom, courriel, ville…" label="Chercher un client" />}
        apercu={affiche && <ApercuClient key={affiche.id} c={affiche} ouvert={ouvert} aujourdhui={aujourdhui} onFermer={fermer} />}>
        {liste.slice(0, nb).map((c) => (
          <Rang key={c.id} choisi={affiche.id === c.id} onClick={() => ouvrir(c.id)} image={<Avatar nom={c.nom} taille={40} />} titre={c.nom}
            sous={c.etat.actifs.length > 1 ? pluriel(c.etat.actifs.length, "abonnement") : c.etat.actifs[0]?.titre || c.ville || "Sans abonnement actif"}
            etat={c.etat.code === "SANS" ? "Sans abonnement" : c.etat.code === "RETARD" ? "En retard" : c.etat.texte} etatCouleur={c.etat.couleur} etatSous={c.etat.retard > 0 ? pluriel(c.etat.retard, "jour") : c.etat.solde > 0 ? pluriel(c.etat.ouvertes, "facture") : null}
            montant={vue === "solde" || vue === "retard" ? argent(c.etat.solde) : c.etat.mensuel > 0 ? argent(c.etat.mensuel) : "–"} montantSous={vue === "solde" || vue === "retard" ? "à recevoir" : c.etat.mensuel > 0 ? "par mois" : null} />
        ))}
        {!liste.length && <RienIci icone={mots.length ? "loupe" : "utilisateurs"}>{mots.length ? `Aucun client ne correspond à « ${recherche.trim()} ».` : vue === "tous" ? "Aucun client encore." : "Personne ici."}</RienIci>}
        <Suite total={liste.length} montrees={Math.min(nb, liste.length)} onPlus={() => setNb(nb + PAR)} />
      </ListeAbo>
    </PageAbo>
  );
}

function Nouveau({ onCree, onAnnuler }) {
  const f = useCoordonnees("/api/abonnements/clients", "POST", {}, onCree), haut = useRef(null);
  useEffect(() => { haut.current.scrollIntoView({ behavior: "smooth", block: "center" }); }, []);
  return <div ref={haut}><ModifierCoordonnees titre="Nouveau client" f={f} partie="coordonnees" onEnCours={() => {}} onAnnuler={onAnnuler} /></div>;
}

function ApercuClient({ c, ouvert, aujourdhui, onFermer }) {
  const e = c.etat, fiche = `/abonnements/clients/${c.id}`, dues = c.facturesAbonnement;
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={c.nom} sous={[c.numero, c.ville].filter(Boolean).join(", ") || "Client"} couleur={e.couleur} classe="abo-apercu" badge={<span className={`facture-statut ${e.classe}`}>{e.code === "RETARD" ? "En retard" : e.code === "SANS" ? "Inactif" : e.texte}</span>}>
      <div className="corps">
        <section className="abo-solde"><b>{argent(e.solde)}</b><span>à recevoir</span><p className={e.retard > 0 ? "tard" : undefined}>{e.retard > 0 ? `${pluriel(e.retard, "jour")} de retard` : e.solde > 0 ? "Aucune facture en retard" : "Rien à payer"}</p></section>
        {c.abonnements.length > 0 && <section><h3>Ses abonnements</h3><ul className="abo-factures">{c.abonnements.slice(0, 5).map((a) => <li key={a.id}><Link href={`/abonnements/${a.id}`}><b>{a.titre}</b><small>{a.statut === "ACTIF" ? (a.frequence === "ANNUEL" ? "par an" : "par mois") : a.statut === "SUSPENDU" ? "suspendu" : "terminé"}</small><span>{argent(montantPeriode(a.lignes))}</span></Link></li>)}</ul></section>}
        {dues.length > 0 && <section><h3>À recevoir</h3><ul className="abo-factures">{dues.slice(0, 5).map((f) => <li key={f.id}><Link href={`/abonnements/factures/${f.id}`}><b>{f.numero}</b><small>{joursRetard(f, aujourdhui) > 0 ? `${pluriel(joursRetard(f, aujourdhui), "jour")} de retard` : `échéance le ${courte(f.dateEcheance)}`}</small><span>{argent(soldeFacture(f))}</span></Link></li>)}</ul></section>}
        {!c.abonnements.length && !dues.length && <section><p>Aucun abonnement ni facture à son nom.</p></section>}
      </div>
      <div className="pied">
        <Link className="principal" href={fiche}><Icone nom="personne" taille={18} />Ouvrir sa fiche</Link>
        <div className="autres">
          {c.telephone && <a href={Composer(c.telephone)}><Icone nom="telephone" taille={16} />Appeler</a>}
          {c.courriel && <a href={`mailto:${c.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>}
          <Link href={`/abonnements/factures/nouvelle?client=${c.id}`}><Icone nom="document" taille={16} />Facturer</Link>
        </div>
        <div className="liens"><Link href={`/abonnements/nouveau?client=${c.id}`}>Nouvel abonnement</Link><Link href={`${fiche}#documents`}>Ses documents</Link></div>
      </div>
    </Panneau>
  );
}
