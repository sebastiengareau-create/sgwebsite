"use client";

// Ce que chaque client rapporte, moins ce qu'il coûte : une chemise par client, la
// période au choix, chacun avec ses deux barres et, à côté, le détail de celui
// qu'on regarde.

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES_DEPENSE_ABO, argent, arrondi, etatRentabilite, jourValide, periodesRentabilite, pourcent, rentabilite, trouver } from "@/lib/abonnementsCalculs";
import { C, courte, phraseRentabilite, rond, signe } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import Panneau from "../../components/PanneauApercu";
import { Avatar } from "../../components/StyleSection";
import { Lignes } from "../ApercuAbo";
import { ListeAbo, PageAbo, RienIci, clic } from "../PageAbo";
import { Champ, Icone, Link, Section } from "../ui";

const CLASSES = { RENTABLE: "payee", JUSTE: "attente", PERTE: "retard" };

export default function RentabiliteClient({ factures, depenses, clients, aujourdhui, periode: depart, du: duDepart, au: auDepart }) {
  const router = useRouter(), periodes = periodesRentabilite(aujourdhui), grille = useRef(null);
  const [code, setCode] = useState(duDepart || auDepart || depart === "autre" ? "autre" : periodes.some((p) => p.code === depart) ? depart : "12-mois");
  const [du, setDu] = useState(duDepart);
  const [au, setAu] = useState(auDepart);
  const [vue, setVue] = useState("tous");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);

  const p = code === "autre" ? { du: jourValide(du) ? du : null, au: jourValide(au) ? au : null } : periodes.find((x) => x.code === code);
  const r = rentabilite({ factures, depenses, du: p.du, au: p.au }), fiches = Object.fromEntries(clients.map((c) => [c.id, c])), noms = Object.fromEntries(clients.map((c) => [c.id, c.nom]));
  const tous = r.clients.map((c) => ({ ...c, nom: noms[c.clientId] || "Client", fiche: fiches[c.clientId], etat: etatRentabilite(c.taux) })), perte = tous.filter((c) => c.marge < 0), rentables = tous.filter((c) => c.etat.code === "RENTABLE");
  const mots = motsRecherche(recherche), liste = (vue === "perte" ? perte : tous).filter((c) => !mots.length || correspondRecherche(mots, c.nom)), affiche = liste.find((c) => c.clientId === choix) || liste[0];
  const max = Math.max(1, ...tous.flatMap((c) => [c.revenus, c.depenses])), genres = CATEGORIES_DEPENSE_ABO.filter((c) => r.parCategorie[c.code] > 0), maxGenre = Math.max(1, ...genres.map((c) => r.parCategorie[c.code]));
  const quand = p.du && p.au ? `Du ${courte(p.du)}${p.du.slice(0, 4) === p.au.slice(0, 4) ? "" : ` ${p.du.slice(0, 4)}`} au ${courte(p.au)} ${p.au.slice(0, 4)}` : p.du ? `Depuis le ${courte(p.du)} ${p.du.slice(0, 4)}` : p.au ? `Jusqu'au ${courte(p.au)} ${p.au.slice(0, 4)}` : "Depuis le début";

  function periode(c) { setCode(c); setChoix(null); setOuvert(false); router.replace(`/abonnements/rentabilite?periode=${c}`, { scroll: false }); }
  const ouvrir = (id) => { setChoix(id); setOuvert(true); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const montrerPertes = () => { setVue("perte"); setChoix(null); grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const papiers = [...perte, ...tous.filter((c) => c.marge >= 0)].slice(0, 3).map((c) => ({ id: c.clientId, href: `/abonnements/clients/${c.clientId}`, onClick: clic(() => { setVue("tous"); setRecherche(""); ouvrir(c.clientId); }), genre: "dossier", nom: c.nom, detail: `${rond(c.revenus)} facturés`, montant: `${c.marge < 0 ? "−" : ""}${rond(Math.abs(c.marge))}`, tampon: c.etat.label, couleur: { RENTABLE: "#24713c", JUSTE: "#8a5a06", PERTE: "#b42a22" }[c.etat.code] || "#4a5462", texte: `${c.nom}, marge de ${signe(c.marge)}` }));
  const barres = (de, couleur) => tous.slice(0, 7).map((c) => ({ cle: c.clientId, total: Math.max(0, de(c)), couleur, titre: `${c.nom} : ${signe(de(c))}` }));

  return (
    <PageAbo actif="rentabilite"
      bandeau={{ decor: "dossiers", titre: "Rentabilité", phrase: phraseRentabilite(r, noms), papiers }}
      boutons={<Link className="bouton-bandeau" href="/abonnements/depenses?nouvelle=1"><Icone nom="plus" taille={17} /><span>Nouvelle dépense</span></Link>}
      cartes={<>
        <CarteBarres icone="document" teinte={C.BLEU} titre="Facturé" valeur={argent(r.totaux.revenus)} note="avant taxes" barres={barres((c) => c.revenus, C.BLEU)} />
        <CarteBarres icone="etiquette" teinte={C.AMBRE} titre="Dépenses des clients" valeur={argent(r.totaux.depenses)} note="leur part des factures" href="/abonnements/depenses" barres={barres((c) => c.depenses, C.AMBRE)} />
        <CarteBarres icone="tendance" teinte={r.totaux.marge < 0 ? C.ROUGE : C.VERT} titre="Marge" valeur={signe(r.totaux.marge)} note={tous.length ? `${pourcent(r.totaux.taux)}, ${rentables.length} sur ${tous.length} ${rentables.length > 1 ? "rentables" : "rentable"}` : "rien encore"} barres={barres((c) => c.marge, C.VERT)} />
        {perte.length ? <CarteBarres icone="alerte" teinte={C.ROUGE} titre="À perte" valeur={pluriel(perte.length, "client")} note={signe(arrondi(perte.reduce((s, c) => s + c.marge, 0)))} actif={vue === "perte"} onClick={montrerPertes} barres={perte.slice(0, 7).map((c) => ({ cle: c.clientId, total: -c.marge, couleur: C.ROUGE, titre: `${c.nom} : ${signe(c.marge)}` }))} />
          : <CarteBarres icone="immeuble" teinte={C.GRIS} titre="Frais généraux" valeur={argent(r.nonAttribue)} note={`reste ${signe(arrondi(r.totaux.marge - r.nonAttribue))}`} barres={[]} />}
      </>}>
      <div className="abo-periodes">
        <div className="puces-abo" role="group" aria-label="Période">{[...periodes, { code: "autre", label: "Du … au …" }].map((x) => <button key={x.code} type="button" aria-pressed={code === x.code} onClick={() => periode(x.code)}>{x.label}</button>)}</div>
        {code === "autre" ? <div className="dates"><Champ label="Du"><input className="champ" type="date" max="9999-12-31" value={du} onChange={(e) => setDu(e.target.value)} /></Champ><Champ label="Au"><input className="champ" type="date" max="9999-12-31" value={au} onChange={(e) => setAu(e.target.value)} /></Champ></div> : <span>{quand}</span>}
      </div>
      <ListeAbo grille={grille} nom="Chaque client" vue={vue} onVue={(v) => { setVue(v); setChoix(null); }} vues={[["tous", "Tous", tous.length], ["perte", "À perte", perte.length]]}
        recherche={clients.length > 6 && <ChampRecherche valeur={recherche} onChange={(x) => { setRecherche(x); setChoix(null); }} placeholder="Chercher un client…" label="Chercher un client" />}
        apercu={affiche && <ApercuRentabilite key={affiche.clientId} c={affiche} quand={quand} ouvert={ouvert} onFermer={fermer} />}>
        {liste.map((c) => (
          <button key={c.clientId} type="button" className="abo-rang rentable" aria-current={affiche.clientId === c.clientId || undefined} onClick={() => ouvrir(c.clientId)}>
            <Avatar nom={c.nom} taille={40} />
            <span className="quoi"><b>{c.nom}</b><small>{pluriel(c.factures, "facture")}{c.fiche?.actif ? `, ${argent(c.fiche.parMois)} par mois` : ", sans abonnement actif"}</small></span>
            <span className="jauges">{[["Facturé", c.revenus, C.BLEU], ["Dépenses", c.depenses, C.AMBRE]].map(([nom, n, couleur]) => <span key={nom} title={`${nom} : ${argent(n)}`}><i style={{ width: `${(n / max) * 100}%`, background: couleur }} /></span>)}</span>
            <span className="prix"><b className={c.marge < 0 ? "moins" : undefined}>{signe(c.marge)}</b><small>{c.taux == null ? c.etat.label : `${pourcent(c.taux)}, ${c.etat.label.toLowerCase()}`}</small></span>
          </button>
        ))}
        {!liste.length && <RienIci icone="tendance">{mots.length ? `Aucun client ne correspond à « ${recherche.trim()} ».` : vue === "perte" ? "Aucun client à perte." : "Aucune facture ni dépense dans cette période."}</RienIci>}
        {liste.length > 0 && <p className="note"><i style={{ background: C.BLEU }} />Facturé <i style={{ background: C.AMBRE }} />Dépenses. Rentable dès 20 %, juste de 0 à 20 %.</p>}
      </ListeAbo>
      {genres.length > 0 && (
        <Section icone="etiquette" titre="Où va l'argent" droite={<b>{argent(r.totalDepenses)}</b>}>
          <ul className="abo-genres">{genres.map((c) => <li key={c.code}><span>{c.label}</span><i><i style={{ width: `${(r.parCategorie[c.code] / maxGenre) * 100}%`, background: c.couleur }} /></i><b>{argent(r.parCategorie[c.code])}</b></li>)}</ul>
          <p className="doux">{r.nonAttribue > 0 && `Dont ${argent(r.nonAttribue)} en frais généraux, attribués à aucun client. `}Le portrait de toute l&apos;entreprise, salaires et bureau compris, est à l&apos;<Link href="/gerant/comptabilite/etat-resultats">état des résultats</Link> et au <Link href="/gerant/comptabilite/bilan">bilan</Link>.</p>
        </Section>
      )}
    </PageAbo>
  );
}

function ApercuRentabilite({ c, quand, ouvert, onFermer }) {
  const genres = Object.entries(c.parCategorie).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).map(([code, montant]) => ({ id: code, description: trouver(CATEGORIES_DEPENSE_ABO, code)?.label || code, quantite: 1, montant }));
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={c.nom} sous={quand} couleur={{ RENTABLE: C.VERT, JUSTE: C.AMBRE, PERTE: C.ROUGE }[c.etat.code] || C.GRIS} classe="abo-apercu" badge={<span className={`facture-statut ${CLASSES[c.etat.code] || "annulee"}`}>{c.etat.label}</span>}>
      <div className="corps">
        <section className="abo-solde"><b>{signe(c.marge)}</b><span>{c.marge < 0 ? "de perte" : "de marge"}</span><p className={c.marge < 0 ? "tard" : undefined}>{c.taux == null ? "Rien de facturé dans cette période" : `${pourcent(c.taux)} de ce qui est facturé`}</p></section>
        <section><dl className="veh-compte"><div><dt>Facturé<small>{pluriel(c.factures, "facture")}</small></dt><dd>{argent(c.revenus)}</dd></div><div><dt>Dépenses</dt><dd>{signe(-c.depenses)}</dd></div><div className={`total reste${c.marge < 0 ? " perte" : ""}`}><dt>Marge</dt><dd>{signe(c.marge)}</dd></div></dl></section>
        <section><h3>Ses dépenses</h3>{genres.length ? <Lignes lignes={genres} montant={(g) => g.montant} total={c.depenses} libelle="Total" /> : <p>Aucune dépense à son nom dans cette période.</p>}</section>
      </div>
      <div className="pied"><Link className="principal" href={`/abonnements/clients/${c.clientId}`}><Icone nom="personne" taille={18} />Ouvrir sa fiche</Link><div className="liens"><Link href="/abonnements/depenses">Toutes les dépenses</Link></div></div>
    </Panneau>
  );
}
