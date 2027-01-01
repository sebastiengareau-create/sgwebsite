"use client";

// Fermer un mois : les douze mois d'une année et où chacun en est. Un mois
// fermé ne se change plus. Plusieurs mois se ferment d'un coup, un à la suite
// de l'autre.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { NOMS_MOIS } from "@/lib/comptaVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { Icone, Link, Section, dateCourte, envoyer, useAgir } from "../../../components/PiecesPage";
import PageCompta from "../PageCompta";

const C = "/gerant/comptabilite/fermeture", majuscule = (t) => t[0].toUpperCase() + t.slice(1);
export const ETATS_PERIODE = {
  OUVERTE: { nom: "Ouvert", icone: "crayon", couleur: "#2f8f4f", encre: "#1f7a3d" },
  VERROUILLEE: { nom: "Verrouillé", icone: "cadenas", couleur: "#b7791f", encre: "#8a5a10" },
  FERMEE: { nom: "Fermé", icone: "cadenas", couleur: "#c0392b", encre: "#a5352a" },
};
const TRIMESTRES = [["janvier à mars", [1, 2, 3]], ["avril à juin", [4, 5, 6]], ["juillet à septembre", [7, 8, 9]], ["octobre à décembre", [10, 11, 12]]];

// aujourdhui : « 2026-12-10 »
export default function FermetureClient({ periodes, annee, aujourdhui }) {
  const { agir, occupe, message } = useAgir();
  const [rapport, setRapport] = useState([]);
  const passe = (p) => `${p.annee}-${String(p.mois).padStart(2, "0")}` < aujourdhui.slice(0, 7), aVenir = (p) => `${p.annee}-${String(p.mois).padStart(2, "0")}` > aujourdhui.slice(0, 7);
  const de = (statut) => periodes.filter((p) => p.statut === statut), aFermer = periodes.filter((p) => p.statut !== "FERMEE" && passe(p));
  const nom = (p) => majuscule(NOMS_MOIS[p.mois - 1]);

  async function fermerPlage(mois, quoi) {
    if (!window.confirm(`Fermer ${quoi} ${annee} ? Chaque mois est fermé un à la suite de l'autre, et ne se change plus ensuite.`)) return;
    setRapport([]);
    await agir("plage", async () => {
      const resultats = [];
      for (const m of mois) resultats.push(await envoyer(`/api/comptabilite/periodes/${annee}/${m}/fermer`, "POST", {}).then(() => ({ m, ok: true }), (e) => ({ m, texte: e.message })));
      setRapport(resultats);
      return resultats;
    }, (r) => `${pluriel(r.filter((x) => x.ok).length, "mois", "mois")} fermé${r.filter((x) => x.ok).length > 1 ? "s" : ""} sur ${r.length}.`);
  }

  const enVue = [...aFermer.slice(-3), ...periodes.filter((p) => p.statut === "FERMEE").slice(-3).reverse(), ...periodes.filter((p) => !passe(p))].slice(0, 3);
  const papiers = enVue.map((p) => { const e = ETATS_PERIODE[p.statut], tampon = p.statut === "OUVERTE" && passe(p) ? "À fermer" : aVenir(p) ? "À venir" : e.nom; return { id: p.mois, href: `${C}/${annee}/${p.mois}`, entete: "Livres", numero: String(annee), nom: nom(p), detail: p.statutParNom ? `par ${p.statutParNom}` : "", tampon, couleur: tampon === "À fermer" ? "#8a5a10" : tampon === "À venir" ? "#5b6472" : e.encre, texte: `${nom(p)} ${annee} : ${tampon.toLowerCase()}` }; });
  const ANNEE = [annee - 1, annee + 1];
  return (
    <PageCompta actif="fermeture" message={message}
      bandeau={{ titre: `Fermer un mois, ${annee}`, phrase: aFermer.length ? `${aFermer.length === 1 ? `Il reste ${NOMS_MOIS[aFermer[0].mois - 1]} à fermer` : `${aFermer.length} mois passés sont encore ouverts`}. Une fois fermé, un mois ne se change plus par accident.` : periodes.some(passe) ? "Tous les mois passés de cette année sont fermés." : "Aucun mois à fermer encore cette année.", papiers }}
      boutons={<><Link className="bouton-bandeau second" href={`${C}?annee=${ANNEE[0]}`}><Icone nom="chevronGauche" taille={17} /><span>{ANNEE[0]}</span></Link><Link className="bouton-bandeau second" href={`${C}?annee=${ANNEE[1]}`}><span>{ANNEE[1]}</span><Icone nom="chevron" taille={17} /></Link><Link className="bouton-bandeau second" href="/gerant/comptabilite/procedure"><Icone nom="presse" taille={17} /><span>Marche à suivre</span></Link></>}
      cartes={<>
        <CarteBarres icone="calendrier" teinte={aFermer.length ? "#b7791f" : "#2f8f4f"} titre="À fermer" valeur={aFermer.length} note="mois passés encore ouverts" barres={[]} />
        <CarteBarres icone="crayon" teinte={ETATS_PERIODE.OUVERTE.couleur} titre="Ouverts" valeur={de("OUVERTE").length} note="tout peut se changer" barres={[]} />
        <CarteBarres icone="cadenas" teinte={ETATS_PERIODE.VERROUILLEE.couleur} titre="Verrouillés" valeur={de("VERROUILLEE").length} note="on peut encore y ajouter" barres={[]} />
        <CarteBarres icone="cadenas" teinte={ETATS_PERIODE.FERMEE.couleur} titre="Fermés" valeur={de("FERMEE").length} note="plus rien ne change" barres={[]} />
      </>}>
      <div className="cadre-deux">
        <div>
          <Section icone="calendrier" titre={`Les mois de ${annee}`} sous="Un clic ouvre le mois : ses étapes, ses chiffres et le bouton pour le fermer.">
            <div className="cpt-douze">{periodes.map((p) => { const e = ETATS_PERIODE[p.statut]; return <Link key={p.mois} href={`${C}/${annee}/${p.mois}`} style={{ "--c": p.statut === "OUVERTE" && passe(p) ? "#b7791f" : aVenir(p) ? "#9aa1ab" : e.couleur }}>{nom(p)}<Icone nom={e.icone} taille={16} /><small>{p.statut === "OUVERTE" ? (passe(p) ? "À fermer" : aVenir(p) ? "À venir" : "En cours") : `${e.nom}${p.statutLe ? ` le ${dateCourte(p.statutLe)}` : ""}`}</small></Link>; })}</div>
          </Section>
        </div>
        <div>
          <Section icone="cadenas" titre="Plusieurs mois d'un coup" sous="Un mois à qui il manque une étape reste ouvert.">
            <div className="abo-empiles">{TRIMESTRES.map(([quoi, mois]) => <button key={quoi} type="button" className="bon-bouton" disabled={!!occupe} onClick={() => fermerPlage(mois, quoi)}>{majuscule(quoi)}</button>)}<button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => fermerPlage([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "toute l'année")}>{occupe ? "Un instant…" : `Toute l'année ${annee}`}</button></div>
            {rapport.length > 0 && <ul className="abo-encadre">{rapport.map((r) => <li key={r.m} className="cpt-bilan-mois"><Icone nom={r.ok ? "crochet" : "alerte"} taille={16} couleur={r.ok ? "#2f8f4f" : "#c0392b"} /><span><b>{majuscule(NOMS_MOIS[r.m - 1])}</b> {r.ok ? "fermé" : r.texte}</span></li>)}</ul>}
          </Section>
          <p className="abo-pied">Qui a fermé quoi : <Link href={`${C}/historique`}>journal des fermetures</Link>.</p>
        </div>
      </div>
    </PageCompta>
  );
}
