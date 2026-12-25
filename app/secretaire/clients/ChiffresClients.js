"use client";

// Les quatre cartes des Clients : attendus d'ici deux semaines, un trait par
// jour ; à recevoir, un par client ; à relancer, par nombre de mois sans
// visite ; et les nouveaux, un par mois.

import { pluriel } from "@/lib/bonsVisuel";
import { ETATS_CLIENT as ETATS, attendusParJour, clientsEtat, facturesEnRetard, nouveauxClients, quandAttendu, relancesParMois, totalDu, totalEnRetard } from "@/lib/clientsVisuel";
import { argent } from "@/lib/format";
import { libelleJour, libelleMois } from "@/lib/regroupementDates";
import CarteBarres from "../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const VERT = ETATS.JOUR.couleur, ROUGE = ETATS.DOIT.couleur;
const pale = (couleur, part) => `color-mix(in srgb, ${couleur} ${part}%, var(--surface))`;
const enRouge = (texte) => <b style={{ color: "var(--danger)" }}>{texte}</b>;

// mois : les douze derniers, « AAAA-MM » ; delai : mois sans visite avant de
// relancer ; rendezVous : le calendrier est offert ; choix : ce qui est filtré
export default function ChiffresClients({ clients, mois, delai, rendezVous, maintenant, choix, onChoix }) {
  const carte = (cle) => ({ actif: choix === cle, onClick: () => onChoix(cle) });
  const attendus = clientsEtat(clients, "ATTENDU", maintenant), doivent = clientsEtat(clients, "DOIT", maintenant), relancer = clientsEtat(clients, "RELANCER", maintenant);
  const prochain = attendus.length > 0 && quandAttendu(attendus[0].rdv.date, maintenant);
  const du = doivent.reduce((s, c) => s + totalDu(c), 0), tard = doivent.reduce((s, c) => s + totalEnRetard(c, maintenant), 0);
  const nouveaux = nouveauxClients(clients, mois, maintenant);
  const ecart = nouveaux.annee - nouveaux.avant, avant = Number(mois[11].slice(0, 4)) - 1;
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="calendrier" teinte={ETATS.ATTENDU.couleur} titre="Attendus" valeur={pluriel(attendus.length, "client")} aide="Voir qui s'en vient"
          note={attendus.length ? `Dès ${/^\d/.test(prochain) ? "le " : ""}${prochain}` : rendezVous ? "aucun à venir" : "aucun bon planifié"}
          barres={attendusParJour(clients, maintenant).map(({ cle, n }) => ({ cle, total: n, couleur: ETATS.ATTENDU.couleur, titre: `${libelleJour(cle)} : ${pluriel(n, "client")}` }))} {...carte("ATTENDU")} />
        <CarteBarres icone="banque" teinte={ROUGE} titre="À recevoir" valeur={argent(du, 0)} aide="Voir qui a un solde"
          note={tard > 0 ? enRouge(`${argent(tard, 0)} en retard`) : doivent.length ? pluriel(doivent.length, "client") : "tout est payé"}
          barres={doivent.length ? doivent.slice(0, 10).map((c) => ({ cle: c.id, total: totalDu(c), couleur: facturesEnRetard(c, maintenant).length ? ROUGE : pale(ROUGE, 42), titre: `${c.nom} : ${argent(totalDu(c), 0)}` })) : VIDE} {...carte("DOIT")} />
        <CarteBarres icone="cloche" teinte={ETATS.RELANCER.couleur} titre="À relancer" valeur={pluriel(relancer.length, "client")} note={`${delai} mois sans visite`} aide="Voir qui n'est pas revenu"
          barres={relancesParMois(clients, delai, maintenant).map(({ mois: m, n, plus }) => ({ cle: m, total: n, couleur: ETATS.RELANCER.couleur, titre: `${m} mois${plus ? " et plus" : ""} : ${pluriel(n, "client")}` }))} {...carte("RELANCER")} />
        <CarteBarres icone="utilisateurPlus" teinte={VERT} titre="Nouveaux" valeur={pluriel(nouveaux.annee, "client")} aide="Voir les nouveaux clients de l'année"
          note={nouveaux.avant ? (ecart ? `${ecart > 0 ? "+" : "−"}${Math.abs(ecart)} sur ${avant}` : `autant qu'en ${avant}`) : "depuis janvier"}
          barres={nouveaux.mois.map(({ cle, n }, i) => ({ cle, total: n, couleur: i === 11 ? VERT : pale(VERT, 38), titre: `${libelleMois(cle)} : ${n}` }))} {...carte("NOUVEAUX")} />
      </div>
    </div>
  );
}
