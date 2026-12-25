"use client";

// Aperçu d'une facture à côté de la liste (par-dessus la page au téléphone et
// à la tablette) : le client, le véhicule, les lignes, les taxes et le solde,
// comme sur la facture imprimée (lib/apercuFacture.js), et ce qu'on en fait —
// encaisser, envoyer, imprimer, ouvrir le bon. Styles : .facture-apercu,
// globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import { libelleVehicule } from "@/lib/vehicules";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { dateFacture, echeanceFacture, etatFacture, joursRetard, soldeFacture } from "@/lib/facturesVisuel";
import BoutonEnvoiCourriel from "../../components/BoutonEnvoiCourriel";
import FormulaireEncaissement from "../../components/FormulaireEncaissement";
import { Icone } from "../../components/StyleSection";

const STATUTS = {
  A_PAYER: ["attente", "horloge", "En attente"],
  RETARD: ["retard", "alerte", "En retard"],
  RETOUR: ["retour", "echange", "À remettre"],
  PAYEE: ["payee", "crochet", "Payée"],
  ANNULEE: ["annulee", "bloque", "Annulée"],
};
export function StatutFacture({ facture }) {
  const etat = etatFacture(facture);
  const [classe, icone, texte] = STATUTS[etat];
  return <span className={`facture-statut ${classe}`} title={etat === "RETARD" ? `En retard de ${joursRetard(facture)} j` : undefined}><Icone nom={icone} taille={13} />{texte}</span>;
}

// Mode de paiement, sans l'emoji des listes de choix
const nomMode = (mode) => (LABEL_MODE_PAIEMENT[mode] || "Paiement").replace(/^[^\p{L}]+/u, "");
const taux = (n) => String(n).replace(".", ",");
const BOUTON = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 42, padding: "0 6px", boxSizing: "border-box",
  borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)",
  fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", textDecoration: "none", cursor: "pointer",
};

