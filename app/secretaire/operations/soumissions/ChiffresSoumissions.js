"use client";

// Les quatre cartes de l'accueil des Soumissions : à envoyer, chez le client,
// approuvées et le taux d'acceptation (resumeSoumissions et tauxAcceptation,
// lib/soumissionsVisuel.js).

import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { libelleMois } from "@/lib/regroupementDates";
import { ETATS_SOUMISSION, dansFiltre } from "@/lib/soumissionsVisuel";
import CarteBarres from "../../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];

// choix : A_ENVOYER, CLIENT, APPROUVEE, ACCEPTEES ou null ; onChoix : filtre
// la liste, ou ouvre les acceptées ; suite : ce qu'on fait d'une approuvée
export default function ChiffresSoumissions({ cartes, resume: r, taux, suite, choix, onChoix }) {
  const barres = (filtre) => {
    const liste = cartes.filter((c) => dansFiltre(c.etat, filtre)).slice(0, 6);
    return liste.length ? liste.map((c) => ({ cle: c.id, total: c.montant, couleur: ETATS_SOUMISSION[c.etat].couleur, titre: `${c.client} : ${argent(c.montant, 0)}, ${ETATS_SOUMISSION[c.etat].libelle.toLowerCase()}` })) : VIDE;
  };
  const client = r.ENVOYEE.n + r.RELANCER.n;
  const carte = (filtre) => ({ barres: barres(filtre), actif: choix === filtre, onClick: () => onChoix(filtre) });
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="crayon" teinte="#8a6bbd" titre="À envoyer" valeur={argent(r.A_ENVOYER.total, 0)} aide="Voir la liste des soumissions pas encore envoyées"
          note={r.A_ENVOYER.n ? pluriel(r.A_ENVOYER.n, "soumission") : "aucune soumission"} {...carte("A_ENVOYER")} />
        <CarteBarres icone="courriel" teinte="#3b74c9" titre="Chez le client" valeur={argent(r.ENVOYEE.total + r.RELANCER.total, 0)} aide="Voir la liste des soumissions qui attendent la réponse du client"
          note={!client ? "aucune soumission" : <>{r.ENVOYEE.n > 0 && pluriel(r.ENVOYEE.n, "envoyée")}{r.ENVOYEE.n > 0 && r.RELANCER.n > 0 && " · "}{r.RELANCER.n > 0 && <b style={{ color: "var(--avertissement)" }}>{r.RELANCER.n} à relancer</b>}</>} {...carte("CLIENT")} />
        <CarteBarres icone="crochet" teinte="#2f8f4f" titre="Approuvées" valeur={argent(r.APPROUVEE.total, 0)} aide="Voir la liste des soumissions approuvées par le client"
          note={r.APPROUVEE.n ? `${pluriel(r.APPROUVEE.n, "soumission")} ${suite}` : "aucune en ce moment"} {...carte("APPROUVEE")} />
        <CarteBarres icone="tendance" teinte="var(--marque)" titre="Taux d'acceptation" valeur={taux.pourcent === null ? "—" : `${taux.pourcent}\u00a0%`} aide="Soumissions créées depuis 90 jours et acceptées par le client. Voir les acceptées"
          note={taux.sur ? `${taux.acceptees} sur ${taux.sur} en 90 jours` : "aucune en 90 jours"} actif={choix === "ACCEPTEES"} onClick={() => onChoix("ACCEPTEES")}
          barres={taux.mois.map((m, i) => ({ cle: m.cle, total: m.pourcent || 0, couleur: i === taux.mois.length - 1 ? "var(--marque)" : "color-mix(in srgb, var(--marque) 38%, var(--surface))", titre: `${libelleMois(m.cle)} : ${m.sur ? `${m.acceptees} sur ${m.sur}, ${m.pourcent} %` : "aucune soumission"}` }))} />
      </div>
    </div>
  );
}
