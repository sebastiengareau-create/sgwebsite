"use client";

// Aperçu d'une facture de fournisseur à côté du tableau (par-dessus la page au
// téléphone et à la tablette) : où elle en est de son échéance, la photo ou le
// PDF de la facture, ses postes et ses taxes (lib/tableauDepenses.js), et ce
// qu'on en fait — la payer, avec d'autres du même fournisseur au besoin, la
// corriger ou la supprimer. Styles : .facture-apercu, .bon-apercu et
// .dep-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { ORIGINES_DEPENSE, delaiPaiement, etatDepense, quandDue, texteDelai, totalDepenses } from "@/lib/comptesAPayerVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { NOMS_COURTS_MODE } from "@/lib/modesPaiement";
import { formaterQte } from "@/lib/quantites";
import { imageTravail } from "@/lib/visuelBon";
import { useDetailApercu, usePanneauApercu } from "../../../components/usePanneauApercu";
import { Icone } from "../../../components/StyleSection";
import FichiersDepense from "./FichiersDepense";
import FormulairePaiementDepense from "./FormulairePaiementDepense";
import { FormulaireEditionDepense } from "./FormulairesDepense";

export function StatutDepense({ depense, maintenant, texte }) {
  const e = etatDepense(depense, maintenant);
  return <span className={`facture-statut ${e.classe}`}><Icone nom={e.icone} taille={13} />{texte || e.texte}</span>;
}

// Taxes payées et ce qu'on en récupère : « TPS à récupérer » ; celles qui ne
// se récupèrent pas (Immobilier, Copropriété) sont déjà dans les lignes
function TaxesDepense({ depense: d }) {
  const nonRecuperables = d.tpsNonRecuperable + d.tvqNonRecuperable;
  return (
    <>
      {d.tpsPayee > 0.005 && <div><span>TPS à récupérer</span><span>{argent(d.tpsPayee)}</span></div>}
      {d.tvqPayee > 0.005 && <div><span>TVQ à récupérer</span><span>{argent(d.tvqPayee)}</span></div>}
      {nonRecuperables > 0.005 && <div className="comprises"><span>TPS et TVQ non récupérables, comprises dans le coût</span><span>{argent(nonRecuperables)}</span></div>}
    </>
  );
}

