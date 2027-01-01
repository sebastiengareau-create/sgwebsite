"use client";

// Journal de paie : tout ce qui a été versé sur une période, par personne ou
// paie par paie, et ce que ça coûte à l'entreprise.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { rond } from "@/lib/comptaVisuel";
import { argent } from "@/lib/format";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Rang, RienIci, clic } from "../../../components/CadrePage";
import { Parts, Tableau } from "../../../components/TableauPage";
import { Champ, Section, dateCourte } from "../../../components/PiecesPage";
import { Avatar } from "../../../components/StyleSection";
import PagePaie from "../PagePaie";

const SOMMES = ["brut", "retenues", "net", "employeur", "accumulees", "versees"], C = { bleu: "#2563a8", rouge: "#c0392b", vert: "#2f8f4f", ambre: "#b7791f" };
const somme = (lignes) => Object.fromEntries(SOMMES.map((c) => [c, lignes.reduce((s, l) => s + l[c], 0)]));

export default function JournalPaieClient({ lignes, debutStr, finStr, aujourdhui }) {
  const router = useRouter();
  const [debut, setDebut] = useState(debutStr), [fin, setFin] = useState(finStr), [vue, setVue] = useState("personnes");
  const an = Number(aujourdhui.slice(0, 4)), voir = (d, f) => router.push(`/gerant/paie/journal?debut=${d}&fin=${f}`);
  const t = somme(lignes), cout = t.brut + t.employeur;
  const personnes = [...new Set(lignes.map((l) => l.employeId))].map((id) => { const ls = lignes.filter((l) => l.employeId === id); return { id, nom: ls[0].nom, n: ls.length, ...somme(ls) }; }).sort((a, b) => b.brut - a.brut);
  const rapides = [["Cette année", `${an}-01-01`, aujourdhui], ["L'an passé", `${an - 1}-01-01`, `${an - 1}-12-31`]];
  const periode = `du ${dateCourte(debutStr)} au ${dateCourte(finStr)}`;
  return (
    <PagePaie actif="journal"
      bandeau={{ titre: "Journal de paie", phrase: lignes.length ? `${pluriel(lignes.length, "paie")} ${lignes.length > 1 ? "versées" : "versée"} ${periode}, pour ${rond(cout)} en tout.` : `Aucune paie versée ${periode}.`,
        papiers: personnes.slice(0, 3).map((p) => ({ id: p.id, href: "#journal", entete: "Versé", nom: p.nom, montant: rond(p.net), tampon: pluriel(p.n, "paie"), couleur: C.bleu, texte: `${p.nom} : ${argent(p.net)} net`, onClick: clic(() => setVue("personnes")) })) }}
      cartes={<>
        <CarteBarres icone="utilisateurs" teinte={C.vert} titre="Net versé" valeur={rond(t.net)} note="dans leurs comptes" barres={[]} />
        <CarteBarres icone="balance" teinte={C.rouge} titre="Retenues" valeur={rond(t.retenues)} note={`sur ${rond(t.brut)} brut`} barres={[]} />
        <CarteBarres icone="banque" teinte={C.bleu} titre="Ta part" valeur={rond(t.employeur)} note="RRQ, RQAP, AE, FSS, CNESST" barres={[]} />
        <CarteBarres icone="calendrier" teinte={C.ambre} titre="Vacances accumulées" valeur={rond(t.accumulees)} note={t.versees ? `${rond(t.versees)} déjà payées` : "aucune payée"} barres={[]} />
      </>}>
      <form className="par-periode" onSubmit={(e) => { e.preventDefault(); voir(debut, fin); }}>
        <div className="puces">{rapides.map(([nom, d, f]) => <button key={nom} type="button" aria-pressed={d === debutStr && f === finStr} onClick={() => voir(d, f)}>{nom}</button>)}</div>
        <Champ label="Du"><input type="date" max="9999-12-31" required className="champ" value={debut} onChange={(e) => setDebut(e.target.value)} /></Champ>
        <Champ label="Au"><input type="date" max="9999-12-31" required className="champ" value={fin} onChange={(e) => setFin(e.target.value)} /></Champ>
        {(debut !== debutStr || fin !== finStr) && <button type="submit" className="bon-bouton plein">Voir</button>}
      </form>
      <div id="journal" className="adm-ancre" />
      <Liste nom="Journal de paie" vue={vue} onVue={setVue} vues={[["personnes", "Par personne", personnes.length], ["paies", "Chaque paie", lignes.length]]}>
        {vue === "personnes" ? personnes.length > 0 && (
          <Tableau nom="Par personne" colonnes={[["Employé", "texte"], ["Paies"], ["Brut"], ["Retenues"], ["Net"], ["Ta part"], ["Vacances accumulées"], ["Vacances payées"]]}
            lignes={personnes.map((p) => ({ cle: p.id, cases: [p.nom, p.n, ...SOMMES.map((c) => (p[c] ? argent(p[c]) : ""))] }))} total={["Total", lignes.length, ...SOMMES.map((c) => argent(t[c]))]} />
        ) : lignes.map((l) => <Rang key={l.id} href={`/gerant/paie/${l.id}/talon`} image={<Avatar nom={l.nom} taille={38} />} titre={l.nom} sous={`du ${dateCourte(l.debut)} au ${dateCourte(l.fin)}`} etat={l.vacances ? "Vacances" : undefined} etatCouleur={C.ambre} montant={argent(l.net)} montantSous={`brut ${argent(l.brut)}`} />)}
        {!lignes.length && <RienIci icone="livre">Aucune paie versée pendant cette période.</RienIci>}
      </Liste>
      {personnes.length > 1 && <div style={{ marginTop: 12 }}><Section icone="graphique" titre="Ce que chacun coûte" sous="Son salaire brut et ta part des cotisations."><Parts couleur={C.bleu} lignes={personnes.map((p) => ({ cle: p.id, nom: p.nom, valeur: argent(p.brut + p.employeur), note: `dont ${argent(p.employeur)} de cotisations`, part: (p.brut + p.employeur) / cout }))} /></Section></div>}
    </PagePaie>
  );
}
