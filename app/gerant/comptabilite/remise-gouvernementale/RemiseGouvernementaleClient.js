"use client";

// Remises à payer : la TPS, la TVQ, les retenues sur la paie, le REER et
// l'assurance des employés. Un organisme à la fois : son solde aux livres, puis
// la date, la banque et la référence du paiement. L'appli note le paiement aux
// livres, elle n'envoie pas d'argent.

import { useState } from "react";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { jourEcrit, rond } from "@/lib/comptaVisuel";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Rang, RienIci, clic } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Champ, Details, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";
import PageCompta from "../PageCompta";

const ROUGE = "#c0392b", VERT = "#2f8f4f", BLEU = "#2563a8", RIEN = 0.005;
const le = (iso) => `${jourEcrit(iso.slice(0, 10))} ${iso.slice(0, 4)}`;

export default function RemiseGouvernementaleClient({ soldes, comptesBanque = [], historique = [] }) {
  const groupes = [...new Set(soldes.map((c) => c.groupe))].map((code) => {
    const comptes = soldes.filter((c) => c.groupe === code), [{ titre, precision }] = comptes;
    return { code, titre, precision, comptes, total: comptes.reduce((s, c) => s + Math.max(0, c.solde), 0), nom: precision ? `${titre}, ${precision}` : titre };
  });
  const dus = groupes.filter((g) => g.total > RIEN).sort((a, b) => b.total - a.total), rangs = [...dus, ...groupes.filter((g) => !dus.includes(g))];
  const [vue, setVue] = useState("payer");
  const [choix, setChoix] = useState(rangs[0]?.code);
  const [ouvert, setOuvert] = useState(false);
  const outils = useAgir();
  const aujourdhui = dateAujourdhuiQuebec(), annee = aujourdhui.slice(0, 4), total = dus.reduce((s, g) => s + g.total, 0);
  const payees = historique.filter((r) => String(r.date).startsWith(annee)), derniere = historique[0];
  const ouvrir = (v, code) => { setVue(v); setChoix(code); setOuvert(true); outils.setMessage(null); };
  const changerVue = (v) => { setVue(v); setChoix((v === "payer" ? rangs[0]?.code : historique[0]?.id) || null); setOuvert(false); };

  const papiers = dus.slice(0, 4).map((g) => ({ id: g.code, href: "#remises", entete: "Remise", nom: g.titre, detail: g.precision, montant: rond(g.total), tampon: "À payer", couleur: "#a5352a", texte: `${g.nom} : ${argent(g.total)}`, onClick: clic(() => ouvrir("payer", g.code)) }));
  const [, mois, jour] = aujourdhui.split("-").map(Number);
  const calendrier = <><span className="mois">{["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"][mois - 1]}</span><b>{jour}</b><span>Aujourd&apos;hui</span></>;
  const groupe = vue === "payer" && rangs.find((g) => g.code === choix), payee = vue === "payees" && historique.find((r) => r.id === choix), panneau = { ouvert, onFermer: () => setOuvert(false) };
  return (
    <PageCompta actif="remise-gouvernementale" message={outils.message}
      bandeau={{ decor: "payer", titre: "Remises à payer", phrase: dus.length ? `${argent(total)} à remettre, à ${pluriel(dus.length, "endroit")}. Paie en ligne ou à ta banque, puis note-le ici pour tes livres.` : "Rien à remettre selon tes livres.", papiers, ecrans: { calendrier, lcd: argent(total).replace(/\s?\$/, "") } }}
      cartes={<>
        <CarteBarres icone="courriel" teinte={dus.length ? ROUGE : VERT} titre="À remettre" valeur={argent(total)} note={dus.length ? "selon tes livres" : "tout est payé"} barres={dus.map((g) => ({ cle: g.code, total: g.total, couleur: ROUGE, titre: `${g.nom} : ${argent(g.total)}` }))} />
        <CarteBarres icone="immeuble" teinte={BLEU} titre={dus[0] ? "Le plus gros" : "Organismes"} valeur={dus[0] ? dus[0].titre : groupes.length} note={dus[0] ? argent(dus[0].total) : "rien à payer"} onClick={dus[0] && (() => ouvrir("payer", dus[0].code))} barres={[]} />
        <CarteBarres icone="calendrier" teinte={VERT} titre={`Payé en ${annee}`} valeur={argent(payees.reduce((s, r) => s + r.total, 0))} note={payees.length ? pluriel(payees.length, "remise") : "aucune remise"} actif={vue === "payees"} onClick={() => changerVue("payees")} barres={[]} />
        <CarteBarres icone="crochet" teinte={BLEU} titre="Dernier paiement" valeur={derniere ? argent(derniere.total) : "Aucun"} note={derniere ? le(derniere.date) : "pour l'instant"} onClick={derniere && (() => ouvrir("payees", derniere.id))} barres={[]} />
      </>}>
      <div id="remises" className="adm-ancre">
        <Liste nom="Remises" vue={vue} onVue={changerVue} vues={[["payer", "À payer", dus.length], ["payees", "Payées", historique.length]]}
          apercu={groupe ? <Payer key={`${groupe.code}-${groupe.total}`} {...{ groupe, comptesBanque, aujourdhui, outils, panneau }} /> : payee && (
            <Panneau {...panneau} titre={payee.titre} sous={`Payée le ${le(payee.date)}`} couleur={VERT} classe="abo-apercu">
              <div className="corps">
                <section><div className="abo-solde"><b>{argent(payee.total)}</b><span>payée</span></div></section>
                <section><Details paires={payee.comptes.map((c) => [c.nom, argent(c.montant)])} /></section>
                <section><Details paires={[["Payée depuis", payee.banque?.nom], ["Référence", payee.reference], ["Écriture", payee.numero], ["Notée", `${payee.creePar ? `par ${payee.creePar}, ` : ""}le ${dateHeure(payee.creeLe)}`]]} /></section>
              </div>
            </Panneau>
          )}>
          {vue === "payer" && rangs.map((g) => <Rang key={g.code} choisi={g.code === choix} onClick={() => ouvrir("payer", g.code)} icone="courriel" couleur={g.total > RIEN ? ROUGE : VERT} titre={g.titre} sous={g.precision || g.comptes.map((c) => c.nom).join(", ")} etat={g.total > RIEN ? "À payer" : "Rien à payer"} montant={argent(g.total)} />)}
          {vue === "payees" && historique.map((r) => <Rang key={r.id} choisi={r.id === choix} onClick={() => ouvrir("payees", r.id)} icone="crochet" couleur={VERT} titre={r.titre} sous={`${le(r.date)}${r.banque ? `, ${r.banque.nom}` : ""}${r.reference ? `, réf. ${r.reference}` : ""}`} montant={argent(r.total)} />)}
          {vue === "payees" && !historique.length && <RienIci icone="courriel">Aucune remise payée pour l&apos;instant.</RienIci>}
        </Liste>
      </div>
    </PageCompta>
  );
}

