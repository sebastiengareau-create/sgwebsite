"use client";

// Les quatre cartes de l'accueil des bons : les soumissions qui attendent, les
// travaux ouverts, les bons prêts à facturer et le facturé du jour
// (resumeBons, lib/bonsVisuel.js ; chiffresBons, lib/tableauBons.js).

import { argent as vraiMontant } from "@/lib/format";
import { ETAPES, ETATS_BON } from "@/lib/bonsVisuel";
import CarteBarres from "../components/CarteBarres";
import { useMontants } from "../components/Montants";

const JOUR = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const VIDE = [{ cle: "vide", total: 0 }];

// choix : TRAVAUX, PRET, FACTURES ou null ; onChoix : filtre la liste
export default function ChiffresBons({ resume: r, prets, chiffres, choix, onChoix }) {
  const { argent, bulle } = useMontants();
  const { soumissions, facture, semaine } = chiffres;
  const approuvees = soumissions.filter((s) => s.approuvee).length;
  const enAttente = soumissions.length - approuvees;
  const jour = facture[facture.length - 1].total;
  const barres = (liste) => (liste.length ? liste : VIDE);
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres href="/secretaire/operations/soumissions" icone="crayon" teinte="#8a6bbd" titre="Soumissions" valeur={argent(soumissions.reduce((s, x) => s + x.montant, 0), 0)} aide="Voir les soumissions"
          note={soumissions.length ? <>{enAttente > 0 && `${enAttente} en attente`}{enAttente > 0 && approuvees > 0 && " · "}{approuvees > 0 && <b style={{ color: "var(--success)" }}>{pluriel(approuvees, "approuvée")}</b>}</> : "aucune en attente"}
          barres={barres(soumissions.slice(0, 5).map((s) => ({ cle: s.id, total: s.montant, couleur: s.approuvee ? "#2f8f4f" : "#b9a5da", titre: bulle(`${s.client} : ${vraiMontant(s.montant, 0)}${s.approuvee ? ", approuvée en ligne" : ""}`) })))} />
        <CarteBarres icone="outils" teinte="#3b74c9" titre="Travaux ouverts" valeur={argent(r.ouverts.total, 0)} aide="Voir la liste des bons pas encore prêts — montants avec taxes, prévus quand le temps des travaux est connu"
          note={r.ouverts.n ? `${pluriel(r.ouverts.n, "bon")}${r.ouverts.travail ? ` · ${r.ouverts.travail} au travail` : ""}` : "aucun bon ouvert"} actif={choix === "TRAVAUX"} onClick={() => onChoix("TRAVAUX")}
          barres={ETAPES.slice(0, 3).map((e) => ({ cle: e, total: r.etapes[e].total, couleur: ETATS_BON[e].couleur, titre: bulle(`${ETATS_BON[e].libelle} : ${vraiMontant(r.etapes[e].total, 0)}`) }))} />
        <CarteBarres icone="crochet" teinte="#2f8f4f" titre="Prêts à facturer" valeur={argent(r.prets.total, 0)} aide="Voir la liste des bons prêts"
          note={r.prets.n ? `${pluriel(r.prets.n, "bon")}${r.prets.aviser ? ` · ${pluriel(r.prets.aviser, "client")} à aviser` : ""}` : "aucun bon"} actif={choix === "PRET"} onClick={() => onChoix("PRET")}
          barres={barres(prets.slice(0, 5).map((c) => ({ cle: c.id, total: c.montant, couleur: "#2f8f4f", titre: bulle(`${c.client} : ${vraiMontant(c.montant, 0)}`) })))} />
        <CarteBarres icone="document" teinte="var(--marque)" titre="Facturé aujourd'hui" valeur={argent(jour, 0)} aide="Voir les bons facturés"
          note={<>{argent(semaine, 0)} cette semaine</>} actif={choix === "FACTURES"} onClick={() => onChoix("FACTURES")}
          barres={facture.map((j, i) => ({ cle: j.cle, total: j.total, couleur: i === facture.length - 1 ? "var(--marque)" : "color-mix(in srgb, var(--marque) 38%, var(--surface))", titre: bulle(`${JOUR.format(new Date(`${j.cle}T12:00:00Z`))} : ${vraiMontant(j.total, 0)}`) }))} />
      </div>
    </div>
  );
}
