"use client";

// Ce qu'il y a à faire, dans l'aperçu de la Comptabilité : une remise aux
// gouvernements (et noter son paiement), des factures de fournisseurs échues,
// des clients en retard, un compte à concilier, un mois à fermer. La banque à
// classer : ApercuBanque.js. Styles : .cpt, .pai-apercu, globals.css.

import { useState } from "react";
import { decalerCleMois, FREQUENCES, finDeMois, jourAccepte, jourEcrit, nomMois, rond, titreMois } from "@/lib/comptaVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { envoyer } from "../employes/SortieOubliee";
import { Icone } from "../../components/StyleSection";
import { Cadre, Lignes, M, Pli } from "../paie/MorceauxPaie";
import { Etapes, Gros, Liste, Montant, gesteFermer, useEtapes } from "./MorceauxCompta";

const C = "/gerant/comptabilite", somme = (l) => l.reduce((t, x) => t + x.montant, 0);
const signe = (v) => <Montant v={v} />;

// Une remise (remisesDues, lib/comptaVisuel.js). comptes : d'où l'argent part ;
// frequence : MENSUELLE, TRIMESTRIELLE ou ANNUELLE ; onFrequence : ouvre la boîte
const TITRES = { retenues: "Retenues sur la paie", taxes: "TPS et TVQ", normes: "Normes du travail", reer: "REER des employés", autres: "Assurance et autres retenues" };
export function ApercuRemise({ r, delai, aujourdhui, comptes, frequence, acces, ouvert, onFermer, avis, onFait, onFrequence }) {
  const p = r.periode, plusieurs = r.groupes.length > 1;
  const [qui, setQui] = useState("tous"), [date, setDate] = useState(aujourdhui), [compte, setCompte] = useState(comptes[0]?.numero || "1000"), [reference, setReference] = useState(""), [occupe, setOccupe] = useState(false), [refus, setRefus] = useState("");
  const choisis = qui === "tous" ? r.groupes : r.groupes.filter((g) => g.nom === qui), total = choisis.reduce((t, g) => t + g.total, 0), accepte = r.echeance && delai.jours >= 0 ? jourAccepte(r.echeance) : null;
  async function noter() {
    setOccupe(true); setRefus("");
    const notes = [];
    try {
      // Un paiement par organisme, comme à la page Remises
      for (const g of choisis) {
        await envoyer("/api/comptabilite/remise-gouvernementale", "POST", { paiements: g.lignes.filter((l) => l.montant > 0).map((l) => ({ compteNumero: l.numero, montant: l.montant })), description: `Remise ${g.nom}`, reference, date, compteBanque: compte });
        notes.push(g.titre);
      }
      onFait(`Paiement noté dans tes livres : ${notes.join(" et ")}.`);
    } catch (err) {
      if (notes.length) onFait(`Le paiement à ${notes.join(" et ")} est noté, mais pas l'autre : ${err.message}`);
      else setRefus(err.message);
    }
    setOccupe(false);
  }
  const rapport = p && r.cle !== "normes" && `${C}/rapports/${r.cle === "taxes" ? "tps-tvq" : "das"}?debut=${p.debut}-01&fin=${finDeMois(p.fin)}`;
  const remises = `${C}/remise-gouvernementale`, quand = !p ? "pas encore remis" : p.enCours ? `dû le ${jourEcrit(r.echeance)}` : delai.jours < 0 ? `dû depuis le ${jourEcrit(r.echeance)}` : delai.jours === 0 ? "dû aujourd'hui" : `d'ici le ${jourEcrit(r.echeance)}`;
  return (
    <Cadre titre={TITRES[r.cle]} sous={!p ? "Retenu sur la paie des employés" : `${p.nom[0].toUpperCase()}${p.nom.slice(1)}${/\d{4}$/.test(p.nom) ? "" : ` ${p.fin.slice(0, 4)}`}${p.enCours ? ", jusqu'ici" : ""}`}
      statut={!p ? { classe: "attente", icone: "banque", nom: "À remettre" } : delai.jours < 0 ? { classe: "retard", icone: "alerte", nom: "En retard" } : { classe: delai.presse ? "retard" : "attente", icone: "horloge", nom: delai.jours === 0 ? "Aujourd'hui" : pluriel(delai.jours, "jour") }}
      {...{ ouvert, onFermer, avis, refus }}
      principal={r.payable ? { icone: "banque", texte: occupe ? "Un instant…" : "Noter le paiement", desactive: occupe || !date, onClick: noter } : { icone: "banque", texte: "Ouvrir les remises", page: remises }}
      autres={[rapport && { icone: "document", texte: "Rapport", page: rapport }, { icone: "livre", texte: "Passées", page: remises }, FREQUENCES[r.cle] && acces.reglages ? { icone: "reglages", texte: "Fréquence", onClick: () => onFrequence(r.cle, frequence) } : r.cle !== "taxes" && acces.paie && { icone: "calculatrice", texte: "Paie", page: "/gerant/paie" }]}>
      <Gros v={r.total} note={quand} />
      {accepte && <p className="avis"><Icone nom="calendrier" taille={16} /><span>Le {jourEcrit(r.echeance)} n&apos;est pas un jour ouvrable : le {jourEcrit(accepte)} est accepté.</span></p>}
      <div className="bloc">
        {r.detail
          ? r.detail.map((d) => (
            <Pli key={d.numero} titre={d.nom} montant={signe(d.reste)} depart>
              <Lignes l={[["Perçue des clients", "", signe(d.percue)], ["Payée aux fournisseurs", "", signe(-d.payee || 0)], Math.abs(d.remis) > 0.005 && ["Déjà remis", "", signe(-d.remis)], Math.abs(d.avant) > 0.005 && ["Des périodes d'avant", "", signe(d.avant)]]} />
            </Pli>
          ))
          : r.groupes.map((g) => <Pli key={g.nom} titre={g.titre} montant={g.total} depart><Lignes l={g.lignes.map((l) => [l.nom, "", l.montant])} /></Pli>)}
      </div>
      {r.payable ? (
        <div className="bloc pai-form">
          <p><b>C&apos;est payé ?</b> Note-le ici pour que tes livres suivent. Aucun argent n&apos;est envoyé : le paiement se fait à ta banque ou sur le site du gouvernement.</p>
          {plusieurs && <fieldset><legend>Payé à</legend><div className="choix trois">{[...r.groupes.map((g) => [g.nom, g.titre]), ["tous", "Les deux"]].map(([cle, nom]) => <button key={cle} type="button" aria-pressed={qui === cle} onClick={() => setQui(cle)}>{nom}</button>)}</div></fieldset>}
          <div className="deux">
            <label>Payé le<input type="date" value={date} max={aujourdhui} onChange={(e) => setDate(e.target.value)} /></label>
            <label>Du compte<select value={compte} onChange={(e) => setCompte(e.target.value)}>{comptes.map((c) => <option key={c.numero} value={c.numero}>{c.nom}</option>)}</select></label>
          </div>
          <label>Numéro de confirmation<input value={reference} maxLength={100} placeholder="Facultatif" onChange={(e) => setReference(e.target.value)} /></label>
          <p className="total">Montant noté<b><Montant v={total} /></b></p>
        </div>
      ) : <p className="avis"><Icone nom="alerte" taille={16} /><span>Une des deux taxes est à ton avantage : le montant se note à la page Remises.</span></p>}
    </Cadre>
  );
}

