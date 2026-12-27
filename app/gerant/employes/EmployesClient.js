"use client";

// Employés, sur le modèle des Clients : en tête, le vestiaire — une fiche par
// casier, d'abord ce qui est à vérifier (BandeauPhoto.js) —, puis les quatre
// chiffres (ChiffresEmployes.js), l'équipe de trois façons (VuesEmployes.js :
// ce que fait chacun, la journée heure par heure, les heures de la semaine) et,
// à côté, l'aperçu de celui choisi (ApercuEmploye.js). Sans poinçons
// (immobilier, copropriété) : la liste et l'aperçu.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { estVr } from "@/lib/client";
import { ETATS_EMPLOYE as ETATS, ORDRE_ETATS, ficheCasier, groupeEmploye, joursMontres, ordreCasiers, phraseEmployes, rolesEquipe } from "@/lib/employesVisuel";
import { couleurRole } from "@/lib/equipeVisuel";
import { correspondRecherche } from "@/lib/recherche";
import BandeauPhoto from "../../components/BandeauPhoto";
import { ChampRecherche } from "../../components/BarreListe";
import BoutonImporterFichier from "../../components/BoutonImporterFichier";
import { useOrdreFiches } from "../../components/NavigationFiches";
import { BoutonPlein, Icone } from "../../components/StyleSection";
import ApercuEmploye from "./ApercuEmploye";
import ChiffresEmployes from "./ChiffresEmployes";
import { FormulaireCreation } from "./FormulaireEmploye";
import { VueEquipe, VueJournee, VueSemaine } from "./VuesEmployes";

const PAGE = "/gerant/employes";
const VUES = [["EQUIPE", "utilisateurs", "Équipe"], ["JOUR", "horloge", "Aujourd'hui"], ["SEMAINE", "calendrier", "Semaine"]];
const RELIRE_MS = 120000; // qui est au travail change tout seul
const LARGE = 1410; // px : l'aperçu est à côté de la liste

// Le prénom de chacun ; deux pareils gardent l'initiale du nom
function avecPrenoms(employes) {
  const mots = (e) => e.nom.trim().split(/\s+/), n = {};
  for (const e of employes) if (e.actif) n[mots(e)[0]] = (n[mots(e)[0]] || 0) + 1;
  return employes.map((e) => { const m = mots(e); return { ...e, prenom: n[m[0]] > 1 && m.length > 1 ? `${m[0]} ${m[m.length - 1][0]}.` : m[0] }; });
}