// facture : celle de la liste ; initial : son aperçu déjà chargé avec la page ;
// ouvert : montré par-dessus la page, sur un petit écran ; encaissement :
// formulaire ouvert ; version : augmente après un paiement ; message : { texte, alerte }
export default function ApercuFacture({ facture, initial, comptesTresorerie, ouvert, encaissement, version, message, onEncaissement, onEncaisser, onFermer }) {
  const cadre = useRef(null), fermer = useRef(null), pied = useRef(null);
  const charges = useRef(new Map(initial ? [[initial.id, initial]] : []));
  const [detail, setDetail] = useState(initial);
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);
  const [superpose, setSuperpose] = useState(false);

  // Déjà vu : montré tout de suite, puis relu. Celui de la page est tout neuf.
  const premier = useRef(!!initial);
  useEffect(() => {
    if (premier.current && facture.id === initial?.id) { premier.current = false; return; }
    premier.current = false;
    const controleur = new AbortController();
    setErreur(false);
    if (charges.current.has(facture.id)) setDetail(charges.current.get(facture.id));
    fetch(`/api/factures/${facture.id}`, { signal: controleur.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d) => { charges.current.set(d.id, d); setDetail(d); })
      .catch((e) => { if (e.name !== "AbortError") setErreur(true); });
    return () => controleur.abort();
  }, [facture.id, version, essai]); // eslint-disable-line react-hooks/exhaustive-deps

  // Encaisser depuis la liste : le formulaire est au bas de l'aperçu, parfois
  // sous le bord de l'écran
  useEffect(() => {
    if (encaissement) pied.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [encaissement, facture.id, detail?.id]);

  // Par-dessus la page (petit écran) : elle ne défile pas derrière, Échap ferme
  useEffect(() => {
    if (!ouvert) return;
    const avant = document.body.style.overflow;
    const parDessus = () => !!cadre.current && getComputedStyle(cadre.current).position === "fixed";
    const ajuster = () => { setSuperpose(parDessus()); document.body.style.overflow = parDessus() ? "hidden" : avant; };
    const touche = (e) => { if (e.key === "Escape" && parDessus()) onFermer(); };
    ajuster();
    if (parDessus()) fermer.current?.focus({ preventScroll: true });
    window.addEventListener("resize", ajuster);
    document.addEventListener("keydown", touche);
    return () => {
      setSuperpose(false);
      document.body.style.overflow = avant;
      window.removeEventListener("resize", ajuster);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = detail?.id === facture.id ? detail : null;
  const f = d || facture;
  const etat = etatFacture(f);
  const solde = soldeFacture(f);
  const aEncaisser = f.statut === "IMPAYEE" && etat !== "RETOUR";
  const bon = facture.bon;
  const vehicule = d ? d.vehicule?.libelle : libelleVehicule(bon.vehicule);
  const dernier = d?.paiements.at(-1)?.datePaiement || facture.datePaiement;
  const suite = f.statut === "PAYEE" ? dernier && `payée ${dateFacture(dernier)}` : aEncaisser && `échéance ${dateFacture(echeanceFacture(f))}`;

  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu${ouvert ? " ouvert" : ""}`} aria-label={`Facture ${f.numero}`} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>Facture {f.numero}</h2><span>{["Émise " + dateFacture(f.dateEmission), suite].filter(Boolean).join(" · ")}</span></div>
          <StatutFacture facture={f} />
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer la facture">✕</button>
        </header>

        <div className="corps">
          {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} />{message.texte}</p>}
          <div className="infos">
            <div>
              <b>{d ? d.client.nom : nomClientBon(bon)}</b>
              {d?.client.telephone && <a href={`tel:${d.client.telephone.replace(/[^\d+]/g, "")}`}>{d.client.telephone}</a>}
            </div>
            <div>
              <b>{vehicule || (d?.bon.comptoir ? "Facture comptoir" : "Sans véhicule")}</b>
              <span>{d?.vehicule?.detail || `Bon ${bon.numero}`}</span>
            </div>
          </div>
          {d ? <Detail d={d} aEncaisser={aEncaisser} solde={solde} /> : (
            <p className="attente" role="status">
              {erreur ? <>La facture n&apos;a pas pu être chargée. <button type="button" onClick={() => setEssai((n) => n + 1)}>Réessayer</button></> : "Chargement de la facture…"}
            </p>
          )}
        </div>

        <div className="pied" ref={pied}>
          {aEncaisser && encaissement ? (
            <FormulaireEncaissement key={`${facture.id}-${solde}`} comptesTresorerie={comptesTresorerie} solde={solde} onConfirmer={onEncaisser} onAnnuler={() => onEncaissement(false)} excedentEnCredit />
          ) : (
            <>
              {aEncaisser && <button type="button" className="principal" onClick={() => onEncaissement(true)}><Icone nom="banque" taille={18} />Encaisser {argent(solde)}</button>}
              {etat === "RETOUR" && <Link href={`/bons/${bon.id}`} className="principal"><Icone nom="echange" taille={18} />Remettre {argent(-solde)} depuis le bon</Link>}
              <div className="autres">
                {f.statut !== "ANNULEE" && d && (
                  <BoutonEnvoiCourriel key={facture.id} url={`/api/bons/${bon.id}/envoyer-facture`} courrielDefaut={d.client.courriel} libelle={<><Icone nom="courriel" taille={16} />Envoyer</>} style={BOUTON} />
                )}
                <Link href={`/bons/${bon.id}/imprimer`} target="_blank" style={BOUTON}><Icone nom="imprimante" taille={16} />Imprimer</Link>
                <Link href={`/bons/${bon.id}`} style={BOUTON} title={`Bon ${bon.numero}`}><Icone nom="outils" taille={16} />Ouvrir le bon</Link>
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}

function Detail({ d, aEncaisser, solde }) {
  const { totaux: t, paiements } = d;
  const connus = paiements.reduce((s, p) => s + p.montant, 0);
  const Ligne = ({ nom, montant, classe }) => <div className={classe}><span>{nom}</span><span>{argent(montant)}</span></div>;
  return (
    <>
      <div className="lignes">
        <div className="tete"><span>Description</span><span>Qté</span><span>Montant</span></div>
        {d.lignes.map((l, i) => (
          <div key={i} className={l.titre ? "titre" : l.note ? "note" : undefined}>
            <span>{l.titre || l.libelle}</span>
            {!l.note && <><span>{l.qte}</span><span>{l.montant == null ? "" : argent(l.montant)}</span></>}
          </div>
        ))}
      </div>
      <div className="totaux">
        <Ligne nom="Sous-total" montant={t.sousTotal} />
        {t.escompte && <Ligne nom={t.escompte.libelle} montant={-t.escompte.montant} />}
        {t.taxes && <><Ligne nom={`TPS (${taux(t.tauxTps)} %)`} montant={t.tps} /><Ligne nom={`TVQ (${taux(t.tauxTvq)} %)`} montant={t.tvq} /></>}
        <Ligne nom="Total" montant={t.total} classe="total" />
        {d.statut !== "ANNULEE" && paiements.map((p) => (
          <Ligne key={p.id} montant={-p.montant} nom={[p.depot ? "Dépôt" : nomMode(p.modePaiement), dateFacture(p.datePaiement), p.reference && `réf. ${p.reference}`].filter(Boolean).join(" · ")} />
        ))}
        {/* Payée avant que chaque paiement soit gardé à part */}
        {d.statut !== "ANNULEE" && d.montantPaye - connus > 0.005 && <Ligne nom="Déjà payé" montant={connus - d.montantPaye} />}
        {aEncaisser && <Ligne nom="Solde à payer" montant={solde} classe="solde" />}
        {d.statut === "IMPAYEE" && !aEncaisser && <Ligne nom="À remettre au client" montant={-solde} classe="solde" />}
        {d.statut === "PAYEE" && <div className="solde payee"><span>Payée au complet</span><Icone nom="crochet" taille={19} /></div>}
      </div>
    </>
  );
}
