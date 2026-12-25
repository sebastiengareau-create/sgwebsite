"use client";

// Clients, sur le modèle des Fournisseurs : en tête, le tableau des clés —
// une par client dont le véhicule est chez nous (BandeauPhoto.js) —, puis les
// quatre chiffres (ChiffresClients.js), le tableau — attendus, chez nous, à
// recevoir, à relancer ; le même client peut être dans plusieurs colonnes —,
// la liste de tous, de A à Z (VisuelClient.js) et, à côté, l'aperçu de celui
// choisi (ApercuClient.js). Une ville touchée ne montre que ses clients.
// Styles : .cli-*, globals.css ; règles et textes : lib/clientsVisuel.js.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { jourBon, pluriel } from "@/lib/bonsVisuel";
import { estVr } from "@/lib/client";
import {
  ETATS_CLIENT as ETATS, ORDRE_ETATS, cleVille, clientsEtat, etatsDe, maxColonne, nomVehicule, parNom, phraseClients, piedCle, premierClient, totalDu, vehiculeEtat, villesDesClients,
} from "@/lib/clientsVisuel";
import { argent, nombre } from "@/lib/format";
import { correspondRecherche } from "@/lib/recherche";
import BandeauPhoto from "../../components/BandeauPhoto";
import { ChampRecherche } from "../../components/BarreListe";
import BoutonImporterFichier from "../../components/BoutonImporterFichier";
import { useOrdreFiches } from "../../components/NavigationFiches";
import { BoutonPlein, Icone } from "../../components/StyleSection";
import ApercuClient from "./ApercuClient";
import ChiffresClients from "./ChiffresClients";
import { FormulaireCreation } from "./FormulaireClient";
import { CarteClient, RangeesClients } from "./VisuelClient";

const PAGE = "/secretaire/clients";
const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"]];
const MAX_VILLES = 4; // en boutons ; les autres ensemble
const AUTRES = "autres";
const TRANCHE = 100; // rangées de la liste à la fois

// Ce qui se cherche : ses coordonnées, ses véhicules, ses bons ouverts, ses
// factures impayées et son rendez-vous
const motsClient = (c) => [
  c.nom, c.numero, c.telephone, c.courriel, c.adresse, c.ville, c.codePostal, c.garantie, ...(c.vehicules || []).flatMap((v) => [v.annee, v.marque, v.modele, v.version, v.plaque, v.niv]),
  ...(c.bons || []).map((b) => b.numero), ...(c.du || []).map((f) => f.numero), c.rdv?.motif,
];

