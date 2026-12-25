"use client";

// Les quatre cartes de l'accueil des Employés : qui est au travail, les heures
// de la semaine, la part du temps passée sur les bons et la prochaine paie —
// ou, sans accès à la Paie, la semaine passée. Sans poinçons (immobilier,
// copropriété) : l'équipe et la paie.

import { pluriel } from "@/lib/bonsVisuel";
import { enCours, etatEmploye, heuresJour, heuresJours, jourDePaie, jourLong, partSurLesBons, prochainePaie, rolesEquipe, texteHeures } from "@/lib/employesVisuel";
import { couleurRole } from "@/lib/equipeVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import CarteBarres from "../../components/CarteBarres";
import { SEMAINE_NORMALE } from "./VisuelEmploye";

const VIDE = [{ cle: "vide", total: 0 }];
const VERT = "#2f8f4f", BLEU = "#3b74c9", ORANGE = "#c2611f", MAUVE = "#8a6bbd", OCRE = "#d8a12c";
const pale = (couleur, part = 45) => `color-mix(in srgb, ${couleur} ${part}%, var(--surface))`;
const entier = (h) => (h >= 10 ? texteHeures(Math.round(h)) : texteHeures(h));
const PAIES = { BROUILLON: (n) => `${pluriel(n, "paie")} à terminer`, PRETE: (n) => `${pluriel(n, "paie")} prête${n > 1 ? "s" : ""}`, FAIRE: (n) => `${pluriel(n, "paie")} à préparer` };

// employes : les actifs ; vue : celle montrée ; onVue(vue) : une carte touchée
export default function ChiffresEmployes({ employes, acces, nomsRoles, aujourdhui, semaine, passee, jours, paies, temps, vue, onVue }) {
  const paie = acces.paie && <Paie key="paie" {...{ paies, aujourdhui }} />;
  if (!acces.pointage) {
    const roles = rolesEquipe(employes, nomsRoles);
    return (
      <div className="factures-cartes emp-cartes">
        <div className="grille">
          <CarteBarres icone="utilisateurs" teinte={BLEU} titre="Équipe" valeur={pluriel(employes.length, "employé")} note={pluriel(roles.length, "rôle")} barres={roles.length ? roles.map((r) => ({ cle: r.role, total: r.n, couleur: couleurRole(r.role), titre: `${r.nom} : ${r.n}` })) : VIDE} />
          {paie}
        </div>
      </div>
    );
  }
  // Ceux qui poinçonnent : les autres comptes ne sont jamais « au travail »
  const equipe = employes.filter((e) => etatEmploye(e, acces) !== "SANS");
  const la = equipe.filter((e) => etatEmploye(e, acces) === "LA"), pause = equipe.filter((e) => etatEmploye(e, acces) === "PAUSE");
  const total = employes.reduce((t, e) => t + heuresJours(e, semaine, temps), 0), auj = employes.reduce((t, e) => t + heuresJour(e, aujourdhui, temps), 0);
  const { part, siens } = partSurLesBons(employes, semaine);
  const quoi = acces.bons ? "bons" : "tâches";
  const avant = employes.map((e) => ({ e, h: heuresJours(e, passee, temps) })).filter((x) => x.h > 0), plus = avant.reduce((t, { h }) => t + Math.max(0, h - SEMAINE_NORMALE), 0);
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="utilisateurs" teinte={VERT} titre="Au travail" valeur={equipe.length ? `${la.length} sur ${equipe.length}` : "Personne"} aide="Voir l'équipe, et ce que fait chacun"
          note={pause.length === 1 ? `${pause[0].prenom} est en pause` : pause.length ? `${pause.length} en pause` : la.length ? "personne en pause" : "en ce moment"} actif={vue === "EQUIPE"} onClick={() => onVue("EQUIPE")}
          barres={equipe.length ? equipe.map((e) => ({ cle: e.id, total: heuresJour(e, aujourdhui, temps), couleur: pause.includes(e) ? OCRE : enCours(e) ? VERT : pale(VERT), titre: `${e.prenom} : ${texteHeures(heuresJour(e, aujourdhui, temps))}` })) : VIDE} />
        <CarteBarres icone="horloge" teinte={BLEU} titre="Cette semaine" valeur={entier(total)} note={auj ? `Dont ${entier(auj)} aujourd'hui` : "rien encore aujourd'hui"} aide="Voir les heures de chacun, jour par jour"
          barres={jours.map((j) => { const h = employes.reduce((t, e) => t + heuresJour(e, j, temps), 0); return { cle: j, total: h, couleur: j === aujourdhui ? BLEU : pale(BLEU), titre: `${jourLong(j)} : ${texteHeures(h)}` }; })} actif={vue === "SEMAINE"} onClick={() => onVue("SEMAINE")} />
        <CarteBarres icone="outils" teinte={ORANGE} titre={`Sur les ${quoi}`} valeur={part === null ? "—" : `${part} %`} note={part === null ? "rien de poinçonné" : "de leur temps"} aide={`Part du temps passée sur les ${quoi}, chez ceux qui y travaillent`}
          barres={siens.length ? siens.map((x) => ({ cle: x.id, total: x.part, couleur: ORANGE, titre: `${x.nom} : ${x.part} %` })) : VIDE} {...(acces.productivite ? { href: "/gerant/rapports" } : { actif: vue === "JOUR", onClick: () => onVue("JOUR") })} />
        {paie || (
          <CarteBarres icone="calendrier" teinte={MAUVE} titre="Semaine passée" valeur={entier(avant.reduce((t, { h }) => t + h, 0))} note={plus > 1 / 120 ? `Dont ${texteHeures(plus)} en plus` : "personne au-delà de 40 heures"} aide="Voir les heures de chacun"
            barres={avant.length ? avant.map(({ e, h }) => ({ cle: e.id, total: h, couleur: h > SEMAINE_NORMALE ? MAUVE : pale(MAUVE), titre: `${e.prenom} : ${texteHeures(h)}` })) : VIDE} onClick={() => onVue("SEMAINE")} actif={false} />
        )}
      </div>
    </div>
  );
}

// La prochaine, ou la dernière si on ne sait pas quand sera la suivante
function Paie({ paies, aujourdhui }) {
  const suivante = prochainePaie(paies, aujourdhui), faites = paies.filter((l) => !l.brouillon).slice(0, 5).reverse(), derniere = faites[faites.length - 1];
  return (
    <CarteBarres icone="banque" teinte={MAUVE} href="/gerant/paie" aide="Ouvrir la Paie"
      titre={suivante || !derniere ? "Prochaine paie" : "Dernière paie"} valeur={suivante ? jourDePaie(suivante.jour, aujourdhui) : derniere ? argent(derniere.net, 0) : "À préparer"}
      note={suivante ? PAIES[suivante.etat](suivante.n) : derniere ? `${pluriel(derniere.n, "paie")}, le ${dateFacture(`${derniere.prevue || derniere.periodeFin}T12:00:00Z`)}` : "aucune paie encore"}
      barres={faites.length ? faites.map((l, i) => ({ cle: l.id, total: l.net, couleur: i === faites.length - 1 ? MAUVE : pale(MAUVE), titre: `${l.numero} : ${argent(l.net, 0)} net` })) : VIDE}
    />
  );
}