// employes, acces, regles, semaine, passee, aujourdhui, charge, paies :
// chargerEmployes (acces.ouvrirBons en plus) ; moi : l'id de la personne
// connectée ; demande : celui à ouvrir (?voir=) ; premier : le premier montré ;
// apercuInitial : son détail
export default function EmployesClient({ employes: recus, acces, regles, semaine, passee, aujourdhui, charge, paies, moi, nomsRoles, rolesAssignables, demande, premier, apercuInitial, nouveauInitial, peutImporter }) {
  const router = useRouter();
  const [vue, setVue] = useState("EQUIPE");
  const [role, setRole] = useState(null);
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche).trim();
  const [inactifs, setInactifs] = useState(false); // comptes désactivés montrés
  const [choix, setChoix] = useState(premier);
  const [ouvert, setOuvert] = useState(!!demande); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte }
  const [version, setVersion] = useState(0); // l'aperçu se relit
  const [formulaire, setFormulaire] = useState(nouveauInitial);
  const [maintenant, setMaintenant] = useState(() => new Date(charge)); // les heures avancent à l'écran
  const haut = useRef(null);
  useEffect(() => { if (nouveauInitial) router.replace(PAGE, { scroll: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setMaintenant(new Date());
    const minuterie = setInterval(() => setMaintenant(new Date()), 30000);
    return () => clearInterval(minuterie);
  }, [charge]);
  useEffect(() => {
    if (!acces.pointage) return;
    const relire = () => { if (!document.hidden) router.refresh(); };
    const minuterie = setInterval(relire, RELIRE_MS);
    document.addEventListener("visibilitychange", relire);
    return () => { clearInterval(minuterie); document.removeEventListener("visibilitychange", relire); };
  }, [acces.pointage, router]);

  const employes = useMemo(() => avecPrenoms(recus), [recus]);
  const actifs = useMemo(() => employes.filter((e) => e.actif), [employes]);
  const temps = useMemo(() => ({ charge, maintenant }), [charge, maintenant]);
  const roles = useMemo(() => rolesEquipe(actifs, nomsRoles), [actifs, nomsRoles]);
  const jours = useMemo(() => joursMontres(semaine, regles.heures, employes), [semaine, regles, employes]);
  const regle = { ...acces, vr: estVr, nomsRoles };

  // La recherche fouille aussi les comptes désactivés
  const liste = useMemo(() => {
    const rang = (e) => (e.actif ? (acces.pointage ? ORDRE_ETATS.indexOf(groupeEmploye(e, acces)) : 0) : ORDRE_ETATS.length);
    return employes.filter((e) => (e.actif || inactifs || q) && (!role || e.role === role) && (!q || correspondRecherche(q, e.nom, nomsRoles[e.role], e.assignation, e.courriel, e.telephone, e.numero)))
      .sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, "fr"));
  }, [employes, acces, inactifs, q, role, nomsRoles]);
  useOrdreFiches("employes", liste.map((e) => e.id));
  const vueMontree = acces.pointage ? vue : "EQUIPE";
  const affiche = employes.find((e) => e.id === choix) || liste.find((e) => e.actif) || liste[0] || null;

  function ouvrir(e) {
    setChoix(e.id);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`employe-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function nouveau() {
    setFormulaire(true);
    requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  // Comptes désactivés : au bout de la liste, on y va
  function voirInactifs() {
    setInactifs(!inactifs);
    if (inactifs) return;
    setRecherche("");
    setRole(null);
    const premier = employes.filter((e) => !e.actif).sort((a, b) => a.nom.localeCompare(b.nom, "fr"))[0];
    setTimeout(() => document.getElementById(`employe-${premier.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }
  // Sortie corrigée, photo ajoutée… : la page et l'aperçu se relisent
  function change(avis) {
    setChoix(affiche.id);
    setMessage(avis && { id: affiche.id, ...avis });
    setVersion((n) => n + 1);
    router.refresh();
  }
  function cree({ id }) {
    setFormulaire(false);
    setRecherche("");
    setRole(null);
    setChoix(id);
    setMessage({ id, texte: "Compte créé." });
    if (window.innerWidth < LARGE) setOuvert(true);
    router.refresh();
  }

  // Bandeau : une fiche par casier. Un clic ouvre l'aperçu.
  const papiers = ordreCasiers(actifs, acces).slice(0, 4).map((e) => ({
    id: e.id, href: `${PAGE}?voir=${e.id}`, texte: `${e.nom} : ${acces.pointage ? ETATS[groupeEmploye(e, acces)].nom.toLowerCase() : nomsRoles[e.role]}`, ...ficheCasier(e, { aujourdhui, temps, ...regle }),
    onClick: (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(e); },
  }));
  const eteints = employes.length - actifs.length;
  const commun = { liste, choisi: affiche?.id, moi, acces, nomsRoles, aujourdhui, semaine, passee, regles, jours, temps, onChoisir: ouvrir };

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="employes" titre="Employés" phrase={phraseEmployes(actifs, { aujourdhui, ...regle })} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={nouveau}><Icone nom="utilisateurPlus" taille={17} /><span>Nouvel<span className="long"> employé</span></span></button>
            {acces.feuilles && <Link className="bouton-bandeau second" href="/gerant/feuilles-temps" title="Feuilles de temps"><Icone nom="horloge" taille={16} />Feuilles<span className="long">de temps</span></Link>}
          </div>
        </BandeauPhoto>
      </div>
      <div ref={haut} className="conteneur-page-large emp" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {formulaire && <div className="nouvelle-depense"><FormulaireCreation onCree={cree} onAnnuler={() => setFormulaire(false)} nomsRoles={nomsRoles} rolesAssignables={rolesAssignables} /></div>}
        <ChiffresEmployes {...{ employes: actifs, acces, nomsRoles, aujourdhui, semaine, passee, jours, paies, temps }} vue={vueMontree} onVue={setVue} />
        <nav className="gestion" aria-label="Rapports et accès">
          <a href="/gerant/comptabilite/rapports/employes" target="_blank" rel="noreferrer" title="PDF, Excel ou imprimer"><Icone nom="imprimante" taille={16} />Liste des employés</a>
          {acces.productivite && <Link href="/gerant/rapports"><Icone nom="graphique" taille={16} />Productivité</Link>}
          {acces.roles && <Link href="/gerant/parametres/acces"><Icone nom="cadenas" taille={16} />Qui voit quoi</Link>}
          {eteints > 0 && <button type="button" aria-expanded={inactifs} onClick={voirInactifs}><Icone nom={inactifs ? "oeilBarre" : "personne"} taille={16} />{inactifs ? "Cacher les comptes désactivés" : `Comptes désactivés (${eteints})`}</button>}
          {peutImporter && <BoutonImporterFichier apiUrl="/api/employes/importer" libelle="depuis Excel" libellePluriel="employé" tuile />}
        </nav>

        <div className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Employés">
            <div className="barre-liste">
              {acces.pointage && <div className="vues-bons" role="group" aria-label="Affichage">{VUES.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => setVue(cle)}><Icone nom={icone} taille={15} />{nom}</button>)}</div>}
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Nom, rôle, téléphone…" label="Chercher un employé" />
            </div>
            {roles.length > 1 && (
              <div className="puces" role="group" aria-label="Rôle">
                <button type="button" aria-pressed={!role} onClick={() => setRole(null)}>Tous <b>{actifs.length}</b></button>
                {roles.map((r) => <button key={r.role} type="button" aria-pressed={role === r.role} onClick={() => setRole(role === r.role ? null : r.role)}><i style={{ background: couleurRole(r.role) }} />{r.nom} <b>{r.n}</b></button>)}
              </div>
            )}
            {liste.length > 0 && vueMontree === "EQUIPE" && <VueEquipe {...commun} />}
            {liste.length > 0 && vueMontree === "JOUR" && <VueJournee {...commun} />}
            {liste.length > 0 && vueMontree === "SEMAINE" && <VueSemaine {...commun} />}
            {!liste.length && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : "utilisateurs"} taille={26} couleur="var(--success)" /></span>
                <p>{q ? `Aucun employé ne correspond à « ${recherche.trim()} »${role ? ` parmi les ${roles.find((r) => r.role === role)?.nom.toLowerCase() || "comptes de ce rôle"}` : ""}.` : role ? "Personne n'a ce rôle." : "Aucun employé encore : ajoute le premier compte."}</p>
                {!employes.length && !formulaire && <div style={{ marginTop: 14 }}><BoutonPlein icone="utilisateurPlus" onClick={nouveau}>Nouvel employé</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuEmploye
              {...{ e: affiche, initial: apercuInitial, version, acces, nomsRoles, regles, aujourdhui, semaine, passee, jours, temps, ouvert }}
              message={message?.id === affiche.id ? message : null} onChange={change} onFermer={fermer}
            />
          )}
        </div>
      </div>
    </>
  );
}
