"use client";

// La fiche complète d'une commande de pièces : en tête, le camion du
// fournisseur, avec où en est la commande ; ses quatre chiffres ; à droite, où
// elle en est et ce qu'il y a à faire ; à gauche, ses pièces, puis les bons qui
// l'attendent, la note et les réceptions en cartes. Recevoir ouvre la réception
// à la place des pièces (ReceptionCommande.js). Styles : .emp-fiche,
// .fiche-cartes et .cmd-*, globals.css.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { ETATS_COMMANDE, estEnAttente, phraseCommande, texteDepuis } from "@/lib/commandesVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { camionLivraison, nbPieces } from "@/lib/fournisseurVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { suggestionReappro } from "@/lib/reapprovisionnement";
import { appeler } from "../../../../bons/outilsBon";
import BandeauPhoto from "../../../../components/BandeauPhoto";
import { CarteListe, Tete } from "../../../../components/CarteDossier";
import RecherchePieces from "../../../../components/RecherchePieces";
import { ResultatPourCommande } from "../../../../components/ResultatsRecherchePieces";
import { Icone } from "../../../../components/StyleSection";
import { CarteFournisseurApercu, Joindre } from "../ApercuCommande";
import { Arrivee, Etapes, OptionsFournisseurs, Pastille, etatAffiche } from "../VisuelCommande";
import ChiffresCommande from "./ChiffresCommande";
import { AjoutPiece, LigneCommande, enPrix, triesParFournisseur } from "./LignesCommande";
import { AttentePanier, BoutonPanier, PanierRecu, SourceAConfigurer } from "./PaniersFournisseurs";
import ReceptionCommande from "./ReceptionCommande";

const PAGE = "/secretaire/inventaire/commandes", COMPTES = "/gerant/comptabilite/comptes-a-payer";
const versLigne = (l) => ({ pieceId: l.pieceId, numeroFournisseur: l.numeroFournisseur || "", qteCommandee: String(l.qteCommandee), coutUnitaire: enPrix(l.coutUnitaire) });
const signer = (c) => JSON.stringify([c.fournisseurId, c.note, c.lignes.map(versLigne)]);

// « Commande CMD-126 — facture F-778 » : ici, « Facture F-778 »
const nomReception = (d, c) => { const numero = d.description?.match(/ — facture (.+)$/)?.[1]; return numero ? `Facture ${numero}` : d.description === `Commande ${c.numero}` ? "Facture sans numéro" : d.description; };

// Le camion du bandeau, quand elle n'est pas en route
function camionArrete(c, total) {
  const etat = ETATS_COMMANDE[c.statut], pied = c.statut === "BROUILLON" ? ["À envoyer", argent(total, 0)] : c.statut === "RECUE" ? ["Reçue", c.recueLe ? `le ${dateFacture(c.recueLe)}` : ""] : ["Annulée", ""];
  return { id: c.id, genre: "camion", entete: c.numero, numero: "", pied, nom: c.fournisseur.nom, texte: `${c.fournisseur.nom} · ${c.numero} · ${etat.libelle}` };
}

