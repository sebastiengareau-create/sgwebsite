"use client";

// La fiche d'une facture : elle-même en tête, ses chiffres ; à droite, ses lignes
// et la suite logique (l'envoyer, la rappeler, la prélever) ; à gauche, les
// paiements reçus, l'envoi au client et ses renseignements. Textes :
// lib/abonnementsVisuel.js.

import { useEffect, useRef, useState } from "react";
import CarteBarres from "../../../components/CarteBarres";
import ChampArgent from "../../../components/ChampArgent";
import DeclarationsInterac from "../../../components/DeclarationsInterac";
import { ETATS_FACTURE, MODES_PAIEMENT, argent, etatFacture, jourISO, joursRetard, libellePaiementEnLigne, libellePeriode, soldeFacture, trouver } from "@/lib/abonnementsCalculs";
import { C, courte, papierFacture, phraseFacture } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { BadgeFacture, Composer, Lignes } from "../../ApercuAbo";
import { Cote, FicheAbo } from "../../PageAbo";
import { Case, Champ, Details, Icone, Link, Section, copier, dateCourte, dateHeure, envoyer, useAgir } from "../../ui";

const taux = (n) => String(n).replace(".", ",");

export default function FactureClient({ facture: f, autres, comptes, derniere, a, aujourdhui, courriel, lienCarte, modes = {}, interac, prelevement, texto }) {
  const enLigne = libellePaiementEnLigne(modes);
  const { agir, occupe, message, setMessage } = useAgir();
  const solde = soldeFacture(f), retard = joursRetard(f, aujourdhui), ouverte = f.statut === "IMPAYEE", annulee = f.statut === "ANNULEE", api = `/api/abonnements/factures/${f.id}`;
  const [p, setP] = useState({ date: aujourdhui, montant: "", mode: "VIREMENT", reference: "", note: "", compteTresorerieId: "" });
  const [annuler, setAnnuler] = useState(null); // { motif, reculer }
  const haut = useRef(null), paiements = useRef(null);
  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const faire = async (...x) => { const d = await agir(...x); montrer(); return d; };
  const encaisser = () => { paiements.current?.scrollIntoView({ behavior: "smooth", block: "center" }); paiements.current?.querySelector(".champ")?.focus({ preventScroll: true }); };
  // « Paiement » de l'aperçu d'une liste mène droit au formulaire
  useEffect(() => { if (window.location.hash === "#paiements" && ouverte) setTimeout(encaisser, 250); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const partir = (rappel) => faire(rappel ? "rappel" : "envoi", () => envoyer(`${api}/envoyer`, "POST", { rappel }), (d) => `${rappel ? "Rappel envoyé" : "Facture envoyée"} à ${d.a}.`);
  const texter = (rappel) => faire("texto", () => envoyer(`${api}/texto`, "POST", { rappel }), (d) => `${rappel ? "Rappel texté" : "Facture textée"} au ${d.a}.`);
  async function payer(e) {
    e.preventDefault();
    if (await faire("paiement", () => envoyer(`${api}/paiements`, "POST", p), "Paiement inscrit.")) setP({ ...p, montant: "", reference: "", note: "" });
  }
  const retirer = (x) => window.confirm(`Retirer ce paiement de ${argent(x.montant)} ? La facture redeviendra à recevoir.`) && faire(`retrait-${x.id}`, () => envoyer(`/api/abonnements/paiements/${x.id}`, "DELETE"), "Paiement retiré.");
  const prelever = () => window.confirm(`Prélever ${argent(solde)} maintenant dans le compte de banque de ${f.client.nom} (prélèvement automatique de l'abonnement) ?`)
    && faire("prelever", () => envoyer(`${api}/prelever`), (d) => `Prélèvement de ${argent(d.montant)} lancé : la banque le confirme dans quelques jours ouvrables, puis le paiement s'inscrit tout seul.`);
  const confirmerAnnulation = async () => { if (await faire("annuler", () => envoyer(api, "PATCH", { action: "annuler", ...annuler }), "Facture annulée.")) setAnnuler(null); };
  async function copierLien() {
    if (await copier(lienCarte)) { setMessage({ texte: `Lien de paiement ${enLigne} copié : colle-le dans un courriel ou un texto au client.` }); montrer(); }
  }

  const peutEnvoyer = courriel && a && !annulee, rappeler = ouverte && retard > 0 && !!f.envoyeeLe, etat = trouver(ETATS_FACTURE, etatFacture(f, aujourdhui));
  const pdf = <a href={`${api}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={16} />PDF</a>;
  const telephone = f.abonnement?.contactTelephone || f.client.telephone, taxes = f.tpsMontant || f.tvqMontant;

  return (
    <FicheAbo haut={haut} message={message} retour={["/abonnements/factures", "Factures"]}
      bandeau={{ decor: "factures", titre: `Facture ${f.numero}`, phrase: phraseFacture(f, aujourdhui), papiers: [papierFacture(f, aujourdhui), ...autres.map((x) => papierFacture(x, aujourdhui))], ecrans: { ecran: <><span>{ouverte ? "À recevoir" : annulee ? "Annulée" : "Reçu"}</span><b>{argent(ouverte ? solde : f.total).replace(/,00/, "")}</b><span>{f.numero}</span></> } }}
      boutons={ouverte ? <button type="button" className="bouton-bandeau" onClick={encaisser}><Icone nom="crochet" taille={17} />Inscrire un paiement</button> : <a className="bouton-bandeau" href={`${api}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={17} />Ouvrir le PDF</a>}
      cartes={<>
        <CarteBarres icone="document" teinte={etat.couleur} titre={ouverte ? "À recevoir" : annulee ? "Annulée" : "Payée"} valeur={argent(ouverte ? solde : f.total)} note={`sur ${argent(f.total)}`} barres={[{ cle: "total", total: f.total, couleur: C.BLEU, titre: `Total : ${argent(f.total)}` }, { cle: "solde", total: solde, couleur: etat.couleur, titre: `Solde : ${argent(solde)}` }]} />
        <CarteBarres icone="crochet" teinte={C.VERT} titre="Reçu" valeur={argent(f.montantPaye)} note={f.paiements.length ? pluriel(f.paiements.length, "paiement") : "aucun paiement"} barres={f.paiements.map((x) => ({ cle: x.id, total: x.montant, couleur: C.VERT, titre: `${courte(x.date)} : ${argent(x.montant)}` }))} />
        <CarteBarres icone="calendrier" teinte={retard > 0 ? C.ROUGE : C.VIOLET} titre={retard > 0 ? "En retard" : "Échéance"} valeur={retard > 0 ? pluriel(retard, "jour") : courte(f.dateEcheance)} note={retard > 0 ? `échue le ${courte(f.dateEcheance)}` : `émise le ${courte(f.dateEmission)}`} barres={[]} />
        <CarteBarres icone="courriel" teinte={f.envoyeeLe ? C.BLEU : C.AMBRE} titre="Envoyée" valeur={f.envoyeeLe ? courte(f.envoyeeLe) : "Pas encore"} note={f.rappelEnvoyeLe ? `rappel le ${courte(f.rappelEnvoyeLe)}` : f.envoyeeA || a || "aucun courriel"} barres={[]} />
      </>}
      cote={(
        <Cote titre={f.client.nom} sous={f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "Facture ponctuelle"} couleur={etat.couleur} badge={<BadgeFacture f={f} aujourdhui={aujourdhui} />}>
          <div className="corps">
            <section>
              <Lignes lignes={f.lignes} montant={(l) => l.montant} total={taxes ? f.sousTotal : f.total} libelle={taxes ? "Sous-total" : "Total"} />
              {taxes ? <dl className="veh-compte"><div><dt>TPS ({taux(f.tpsTaux)} %)</dt><dd>{argent(f.tpsMontant)}</dd></div><div><dt>TVQ ({taux(f.tvqTaux)} %)</dt><dd>{argent(f.tvqMontant)}</dd></div><div className="total"><dt>Total</dt><dd>{argent(f.total)}</dd></div></dl> : null}
              {f.montantPaye > 0 && <dl className="veh-compte"><div><dt>Payé</dt><dd>{argent(f.montantPaye)}</dd></div><div className="total"><dt>Solde</dt><dd>{argent(solde)}</dd></div></dl>}
              {!taxes && <p>Aucune taxe facturée (petit fournisseur).</p>}
            </section>
            {f.note && <section><h3>Note imprimée</h3><p>{f.note}</p></section>}
          </div>
          <div className="pied">
            {peutEnvoyer && ouverte ? <button type="button" className="principal" disabled={!!occupe} onClick={() => partir(rappeler)}><Icone nom="courriel" taille={18} />{occupe === "envoi" || occupe === "rappel" ? "Envoi…" : rappeler ? (f.rappelEnvoyeLe ? "Envoyer un autre rappel" : "Envoyer un rappel") : f.envoyeeLe ? "Renvoyer la facture" : "Envoyer la facture"}</button>
              : <a className="principal" href={`${api}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={18} />Ouvrir le PDF</a>}
            {peutEnvoyer && ouverte && <p className="ntf-mot-pied">À {a}</p>}
            <div className="autres">
              {peutEnvoyer && ouverte && pdf}
              {texto?.telephone && ouverte && <button type="button" disabled={!!occupe} onClick={() => texter(retard > 0 && !!f.envoyeeLe)} title={`Au ${texto.telephone}`}><Icone nom="bulle" taille={16} />Texter</button>}
              {telephone && <a href={Composer(telephone)}><Icone nom="telephone" taille={16} />Appeler</a>}
              {peutEnvoyer && !ouverte && <button type="button" disabled={!!occupe} onClick={() => partir(false)}><Icone nom="courriel" taille={16} />Renvoyer</button>}
            </div>
          </div>
        </Cote>
      )}
      compte={!annulee && !f.paiements.length && !annuler && <><p>Une erreur ? Annulée, la facture garde son numéro mais sort des comptes à recevoir et de la comptabilité.</p><button type="button" className="bon-bouton danger" onClick={() => setAnnuler({ motif: "", reculer: derniere })}><Icone nom="bloque" taille={16} />Annuler la facture</button></>}>
      {(interac?.attente?.length > 0 || interac?.traitees?.length > 0) && <DeclarationsInterac donnees={interac} actif lienReglages="/abonnements/reglages#interac" />}
      {prelevement && <EtatPrelevement etat={prelevement} ouverte={ouverte} onPrelever={prelever} enCours={occupe === "prelever"} />}
      <div className="paires">
        <div ref={paiements}>
          <Section id="paiements" icone="monnaie" titre="Paiements reçus">
            {f.paiements.length ? (
              <ul className="abo-paiements">
                {f.paiements.map((x) => (
                  <li key={x.id}>
                    <span><b>{argent(x.montant)}</b><small>{[trouver(MODES_PAIEMENT, x.mode)?.label || x.mode, `le ${courte(x.date)}`, x.reference && `réf. ${x.reference}`, x.note].filter(Boolean).join(", ")}</small></span>
                    <a className="bon-bouton" href={`/api/abonnements/paiements/${x.id}/recu`} target="_blank" rel="noreferrer"><Icone nom="document" taille={15} />Reçu</a>
                    <button type="button" className="bon-bouton danger" onClick={() => retirer(x)} disabled={!!occupe} aria-label={`Retirer le paiement de ${argent(x.montant)}`} title="Retirer"><Icone nom="poubelle" taille={15} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="doux">{annulee ? "Aucun paiement." : "Aucun paiement encore."}</p>}
            {ouverte && (
              <form className="abo-encadre" onSubmit={payer}>
                <h3>Inscrire un paiement</h3>
                <div className="abo-champs">
                  <Champ label={`Montant (vide : ${argent(solde)})`}><ChampArgent className="champ" value={p.montant} onChange={(e) => setP({ ...p, montant: e.target.value })} placeholder={argent(solde)} /></Champ>
                  <Champ label="Mode"><select className="champ" value={p.mode} onChange={(e) => setP({ ...p, mode: e.target.value })}>{MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}</select></Champ>
                  <Champ label="Date"><input className="champ" type="date" value={p.date} max={aujourdhui} onChange={(e) => setP({ ...p, date: e.target.value })} /></Champ>
                  <Champ label="Référence"><input className="champ" value={p.reference} onChange={(e) => setP({ ...p, reference: e.target.value })} placeholder="No de virement…" /></Champ>
                  {comptes.length > 0 && <Champ label="Déposé dans"><select className="champ" value={p.compteTresorerieId} onChange={(e) => setP({ ...p, compteTresorerieId: e.target.value })}><option value="">Le compte par défaut</option>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></Champ>}
                  <Champ label="Note" large><input className="champ" value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="Facultatif" /></Champ>
                </div>
                <div className="bon-boutons"><button type="submit" className="bon-bouton plein grand" disabled={!!occupe}><Icone nom="crochet" taille={16} />{occupe === "paiement" ? "Un instant…" : "Inscrire le paiement"}</button></div>
              </form>
            )}
          </Section>
        </div>
        <div>
          <Section icone="courriel" titre="L'envoi au client">
            <Details paires={[
              ["Courriel", f.envoyeeLe ? <>{dateHeure(f.envoyeeLe)}<small>à {f.envoyeeA}</small></> : "Pas encore envoyée"],
              ["Rappel de retard", f.rappelEnvoyeLe && dateHeure(f.rappelEnvoyeLe)],
              ...(texto?.envoyes || []).map((t) => [t.type === "RAPPEL_ABO" ? "Rappel texté" : "Texto", <span key={t.id || t.creeLe}>{dateHeure(t.creeLe)}{t.statut === "ECHEC" ? <small>échec{t.erreur ? ` : ${t.erreur}` : ""}</small> : t.statut === "LIVRE" ? <small>livré</small> : null}</span>]),
              ["Payable en ligne", lienCarte && enLigne.replace(/^par /, "")],
            ]} />
            {lienCarte && <p className="doux">Le lien est dans le courriel et le PDF.{modes.carte && " Un paiement par carte s'inscrit tout seul, avec son reçu."}{modes.interac && " Un virement Interac déclaré par le client se confirme ici, une fois l'argent déposé."}</p>}
            {ouverte && (
              <>
                <div className="bon-boutons">
                  {lienCarte && <button type="button" className="bon-bouton" onClick={copierLien}><Icone nom="carte" taille={15} />Copier le lien de paiement</button>}
                  {peutEnvoyer && rappeler && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => partir(false)}><Icone nom="courriel" taille={15} />Renvoyer la facture</button>}
                  {peutEnvoyer && retard > 0 && !f.envoyeeLe && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => partir(true)}><Icone nom="horloge" taille={15} />Envoyer un rappel</button>}
                  {texto?.telephone && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => texter(false)}><Icone nom="bulle" taille={15} />Texter au {texto.telephone}</button>}
                  {texto?.telephone && retard > 0 && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => texter(true)}><Icone nom="bulle" taille={15} />Texter un rappel</button>}
                </div>
                {!courriel && <p className="doux">L&apos;envoi de courriel n&apos;est pas configuré : ouvre le PDF pour l&apos;envoyer toi-même.</p>}
                {courriel && !a && <p className="doux">Aucun courriel : ajoute-le à la <Link href={`/abonnements/clients/${f.client.id}`}>fiche du client</Link> pour lui envoyer la facture.</p>}
                {texto && !texto.telephone && <p className="doux">Aucun cellulaire à l&apos;abonnement ni au client pour lui texter la facture.</p>}
              </>
            )}
          </Section>
          <Section icone="liste" titre="Renseignements">
            <Details paires={[
              ["Client", <Link key="c" href={`/abonnements/clients/${f.client.id}`}>{f.client.nom}</Link>],
              ["Abonnement", f.abonnement && <Link key="a" href={`/abonnements/${f.abonnement.id}`}>{f.abonnement.titre}</Link>],
              ["Date de la facture", dateCourte(jourISO(f.dateEmission))], ["Échéance", dateCourte(jourISO(f.dateEcheance))],
              ["Annulée", f.annuleeLe && <>{dateHeure(f.annuleeLe)}{f.motifAnnulation && <small>{f.motifAnnulation}</small>}</>], ["Créée par", f.creePar],
            ]} />
          </Section>
        </div>
      </div>
      {annuler && (
        <Section icone="bloque" titre="Annuler la facture">
          <Champ label="Pourquoi (facultatif)"><input className="champ" autoFocus value={annuler.motif} onChange={(e) => setAnnuler({ ...annuler, motif: e.target.value })} placeholder="Erreur de montant, entente modifiée…" /></Champ>
          {derniere && <Case coche={annuler.reculer} onChange={(reculer) => setAnnuler({ ...annuler, reculer })} aide={`La prochaine facture de l'abonnement repartira du ${dateCourte(jourISO(f.periodeDebut))}.`}>Refacturer cette période</Case>}
          <div className="bon-boutons"><button type="button" className="bon-bouton arret grand" onClick={confirmerAnnulation} disabled={!!occupe}>{occupe === "annuler" ? "Un instant…" : "Confirmer l'annulation"}</button><button type="button" className="bon-bouton grand" onClick={() => setAnnuler(null)}>Garder la facture</button></div>
        </Section>
      )}
    </FicheAbo>
  );
}

// Le prélèvement automatique de la facture (lib/prelevements.js) : prévu à
// l'échéance, en cours, reçu, refusé, ou échue avant l'adhésion — à lancer
// soi-même dans les deux derniers cas
function EtatPrelevement({ etat, ouverte, onPrelever, enCours }) {
  const compte = etat.banque ? ` (${etat.banque})` : "", montant = argent(etat.debit?.montant || 0);
  const [couleur, texte] = {
    PREVU: [C.BLEU, `Sera prélevée automatiquement le ${dateCourte(etat.date)}${compte}.`],
    EN_COURS: [C.BLEU, `Prélèvement de ${montant} en cours depuis le ${dateCourte(etat.date)}${compte} : le paiement s'inscrira tout seul quand la banque l'aura confirmé (quelques jours ouvrables).`],
    REUSSI: [C.VERT, `Prélevée le ${dateCourte(etat.date)}${compte} : ${montant} reçus.`],
    ECHOUE: [C.ROUGE, `Prélèvement du ${dateCourte(etat.date)} refusé par la banque${etat.debit?.erreur ? ` : ${etat.debit.erreur}` : ""}.`],
    HORS: [C.GRIS, "Échue avant l'adhésion au prélèvement automatique : elle ne se prélève pas toute seule."],
  }[etat.code] || [];
  if (!texte) return null;
  return (
    <div className="abo-avis" style={{ "--c": couleur }}>
      <Icone nom="banque" taille={18} /><span>{texte}</span>
      {ouverte && (etat.code === "ECHOUE" || etat.code === "HORS") && <button type="button" className="bon-bouton plein" onClick={onPrelever} disabled={enCours}>{enCours ? "Un instant…" : "Prélever maintenant"}</button>}
    </div>
  );
}
