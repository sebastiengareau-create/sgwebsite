"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { STATUTS_COMMANDE } from "@/lib/commandesFournisseurs";
import { pieceExistante, fournisseurPropose, prixVentePropose } from "@/lib/recherchePieces";
import { argent } from "@/lib/format";
import { Icone } from "../components/StyleSection";
import RangeeBon from "./RangeeBon";
import { appeler } from "./outilsBon";

// Pièces trouvées chez un fournisseur et notées à commander pour ce bon
// (collées dans « Rechercher des pièces »). « Commander » les met dans
// une commande fournisseur et sur une tâche du bon en B/O (comptée dans le
// total, pas encore sortie du stock) ; la suite suit le circuit des
// commandes : commande passée, recevoir avec la facture (stock + dépense à payer,
// la pièce B/O sort alors du stock), payer. onRechercher : ouvre la recherche
// (null : véhicule trop peu précis pour chercher).
export default function PiecesACommander({ bon, lignes, inventaire, fournisseurs, modifiable, peutCommander, verrouille, onRechercher }) {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [commandeOuverte, setCommandeOuverte] = useState(null);

  async function modifier(ligne, data) {
    setErreur("");
    const res = await appeler(`/api/bons/${bon.id}/pieces-a-commander/${ligne.id}`, data ? "PATCH" : "DELETE", data || undefined);
    if (!res.ok) return setErreur(res.erreur);
    router.refresh();
  }

  const chercher = modifiable && !verrouille && onRechercher;
  if (lignes.length === 0) {
    return chercher ? (
      <div className="bon-autre">
        <div className="ligne"><i style={{ background: COULEUR }}><Icone nom="panier" taille={18} /></i><span><b>Pièces à commander</b><small>Aucune</small></span><button type="button" className="bon-bouton" onClick={onRechercher}>Ajouter</button></div>
      </div>
    ) : null;
  }
  const restantes = lignes.filter((l) => !l.commandee);
  const enRoute = lignes.filter((l) => l.pieceUtilisee?.bo).length;
  const etat = restantes.length ? `${restantes.length} à commander : ${restantes.map((l) => l.description).join(", ")}` : enRoute ? `Toutes commandées, ${enRoute} à recevoir` : "Toutes commandées";

  return (
    <RangeeBon icone="panier" couleur={COULEUR} titre="Pièces à commander" etat={etat} action="Voir" ouvert={restantes.length > 0 && modifiable && !verrouille}>
      {() => (
        <>
          <div className="a-commander">
            {lignes.map((l) => {
              // Commande annulée : la pièce peut être commandée de nouveau
              const enCommande = l.commande && l.commande.statut !== "ANNULEE";
              return (
                <div key={l.id}>
                  <div className="piece">
                    {!enCommande && (
                      <input type="checkbox" checked={l.commandee} disabled={!modifiable} onChange={() => modifier(l, { commandee: !l.commandee })}
                        aria-label={`${l.description} : commandée`} title={l.commandee ? "Commandée" : "Cocher une fois commandée (hors du logiciel)"} />
                    )}
                    <span className={l.commandee && !enCommande ? "faite" : undefined}>
                      <b>{l.qte > 1 && `${l.qte} × `}{l.description}</b>
                      <small>{[l.fournisseur, l.numero && `n° ${l.numero}`, l.prix != null && argent(l.prix)].filter(Boolean).join(" · ")}{l.lien && <> <a href={l.lien} target="_blank" rel="noopener noreferrer">Voir sur le site</a></>}</small>
                    </span>
                    {modifiable && !enCommande && peutCommander && !verrouille && commandeOuverte !== l.id && <button type="button" className="bon-bouton" onClick={() => setCommandeOuverte(l.id)}>Commander</button>}
                    {modifiable && !enCommande && <button type="button" className="bon-outil" onClick={() => { if (window.confirm(`Retirer « ${l.description} » des pièces à commander ?`)) modifier(l, null); }} aria-label={`Retirer ${l.description}`} title="Retirer"><Icone nom="poubelle" taille={15} /></button>}
                  </div>
                  {enCommande ? <SuiviCommande bon={bon} ligne={l} /> : peutCommander && modifiable && !verrouille && commandeOuverte === l.id && (
                    <FormulaireCommande bonId={bon.id} ligne={l} problemes={bon.problemes} inventaire={inventaire} fournisseurs={fournisseurs} onFermer={() => setCommandeOuverte(null)} />
                  )}
                </div>
              );
            })}
          </div>
          {chercher && <button type="button" className="bon-lien" onClick={onRechercher}>+ Chercher une autre pièce</button>}
          {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
        </>
      )}
    </RangeeBon>
  );
}
const COULEUR = "#c8621f";

function FormulaireCommande({ bonId, ligne, problemes, inventaire, fournisseurs, onFermer }) {
  const router = useRouter();
  const marge = CLIENT.margePrixVente;
  const [fournisseurId, setFournisseurId] = useState(fournisseurPropose(ligne.fournisseur, fournisseurs));
  const [numero, setNumero] = useState(ligne.numero || "");
  const [qte, setQte] = useState(String(ligne.qte || 1));
  const [problemeId, setProblemeId] = useState(problemes[0]?.id || "");
  const [cout, setCout] = useState(ligne.prix != null ? ligne.prix.toFixed(2) : "");
  const [prixVente, setPrixVente] = useState(prixVentePropose(ligne.prix, marge));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const existante = pieceExistante(numero, fournisseurId, inventaire);

  async function commander(e) {
    e.preventDefault();
    setEnCours(true);
    setErreur("");
    const res = await appeler(`/api/bons/${bonId}/pieces-a-commander/${ligne.id}/commander`, "POST", { fournisseurId, numero, qte: Number(qte), coutUnitaire: cout, prixVente: existante ? undefined : prixVente, problemeId });
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    onFermer();
    router.refresh();
  }

  if (fournisseurs.length === 0) return <p className="vide">Aucun fournisseur au dossier : ajoute-le d&apos;abord dans <Link href="/gerant/fournisseurs">Fournisseurs</Link>.</p>;

  return (
    <form onSubmit={commander} className="bon-formulaire">
      <div className="deux">
        <label>Fournisseur<select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} required className="champ">
          <option value="">Choisir…</option>
          {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
        </select></label>
        <label>N° de pièce chez le fournisseur<input value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={60} required className="champ" /></label>
        <label>Quantité<input type="number" min={1} max={999} value={qte} onChange={(e) => setQte(e.target.value)} required className="champ" /></label>
        <label>Coût unitaire ($, avant taxes)<input value={cout} onChange={(e) => setCout(e.target.value)} inputMode="decimal" className="champ" /></label>
        {existante ? <small>Fiche d&apos;inventaire : <b>{existante.nom}</b> ({existante.numero}), vendue {argent(existante.prix)}</small>
          : <label>Prix de vente au client ($)<input value={prixVente} onChange={(e) => setPrixVente(e.target.value)} inputMode="decimal" required className="champ" /></label>}
        <label>Ajouter au bon sur la tâche<select value={problemeId} onChange={(e) => setProblemeId(e.target.value)} required className="champ">
          {problemes.map((pr, i) => <option key={pr.id} value={pr.id}>{i + 1}. {pr.description}</option>)}
        </select></label>
      </div>
      <small>
        {!existante && <>Nouvelle pièce : une fiche d&apos;inventaire sera créée (« {ligne.description} », n° {numero || "…"}, quantité 0). </>}
        Elle s&apos;ajoute au brouillon de commande de ce fournisseur ; une fois la commande faite chez lui, marque-la « Commande passée ».
        La pièce s&apos;ajoute au bon en <b>B/O</b> à son prix de vente ; elle sort du stock à la réception de la commande.
      </small>
      <div className="bon-boutons">
        <button type="submit" disabled={enCours} className="bon-bouton plein"><Icone nom="panier" taille={16} />{enCours ? "Ajout…" : "Ajouter à la commande"}</button>
        <button type="button" onClick={onFermer} className="bon-bouton">Annuler</button>
      </div>
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
    </form>
  );
}

// Où en est la pièce : commande (brouillon, passée, reçue), dépense à
// payer, et sa ligne sur le bon (B/O jusqu'à la réception)
function SuiviCommande({ bon, ligne }) {
  const c = ligne.commande;
  const statut = STATUTS_COMMANDE[c.statut] || { label: c.statut, couleur: "var(--text)" };
  const recue = ["RECUE", "RECUE_PARTIELLE"].includes(c.statut);
  const aPayer = c.depenses.filter((d) => d.statut !== "PAYEE");
  const lienCommande = `/secretaire/inventaire/commandes/${c.id}`;
  const surBon = ligne.pieceUtilisee;
  const indexTache = surBon ? bon.problemes.findIndex((pr) => pr.id === surBon.problemeId) : -1;
  const tache = indexTache >= 0 ? `${indexTache + 1}. ${bon.problemes[indexTache].description}` : "";

  return (
    <div className="suivi">
      <Link href={lienCommande} style={{ color: statut.couleur, borderColor: statut.couleur }}>{c.numero} · {statut.label}</Link>
      {c.statut === "BROUILLON" && <Link href={lienCommande}>Marquer « Commande passée »</Link>}
      {(c.statut === "ENVOYEE" || c.statut === "RECUE_PARTIELLE") && <Link href={lienCommande}>Recevoir</Link>}
      {aPayer.map((d) => <Link key={d.id} href={`/gerant/comptabilite/comptes-a-payer/${d.id}`} className="danger">Payer</Link>)}
      {recue && c.depenses.length > 0 && aPayer.length === 0 && <span className="bon-succes">Payée</span>}
      {!surBon ? <span>Retirée du bon</span> : surBon.bo ? <span>B/O sur la tâche {tache}</span> : <span className="bon-succes">Reçue, sur la tâche {tache}</span>}
    </div>
  );
}