// Les factures de fournisseurs dont la date limite est passée. total : tout ce
// qui est dû aux fournisseurs
export function ApercuEchues({ echues, total, acces, ouvert, onFermer, avis }) {
  const plus = echues[0], page = `${C}/comptes-a-payer`, avecTel = echues.find((e) => e.telephone);
  return (
    <Cadre titre={echues.length > 1 ? "Factures de fournisseurs échues" : "Facture de fournisseur échue"} sous={`${pluriel(echues.length, "facture")}, depuis le ${jourEcrit(plus.date)}`} statut={{ classe: "retard", icone: "alerte", nom: "En retard" }} {...{ ouvert, onFermer, avis }}
      principal={acces.fournisseurs && { icone: "banque", texte: echues.length > 1 ? `Payer les ${echues.length} factures` : "Payer cette facture", page: echues.length > 1 ? `${page}?tranche=retard` : `${page}?voir=${plus.id}` }}
      autres={acces.fournisseurs ? [{ icone: "liste", texte: "Toutes", page }, avecTel && { icone: "telephone", texte: "Appeler", tel: avecTel.telephone, titre: `Appeler ${avecTel.nom}` }, { icone: "graphique", texte: "Par âge", page: `${C}/rapports/comptes-fournisseurs` }] : []}>
      <Gros v={somme(echues)} note={total > somme(echues) + 0.5 ? <>sur <M>{rond(total)}</M> à payer</> : "à payer"} />
      <Liste lignes={echues.map((e) => ({ cle: e.id, titre: e.nom, montant: e.montant, sous: `Échue le ${jourEcrit(e.date)}${e.telephone ? `, ${e.telephone}` : ""}`, page: acces.fournisseurs && `${page}?voir=${e.id}` }))} />
    </Cadre>
  );
}

