"use client";

// Ce que coûtent les clients des abonnements : les dernières factures des
// fournisseurs en enveloppes, les chiffres, la liste par genre ou par client et,
// à côté, la dépense choisie — la corriger, la refaire le mois suivant.

import { useEffect, useRef, useState } from "react";
import { CATEGORIES_DEPENSE_ABO, argent, coutDepense, trouver } from "@/lib/abonnementsCalculs";
import { C, chiffresDepenses, courte, fournisseurDe, generauxDe, papierDepense, phraseDepenses, pourQui } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import Panneau from "../../components/PanneauApercu";
import { Lignes } from "../ApercuAbo";
import { ListeAbo, PageAbo, Rang, RienIci, Suite, clic } from "../PageAbo";
import { Icone, Link, envoyer, useAgir } from "../ui";
import { FormulaireDepense } from "./composants";

const PAR = 60, GENERAUX = "_generaux";
const ICONES = { HEBERGEMENT: "globe", SERVICES: "reglages", DOMAINE: "etiquette", LOGICIELS: "grille", SOUS_TRAITANCE: "utilisateurs", MATERIEL: "boite", DEPLACEMENT: "camion" };
const STATUTS = { IMPAYEE: ["À payer", C.AMBRE, "attente"], PAYEE: ["Payée", C.VERT, "payee"] };

