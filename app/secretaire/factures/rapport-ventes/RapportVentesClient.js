"use client";

// Rapport de ventes : ce qui a été facturé pendant une période, par jour, par
// semaine ou par mois (lib/rapportVentes.js). En tête, les trois meilleurs
// moments ; puis les barres et le tableau, à imprimer ou à garder en PDF ou CSV.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { jourAbrege, jourEcrit, rond } from "@/lib/comptaVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { Page } from "../../../components/CadrePage";
import OperationsTabs from "../../../components/OperationsTabs";
import { Champ, Icone, Section } from "../../../components/PiecesPage";
import { Parts, Tableau } from "../../../components/TableauPage";

const GROUPES = [["jour", "Par jour"], ["semaine", "Par semaine"], ["mois", "Par mois"]];
const OR = "#b8842a", BLEU = "#2563a8", VERT = "#2f8f4f", VIOLET = "#7a4fb5";

export default function RapportVentesClient({ lignes, totaux: t, ticketMoyen, debutStr, finStr, groupement, nombreAnnulees, aujourdhui }) {
  const router = useRouter();
  const [debut, setDebut] = useState(debutStr), [fin, setFin] = useState(finStr);
  const voir = (d, f, g = groupement) => router.push(`/secretaire/factures/rapport-ventes?debut=${d}&fin=${f}&groupement=${g}`);
  const requete = `debut=${debutStr}&fin=${finStr}&groupement=${groupement}`, an = Number(aujourdhui.slice(0, 4)), mois = Number(aujourdhui.slice(5, 7));
  const moisPasse = mois === 1 ? `${an - 1}-12` : `${an}-${String(mois - 1).padStart(2, "0")}`, finMoisPasse = `${moisPasse}-${new Date(Date.UTC(Number(moisPasse.slice(0, 4)), Number(moisPasse.slice(5)), 0)).getUTCDate()}`;
  const raccourcis = [["Ce mois-ci", `${aujourdhui.slice(0, 7)}-01`, aujourdhui, "jour"], ["Le mois passé", `${moisPasse}-01`, finMoisPasse, "jour"], ["Cette année", `${an}-01-01`, aujourdhui, "mois"], ["L'an passé", `${an - 1}-01-01`, `${an - 1}-12-31`, "mois"]];
  const meilleurs = [...lignes].sort((a, b) => b.totalAvantTaxes - a.totalAvantTaxes), max = Math.max(1, meilleurs[0]?.totalAvantTaxes || 0), part = (n) => (t.totalAvantTaxes ? `${Math.round((n / t.totalAvantTaxes) * 100)} % des ventes` : "");
  const papiers = meilleurs.slice(0, 3).map((l, i) => ({ id: l.cle, href: "#ventes", entete: i ? "" : "Le meilleur", nom: l.libelle, detail: pluriel(l.nombreFactures, "facture"), montant: rond(l.totalAvantTaxes), texte: `${l.libelle} : ${argent(l.totalAvantTaxes)}` }));
  const phrase = lignes.length ? `Du ${jourAbrege(debutStr)} au ${jourEcrit(finStr)}, ${pluriel(t.nombreFactures, "facture")} pour ${argent(t.totalAvantTaxes)} avant taxes.` : `Aucune vente du ${jourAbrege(debutStr)} au ${jourEcrit(finStr)}.`;
  const cases = (l, nom) => [nom, l.nombreFactures, argent(l.totalPieces), argent(l.totalMainOeuvre), argent(l.totalAvantTaxes), argent(l.tps + l.tvq), argent(l.totalAvecTaxes)];

  return (
    <Page bandeau={{ decor: "rapports", titre: "Rapport de ventes", phrase, papiers }} menu={<div className="abo-onglets"><OperationsTabs bandeau={false} /></div>}
      boutons={<><a className="bouton-bandeau" href={`/api/factures/rapport-ventes/pdf?${requete}`}><Icone nom="document" taille={17} /><span>PDF</span></a><a className="bouton-bandeau second" href={`/api/factures/rapport-ventes/csv?${requete}`}><Icone nom="grille" taille={17} /><span>Excel (CSV)</span></a></>}
      cartes={<>
        <CarteBarres icone="tendance" teinte={OR} titre="Ventes" valeur={argent(t.totalAvantTaxes)} note={`${argent(t.totalAvecTaxes)} avec taxes`} barres={[...lignes].reverse().slice(-12).map((l) => ({ cle: l.cle, total: l.totalAvantTaxes, couleur: OR, titre: `${l.libelle} : ${argent(l.totalAvantTaxes)}` }))} />
        <CarteBarres icone="horloge" teinte={BLEU} titre="Main-d'œuvre" valeur={argent(t.totalMainOeuvre)} note={part(t.totalMainOeuvre)} barres={[]} />
        <CarteBarres icone="boite" teinte={VERT} titre="Pièces" valeur={argent(t.totalPieces)} note={part(t.totalPieces)} barres={[]} />
        <CarteBarres icone="document" teinte={VIOLET} titre="Par facture" valeur={argent(ticketMoyen)} note={`${pluriel(t.nombreFactures, "facture")}${nombreAnnulees ? `, ${pluriel(nombreAnnulees, "annulée")} à part` : ""}`} barres={[]} />
      </>}>
      <form className="par-periode" onSubmit={(e) => { e.preventDefault(); voir(debut, fin); }}>
        <div className="puces">{raccourcis.map(([nom, d, f, g]) => <button key={nom} type="button" aria-pressed={d === debutStr && f === finStr} onClick={() => { setDebut(d); setFin(f); voir(d, f, g); }}>{nom}</button>)}</div>
        <Champ label="Du"><input type="date" max="9999-12-31" required className="champ" value={debut} onChange={(e) => setDebut(e.target.value)} /></Champ>
        <Champ label="Au"><input type="date" max="9999-12-31" required className="champ" value={fin} onChange={(e) => setFin(e.target.value)} /></Champ>
        {(debut !== debutStr || fin !== finStr) && <button type="submit" className="bon-bouton plein">Voir</button>}
      </form>
      <div id="ventes" className="abo-colonnes adm-ancre ven-colonnes">
        <div>
          <Section icone="liste" titre="Le détail" droite={<button type="button" className="bon-bouton" onClick={() => window.print()}><Icone nom="imprimante" taille={16} />Imprimer</button>}>
            <Tableau nom="Ventes de la période" colonnes={[["Période", "texte"], ["Factures"], ["Pièces"], ["Main-d'œuvre"], ["Avant taxes"], ["Taxes"], ["Avec taxes"]]} lignes={lignes.map((l) => ({ cle: l.cle, cases: cases(l, l.libelle) }))} total={cases(t, "Total")} vide="Aucune vente pendant cette période." />
          </Section>
        </div>
        <div>
          <Section icone="graphique" titre="D'un coup d'œil">
            <div className="puces">{GROUPES.map(([code, nom]) => <button key={code} type="button" aria-pressed={code === groupement} onClick={() => voir(debutStr, finStr, code)}>{nom}</button>)}</div>
            <Parts couleur={OR} lignes={lignes.slice(0, 31).map((l) => ({ cle: l.cle, nom: l.libelle, valeur: argent(l.totalAvantTaxes, 0), note: pluriel(l.nombreFactures, "facture"), part: l.totalAvantTaxes / max }))} vide="Aucune vente pendant cette période." />
          </Section>
        </div>
      </div>
    </Page>
  );
}