// Les montants partent du solde de chaque compte ; on les change au besoin
function Payer({ groupe: g, comptesBanque, aujourdhui, outils: { agir, occupe }, panneau }) {
  const [montants, setMontants] = useState(() => Object.fromEntries(g.comptes.map((c) => [c.numero, c.solde > RIEN ? c.solde.toFixed(2) : ""])));
  const [f, setF] = useState({ reference: "", date: aujourdhui, compteBanque: comptesBanque[0]?.numero || "1000" });
  const paiements = g.comptes.map((c) => ({ compteNumero: c.numero, montant: Number(montants[c.numero]) || 0 })).filter((p) => p.montant > 0), total = paiements.reduce((s, p) => s + p.montant, 0);
  const payer = (e) => { e.preventDefault(); agir("payer", () => envoyer("/api/comptabilite/remise-gouvernementale", "POST", { paiements, description: `Remise ${g.precision ? `${g.titre} — ${g.precision}` : g.titre}`, ...f }), (d) => `${g.titre} : ${argent(d.total)} noté aux livres.`); };
  return (
    <Panneau {...panneau} titre={g.titre} sous={g.precision} couleur={g.total > RIEN ? ROUGE : VERT} classe="abo-apercu">
      <div className="corps">
        <section><div className="abo-solde"><b>{argent(total)}</b><span>à payer</span></div></section>
        <section><form id="remise" onSubmit={payer}>
          <div className="cpt-remise">{g.comptes.map((c) => <div key={c.numero}><label htmlFor={`r-${c.numero}`}>{c.nom}<small>{argent(c.solde)} aux livres</small></label><input id={`r-${c.numero}`} className="champ" type="number" min={0} step="0.01" inputMode="decimal" placeholder="0,00" value={montants[c.numero]} onChange={(e) => setMontants({ ...montants, [c.numero]: e.target.value })} /></div>)}</div>
          <div className="abo-champs deux">
            <Champ label="Payé le"><input className="champ" type="date" required max={aujourdhui} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Champ>
            <Champ label="Depuis"><select className="champ" value={f.compteBanque} onChange={(e) => setF({ ...f, compteBanque: e.target.value })}>{comptesBanque.map((c) => <option key={c.numero} value={c.numero}>{c.nom}</option>)}</select></Champ>
            <Champ label="N° de chèque ou de transaction, au besoin" large><input className="champ" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Champ>
          </div>
        </form></section>
      </div>
      <div className="pied"><button type="submit" form="remise" className="bon-bouton grand plein" disabled={!!occupe || !total || !f.date}>{occupe ? "Un instant…" : total ? `Noter le paiement de ${argent(total)}` : "Rien à payer"}</button></div>
    </Panneau>
  );
}
