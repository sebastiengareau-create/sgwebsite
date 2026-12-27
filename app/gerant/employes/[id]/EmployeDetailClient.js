"use client";

// La fiche complète d'un employé : en tête, le vestiaire avec son casier
// d'abord, puis ceux de ses collègues ; ses quatre chiffres ; à droite, son
// badge et ce qu'il fait en ce moment (le même aperçu que dans la liste,
// ApercuEmploye.js) ; à gauche, son dossier en cartes (CartesFiche.js), ses
// retenues et ses paies. Modifier ouvre un seul panneau (ModifierFiche.js).
// Styles : .emp-fiche, globals.css.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { estVr } from "@/lib/client";
import { ETATS_EMPLOYE as ETATS, avecPrenoms, ficheCasier, groupeEmploye, joursMontres, ordreCasiers, phraseFiche } from "@/lib/employesVisuel";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { Icone } from "../../../components/StyleSection";
import { CoteFiche } from "../ApercuEmploye";
import CartesFiche from "./CartesFiche";
import ChiffresFiche from "./ChiffresFiche";
import CompteEmploye from "./CompteEmploye";
import ModifierFiche from "./ModifierFiche";
import PaiesEmploye from "./PaiesEmploye";
import RetenuesEmploye from "./RetenuesEmploye";

const PAGE = "/gerant/employes", FORMULAIRE = "fiche-employe";
const RELIRE_MS = 120000; // ce qu'il fait change tout seul

// employes, acces, regles, semaine, passee, aujourdhui, charge : chargerEmployes
// (acces.ouvrirBons en plus) ; employe : son dossier complet ; detail :
// apercuEmploye ; depuisPaie : ses heures jour par jour depuis la dernière paie
export default function EmployeDetailClient({ employe, employes: recus, acces, regles, semaine, passee, aujourdhui, charge, detail, paies, depuisPaie, retenues, estMoi, modifierInitial, nomsRoles, rolesAssignables, peutModifierTheme, peutRedigerLettre, peutVoirNas, activite }) {
  const router = useRouter();
  const employes = useMemo(() => avecPrenoms(recus), [recus]), e = employes.find((x) => x.id === employe.id);
  const [partie, setPartie] = useState(modifierInitial && e.gerable ? "connexion" : null); // le formulaire ouvert, et où
  const [message, setMessage] = useState(null);
  const [version, setVersion] = useState(0); // l'aperçu se relit
  const [enCours, setEnCours] = useState(false);
  const [maintenant, setMaintenant] = useState(() => new Date(charge)); // les heures avancent à l'écran
  const haut = useRef(null);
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
  const temps = useMemo(() => ({ charge, maintenant }), [charge, maintenant]);
  const jours = useMemo(() => joursMontres(semaine, regles.heures, [e]), [semaine, regles, e]);
  const regle = { ...acces, vr: estVr, nomsRoles, aujourdhui, temps };

  function modifier(ou = "connexion") {
    setMessage(null);
    setPartie(ou);
    requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function fermer() {
    setPartie(null);
    if (modifierInitial) router.replace(`${PAGE}/${e.id}`, { scroll: false });
  }
  // Fiche enregistrée, sortie corrigée, photo ajoutée… : tout se relit
  function change(avis) {
    setMessage(avis);
    setVersion((n) => n + 1);
    router.refresh();
  }

  // Bandeau : son casier d'abord, puis ceux des collègues, qui ouvrent leur fiche
  const papiers = [e, ...ordreCasiers(employes.filter((x) => x.id !== e.id), acces)].slice(0, 4).map((x) => ({
    id: x.id, href: x.id === e.id && acces.feuilles ? `/gerant/feuilles-temps?employe=${x.id}` : `${PAGE}/${x.id}`, ...ficheCasier(x, regle),
    texte: `${x.nom} : ${acces.pointage || !x.actif ? ETATS[groupeEmploye(x, acces)].nom.toLowerCase() : nomsRoles[x.role]}`,
  }));
  return (
    <>
      <div className="conteneur-page-large emp-fiche">
        <BandeauPhoto decor="employes" titre={estMoi ? `${e.nom} (toi)` : e.nom} phrase={phraseFiche(e, { semaine, ...regle })} papiers={papiers}>
          <div className="rangee">
            {/* key : deux boutons distincts, sinon le clic sur Modifier enverrait aussitôt le formulaire */}
            {partie ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Un instant…" : "Enregistrer"}</button>
              : e.gerable && <button key="modifier" type="button" className="bouton-bandeau" onClick={() => modifier()}><Icone nom="crayon" taille={16} />Modifier<span className="long">sa fiche</span></button>}
            <Link className="bouton-bandeau second" href={PAGE}><Icone nom="chevronGauche" taille={18} />Employés</Link>
          </div>
        </BandeauPhoto>
        <div ref={haut} className="suite">
          {partie ? (
            <ModifierFiche {...{ id: FORMULAIRE, employe, partie, estMoi, nomsRoles, rolesAssignables, peutModifierTheme, peutVoirNas, enCours, setEnCours }} onAnnuler={fermer} onEnregistre={() => { fermer(); change({ texte: "Fiche enregistrée." }); }} />
          ) : (
            <>
              <ChiffresFiche {...{ e, employe, acces, aujourdhui, semaine, passee, jours, temps, detail, paies, depuisPaie }} />
              <div className="nbon-grille">
                <CoteFiche {...{ e, initial: detail, version, acces, nomsRoles, regles, aujourdhui, semaine, passee, jours, temps, message }} onChange={change} onModifier={() => modifier()} lettre={peutRedigerLettre && `/gerant/documents?destinataire=EMPLOYE&pour=${e.id}`} />
                <div>
                  <CartesFiche {...{ employe, aujourdhui, maintenant, nomsRoles, peutVoirNas, activite }} onModifier={e.gerable ? modifier : null} />
                  {acces.paie && <div className="paires"><PaiesEmploye paies={paies} maintenant={maintenant} /><RetenuesEmploye employeId={e.id} retenues={retenues} /></div>}
                  <CompteEmploye e={e} estMoi={estMoi} onChange={change} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
