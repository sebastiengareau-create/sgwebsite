"use client";

// Rentabilité par période : la troisième vue de la Productivité, pour le gérant.
// Le même coffret, où chaque cadran montre ce qu'il reste du revenu une fois le
// temps payé ; quatre chiffres au fil de la période (un clic range la liste),
// les périodes courantes ou des dates, et chacun avec son revenu et son coût. À
// côté, le détail de celui choisi (ApercuRentabilite.js).

import { useDeferredValue, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { texteHeures } from "@/lib/employesVisuel";
import { montresPeriode, NIVEAUX_RENTABILITE, niveauRentabilite, ordonnerRentabilite, periodesRapides, phraseRentabilite, resumeRentabilite, tauxMarge } from "@/lib/rentabiliteVisuel";
import { correspondRecherche } from "@/lib/recherche";
import CarteBarres from "../../../components/CarteBarres";
import { Icone } from "../../../components/StyleSection";
import { M } from "../../paie/MorceauxPaie";
import BandeauProductivite from "../BandeauProductivite";
import { BLEU, cacherMontants, enSigne, LARGE, Montant, ORANGE, PAGE, PAGE_RENTABILITE, pourcent, VERT, VIDE } from "../MorceauxProductivite";
import { BarrePeriode, BarreVues } from "../OutilsProductivite";
import { Vide, VueRentabilite } from "../VuesProductivite";
import ApercuRentabilite from "./ApercuRentabilite";

const ROUGE = "#d64545";

// Ce que montre la page : chargerRentabilite (lib/tableauProductivite.js) ;
// employeDepart : celui de l'adresse
export default function RentabiliteClient({ periode, aujourdhui, charge, donnees, taux, tranches, acces, nomsRoles, cacheDepart, employeDepart }) {
  const router = useRouter(), cadre = useRef(null), r = useMemo(() => resumeRentabilite(donnees), [donnees]);
  const [tri, setTri] = useState(null), [recherche, setRecherche] = useState(""), q = useDeferredValue(recherche).trim();
  const [choix, setChoix] = useState(employeDepart), [ouvert, setOuvert] = useState(!!employeDepart), [cache, setCache] = useState(cacheDepart);
  const basculerCache = () => { cacherMontants(!cache); setCache(!cache); };

  const ordonnees = useMemo(() => ordonnerRentabilite(donnees, tri), [donnees, tri]);
  const trouvees = !q ? ordonnees : ordonnees.filter((d) => correspondRecherche(q, d.employe.nom, nomsRoles[d.employe.role], NIVEAUX_RENTABILITE[niveauRentabilite(tauxMarge(d.marge, d.revenuGenere))].libelle));
  const affichee = donnees.find((d) => d.employe.id === choix) || trouvees[0] || ordonnees[0] || null;
  const choisir = (id) => { setChoix(id); setOuvert(true); };
  function fermer() { setOuvert(false); document.getElementById(`prd-${affichee?.employe.id}`)?.focus({ preventScroll: true }); }
  const versPeriode = (p) => router.push(`${PAGE_RENTABILITE}?debut=${p.debut}&fin=${p.fin}`);

  const niveau = NIVEAUX_RENTABILITE[r.niveau], etat = r.n ? { libelle: r.rentables === r.n ? (r.n > 1 ? "Tous couvrent leur coût" : "Son coût est couvert") : `${r.rentables} sur ${r.n} ${r.rentables > 1 ? "couvrent leur coût" : "couvre son coût"}`, couleur: r.rentables === r.n ? VERT : ROUGE } : { libelle: "Rien sur les bons", couleur: "#7b8494" };
  const phrase = phraseRentabilite({ ...periode, resume: r, aujourdhui }).map((x, i) => (typeof x === "string" ? x : <M key={i}>{x.montant}</M>));
  const ligne = r.n ? <>{r.marge >= 0 ? "Il reste" : "Il manque"} <b><M>{enSigne(Math.abs(r.marge))}</M></b>{r.taux !== null && r.marge >= 0 && <>, {pourcent(r.taux)} du revenu</>}, une fois le temps payé.</> : "Aucune heure poinçonnée sur un bon.";
  // Les deux périodes courantes qu'on ne regarde pas
  const rapides = periodesRapides(aujourdhui).filter((x) => ["semaine", "mois", "mois-passe"].includes(x.cle) && !(x.debut === periode.debut && x.fin === periode.fin)).slice(-2);

  const parTranche = tranches.map((t, i) => { const revenu = donnees.reduce((s, d) => s + d.tranches[i].revenu, 0), cout = donnees.reduce((s, d) => s + d.tranches[i].cout, 0); return { ...t, revenu, cout, marge: revenu - cout, taux: tauxMarge(revenu - cout, revenu) }; }).filter((t) => t.revenu > 0 || t.cout > 0 || t.genre !== "JOUR").slice(-12);
  const barres = (valeur, couleur, dit) => (parTranche.length ? parTranche.map((t) => ({ cle: t.cle, total: Math.max(0, valeur(t) ?? 0), couleur: couleur(t), titre: cache && dit === enSigne ? undefined : `${t.nom} : ${dit(valeur(t))}` })) : VIDE);
  const carte = (cle, aide) => ({ actif: tri === cle, aide: tri === cle ? "Revenir à la plus grande marge" : aide, onClick: () => setTri(tri === cle ? null : cle) });

  return (
    <div className={cache ? "pai-cache" : undefined}>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauProductivite titre="Rentabilité par employé" montres={montresPeriode(donnees)} charge={charge} phrase={phrase} ligne={ligne} onMontre={(id) => { choisir(id); if (window.innerWidth >= LARGE) cadre.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
          {rapides.map((x, i) => <button key={x.cle} type="button" className={`bouton-bandeau${i ? " second" : ""}`} onClick={() => versPeriode(x)}><Icone nom="calendrier" taille={17} /><span>{x.libelle}</span></button>)}
        </BandeauProductivite>
      </div>
      <div ref={cadre} className="conteneur-page-large fdt pai prd" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        <div className="factures-cartes">
          <div className="grille">
            <CarteBarres icone="monnaie" teinte={VERT} titre="Revenu" valeur={<Montant v={r.revenu} />} note={`${texteHeures(r.heuresFacturables)} sur les bons`} barres={barres((t) => t.revenu, () => VERT, enSigne)} {...carte("REVENU", "Ranger par revenu")} />
            <CarteBarres icone="horloge" teinte={ORANGE} titre="Coût" valeur={<Montant v={r.cout} />} note={`${texteHeures(r.heuresPayees)} payées`} barres={barres((t) => t.cout, () => ORANGE, enSigne)} {...carte("COUT", "Ranger par coût")} />
            <CarteBarres icone="balance" teinte={r.marge < 0 ? ROUGE : BLEU} titre="Marge" valeur={<Montant v={r.marge} />} note={r.heuresEstimees > 0.02 ? `${texteHeures(r.heuresEstimees)} à facturer` : r.n ? pluriel(r.n, "personne") : "rien à compter"} barres={barres((t) => t.marge, (t) => (t.marge < 0 ? ROUGE : BLEU), enSigne)} {...carte("MARGE", "Ranger par marge")} />
            <CarteBarres icone="tendance" teinte={niveau.couleur} titre="Rentabilité" valeur={pourcent(r.taux)} note={r.taux === null ? "sans revenu" : niveau.libelle.toLowerCase()} barres={barres((t) => t.taux, (t) => NIVEAUX_RENTABILITE[niveauRentabilite(t.taux)].couleur, pourcent)} {...carte("TAUX", "Ranger par rentabilité")} />
          </div>
        </div>
        <div className={`factures-grille bons-grille${affichee ? "" : " sans-apercu"}`}>
          <section className="factures-liste fdt-liste" aria-label="Rentabilité par employé">
            <BarrePeriode {...{ periode, aujourdhui, etat, cache }} onCache={basculerCache} onPeriode={versPeriode} />
            <BarreVues vue="PERIODE" rentabilite recherche={recherche} onVue={(v) => router.push(v === "BONS" ? `${PAGE}?vue=bons` : PAGE)} onRecherche={setRecherche} indice="Nom, rôle, rentable, à perte…" />
            {trouvees.length ? <VueRentabilite donnees={trouvees} choisi={affichee?.employe.id} onChoisir={choisir} nomsRoles={nomsRoles} />
              : <Vide icone={q ? "loupe" : "balance"}>{q ? `Personne ne correspond à « ${recherche.trim()} ».` : <>Personne n&apos;a poinçonné sur un bon dans cette période. <Link href={PAGE}>Voir la journée</Link></>}</Vide>}
          </section>
          {affichee && <ApercuRentabilite key={affichee.employe.id} d={affichee} {...{ taux, tranches, periode, aujourdhui, acces, nomsRoles, ouvert }} onFermer={fermer} />}
        </div>
      </div>
    </div>
  );
}