export default function DepensesClient({ depenses, clients, fournisseurs, taxes, lienActif, aujourdhui, nouvelle }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [vue, setVue] = useState("toutes");
  const [genre, setGenre] = useState("");
  const [client, setClient] = useState("");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [formulaire, setFormulaire] = useState(nouvelle ? {} : null); // { depense, dupliquer } ou {} : nouvelle
  const [nb, setNb] = useState(PAR);
  const haut = useRef(null), grille = useRef(null), x = chiffresDepenses(depenses, aujourdhui), mots = motsRecherche(recherche);
  useEffect(() => { if (formulaire) haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [formulaire]);

  const deLaVue = vue === "aPayer" ? x.aPayer : vue === "generaux" ? depenses.filter((d) => generauxDe(d) > 0.004) : depenses;
  const duClient = deLaVue.filter((d) => !client || (client === GENERAUX ? generauxDe(d) > 0.004 : d.parts.some((p) => p.clientId === client)));
  const liste = duClient.filter((d) => !genre || d.categorie === genre).filter((d) => !mots.length || correspondRecherche(mots, d.description, fournisseurDe(d), d.reference, d.note, ...d.parts.map((p) => p.client.nom)));
  const affiche = liste.find((d) => d.id === choix) || liste[0], genres = CATEGORIES_DEPENSE_ABO.filter((c) => duClient.some((d) => d.categorie === c.code));

  function filtrer(mettre, valeur) { mettre(valeur); setChoix(null); setOuvert(false); setNb(PAR); }
  function choisir(code) { filtrer(setVue, code); setGenre(""); requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }
  const ouvrir = (id) => { setMessage(null); setChoix(id); setOuvert(true); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const montrer = (d) => { if (!liste.includes(d)) { setVue("toutes"); setGenre(""); setClient(""); setRecherche(""); } ouvrir(d.id); };
  const remplir = (quoi) => { setMessage(null); setOuvert(false); setFormulaire(quoi); };
  async function supprimer(d) {
    if (!window.confirm(d.statutFacture === "PAYEE" ? `Supprimer « ${d.description} » ? Sa facture est déjà payée : elle restera aux comptes à payer, détachée des abonnements.` : `Supprimer « ${d.description} » ?${d.statutFacture ? " Sa facture sera retirée des comptes à payer." : ""}`)) return;
    if (await agir("suppr", () => envoyer(`/api/abonnements/depenses/${d.id}`, "DELETE"), "Dépense supprimée.")) setOuvert(false);
  }
  async function fini(d) {
    const texte = formulaire.depense && !formulaire.dupliquer ? "Dépense corrigée." : "Dépense ajoutée.";
    setFormulaire(null);
    await agir("fini", async () => d, texte);
  }

  const [, mois, jour] = aujourdhui.split("-").map(Number);
  const calendrier = <><span className="mois">{["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"][mois - 1]}</span><b>{jour}</b><span>Aujourd&apos;hui</span></>;
  const papiers = [...x.aPayer, ...depenses.filter((d) => !x.aPayer.includes(d))].slice(0, 4).map((d) => ({ ...papierDepense(d), onClick: clic(() => montrer(d)) }));
  const delAnnee = depenses.filter((d) => String(d.date).startsWith(x.annee)), parGenre = CATEGORIES_DEPENSE_ABO.map((c) => ({ cle: c.code, total: delAnnee.filter((d) => d.categorie === c.code).reduce((s, d) => s + coutDepense(d), 0), couleur: c.couleur, titre: c.label })).filter((b) => b.total > 0);

  return (
    <PageAbo actif="depenses" message={ouvert && message?.alerte ? null : message}
      bandeau={{ decor: "payer", titre: "Dépenses", phrase: phraseDepenses(depenses, aujourdhui), papiers, ecrans: { calendrier, lcd: argent(x.mois).replace(/\s?\$/, "") } }}
      boutons={<button type="button" className="bouton-bandeau" onClick={() => remplir({})}><Icone nom="plus" taille={17} />Nouvelle dépense</button>}
      cartes={<>
        <CarteBarres icone="etiquette" teinte={C.AMBRE} titre="Ce mois-ci" valeur={argent(x.mois)} note="et les cinq mois d'avant" barres={x.mensuel} />
        <CarteBarres icone="calendrier" teinte={C.BLEU} titre={`En ${x.annee}`} valeur={argent(x.total)} note={x.nbAnnee ? pluriel(x.nbAnnee, "facture") : "aucune facture"} actif={vue === "toutes"} onClick={() => choisir("toutes")} barres={parGenre.map((b) => ({ ...b, titre: `${b.titre} : ${argent(b.total)}` }))} />
        <CarteBarres icone="immeuble" teinte={C.GRIS} titre="Frais généraux" valeur={argent(x.generaux)} note="attribués à aucun client" actif={vue === "generaux"} onClick={() => choisir("generaux")} barres={[{ cle: "clients", total: x.total - x.generaux, couleur: C.BLEU, titre: `Aux clients : ${argent(x.total - x.generaux)}` }, { cle: "generaux", total: x.generaux, couleur: C.GRIS, titre: `Frais généraux : ${argent(x.generaux)}` }]} />
        {lienActif ? <CarteBarres icone="banque" teinte={x.aPayer.length ? C.ROUGE : C.GRIS} titre="À payer" valeur={argent(x.montantAPayer)} note={x.aPayer.length ? pluriel(x.aPayer.length, "facture") : "rien"} actif={vue === "aPayer"} onClick={() => choisir("aPayer")} barres={x.aPayer.slice(0, 7).map((d) => ({ cle: d.id, total: d.montant, couleur: C.ROUGE, titre: `${fournisseurDe(d)} : ${argent(d.montant)}` }))} />
          : <CarteBarres icone="tendance" teinte={C.VERT} titre="Rentabilité" valeur="Par client" note="ce qui reste à chacun" href="/abonnements/rentabilite" barres={[]} />}
      </>}>
      <div ref={haut} className="abo-ajout">{formulaire && <FormulaireDepense key={`${formulaire.depense?.id}${formulaire.dupliquer}`} {...formulaire} {...{ clients, fournisseurs, taxes, lienActif }} clientId={client !== GENERAUX ? client : ""} onFini={fini} onAnnuler={() => setFormulaire(null)} />}</div>
      <ListeAbo grille={grille} nom="Dépenses" vue={vue} onVue={choisir} vues={[["toutes", "Toutes", depenses.length], lienActif && ["aPayer", "À payer", x.aPayer.length], ["generaux", "Frais généraux", depenses.filter((d) => generauxDe(d) > 0.004).length]].filter(Boolean)}
        recherche={<ChampRecherche valeur={recherche} onChange={(r) => filtrer(setRecherche, r)} placeholder="Fournisseur, client…" label="Chercher une dépense" />}
        puces={depenses.length > 0 && (
          <div className="puces">
            {genres.length > 1 && <><button type="button" aria-pressed={!genre} onClick={() => filtrer(setGenre, "")}>Tous les genres</button>{genres.map((c) => <button key={c.code} type="button" aria-pressed={genre === c.code} onClick={() => filtrer(setGenre, c.code)}><i style={{ background: c.couleur }} />{c.label} <b>{duClient.filter((d) => d.categorie === c.code).length}</b></button>)}</>}
            <select className="champ" aria-label="Client" value={client} onChange={(e) => filtrer(setClient, e.target.value)}><option value="">Tous les clients</option><option value={GENERAUX}>Frais généraux</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          </div>
        )}
        apercu={affiche && <ApercuDepense key={affiche.id} d={affiche} {...{ ouvert, occupe, message, lienActif }} onFermer={fermer} onCorriger={() => remplir({ depense: affiche })} onRefaire={() => remplir({ depense: affiche, dupliquer: true })} onSupprimer={() => supprimer(affiche)} />}>
        {liste.slice(0, nb).map((d) => { const c = trouver(CATEGORIES_DEPENSE_ABO, d.categorie), s = STATUTS[d.statutFacture]; return <Rang key={d.id} choisi={affiche.id === d.id} onClick={() => ouvrir(d.id)} icone={ICONES[d.categorie] || "etiquette"} couleur={c?.couleur || C.GRIS} titre={d.description} sous={`${fournisseurDe(d)}, pour ${pourQui(d).replace(/^Frais/, "les frais")}`} etat={s?.[0] || c?.label} etatCouleur={s?.[1]} etatSous={courte(d.date)} montant={argent(d.montant)} montantSous={coutDepense(d) < d.montant ? `coût ${argent(coutDepense(d))}` : null} />; })}
        {!liste.length && <RienIci icone={depenses.length ? "loupe" : "etiquette"}>{depenses.length ? "Aucune dépense ne correspond." : "Aucune dépense encore. Entre la première facture d'un fournisseur."}</RienIci>}
        <Suite total={liste.length} montrees={Math.min(nb, liste.length)} onPlus={() => setNb(nb + PAR)} />
        <p className="note">{lienActif ? <>Chaque dépense est aussi une facture aux <Link href="/gerant/comptabilite/comptes-a-payer">comptes à payer</Link> : elle se paie là et se corrige ici.</> : "Le lien avec la comptabilité n'est pas actif : les dépenses restent ici."}</p>
      </ListeAbo>
    </PageAbo>
  );
}

function ApercuDepense({ d, ouvert, occupe, message, lienActif, onFermer, onCorriger, onRefaire, onSupprimer }) {
  const c = trouver(CATEGORIES_DEPENSE_ABO, d.categorie), s = STATUTS[d.statutFacture], g = generauxDe(d), taxes = d.tpsPayee > 0 || d.tvqPayee > 0;
  const parts = [...d.parts.map((p) => ({ id: p.clientId, description: <Link href={`/abonnements/clients/${p.clientId}`}>{p.client.nom}</Link>, quantite: 1, montant: p.montant })), ...(g > 0.004 ? [{ id: "generaux", description: "Frais généraux", quantite: 1, montant: g }] : [])];
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={d.description} sous={fournisseurDe(d)} couleur={c?.couleur} classe="abo-apercu" badge={s && <span className={`facture-statut ${s[2]}`}>{s[0]}</span>}>
      <div className="corps">
        <section className="abo-solde"><b>{argent(d.montant)}</b><span>{taxes ? "taxes comprises" : c?.label}</span><p>Le {courte(d.date)}{d.reference && `, facture ${d.reference}`}</p></section>
        <section><h3>Pour qui</h3><Lignes lignes={parts} montant={(p) => p.montant} total={coutDepense(d)} libelle={taxes ? "Coût, sans la TPS ni la TVQ" : "Total"} /></section>
        {d.note && <section><p>{d.note}</p></section>}
      </div>
      <div className="pied">
        {message?.alerte && <p className="refus" role="alert">{message.texte}</p>}
        <button type="button" className="principal" onClick={onRefaire}><Icone nom="echange" taille={18} />Refaire le mois suivant</button>
        <div className="autres">
          <button type="button" onClick={onCorriger}><Icone nom="crayon" taille={16} />Corriger</button>
          {lienActif && d.statutFacture === "IMPAYEE" && <Link href="/gerant/comptabilite/comptes-a-payer"><Icone nom="banque" taille={16} />Payer</Link>}
          <button type="button" onClick={onSupprimer} disabled={!!occupe}><Icone nom="poubelle" taille={16} />Supprimer</button>
        </div>
        {d.fournisseur && <div className="liens"><Link href={`/gerant/fournisseurs/${d.fournisseur.id}`}>Fiche du fournisseur</Link></div>}
      </div>
    </Panneau>
  );
}
