"use client";

// Paniers des sources de pièces sur une commande en brouillon
// (lib/paniersFournisseurs.js) : un bouton « Chercher dans <source> » par
// source prête, l'attente du panier au retour, puis le panier reçu à
// ajouter aux commandes — chaque fournisseur du panier associé à un
// fournisseur de l'appli (lib/panierFournisseur.js). Styles : .cmd-panier et
// .cmd-source, globals.css.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { pieceExistante } from "@/lib/recherchePieces";
import { associationsProposees, prixVenteProposes, totalPanier } from "@/lib/panierFournisseur";
import { argent } from "@/lib/format";
import { Tete } from "../../../../components/CarteDossier";
import { Icone } from "../../../../components/StyleSection";

const CREER = "__creer";

// « Chercher dans <source> » : ouvre la session chez la source dans cet
// onglet ; son panier ramène ici
export function BoutonPanier({ connecteur, commande, avantOuverture, desactive }) {
  const [numero, setNumero] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function ouvrir(e) {
    e.preventDefault();
    setErreur("");
    if (!(await avantOuverture())) return;
    setEnCours(true);
    const res = await fetch(`/api/commandes-fournisseurs/${commande.id}/paniers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: connecteur.source, numeroPiece: numero }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => ({}))) || {};
    if (!res?.ok) {
      setEnCours(false);
      return setErreur(data.erreur || "Erreur de connexion.");
    }
    window.location.href = data.redirectUrl;
  }

  return (
    <form onSubmit={ouvrir} className="cmd-source">
      <div>
        <input value={numero} onChange={(e) => setNumero(e.target.value)} className="champ" placeholder="N° de pièce (facultatif)" maxLength={60} aria-label={`Numéro de pièce à chercher dans ${connecteur.nom}`} />
        <button type="submit" disabled={enCours || desactive} className="bon-bouton"><Icone nom="loupe" taille={16} />{enCours ? "Ouverture…" : `Chercher dans ${connecteur.nom}`}</button>
      </div>
      <p>{connecteur.consigne}</p>
      {erreur && <p className="bon-erreur" role="alert">{erreur}</p>}
    </form>
  );
}

// Source offerte mais pas encore prête : ce qui manque
export function SourceAConfigurer({ connecteur }) {
  return (
    <p className="cmd-source">{connecteur.nom} pas encore configuré : {connecteur.aide}.</p>
  );
}

// Retour de la source : le panier arrive parfois une seconde après la page.
// La page se recharge quelques fois en l'attendant.
export function AttentePanier({ nom }) {
  const router = useRouter();
  const [essais, setEssais] = useState(0);
  useEffect(() => {
    if (essais >= 10) return;
    const t = setTimeout(() => { setEssais((n) => n + 1); router.refresh(); }, 2000);
    return () => clearTimeout(t);
  }, [essais, router]);
  return (
    <p className="bon-avis" role="status">
      <Icone nom="horloge" taille={17} />
      <span>{essais < 10 ? `En attente du panier ${nom}…` : `Aucun panier reçu de ${nom}. Retournes-y et envoie le panier pour qu'il arrive ici.`}</span>
    </p>
  );
}

// Panier reçu : chaque fournisseur du panier est associé à un fournisseur de
// l'appli (proposé : l'association déjà retenue pour cette source, sinon
// celui de la commande quand le panier n'en a qu'un, sinon le même nom),
// puis le tout s'ajoute — à cette commande pour son fournisseur, au
// brouillon des autres.
export function PanierRecu({ commande, panier, fournisseurs, inventaire }) {
  const groupes = panier.panier.fournisseurs;
  const [choix, setChoix] = useState(() => associationsProposees(groupes, fournisseurs, { commande, liens: panier.liens }));
  const [prixVente, setPrixVente] = useState(() => prixVenteProposes(groupes, CLIENT.margePrixVente));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [resultats, setResultats] = useState(null);
  const { total } = totalPanier(groupes);

  async function envoyer(methode) {
    if (methode === "DELETE" && !window.confirm(`Ignorer ce panier ${panier.nom} ?`)) return;
    setEnCours(true);
    setErreur("");
    const res = await fetch(`/api/commandes-fournisseurs/${commande.id}/paniers/${panier.id}`, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: methode === "POST"
        ? JSON.stringify({ choix: choix.map((c) => (c === CREER ? { creer: true } : { fournisseurId: c })), prixVente })
        : undefined,
    }).catch(() => null);
    const data = (await res?.json().catch(() => ({}))) || {};
    setEnCours(false);
    if (!res?.ok) return setErreur(data.erreur || "Erreur de connexion.");
    if (methode === "DELETE") return recharger();
    setResultats(data.resultats);
  }

  // Les lignes de la commande viennent du serveur : rechargées sans
  // ?panier=… dans l'adresse
  function recharger() {
    window.location.replace(`/secretaire/inventaire/commandes/${commande.id}`);
  }

  if (resultats) {
    return (
      <section className="bon-carte cmd-panier">
        <Tete icone="crochet" titre={`Panier ${panier.nom} ajouté`} />
        <ul>
          {resultats.map((r) => (
            <li key={r.commandeId}>{r.pieces} pièce{r.pieces > 1 ? "s" : ""} chez {r.fournisseur} : {r.dansCetteCommande ? "dans cette commande" : <Link href={`/secretaire/inventaire/commandes/${r.commandeId}`}>commande {r.numero}</Link>}</li>
          ))}
        </ul>
        <div className="bon-boutons"><button type="button" onClick={recharger} className="bon-bouton plein">OK</button></div>
      </section>
    );
  }

  return (
    <section className="bon-carte cmd-panier">
      <Tete icone="panier" titre={`Panier ${panier.nom} reçu`}><b>{argent(total)}</b></Tete>
      {groupes.map((g, i) => {
        const fournisseurId = choix[i] === CREER ? null : choix[i];
        return (
          <div key={i} className="groupe">
            <label><span><b>{g.nom}</b>{g.magasin && `, ${g.magasin}`} : fournisseur dans l&apos;appli</span>
              <select value={choix[i]} onChange={(e) => setChoix((cs) => cs.map((c, k) => (k === i ? e.target.value : c)))} className="champ">
                <option value="">Choisir…</option>
                {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}{f.id === commande.fournisseurId ? " (cette commande)" : ""}</option>)}
                <option value={CREER}>+ Créer « {g.nom} »</option>
              </select>
            </label>
            {choix[i] && (choix[i] !== commande.fournisseurId || commande.statut !== "BROUILLON") && <p>Ces pièces iront dans la commande à envoyer de ce fournisseur (créée au besoin).</p>}
            <ul>
              {g.pieces.map((p, j) => {
                const existante = pieceExistante(p.numero, fournisseurId, inventaire);
                return (
                  <li key={j}>
                    <span><b>{p.qte} ×</b> {p.nom || "(sans nom)"} <small>{p.numero}</small>
                      {existante ? <small>En inventaire : {existante.nom} ({existante.numero}), vendue {argent(existante.prix)}</small> : (
                        <label className="vente">Nouvelle pièce, prix de vente ($)<input className="champ" value={prixVente[`${i}-${j}`] || ""} onChange={(e) => setPrixVente((pv) => ({ ...pv, [`${i}-${j}`]: e.target.value }))} inputMode="decimal" /></label>
                      )}
                    </span>
                    <span>{p.cout != null ? argent(p.cout) : "prix ?"}{p.consigne > 0 && <small>+ {argent(p.consigne)} consigne</small>}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {erreur && <p className="bon-erreur" role="alert">{erreur}</p>}
      <div className="bon-boutons">
        <button type="button" onClick={() => envoyer("POST")} disabled={enCours || choix.some((c) => !c)} className="bon-bouton plein"><Icone nom="panier" taille={16} />{enCours ? "Ajout…" : "Ajouter aux commandes"}</button>
        <button type="button" onClick={() => envoyer("DELETE")} disabled={enCours} className="bon-bouton">Ignorer ce panier</button>
      </div>
    </section>
  );
}