// commande : suivreCommande ; attentes : les pièces que des bons attendent ;
// livraisons : celles déjà reçues de lui ; recevoir : la réception, ouverte ;
// heure : celle du serveur
export default function CommandeDetailClient({ commande, attentes, livraisons, nomsCategories, pieces, fournisseurs, enCommande, ventes = { venduParPiece: {}, jours: 90 }, tpsTaux, tvqTaux, peutVoirDepenses, voirBons, sitesPieces, connecteurs = [], paniers = [], attentePanier = null, recevoir = false, heure }) {
  const router = useRouter();
  const brouillon = commande.statut === "BROUILLON", dejaRecue = commande.lignes.some((l) => l.qteRecue > 0);
  const modifiable = ["BROUILLON", "ENVOYEE"].includes(commande.statut) && !dejaRecue;
  const peutRecevoir = ["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"].includes(commande.statut) && commande.lignes.length > 0;

  const [lignes, setLignes] = useState(() => commande.lignes.map(versLigne));
  const [note, setNote] = useState(commande.note || "");
  const [modifie, setModifie] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState("");
  const [message, setMessage] = useState(null); // { texte, lien }
  const [reception, setReception] = useState(recevoir && peutRecevoir);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [piecesAjoutees, setPiecesAjoutees] = useState([]); // fiches créées par la recherche, avant le rafraîchissement
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  const haut = useRef(null);
  useEffect(() => setMaintenant(new Date()), [heure]);

  // Relue du serveur (fournisseur changé, pièce ajoutée par la recherche, reçue…) :
  // l'écran la suit, sauf si des changements attendent d'être enregistrés
  const signature = signer(commande);
  const [connue, setConnue] = useState(signature);
  if (connue !== signature) {
    setConnue(signature);
    if (!modifie) reprendre();
  }
  function reprendre() {
    setLignes(commande.lignes.map(versLigne));
    setNote(commande.note || "");
    setModifie(false);
  }

  const inventaire = [...pieces, ...piecesAjoutees];
  const pieceParId = new Map([...commande.lignes.map((l) => [l.pieceId, { ...l.piece, fournisseurs: [] }]), ...inventaire.map((p) => [p.id, p])]);
  const photoParId = new Map(commande.lignes.map((l) => [l.pieceId, l.piece.photoLe]));
  const choixFournisseurs = fournisseurs.some((f) => f.id === commande.fournisseurId) ? fournisseurs : [commande.fournisseur, ...fournisseurs];
  const montants = lignes.map((l) => { const qte = parseInt(l.qteCommandee) || 0; return { cle: l.pieceId, nom: pieceParId.get(l.pieceId)?.nom || "?", qte, total: qte * (Number(l.coutUnitaire) || 0) }; });
  const total = montants.reduce((s, l) => s + l.total, 0);
  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  function majLignes(fn) {
    setLignes(fn);
    setModifie(true);
    setMessage(null);
  }
  // Son prix et son numéro chez ce fournisseur ; déjà là : une de plus
  function ajouterPiece(piece, qte = 1) {
    const lien = piece.fournisseurs.find((f) => f.fournisseurId === commande.fournisseurId);
    majLignes((ls) => (ls.some((l) => l.pieceId === piece.id)
      ? ls.map((l) => (l.pieceId === piece.id ? { ...l, qteCommandee: String((parseInt(l.qteCommandee) || 0) + qte) } : l))
      : [...ls, { pieceId: piece.id, numeroFournisseur: lien?.numeroFournisseur || "", qteCommandee: String(qte), coutUnitaire: enPrix(lien?.coutant ?? piece.coutant ?? 0) }]));
  }
  // Celles qu'il vend, à leur minimum ou bientôt épuisées
  // (lib/reapprovisionnement.js), pas encore sur la commande
  const aReapprovisionner = !modifiable ? [] : pieces
    .filter((p) => !lignes.some((l) => l.pieceId === p.id) && (p.fournisseurId === commande.fournisseurId || p.fournisseurs.some((f) => f.fournisseurId === commande.fournisseurId)))
    .map((p) => ({ piece: p, qte: suggestionReappro(p, { enCommande: enCommande[p.id] || 0, vendu: ventes.venduParPiece[p.id] || 0, jours: ventes.jours })?.qte || 0 }))
    .filter((s) => s.qte > 0);

  // → true quand c'est fait
  async function envoyer(corps, avis) {
    setRefus("");
    setMessage(null);
    setEnCours(true);
    const res = await appeler(`/api/commandes-fournisseurs/${commande.id}`, "PATCH", corps);
    setEnCours(false);
    if (!res.ok) { setRefus(res.erreur); return false; }
    setModifie(false);
    if (avis) setMessage({ texte: avis });
    router.refresh();
    return true;
  }
  const changements = () => (modifiable ? { lignes, note } : { note });
  const enregistrer = () => envoyer(changements(), "Changements enregistrés.");
  const pret = async () => !modifie || (await envoyer(changements()));
  const changerStatut = (statut, avis, confirmation) => {
    if (confirmation && !window.confirm(confirmation)) return;
    return envoyer({ ...(modifie ? changements() : {}), statut }, avis);
  };
  async function changerFournisseur(id) {
    if (await pret()) await envoyer({ fournisseurId: id }, "Fournisseur changé : ses numéros et ses derniers prix sont repris.");
  }
  async function supprimer() {
    if (!window.confirm(`Supprimer la commande ${commande.numero} ?`)) return;
    setEnCours(true);
    const res = await appeler(`/api/commandes-fournisseurs/${commande.id}`, "DELETE");
    setEnCours(false);
    if (!res.ok) return setRefus(res.erreur);
    router.push(PAGE);
  }
  // Déjà enregistrée par la recherche : reportée ici sans marquer la commande modifiée
  function ligneAjoutee({ piece, ligne }) {
    if (!pieces.some((p) => p.id === piece.id)) setPiecesAjoutees((ps) => [...ps.filter((p) => p.id !== piece.id), { fournisseurs: [], ...piece }]);
    setLignes((ls) => (ls.some((l) => l.pieceId === ligne.pieceId) ? ls.map((l) => (l.pieceId === ligne.pieceId ? versLigne(ligne) : l)) : [...ls, versLigne(ligne)]));
    router.refresh();
  }
  async function ouvrirPdf() {
    if (await pret()) window.open(`/api/commandes-fournisseurs/${commande.id}/pdf`, "_blank");
  }
  function ouvrirReception() {
    setMessage(null);
    setReception(true);
    montrer();
  }
  function recue({ montant, depenseId }) {
    setReception(false);
    setMessage({ texte: `Marchandise reçue : le stock est à jour, et ${argent(montant)} sont à payer.`, lien: peutVoirDepenses && { href: `${COMPTES}/${depenseId}`, texte: "Voir la facture" } });
    router.refresh();
    montrer();
  }

  const attendue = estEnAttente(commande), etat = etatAffiche(commande, maintenant);
  const totalFactures = commande.depenses.reduce((s, d) => s + d.montant, 0);
  const papier = {
    ...(attendue ? camionLivraison(commande, commande.fournisseur.nom, cleJourQuebec(maintenant)) : camionArrete(commande, total)), href: `${PAGE}/${commande.id}`,
    onClick: (e) => { e.preventDefault(); if (attendue && !modifie) ouvrirReception(); else montrer(); },
  };

  // Un seul gros bouton : enregistrer d'abord, puis la suite de la commande
  const bouton = (icone, texte, onClick, suite = {}) => ({ icone, texte, onClick, ...suite });
  const passee = bouton("camion", "Commande passée", () => changerStatut("ENVOYEE", "Commande passée : elle est en route."), { title: "Une fois commandée chez le fournisseur : au comptoir, au téléphone ou sur son site" });
  const principal = modifie ? bouton("crochet", "Enregistrer", enregistrer)
    : brouillon && lignes.length ? passee
    : attendue ? bouton("boite", commande.statut === "RECUE_PARTIELLE" ? "Recevoir le reste" : "Recevoir la marchandise", ouvrirReception)
    : commande.statut === "ANNULEE" ? bouton("echange", "Rouvrir la commande", () => changerStatut("BROUILLON", "Commande rouverte.")) : null;
  const autres = [
    modifie && bouton("bloque", "Laisser tomber les changements", reprendre),
    brouillon && !modifie && peutRecevoir && bouton("boite", "Déjà arrivée ? La recevoir", ouvrirReception),
    commande.statut === "ENVOYEE" && !dejaRecue && bouton("echange", "Pas encore passée", () => changerStatut("BROUILLON", "Elle est de nouveau à envoyer.")),
    commande.statut === "RECUE_PARTIELLE" && bouton("cadenas", "Clore sans le reste", () => changerStatut("RECUE", "Commande close : le reste n'est plus attendu.", "Clore la commande ? Le reste ne sera plus attendu (il ne comptera plus « en commande »).")),
  ].filter(Boolean);

  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes">
      <BandeauPhoto decor="fournisseurs" titre={`Commande ${commande.numero}`} phrase={phraseCommande(commande, { reception: { n: commande.depenses.length, total: totalFactures }, maintenant })} papiers={[papier]}>
        <div className="rangee">
          {principal && !reception && <button type="button" className="bouton-bandeau" onClick={principal.onClick} disabled={enCours} title={principal.title}><Icone nom={principal.icone} taille={17} />{principal.texte}</button>}
          <Link className="bouton-bandeau second" href={PAGE}><Icone nom="chevronGauche" taille={18} />Commandes</Link>
        </div>
      </BandeauPhoto>
      <div ref={haut} className="suite">
        {reception ? <ReceptionCommande commande={commande} tpsTaux={tpsTaux} tvqTaux={tvqTaux} onRecue={recue} onAnnuler={() => setReception(false)} /> : (
          <>
            <ChiffresCommande commande={commande} lignes={montants} total={total} livraisons={livraisons} maintenant={maintenant} />
            <nav className="gestion" aria-label="Pour cette commande">
              <button type="button" onClick={ouvrirPdf} disabled={enCours}><Icone nom="imprimante" taille={16} />Bon de commande (PDF)</button>
              {brouillon && <button type="button" onClick={async () => { if (await pret()) setRechercheOuverte(true); }} disabled={enCours}><Icone nom="loupe" taille={16} />Chercher chez les fournisseurs</button>}
              {peutVoirDepenses && <Link href={`/gerant/fournisseurs/${commande.fournisseurId}`}><Icone nom="immeuble" taille={16} />Fiche du fournisseur</Link>}
              <Link href="/secretaire/inventaire"><Icone nom="boite" taille={16} />Inventaire</Link>
            </nav>
            {rechercheOuverte && (
              <RecherchePieces
                sites={triesParFournisseur(sitesPieces, commande.fournisseur.nom)} onFermer={() => setRechercheOuverte(false)}
                resultat={{
                  explication: `elle s'ajoute à cette commande chez ${commande.fournisseur.nom} (fiche d'inventaire créée au besoin).`,
                  rendre: (r) => <ResultatPourCommande {...r} inventaire={inventaire} commande={commande} onAjoutee={ligneAjoutee} />,
                }}
              />
            )}
            {/* Un panier reçu reste affiché si la commande a été passée
                entre-temps : ses pièces iront au brouillon de leur fournisseur */}
            <div className="cmd-paniers">
              {attentePanier && !paniers.length && brouillon && <AttentePanier nom={attentePanier.nom} />}
              {paniers.map((p) => <PanierRecu key={p.id} commande={commande} panier={p} fournisseurs={choixFournisseurs} inventaire={inventaire} />)}
            </div>
            <div className="nbon-grille">
              <aside className="facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cmd-apercu nbon-apercu" aria-label="Où elle en est" style={{ "--c": etat.couleur }}>
                <header><div><h2>Où elle en est</h2><span>{texteDepuis(commande, maintenant)}</span></div><Pastille etat={etat} /></header>
                <div className="corps">
                  {message && <p className="message" role="status"><Icone nom="crochet" taille={16} /><span>{message.texte}{message.lien && <> <Link href={message.lien.href}>{message.lien.texte}</Link></>}</span></p>}
                  <CarteFournisseurApercu f={commande.fournisseur} nom={commande.fournisseur.nom}>{commande.creePar && <span>Préparée par {commande.creePar}</span>}</CarteFournisseurApercu>
                  <Etapes statut={commande.statut} />
                  {attendue && <div className="ensemble"><Arrivee c={commande} maintenant={maintenant} /></div>}
                  {brouillon && (
                    <label className="cmd-chez">Commander chez
                      <select className="champ" value={commande.fournisseurId} onChange={(e) => changerFournisseur(e.target.value)} disabled={enCours} title="Reprend ses numéros et ses derniers prix pour chaque pièce">
                        <OptionsFournisseurs fournisseurs={choixFournisseurs} />
                      </select>
                    </label>
                  )}
                </div>
                <div className="pied">
                  {refus && <p className="refus" role="alert">{refus}</p>}
                  {principal ? <button type="button" className="principal" onClick={principal.onClick} disabled={enCours} title={principal.title}><Icone nom={principal.icone} taille={18} />{enCours ? "Un instant…" : `${principal.texte}${brouillon && !modifie ? ` · ${argent(total)}` : ""}`}</button>
                    : brouillon && <p className="aide">Ajoute les pièces à commander : la suite paraîtra ici.</p>}
                  <div className="autres"><button type="button" onClick={ouvrirPdf} disabled={enCours}><Icone nom="imprimante" taille={16} />PDF</button><Joindre f={commande.fournisseur} c={commande} /></div>
                  {autres.map((a) => <button key={a.texte} type="button" className="revenir" onClick={a.onClick} disabled={enCours}>{a.texte}</button>)}
                </div>
              </aside>
              <div>
                <section className="bon-carte cmd-lignes">
                  <Tete icone="boite" titre="Pièces commandées"><span>{lignes.length ? nbPieces(montants.reduce((n, l) => n + l.qte, 0)) : ""}</span></Tete>
                  {lignes.map((l, i) => {
                    const piece = pieceParId.get(l.pieceId);
                    return (
                      <LigneCommande
                        key={l.pieceId} ligne={l} piece={piece && { ...piece, photoLe: photoParId.get(l.pieceId) }} enregistree={commande.lignes.find((x) => x.pieceId === l.pieceId)} nomCategorie={nomsCategories[piece?.categorie]}
                        fournisseurId={commande.fournisseurId} modifiable={modifiable} onChange={(champ, valeur) => majLignes((ls) => ls.map((x, k) => (k === i ? { ...x, [champ]: valeur } : x)))} onRetirer={() => majLignes((ls) => ls.filter((_, k) => k !== i))}
                      />
                    );
                  })}
                  {!lignes.length && <p className="rien">Aucune pièce encore{modifiable && " : cherche-la ci-dessous, ou scanne-la"}.</p>}
                  {lignes.length > 0 && <p className="somme"><span>Total avant taxes</span><b>{argent(total)}</b></p>}
                  {modifiable && (
                    <AjoutPiece pieces={inventaire} onAjouter={(p) => ajouterPiece(p)} catalogue={brouillon ? { commande, onAjoutee: ligneAjoutee, avantAjout: pret } : null} />
                  )}
                  {modifiable && (aReapprovisionner.length > 0 || (brouillon && connecteurs.length > 0)) && (
                    <div className="outils">
                      {aReapprovisionner.length > 0 && <button type="button" className="bon-plus" onClick={() => aReapprovisionner.forEach((s) => ajouterPiece(s.piece, s.qte))} disabled={enCours} title={aReapprovisionner.map((s) => s.piece.nom).join(", ")}>+ Ajouter {aReapprovisionner.length > 1 ? `les ${nbPieces(aReapprovisionner.length)}` : "la pièce"} à réapprovisionner chez lui</button>}
                      {brouillon && connecteurs.map((s) => (s.actif ? <BoutonPanier key={s.source} connecteur={s} commande={commande} desactive={enCours} avantOuverture={pret} /> : <SourceAConfigurer key={s.source} connecteur={s} />))}
                    </div>
                  )}
                </section>
                <div className="paires">
                  <div>
                    {attentes.length > 0 && <CarteAttentes attentes={attentes} voirBons={voirBons} recue={commande.statut === "RECUE"} />}
                    <CarteListe
                      icone="banque" titre="Réceptions" lignes={commande.depenses} vide={brouillon ? "Rien à recevoir encore : la commande n'est pas passée." : commande.statut === "ANNULEE" ? "Rien n'a été reçu." : "Rien reçu encore. Chaque réception crée la facture à payer."}
                      ligne={(d) => {
                        const contenu = <><span>{nomReception(d, commande)}{d.statut === "IMPAYEE" ? <em className="danger">À payer</em> : <em className="vert">Payée</em>}<small>Du {dateFacture(d.dateFacture, maintenant)}{d.dateEcheance && `, à payer avant le ${dateFacture(d.dateEcheance, maintenant)}`}</small></span><b>{argent(d.montant)}</b></>;
                        return <li key={d.id}>{peutVoirDepenses ? <Link href={`${COMPTES}/${d.id}`}>{contenu}</Link> : contenu}</li>;
                      }}
                    />
                  </div>
                  <div>
                    <section className="bon-carte">
                      <Tete icone="bulle" titre="Note pour le fournisseur" />
                      <div className="corps-carte">
                        <textarea className="champ" rows={3} value={note} onChange={(e) => { setNote(e.target.value); setModifie(true); setMessage(null); }} placeholder="ex. Livrer avant jeudi" aria-label="Note pour le fournisseur" />
                        <p className="doux">Imprimée sur le bon de commande.</p>
                      </div>
                    </section>
                  </div>
                </div>
                <div className="compte">
                  <p>{dejaRecue || commande.depenses.length ? "Des pièces ont été reçues : la commande reste au dossier." : brouillon ? "Plus besoin de ces pièces ?" : commande.statut === "ANNULEE" ? "Commande annulée : elle ne compte plus nulle part." : "Le fournisseur ne peut pas la livrer ? Annule-la."}</p>
                  {["BROUILLON", "ENVOYEE"].includes(commande.statut) && !dejaRecue && <button type="button" className="bon-bouton" disabled={enCours} onClick={() => changerStatut("ANNULEE", "Commande annulée.", `Annuler la commande ${commande.numero} ?`)}><Icone nom="bloque" taille={16} />Annuler la commande</button>}
                  {!dejaRecue && !commande.depenses.length && <button type="button" className="bon-bouton danger" disabled={enCours} onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer</button>}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Les bons qui attendent ces pièces : elles y passent toutes seules à la
// réception
function CarteAttentes({ attentes, voirBons, recue }) {
  const bons = [...new Map(attentes.map((a) => [a.bon.id, a.bon])).values()];
  return (
    <CarteListe
      icone="outils" titre={recue ? "Pour ces bons" : `${bons.length > 1 ? "Des bons" : "Un bon"} ${bons.length > 1 ? "attendent" : "attend"} ces pièces`} lignes={bons}
      ligne={(b) => {
        const siennes = attentes.filter((a) => a.bon.id === b.id);
        const contenu = <><span>Bon {b.numero}{b.client && `, ${b.client.nom}`}<small>{siennes.map((a) => `${a.qte > 1 ? `${a.qte} × ` : ""}${a.description}`).join(", ")}</small></span><b>{pluriel(siennes.reduce((n, a) => n + a.qte, 0), "unité")}</b></>;
        return <li key={b.id}>{voirBons ? <Link href={`/bons/${b.id}`}>{contenu}</Link> : contenu}</li>;
      }}
    />
  );
}
