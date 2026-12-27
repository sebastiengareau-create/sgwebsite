"use client";

// La paie de quelqu'un, à côté de la liste : ce qui est à régler, avec le gros
// bouton qui le règle ; le net et où va le reste ; ses gains (modifiables tant
// que la paie n'est pas traitée), ses retenues, ce que l'employeur paie en plus
// et ses vacances ; une fois traitée, comment elle est payée, son talon et sa
// correction. Styles : .pai-apercu, globals.css.

import { useState } from "react";
import { numeroCourt, texteHeures } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { argent } from "@/lib/format";
import { ETATS_PAIE, deQui, ecartEnClair, ecrireNombre, etatPaie, jourVersement, lignesEmployeur, lireNombre, partEmployeur, remarqueEnClair, retenues, rond, souciEnClair } from "@/lib/paieVisuel";
import { detailRetenues } from "@/lib/retenuesPaie";
import { remunerationPaie } from "@/lib/talonPaie";
import { envoyer } from "../employes/SortieOubliee";
import { BoiteConfirmer } from "./BoitesPaie";
import { BlocNet, Cadre, Lignes, M, Pli } from "./MorceauxPaie";

const NB = "\u00a0";
const taux = (t) => `${ecrireNombre(t).replace(/,(\d)$/, ",$10")}${NB}$`;