// clients, delai, mois, sansDossier : chargerClients ; demande : celui à montrer
// (?voir=) ; apercuInitial : le détail du premier montré ; acces : { bons,
// calendrier } ; heure : celle du serveur
export default function ClientsClient({ clients, delai, mois, sansDossier, demande = null, apercuInitial, nouveauInitial, acces, comptesTresorerie, nomEntreprise, peutImporter, heure }) {
  const router = useRouter();
  const [vue, setVue] = useState("TABLEAU");
  const [filtre, setFiltre] = useState(""); // liste : une colonne du tableau, « NOUVEAUX », ou tous
  const [ville, setVille] = useState(null); // sa clé, ou « autres »
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche).trim();
  const [limite, setLimite] = useState(TRANCHE);
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => setMaintenant(new Date()), [clients]);
  const [choix, setChoix] = useState(demande ? { id: demande, etat: null } : null); // { id, etat } ; sinon le premier attendu
  const [ouvert, setOuvert] = useState(!!demande); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte }
  const [version, setVersion] = useState(0); // l'aperçu se relit
  const [formulaire, setFormulaire] = useState(nouveauInitial);
  const haut = useRef(null);
  useEffect(() => { if (nouveauInitial) router.replace(PAGE, { scroll: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setLimite(TRANCHE), [q, filtre, ville, vue]);

  // Les villes : les plus nombreuses, chacune son bouton
  const villes = useMemo(() => villesDesClients(clients), [clients]);
  const boutons = useMemo(() => {
    if (villes.length <= MAX_VILLES + 1) return villes;
    const autres = villes.slice(MAX_VILLES);
    return [...villes.slice(0, MAX_VILLES), { cle: AUTRES, nom: "Autres villes", n: autres.reduce((s, v) => s + v.n, 0) }];
  }, [villes]);
  const dansVille = useMemo(() => {
    if (!ville) return () => true;
    if (ville !== AUTRES) return (c) => cleVille(c.ville) === ville;
    const nommees = new Set(boutons.map((v) => v.cle));
    return (c) => !!cleVille(c.ville) && !nommees.has(cleVille(c.ville));
  }, [ville, boutons]);
  const colonnes = useMemo(() => Object.fromEntries(ORDRE_ETATS.map((e) => [e, clientsEtat(clients, e, maintenant)])), [clients, maintenant]);
  const visibles = useMemo(() => Object.fromEntries(ORDRE_ETATS.map((e) => [e, colonnes[e].filter(dansVille)])), [colonnes, dansVille]);

  // Celui de l'aperçu, et la situation qu'on y montre : ce qui a été choisi,
  // tant que c'est encore vrai
  const premier = useMemo(() => premierClient(clients, maintenant), [clients, maintenant]);
  const affiche = (choix && clients.find((c) => c.id === choix.id)) || premier?.client;
  const siens = affiche ? etatsDe(affiche) : [];
  const voulu = affiche?.id === choix?.id ? choix?.etat : premier?.etat;
  const etat = siens.includes(voulu) ? voulu : siens[0] || "JOUR";
  const [colonne, setColonne] = useState(etat); // téléphone : une colonne à la fois

  // Une recherche passe par la liste, dans tout le carnet
  const vueMontree = q ? "LISTE" : vue;
  const filtree = q ? "" : filtre;
  const liste = useMemo(() => {
    const annee = mois[mois.length - 1].slice(0, 4);
    const base = q ? clients.filter((c) => correspondRecherche(q, ...motsClient(c))).sort(parNom)
      : filtree === "NOUVEAUX" ? clients.filter((c) => c.cree.startsWith(annee)).sort((a, b) => b.cree.localeCompare(a.cree) || parNom(a, b)) : filtree ? colonnes[filtree] : [...clients].sort(parNom);
    return base.filter(dansVille);
  }, [clients, colonnes, q, filtree, dansVille, mois]);
  useOrdreFiches("clients", vueMontree === "LISTE" ? liste.map((c) => c.id) : [...new Set(ORDRE_ETATS.flatMap((e) => visibles[e].map((c) => c.id)))]);

  function ouvrir(c, e = null) {
    setChoix({ id: c.id, etat: e || etatsDe(c)[0] || "JOUR" });
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    (document.getElementById(`client-${affiche?.id}-${etat}`) || document.getElementById(`client-${affiche?.id}`))?.focus({ preventScroll: true });
  }
  function voir(v, f = "") {
    setVue(v);
    setFiltre(f);
    if (v === "TABLEAU") setRecherche("");
  }
  // Cartes du haut : la même une deuxième fois ramène au tableau
  const choixCarte = vueMontree === "LISTE" && !q && filtre ? filtre : null;
  const choisirCarte = (c) => { setRecherche(""); return choixCarte === c ? voir("TABLEAU") : voir("LISTE", c); };
  function nouveau() {
    setFormulaire(true);
    requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  // Encaissé, relancé, corrigé… : la page et l'aperçu se relisent
  function change(avis) {
    setChoix({ id: affiche.id, etat });
    setMessage(avis && { id: affiche.id, ...avis });
    setVersion((n) => n + 1);
    router.refresh();
  }
  function cree(c) {
    setFormulaire(false);
    setChoix({ id: c.id, etat: null });
    setMessage({ id: c.id, texte: "Client ajouté." });
    setOuvert(true);
    router.refresh();
  }

  // Bandeau : les clés chez nous, depuis le plus longtemps. Un clic ouvre
  // l'aperçu.
  const papiers = colonnes.CHEZ.slice(0, 3).map((c) => {
    const vehicule = nomVehicule(vehiculeEtat(c, "CHEZ")), pied = piedCle(c.bons[0], maintenant);
    return {
      id: c.id, href: `${PAGE}?voir=${c.id}`, genre: "fiche", nom: c.nom, detail: vehicule, pied, texte: [c.nom, vehicule, `chez nous ${pied[1]}`].filter(Boolean).join(", "),
      onClick: (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(c, "CHEZ"); },
    };
  });

  const sommes = {
    ATTENDU: (l) => `${l.length > 1 ? "d'ici le" : "le"} ${jourBon(l[l.length - 1].rdv.date)}`,
    CHEZ: (l) => `${argent(l.reduce((s, c) => s + c.bons.reduce((t, b) => t + (b.montant || 0), 0), 0), 0)} de travaux`,
    DOIT: (l) => `${argent(l.reduce((s, c) => s + totalDu(c), 0), 0)} à recevoir`,
    RELANCER: () => `${delai} mois sans visite`,
  };
  // Au téléphone, une ville montre la colonne où il y a quelqu'un
  const colonneVue = (!visibles[colonne]?.length && ORDRE_ETATS.find((e) => visibles[e].length)) || (ORDRE_ETATS.includes(colonne) ? colonne : "ATTENDU");
  const nomVille = boutons.find((v) => v.cle === ville)?.nom;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="clients" titre="Clients" phrase={phraseClients(clients, { vr: estVr, maintenant })} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={nouveau}><Icone nom="utilisateurPlus" taille={17} /><span>Nouveau<span className="long"> client</span></span></button>
            {acces.calendrier && <Link className="bouton-bandeau second" href="/secretaire/calendrier/nouveau" title="Donner un rendez-vous"><Icone nom="calendrier" taille={16} />Rendez-vous</Link>}
          </div>
        </BandeauPhoto>
      </div>
      <div ref={haut} className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {formulaire && <div className="nouvelle-depense"><FormulaireCreation onCree={cree} onAnnuler={() => setFormulaire(false)} /></div>}
        <ChiffresClients clients={clients} mois={mois} delai={delai} rendezVous={acces.calendrier} maintenant={maintenant} choix={choixCarte} onChoix={choisirCarte} />

        <div className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Clients">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vueMontree === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "LISTE" && <span>{nombre(clients.length, 0)}</span>}</button>)}
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder={`Nom, téléphone, ${estVr ? "VR" : "plaque"}, NIV…`} label="Chercher un client" />
            </div>
            {boutons.length > 1 && (
              <div className="puces dus" role="group" aria-label="Ville">
                {boutons.map((v) => <button key={v.cle} type="button" aria-pressed={ville === v.cle} onClick={() => setVille(ville === v.cle ? null : v.cle)}><span>{v.nom}</span><b>{nombre(v.n, 0)}</b>{ville === v.cle && <em aria-hidden="true">✕</em>}</button>)}
              </div>
            )}

            {vueMontree === "TABLEAU" && clients.length > 0 && (
              <>
                <div className="etats-bons" role="group" aria-label="Clients à afficher">
                  {ORDRE_ETATS.map((e) => <button key={e} type="button" aria-pressed={colonneVue === e} onClick={() => setColonne(e)} style={{ "--c": ETATS[e].couleur }}>{ETATS[e].nom}<b>{visibles[e].length}</b></button>)}
                </div>
                <div className="tableau-bons cli-tableau">
                  {ORDRE_ETATS.map((e) => {
                    const { nom, icone, couleur, aide, vide } = ETATS[e], leurs = visibles[e], reste = leurs.length - maxColonne(e);
                    return (
                      <section key={e} className={`colonne${colonneVue === e ? " montre" : ""}`} style={{ "--c": couleur }} aria-label={nom}>
                        <h2 title={aide}><Icone nom={icone} taille={17} couleur={couleur} />{nom}<b>{leurs.length}</b></h2>
                        {leurs.length > 0 && <div className="somme">{sommes[e](leurs)}</div>}
                        {leurs.slice(0, maxColonne(e)).map((c) => <CarteClient key={c.id} c={c} etat={e} maintenant={maintenant} choisie={c.id === affiche?.id && e === etat} pareil={c.id === affiche?.id && e !== etat} onClick={() => ouvrir(c, e)} />)}
                        {leurs.length === 0 && <p>{ville ? "Personne dans cette ville" : vide}</p>}
                        {reste > 0 && <button type="button" className="suite" onClick={() => voir("LISTE", e)}>{reste > 1 ? `Voir les ${reste} autres` : "Voir l'autre"}</button>}
                        {e === "ATTENDU" && sansDossier > 0 && acces.calendrier && !ville && <Link className="suite" href="/secretaire/calendrier" title="Pris par des gens qui n'ont pas encore de dossier">{pluriel(sansDossier, "autre")} rendez-vous sans dossier</Link>}
                      </section>
                    );
                  })}
                </div>
              </>
            )}

            {vueMontree === "LISTE" && (
              <>
                {filtree ? (
                  <p className="note">Seulement : {filtree === "NOUVEAUX" ? `nouveaux en ${mois[mois.length - 1].slice(0, 4)}` : ETATS[filtree].nom.toLowerCase()} ({nombre(liste.length, 0)}) — <button type="button" onClick={() => voir("LISTE")}>voir tous les clients</button></p>
                ) : liste.length > 0 && <div className="inv-tri"><b>{liste.length > 1 ? `${nombre(liste.length, 0)} clients` : "1 client"}</b><span>Payé depuis le 1er janvier</span></div>}
                {liste.length > 0 && <RangeesClients clients={liste.slice(0, limite)} maintenant={maintenant} choisi={affiche?.id} onOuvrir={(c) => ouvrir(c, ORDRE_ETATS.includes(filtree) ? filtree : null)} />}
                {liste.length > limite && <button type="button" className="inv-plus" onClick={() => setLimite((n) => n + TRANCHE)}>Afficher plus ({nombre(liste.length - limite, 0)} autres)</button>}
              </>
            )}

            {(vueMontree === "TABLEAU" ? !clients.length : !liste.length) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={!clients.length ? "utilisateurs" : q ? "loupe" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>{q ? `Aucun client ne correspond à « ${recherche.trim()} »${nomVille ? ` dans ${ville === AUTRES ? "les autres villes" : nomVille}` : ""}.` : !clients.length ? "Aucun client encore : ajoute le premier, ou il s'ajoutera tout seul avec son premier bon de travail." : "Aucun client pour ce choix."}</p>
                {!clients.length && !formulaire && <div style={{ marginTop: 14 }}><BoutonPlein icone="utilisateurPlus" onClick={nouveau}>Nouveau client</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuClient
              c={affiche} etat={etat} onEtat={(e) => { setMessage(null); setChoix({ id: affiche.id, etat: e }); }} initial={apercuInitial} version={version} acces={acces} comptesTresorerie={comptesTresorerie}
              nomEntreprise={nomEntreprise} ouvert={ouvert} maintenant={maintenant} message={message?.id === affiche.id ? message : null} onChange={change} onFermer={fermer}
            />
          )}
        </div>
        <nav className="gestion" aria-label="Rappels et rapports">
          <Link href={`${PAGE}/rappels`}><Icone nom="cloche" taille={16} />Rappels d&apos;entretien</Link>
          <Link href="/gerant/comptabilite/rapports/comptes-clients" target="_blank"><Icone nom="banque" taille={16} />Comptes à recevoir</Link>
          <Link href="/gerant/comptabilite/rapports/clients" target="_blank"><Icone nom="imprimante" taille={16} />Liste des clients</Link>
        </nav>
        {peutImporter && <div style={{ marginTop: 12 }}><BoutonImporterFichier apiUrl="/api/clients/importer" libelle="depuis Excel" libellePluriel="client" /></div>}
      </div>
    </>
  );
}