// depense : la carte choisie ; autres : les autres factures impayées du même
// fournisseur ; initial : l'aperçu déjà chargé avec la page ; ouvert : montré
// par-dessus la page, sur un petit écran ; version : augmente après une action ;
// formulaires : { fournisseurs, categories, tpsTaux, tvqTaux } ;
// onChange(texte) : une action a changé la facture ; onSupprimee : elle
// n'existe plus ; onVoir : une autre facture à montrer
export default function ApercuDepense({ depense, autres, initial, ouvert, version, maintenant, comptesTresorerie, formulaires, message, onChange, onSupprimee, onVoir, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail: d, erreur, reessayer } = useDetailApercu(depense.id, `/api/depenses/${depense.id}`, initial, version);
  const vue = d || depense;
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu${ouvert ? " ouvert" : ""}`} aria-label={`Facture de ${vue.fournisseur.nom}`} style={{ "--c": etatDepense(vue, maintenant).couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{vue.fournisseur.nom}</h2><span>Facture du {dateFacture(vue.dateFacture, maintenant)}</span></div>
          <StatutDepense depense={vue} maintenant={maintenant} />
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer la facture">✕</button>
        </header>
        {d ? <Contenu key={d.id} d={d} autres={autres} maintenant={maintenant} comptesTresorerie={comptesTresorerie} formulaires={formulaires} message={message} onChange={onChange} onSupprimee={onSupprimee} onVoir={onVoir} /> : (
          <div className="corps">
            <p className="attente" role="status">
              {erreur ? <>La facture n&apos;a pas pu être chargée. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement de la facture…"}
            </p>
          </div>
        )}
      </aside>
    </>
  );
}

// Le même, à côté de la fiche d'une facture (/comptes-a-payer/<id>), qui montre
// déjà la photo reçue et le fournisseur
export function CoteDepense({ depense: d, maintenant, ...reste }) {
  return (
    <aside className="facture-apercu bon-apercu dep-apercu nbon-apercu" aria-label="La facture" style={{ "--c": etatDepense(d, maintenant).couleur }}>
      <header><div><h2>{d.fournisseur.nom}</h2><span>Facture du {dateFacture(d.dateFacture, maintenant)}</span></div><StatutDepense depense={d} maintenant={maintenant} /></header>
      <Contenu key={`${d.statut} ${d.montant}`} d={d} maintenant={maintenant} {...reste} surFiche />
    </aside>
  );
}

function Contenu({ d, autres, maintenant, comptesTresorerie, formulaires, message, onChange, onSupprimee, onVoir, surFiche }) {
  const [panneau, setPanneau] = useState(null); // "payer" ou "corriger"
  const [avec, setAvec] = useState([]); // autres factures à payer en même temps
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState(null);
  const payee = d.statut !== "IMPAYEE";
  const origine = ORIGINES_DEPENSE[d.origine];
  const f = d.fournisseur;
  const cochees = payee ? [] : autres.filter((x) => avec.includes(x.id));
  const aPayer = [d, ...cochees];
  const sousTotal = d.montant - d.tpsPayee - d.tvqPayee;
  const taxes = d.tpsPayee + d.tvqPayee + d.tpsNonRecuperable + d.tvqNonRecuperable;

  async function supprimer() {
    const pages = d.fichiers.length ? ` ${d.fichiers.length > 1 ? "Les photos de la facture partent" : "La photo de la facture part"} avec.` : "";
    if (!window.confirm(`Supprimer cette facture de ${f.nom}, ${argent(d.montant)} ? Ses écritures comptables sont retirées aussi.${pages}`)) return;
    setEnCours(true);
    const res = await fetch(`/api/depenses/${d.id}`, { method: "DELETE" }).catch(() => null);
    setEnCours(false);
    if (res?.ok) return onSupprimee();
    setRefus((await res?.json().catch(() => null))?.erreur || "Pas de réponse du serveur. Réessaie.");
  }

  if (panneau === "corriger") {
    return (
      <div className="corps corriger">
        <FormulaireEditionDepense
          depense={d} {...formulaires} fournisseurs={formulaires.fournisseurs.some((x) => x.id === f.id) ? formulaires.fournisseurs : [f, ...formulaires.fournisseurs]}
          onTermine={() => { setPanneau(null); onChange("Facture corrigée, les écritures comptables aussi."); }} onAnnuler={() => setPanneau(null)}
        />
      </div>
    );
  }

  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} />{message.texte}</p>}
        <div className="vehicule">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="cliche"><img src={imageTravail(d.vignette)} alt="" /></span>
          <div>
            <b>{d.description}</b>
            <span>{d.postes}</span>
            {f.telephone && <a href={`tel:${f.telephone.replace(/[^\d+]/g, "")}`}>{f.telephone}</a>}
            {f.courriel && <a href={`mailto:${f.courriel}`}>{f.courriel}</a>}
          </div>
        </div>
        <Delai d={d} maintenant={maintenant} />
        {!surFiche && <FichiersDepense depenseId={d.id} fichiers={d.fichiers} onChange={() => onChange(null)} />}
        {d.lignes.length > 0 && <Lignes lignes={d.lignes} />}
        <div className="totaux">
          {taxes > 0.005 && <div><span>Sous-total</span><span>{argent(sousTotal)}</span></div>}
          <TaxesDepense depense={d} />
          <div className={`solde${payee ? " payee" : ""}`}><span>{payee ? "Payée" : "À payer"}</span><span>{argent(d.montant)}</span></div>
        </div>
        {payee && (
          <p className="derniere"><Icone nom="banque" taille={14} /><span>{[d.modePaiement && (NOMS_COURTS_MODE[d.modePaiement] || d.modePaiement), d.referenceVersement && `réf. ${d.referenceVersement}`, d.compteTresorerie?.nom].filter(Boolean).join(" · ") || "Mode de paiement non inscrit"}</span></p>
        )}
        {autres.length > 0 && (
          <div className="ensemble">
            <h3><span>Aussi dû à ce fournisseur</span>
              {!payee && <button type="button" onClick={() => setAvec(cochees.length === autres.length ? [] : autres.map((x) => x.id))}>{cochees.length === autres.length ? "Rien cocher" : "Tout cocher"}</button>}
            </h3>
            {autres.map((x) => {
              const due = quandDue(x, maintenant);
              const texte = <span>{x.description}<small className={due.alerte || undefined}>{x.dateEcheance ? `due ${due.texte}` : due.texte}</small></span>;
              return payee ? <button key={x.id} type="button" onClick={() => onVoir(x)}>{texte}<b>{argent(x.montant)}</b></button> : (
                <label key={x.id}>
                  <input type="checkbox" checked={avec.includes(x.id)} onChange={() => setAvec(avec.includes(x.id) ? avec.filter((id) => id !== x.id) : [...avec, x.id])} />
                  {texte}<b>{argent(x.montant)}</b>
                </label>
              );
            })}
          </div>
        )}
        {d.commandeFournisseur && <p className="derniere"><Icone nom="boite" taille={14} /><span>Reçue avec la <Link href={`/secretaire/inventaire/commandes/${d.commandeFournisseur.id}`}>commande {d.commandeFournisseur.numero}</Link></span></p>}
        {origine && <p className="derniere"><Icone nom="echange" taille={14} /><span>Vient de {origine.de} : elle se corrige là, seul son paiement se fait ici.</span></p>}
      </div>
      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {panneau === "payer" && !payee ? (
          <FormulairePaiementDepense depenses={aPayer} comptesTresorerie={comptesTresorerie} onAnnuler={() => setPanneau(null)} onTermine={(texte) => { setPanneau(null); setAvec([]); onChange(texte); }} />
        ) : (
          <>
            {!payee && (
              <button type="button" className="principal" onClick={() => { setRefus(null); setPanneau("payer"); }}>
                <Icone nom="banque" taille={18} />{aPayer.length > 1 ? `Payer les ${pluriel(aPayer.length, "facture")} · ${argent(totalDepenses(aPayer))}` : `Payer ${argent(d.montant)}`}
              </button>
            )}
            <div className={`autres${origine ? " seule" : ""}`}>
              {!origine && <button type="button" onClick={() => setPanneau("corriger")}><Icone nom="crayon" taille={16} />Corriger</button>}
              <Link href={`/gerant/fournisseurs/${f.id}`}><Icone nom="immeuble" taille={16} />Fiche du fournisseur</Link>
            </div>
            {!origine && <button type="button" className="revenir rouge" onClick={supprimer} disabled={enCours}>{enCours ? "Un instant…" : "Supprimer"}</button>}
          </>
        )}
      </div>
    </>
  );
}

// De la date de la facture à son échéance ; en retard, le trait noir marque où
// tombait l'échéance
function Delai({ d, maintenant }) {
  const delai = delaiPaiement(d, maintenant);
  return (
    <div className="cours">
      {delai && <i aria-hidden="true"><u style={{ width: `${delai.part}%` }} />{delai.limite !== null && <b style={{ left: `${delai.limite}%` }} />}</i>}
      <span><span>Facturée le {dateFacture(d.dateFacture, maintenant)}</span><strong>{texteDelai(d, maintenant)}</strong></span>
    </div>
  );
}

// Les lignes regroupées par poste : le poste et son total, puis les pièces
// reçues et les notes
function Lignes({ lignes }) {
  const parPoste = new Map();
  for (const l of lignes) parPoste.set(l.categorieDepense.nom, [...(parPoste.get(l.categorieDepense.nom) || []), l]);
  return (
    <div className="lignes">
      <div className="tete"><span>Poste</span><span>{lignes.some((l) => l.piece && l.qteRecue) ? "Qté" : ""}</span><span>Montant</span></div>
      {[...parPoste].map(([poste, siennes]) => [
        <div key={poste} className="titre"><span>{poste}</span><span /><span>{argent(totalDepenses(siennes))}</span></div>,
        ...siennes.filter((l) => l.piece || l.description).map((l) => (
          <div key={l.id}>
            <span>{l.piece ? <Link href={`/secretaire/inventaire/${l.piece.id}`}>{l.piece.nom}</Link> : l.description}</span>
            <span>{l.piece && l.qteRecue ? `× ${formaterQte(l.qteRecue)}` : ""}</span>
            <span>{siennes.length > 1 || l.piece ? argent(l.montant) : ""}</span>
          </div>
        )),
      ])}
    </div>
  );
}