// p : la paie, avec p.employe ; lot : { id, debut, fin, versement, statut,
// vacances, feries } ; acces ; nomsRoles ; onFait(texte, idPaie) : après un
// changement ; onRefaire(p) : la refaire après l'avoir annulée ; onVoir(idLot) ;
// corrigerDepart : demander tout de suite s'il faut la corriger
export default function ApercuPaie({ p, lot, acces, nomsRoles, ouvert, corrigerDepart, onFermer, avis, onFait, onRefaire, onVoir }) {
  const e = p.employe, prenom = prenomDe(e.nom), code = etatPaie(p), statut = ETATS_PAIE[code], ouverte = p.statut === "BROUILLON";
  const souci = ouverte ? p.soucis[0] : null, clair = souci && souciEnClair(souci, p);
  const remuneration = remunerationPaie(p, e), salaire = e.typeRemuneration === "SALAIRE", ligne = (debut) => remuneration.lignes.find((l) => l.libelle.startsWith(debut));
  const [occupe, setOccupe] = useState(""), [refus, setRefus] = useState("");
  const [modif, setModif] = useState(null); // ce qu'on est en train d'écrire
  const [autreTaux, setAutreTaux] = useState(null), [boite, setBoite] = useState(corrigerDepart && p.statut === "VERSEE" ? "corriger" : null);
  const adresse = `/api/paie/lots/${lot.id}/paies/${p.id}`;

  async function agir(quoi, geste, texte) {
    if (occupe) return false;
    setOccupe(quoi); setRefus("");
    try { await geste(); setModif(null); setAutreTaux(null); setBoite(null); onFait(texte, p.id); return true; } catch (err) { setRefus(err.message); setBoite(null); return false; } finally { setOccupe(""); }
  }

  // ---------- Modifier ----------
  const modifier = () => { setRefus(""); setModif(lot.vacances ? { montant: ecrireNombre(p.salaireBrut), enPlus: p.vacancesForfaitaire } : { normales: ecrireNombre(p.heuresTravaillees), sup: ecrireNombre(p.heuresSupplementaires), feries: ecrireNombre(p.indemniteFeries), prime: ecrireNombre(p.boni) }); };
  function recalculer() {
    const lu = lot.vacances ? { montantVacances: lireNombre(modif.montant) } : salaire ? { boni: lireNombre(modif.prime) }
      : { heuresManuelles: lireNombre(modif.normales, { heures: true }), heuresSupManuelles: lireNombre(modif.sup, { heures: true }), indemniteFeriesManuelle: lireNombre(modif.feries), boni: lireNombre(modif.prime) };
    if (Object.values(lu).includes(null)) { setRefus("Un des nombres ne se lit pas. Écris par exemple 78,5 ou 78 h 30."); return; }
    agir("modifier", () => envoyer(adresse, "PATCH", lot.vacances ? { ...lu, vacancesForfaitaire: modif.enPlus } : lu), "Sa paie est recalculée.");
  }
  const champ = (cle, nom) => <input inputMode="decimal" value={modif[cle]} aria-label={`${nom} ${deQui(prenom)}`} onChange={(ev) => setModif({ ...modif, [cle]: ev.target.value })} onKeyDown={(ev) => { if (ev.key === "Enter") recalculer(); if (ev.key === "Escape") { ev.stopPropagation(); setModif(null); } }} />;

  // ---------- Régler ce qui est à vérifier ----------
  // Le taux va dans sa fiche, puis sa paie se recalcule avec les mêmes heures
  function mettreTaux(t) {
    if (!(t > 0)) { setRefus("Écris un taux horaire, par exemple 32,50."); return; }
    agir("taux", async () => {
      await envoyer(`/api/utilisateurs/${e.id}`, "PATCH", { tauxHoraireEmploye: t });
      await envoyer(adresse, "PATCH", { heuresManuelles: p.heuresTravaillees, heuresSupManuelles: p.heuresSupplementaires, boni: p.boni });
    }, `${taux(t)} de l'heure, c'est dans sa fiche.`);
  }
  const reprendre = () => agir("heures", () => envoyer(adresse, "PATCH", { boni: p.boni }), "Ses heures sont à jour, sa paie est recalculée.");
  const retirer = () => setBoite("retirer"), corriger = () => setBoite("corriger");

  const sesHeures = acces.feuilles && !lot.vacances && !salaire && { icone: "horloge", texte: "Sa feuille", page: `/gerant/feuilles-temps?debut=${lot.debut}&fin=${lot.fin}&employe=${e.id}` };
  const saFiche = acces.employes && { icone: "personne", texte: "Sa fiche", page: `/gerant/employes/${e.id}` }, talon = `/gerant/paie/${p.id}/talon`;
  const geste = { onClick: modifier, desactive: !!occupe };
  let principal, autres;
  if (modif) {
    principal = { icone: "calculatrice", texte: occupe ? "Un instant…" : "Recalculer sa paie", vert: true, onClick: recalculer, desactive: !!occupe };
    autres = [{ icone: "poubelle", texte: "Retirer", onClick: retirer, desactive: !!occupe }, { icone: "chevronGauche", texte: "Annuler", onClick: () => { setModif(null); setRefus(""); }, desactive: !!occupe }];
  } else if (code === "CORRIGEE") {
    principal = p.refaite ? { icone: "oeil", texte: "Voir la nouvelle", onClick: () => onVoir(p.refaite) } : { icone: "calculatrice", texte: "Refaire sa paie", onClick: () => onRefaire(p) };
    autres = [sesHeures, saFiche];
  } else if (!ouverte) {
    principal = p.ecart ? { icone: "crayon", texte: "Corriger sa paie", onClick: corriger, desactive: !!occupe } : { icone: "imprimante", texte: "Imprimer son talon", href: talon };
    autres = [sesHeures, p.ecart ? { icone: "imprimante", texte: "Son talon", href: talon } : { icone: "crayon", texte: "Corriger", onClick: corriger, desactive: !!occupe }, saFiche];
  } else {
    principal = { icone: "crayon", texte: "Modifier sa paie", ...geste };
    if (souci?.code === "HEURES") principal = { icone: "horloge", texte: occupe === "heures" ? "Un instant…" : `Reprendre ses ${texteHeures(souci.maintenant)}`, onClick: reprendre, desactive: !!occupe };
    else if (souci?.code === "TAUX" && acces.employes) principal = { icone: "personne", texte: "Mettre son taux dans sa fiche", onClick: () => setAutreTaux(ecrireNombre(souci.taux)), desactive: !!occupe };
    else if (souci?.code === "VACANCES_SOLDE") principal = { icone: "tasse", texte: `Verser ses ${argent(souci.solde)}`, onClick: () => agir("vacances", () => envoyer(adresse, "PATCH", { montantVacances: souci.solde }), "Sa paie de vacances est recalculée."), desactive: !!occupe };
    else if (souci?.code === "RIEN") principal = lot.vacances || salaire ? { icone: "poubelle", texte: "Retirer de cette paie", onClick: retirer, desactive: !!occupe } : { icone: "horloge", texte: "Inscrire ses heures", ...geste };
    const talonOuModif = principal.icone === "crayon" ? (code === "PRETE" ? { icone: "document", texte: "Son talon", href: talon } : { icone: "poubelle", texte: "Retirer", onClick: retirer }) : { icone: "crayon", texte: "Modifier", ...geste };
    autres = [sesHeures, talonOuModif, saFiche];
  }

  // ---------- Ses gains ----------
  const prime = p.boni > 0 ? p.boni : ouverte ? <button type="button" onClick={modifier}>Ajouter</button> : "–";
  const nomFeries = lot.feries?.length === 1 ? lot.feries[0] : "Jours fériés", heures = ligne("Heures régulières"), sup = ligne("Heures supp");
  const gains = lot.vacances ? [["Vacances versées", p.vacancesForfaitaire ? "en plus du salaire" : "en congé", p.salaireBrut]]
    : salaire ? [["Salaire de la période", e.salaireAnnuel ? <><M>{rond(e.salaireAnnuel)}</M> par an</> : "", Math.max(0, p.salaireBrut - (p.boni || 0) - (p.indemniteFeries || 0))], ["Prime", "", prime]]
      : [
        ["Heures régulières", p.heuresTravaillees > 0 ? <>{texteHeures(p.heuresTravaillees)} à <M>{taux(heures?.taux ?? 0)}</M></> : "aucune", heures?.montant || 0],
        p.heuresSupplementaires > 0 && ["En plus, à temps et demi", texteHeures(p.heuresSupplementaires), sup?.montant || 0], p.indemniteFeries > 0 && [nomFeries, "congé férié", p.indemniteFeries], ["Prime", "", prime],
      ];
  const saisie = !modif ? null : lot.vacances ? [["Montant de vacances", "$", champ("montant", "Vacances")]]
    : [...(salaire ? [] : [["Heures régulières", "heures", champ("normales", "Heures régulières")], ["En plus, à temps et demi", "heures", champ("sup", "Heures en plus")], [nomFeries, "$", champ("feries", "Congé férié")]]), ["Prime", "$", champ("prime", "Prime")]];

  // ---------- Ses retenues et ses vacances ----------
  const travaillees = p.heuresTravaillees + (p.heuresSupplementaires || 0);
  const siennes = [
    ["Impôt du Québec", "", p.impotQuebec], ["Impôt fédéral", "", p.impotFederal], ["RRQ", "", p.rrqEmploye], p.rrq2Employe > 0 && ["RRQ, 2e cotisation", "", p.rrq2Employe], ["RQAP", "", p.rqapEmploye], ["Assurance-emploi", "", p.aeEmploye],
    ...detailRetenues(p).map((r) => [r.libelle, r.type === "REER" ? "réduit l'impôt" : "", r.montant]),
  ];
  const solde = e.solde || 0;
  const vacances = lot.vacances
    ? (ouverte ? [Math.max(0, solde - p.salaireBrut), [["Accumulées", "", solde], ["Versées par cette paie", "", -p.salaireBrut]]] : [solde, [["Versées par cette paie", "", p.salaireBrut], ["Il lui reste aujourd'hui", "", solde]]])
    : ouverte ? [solde + p.vacancesAccumulees, [["Déjà accumulées", "", solde], ["Avec cette paie", "", p.vacancesAccumulees]]] : [solde, [["Avec cette paie", "", p.vacancesAccumulees], ["Accumulées aujourd'hui", "", solde]]];
  // Changées à la main, ou payées selon l'horaire d'ouverture
  const pointees = !lot.vacances && !salaire && p.heuresHorodateur != null && Math.abs(p.heuresHorodateur - travaillees) > 0.25 && !modif && !p.ecart && souci?.code !== "HEURES";
  const part = partEmployeur(p), paye = p.modePaiement === "CHEQUE" ? `chèque${p.referencePaiement ? ` ${p.referencePaiement}` : ""}` : p.modePaiement ? "par virement" : "net";

  return (
    <>
      <Cadre titre={e.nom} sous={[e.assignation || nomsRoles[e.role] || e.role, e.numeroEmploye && `no ${numeroCourt(e.numeroEmploye)}`].filter(Boolean).join(", ")} {...{ statut, ouvert, onFermer, avis, refus, principal, autres }}>
        {code === "CORRIGEE" && <div className="bloc voir doux"><b>Cette paie est annulée</b>{p.refaite ? "Elle a été refaite pour les mêmes dates." : `Son écriture comptable est renversée. Il reste à la refaire pour ${prenom}.`}</div>}
        {p.ecart && (
          <div className="bloc voir doux">
            <b>{ecartEnClair(p.ecart).titre}</b>{p.ecart.prime ? <M>{ecartEnClair(p.ecart).texte}</M> : ecartEnClair(p.ecart).texte}
            <div><button type="button" disabled={!!occupe} onClick={() => agir("reglee", () => envoyer(`/api/paie/${p.id}/ecart`, "POST"), "Écart réglé, c'est noté au journal des feuilles de temps.")}>{occupe === "reglee" ? "Un instant…" : "C'est réglé"}</button></div>
            <p>Corrige sa paie, ou dis que c&apos;est réglé si la différence ira dans la prochaine.</p>
          </div>
        )}
        {clair && !modif && (
          <div className={`bloc voir${souci.bloquant ? "" : " doux"}`}>
            <b>{clair.titre}</b>{clair.texte}
            {souci.code === "TAUX" && acces.employes && (autreTaux === null
              ? <div><button type="button" disabled={!!occupe} onClick={() => mettreTaux(souci.taux)}>{occupe === "taux" ? "Un instant…" : `Mettre ${taux(souci.taux)}`}</button><button type="button" disabled={!!occupe} onClick={() => setAutreTaux("")}>Autre taux</button></div>
              : <form onSubmit={(ev) => { ev.preventDefault(); mettreTaux(lireNombre(autreTaux)); }}><label>Son taux, de l&apos;heure<input inputMode="decimal" autoFocus value={autreTaux} placeholder="32,50" onChange={(ev) => setAutreTaux(ev.target.value)} /></label><button type="submit" className="plein" disabled={!!occupe}>{occupe ? "Un instant…" : "Enregistrer"}</button><button type="button" disabled={!!occupe} onClick={() => setAutreTaux(null)}>Annuler</button></form>)}
            {p.soucis.length > 1 && <p>Ensuite : {p.soucis.slice(1).map((s) => { const c = souciEnClair(s, p).court; return `${c.charAt(0).toLowerCase()}${c.slice(1)}`; }).join(", et ")}.</p>}
          </div>
        )}
        {ouverte && p.remarques.map((r) => <p key={r.code} className="avis"><Icone16 />{r.code === "ECART" ? <M>{remarqueEnClair(r)}</M> : remarqueEnClair(r)}</p>)}
        {pointees && <p className="avis"><Icone16 />{texteHeures(p.heuresHorodateur)} pointées, {texteHeures(travaillees)} payées.</p>}
        {p.statut === "VERSEE" && <ModePaiement key={`${p.modePaiement} ${p.referencePaiement}`} p={p} occupe={!!occupe} agir={agir} />}
        <BlocNet p={p} cote={<>{paye}, {jourVersement(lot.versement)}</>} />
        <div className="bloc">
          <Pli titre="Gains" montant={p.salaireBrut} depart force={!!modif}>
            <Lignes l={saisie || gains} modif={!!modif} />
            {modif && lot.vacances && <div className="pai-form"><span className="choix">{[[false, "En congé"], [true, "En plus du salaire"]].map(([v, t]) => <button key={t} type="button" aria-pressed={modif.enPlus === v} onClick={() => setModif({ ...modif, enPlus: v })}>{t}</button>)}</span></div>}
          </Pli>
          {!modif && (
            <>
              <Pli titre="Retenues" montant={retenues(p)} depart><Lignes l={siennes} /></Pli>
              <Pli titre="Ta part d'employeur" montant={part}><Lignes l={lignesEmployeur(p).map(([nom, m]) => [nom, "", m])} total={["Coût total de cette paie", p.salaireBrut + part]} /></Pli>
              <Pli titre={lot.vacances ? "Vacances qui restent" : "Vacances accumulées"} montant={vacances[0]}><Lignes l={vacances[1]} /></Pli>
            </>
          )}
        </div>
      </Cadre>
      {boite === "retirer" && <BoiteConfirmer titre={`Retirer ${prenom} de cette paie ?`} texte="Les autres paies ne changent pas. Tu peux l'ajouter de nouveau tant que la paie n'est pas traitée." bouton="Retirer" danger occupe={!!occupe} onFermer={() => setBoite(null)} onOui={() => agir("retirer", () => envoyer(adresse, "DELETE"), `${prenom} n'est plus dans cette paie.`)} />}
      {boite === "corriger" && <BoiteConfirmer titre={`Corriger la paie ${deQui(prenom)} ?`} texte="Cette paie est annulée et son écriture comptable est renversée. Tu la refais tout de suite après, pour les mêmes dates, avec les bons chiffres." bouton="Annuler et refaire" occupe={!!occupe} onFermer={() => setBoite(null)} onOui={async () => { if (await agir("corriger", () => envoyer(`/api/paie/${p.id}/corriger`, "POST"), `La paie ${deQui(prenom)} est annulée : il reste à la refaire.`)) onRefaire(p); }} />}
    </>
  );
}