// Les factures de clients impayées depuis plus de 30 jours
export function ApercuClients({ clients, total, acces, ouvert, onFermer, avis }) {
  const avecTel = clients.find((c) => c.telephone);
  return (
    <Cadre titre={clients.length > 1 ? "Factures de clients impayées" : "Facture de client impayée"} sous={`${pluriel(clients.length, "facture")} de plus de 30 jours`} statut={{ classe: "attente", icone: "horloge", nom: "À relancer" }} {...{ ouvert, onFermer, avis }}
      principal={acces.operations && { icone: "document", texte: "Voir les impayées", page: "/secretaire/factures?vue=impayees" }}
      autres={[avecTel && { icone: "telephone", texte: "Appeler", tel: avecTel.telephone, titre: `Appeler ${avecTel.nom}` }, acces.clients && { icone: "graphique", texte: "Par âge", page: `${C}/rapports/comptes-clients` }]}>
      <Gros v={somme(clients)} note={total > somme(clients) + 0.5 ? <>sur <M>{rond(total)}</M> à recevoir</> : "à recevoir"} />
      <Liste lignes={clients.map((c) => ({ cle: c.numero, titre: c.nom, montant: c.montant, sous: `Facture ${c.numero}, ${pluriel(c.jours, "jour")}${c.telephone ? `, ${c.telephone}` : ""}`, page: acces.operations && `/bons/${c.bon}` }))} />
    </Cadre>
  );
}

// Un compte de banque à comparer à son relevé. solde : aux livres, aujourd'hui ;
// soldeFin : à la fin du mois passé
export function ApercuConcilier({ banque, solde, soldeFin, aujourdhui, ouvert, onFermer, avis }) {
  const passe = decalerCleMois(aujourdhui.slice(0, 7), -1), page = `${C}/rapprochement?compte=${banque.id}`, versBanque = `${C}/transactions-bancaires?compte=${banque.id}`;
  return (
    <Cadre titre={banque.nom} sous={`À concilier avec le relevé du ${jourEcrit(finDeMois(passe))}`} statut={{ classe: "attente", icone: "liste", nom: "À concilier" }} {...{ ouvert, onFermer, avis }}
      principal={{ icone: "liste", texte: `Concilier ${nomMois(passe)}`, page }} autres={[{ icone: "document", texte: "Importer", page: versBanque }, { icone: "livre", texte: "Classées", page: `${versBanque}&onglet=examinees` }]}>
      <Gros v={solde} note="aux livres, aujourd'hui" />
      <div className="bloc"><Lignes l={[["Aux livres", `au ${jourEcrit(finDeMois(passe))}`, signe(soldeFin)], ["Dernière conciliation", "", banque.derniere ? jourEcrit(banque.derniere) : "jamais"], ["Relevé importé", "", banque.releve ? `jusqu'au ${jourEcrit(banque.releve)}` : "aucun"], ["Transactions à classer", "", String(banque.aClasser)]]} /></div>
      <p className="avis"><Icone nom="liste" taille={16} /><span>Tu coches ce qui est sur le relevé : si l&apos;écart tombe à zéro, tes livres disent la même chose que ta banque.</span></p>
    </Cadre>
  );
}

// Un mois à fermer : ce qui est fait, ce qui reste. deja : les étapes déjà lues ;
// onFermerMois : demande à fermer ; onMois, onEcritures : ouvrent ses autres vues
export function ApercuFermeture({ m, deja, banques, version, ouvert, onFermer, avis, onFermerMois, onMois, onEcritures }) {
  const { liste, erreur } = useEtapes(m, deja, banques, version), faites = liste?.filter((e) => e.ok).length;
  return (
    <Cadre titre={`Fermer ${titreMois(m.cle).toLowerCase()}`} sous={!liste ? "Les étapes se vérifient" : faites === liste.length ? "Tout est prêt" : `${faites} étape${faites > 1 ? "s" : ""} sur ${liste.length} ${faites > 1 ? "sont faites" : "est faite"}`} statut={{ classe: "attente", icone: "crayon", nom: "Ouvert" }}
      {...{ ouvert, onFermer, avis }} refus={erreur} principal={gesteFermer(m, liste, onFermerMois)}
      autres={[{ icone: "graphique", texte: "Résultats", onClick: () => onMois(m.cle) }, { icone: "balance", texte: "Bilan", page: `${C}/bilan` }, { icone: "livre", texte: "Écritures", onClick: () => onEcritures(m.cle) }]}>
      <Gros v={m.benefice} note={m.benefice < 0 ? "de perte" : "de bénéfice"}>{liste && <div className="cpt-avance" role="img" aria-label={`${faites} sur ${liste.length}`}><i style={{ width: `${(faites / liste.length) * 100}%` }} /></div>}</Gros>
      {liste ? <div className="bloc"><Etapes liste={liste} /></div> : !erreur && <p className="cpt-attente">Un instant…</p>}
      <p className="avis"><Icone nom="cadenas" taille={16} /><span>Un mois fermé ne se modifie plus : ses chiffres ne bougeront pas après coup. Il peut se rouvrir au besoin.</span></p>
    </Cadre>
  );
}