const Icone16 = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--avertissement)" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.1" /></svg>;

// Virement ou chèque, et son numéro : à noter, puis en une ligne qui se change
function ModePaiement({ p, occupe, agir }) {
  const [mode, setMode] = useState(p.modePaiement), [numero, setNumero] = useState(p.referencePaiement || ""), [ouvert, setOuvert] = useState(!p.modePaiement);
  const noter = (m, n = numero) => agir("mode", () => envoyer(`/api/paie/${p.id}`, "PATCH", { modePaiement: m, referencePaiement: n.trim() }), m === "CHEQUE" ? "Payée par chèque, c'est noté." : "Payée par virement, c'est noté.");
  if (!ouvert) return <div className="bloc pai-mode fait"><span>{p.modePaiement === "CHEQUE" ? "Payée par chèque" : "Payée par virement"}{p.referencePaiement && `, no ${p.referencePaiement}`}</span><button type="button" onClick={() => setOuvert(true)}>{p.modePaiement === "CHEQUE" && !p.referencePaiement ? "Noter le numéro" : "Changer"}</button></div>;
  return (
    <div className="bloc pai-mode">
      <b>Comment est-ce payé ?</b>
      <button type="button" disabled={occupe} aria-pressed={mode === "VIREMENT"} onClick={() => (mode === "VIREMENT" || !p.modePaiement ? noter("VIREMENT") : setMode("VIREMENT"))}>Virement</button>
      <button type="button" disabled={occupe} aria-pressed={mode === "CHEQUE"} onClick={() => setMode("CHEQUE")}>Chèque</button>
      {mode && (
        <form onSubmit={(ev) => { ev.preventDefault(); noter(mode); }}>
          <input value={numero} maxLength={100} autoFocus onChange={(ev) => setNumero(ev.target.value)} placeholder={mode === "CHEQUE" ? "Numéro du chèque" : "Numéro (facultatif)"} aria-label={mode === "CHEQUE" ? "Numéro du chèque" : "Numéro du virement"} />
          <button type="submit" disabled={occupe}>{occupe ? "…" : "Noter"}</button>
        </form>
      )}
    </div>
  );
}
