"use client";

// Aperçu d'un fournisseur à côté du tableau (par-dessus la page au téléphone et
// à la tablette) : ce qu'il y a à faire chez lui — commander, recevoir, payer,
// à choisir en haut —, ses achats de l'année et son délai habituel. Une chose à
// la fois, et un seul gros bouton. « Commander » prépare un brouillon : rien ne
// part chez le fournisseur sans être vérifié. Styles : .facture-apercu,
// .bon-apercu, .dep-apercu, .piece-apercu et .fourn-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { ligneVille } from "@/lib/adresse";
import { jourBon, pluriel } from "@/lib/bonsVisuel";
import { texteDelai, trancheDepense } from "@/lib/comptesAPayerVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import {
  ETATS_FOURNISSEUR as ETATS, comparaisonAnnee, etatApercu, facturesEchues, nbPieces, partAchats, piecesCommande, texteLivraison, totalCommande, totalFactures, totalLignes, valeurEtat,
} from "@/lib/fournisseurVisuel";
import { texteCommandee } from "@/lib/inventaireVisuel";
import { formaterQte } from "@/lib/quantites";
import { cleJourQuebec, libelleMois } from "@/lib/regroupementDates";
import { useChoixPhoto } from "../../components/ChoixPhoto";
import { Icone } from "../../components/StyleSection";
import { usePanneauApercu } from "../../components/usePanneauApercu";
import FormulairePaiementDepense from "../comptabilite/comptes-a-payer/FormulairePaiementDepense";
import { FormulaireCorrection } from "./FormulaireFournisseur";
import { ImageFournisseur, JaugeLivraison } from "./VisuelFournisseur";

const COMMANDES = "/secretaire/inventaire/commandes";
const COMPTES = "/gerant/comptabilite/comptes-a-payer";
const HAUTEUR = 40; // de la plus haute barre des mois, en pixels

async function envoyer(adresse, options) {
  const res = await fetch(adresse, options).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  return data;
}
const enJson = (method, corps) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });

// f : le fournisseur ; etat : ce qui est montré de lui (ETATS_FOURNISSEUR) ;
// genre : { nom, couleur } ; mois : les douze clés de f.mois ; achats : ceux de
// l'année chez tous ; ouvert : montré par-dessus la page, sur un petit écran ;
// message : { texte, alerte, lien } ; onChange(message) : quelque chose a changé
export default function ApercuFournisseur({ f, etat, onEtat, genre, stock, mois, achats, comptesTresorerie, ouvert, maintenant, message, onChange, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const pastille = etatApercu(f, etat, maintenant);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu${ouvert ? " ouvert" : ""}`} aria-label={f.nom} style={{ "--c": pastille.couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{f.nom}</h2><span>Fournisseur {f.numero}</span></div>
          <span className={`facture-statut ${pastille.classe}`}><Icone nom={pastille.icone} taille={13} />{pastille.texte}</span>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer le fournisseur">✕</button>
        </header>
        <Contenu
          key={[f.id, etat, ...f.commander.map((l) => l.id), ...f.payer.map((d) => d.id)].join(" ")}
          {...{ f, etat, onEtat, genre, stock, mois, achats, comptesTresorerie, maintenant, message, onChange }}
        />
      </aside>
    </>
  );
}

// À côté de sa fiche complète : le même, sans ce que la fiche montre déjà.
// onModifier : ouvrir le formulaire de la fiche
export function CoteFournisseur({ f, etat, onModifier, ...reste }) {
  const pastille = etatApercu(f, etat, reste.maintenant);
  return (
    <aside className="facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu nbon-apercu" aria-label="À faire chez lui" style={{ "--c": pastille.couleur }}>
      <header>
        <div><h2>À faire chez lui</h2><span>{`Fournisseur ${f.numero || ""}`.trim()}</span></div>
        <span className={`facture-statut ${pastille.classe}`}><Icone nom={pastille.icone} taille={13} />{pastille.texte}</span>
      </header>
      <Contenu key={[etat, ...f.commander.map((l) => l.id), ...f.payer.map((d) => d.id)].join(" ")} {...{ f, etat, ...reste }} surFiche={{ onModifier }} />
    </aside>
  );
}

function Contenu({ f, etat, onEtat, genre, stock, mois, achats, comptesTresorerie, maintenant, message, onChange, surFiche }) {
  const aPayer = etat === "PAYER" || etat === "RETARD";
  const echues = facturesEchues(f, maintenant);
  // Cochées d'avance : toutes les pièces, ou les factures en retard s'il y en a
  const [pris, setPris] = useState(() => (etat === "COMMANDER" ? f.commander : aPayer ? (echues.length ? echues : f.payer) : []).map((x) => x.id));
  const [panneau, setPanneau] = useState(null); // "payer" ou "corriger"
  const [enCours, setEnCours] = useState(""); // "logo" ou "commande"
  const [refus, setRefus] = useState(null);
  const photo = useChoixPhoto(([fichier]) => choisirLogo(fichier));
  const fait = (avis) => { setPanneau(null); setRefus(null); onChange(avis); };

  async function agir(quoi, action) {
    setRefus(null);
    setEnCours(quoi);
    try {
      fait(await action());
    } catch (e) {
      setRefus(e.message);
    } finally {
      setEnCours("");
    }
  }
  const choisirLogo = (fichier) => agir("logo", async () => {
    const corps = new FormData();
    corps.append("fichier", fichier);
    await envoyer(`/api/fournisseurs/${f.id}/logo`, { method: "POST", body: corps });
    return { texte: "Logo enregistré : il remplace l'image générique." };
  });
  const retirerLogo = () => agir("logo", async () => {
    await envoyer(`/api/fournisseurs/${f.id}/logo`, { method: "DELETE" });
    return { texte: "Logo retiré." };
  });
  const commander = (lignes) => agir("commande", async () => {
    const commande = await envoyer("/api/commandes-fournisseurs", enJson("POST", { fournisseurId: f.id, ajouterAuBrouillon: true, lignes: lignes.map((l) => ({ pieceId: l.id, qte: l.qte })) }));
    return { texte: texteCommandee(lignes.length, commande), lien: { href: `${COMMANDES}/${commande.id}`, texte: "La vérifier et l'envoyer" } };
  });
  const reactiver = () => agir("actif", async () => {
    await envoyer(`/api/fournisseurs/${f.id}`, enJson("PATCH", { actif: true }));
    return { texte: "Fournisseur réactivé." };
  });

  if (panneau === "corriger") {
    return (
      <div className="corps corriger">
        <FormulaireCorrection fournisseur={f} onCorrige={() => fait({ texte: "Coordonnées corrigées." })} onAnnuler={() => setPanneau(null)}>
          {f.logoLe && <button type="button" className="retirer-logo" onClick={retirerLogo} disabled={enCours === "logo"}>Retirer son logo</button>}
        </FormulaireCorrection>
        {refus && <p className="refus" role="alert">{refus}</p>}
      </div>
    );
  }

  const lignes = etat === "COMMANDER" ? f.commander.map((l) => ({ id: l.id, nom: l.nom, sous: `${l.reste > 0 ? `reste ${formaterQte(l.reste)}` : "épuisée"}, commander ${formaterQte(l.qte)}`, alerte: l.reste <= 0, total: l.qte * l.cout }))
    : aPayer ? f.payer.map((d) => ({ id: d.id, nom: d.description || `Facture du ${dateFacture(d.dateFacture, maintenant)}`, sous: texteDelai({ ...d, statut: "IMPAYEE" }, maintenant), alerte: trancheDepense({ ...d, statut: "IMPAYEE" }, maintenant) === "RETARD", total: d.montant })) : [];
  const [brouillon] = etat === "COMMANDER" ? f.brouillons : [];
  const choisies = f.commander.filter((l) => pris.includes(l.id));
  const factures = f.payer.filter((d) => pris.includes(d.id));
  const basculer = (id) => setPris(pris.includes(id) ? pris.filter((x) => x !== id) : [...pris, id]);
  const tout = lignes.every((l) => pris.includes(l.id));
  const tel = f.telephone?.replace(/[^\d+]/g, "");

  let principal;
  if (etat === "COMMANDER" && f.commander.length) {
    const montant = totalLignes(choisies);
    principal = <button type="button" className="principal" disabled={!choisies.length || !!enCours} onClick={() => commander(choisies)}><Icone nom="panier" taille={18} />{enCours === "commande" ? "Un instant…" : `Commander${choisies.length > 1 ? ` ${choisies.length} pièces` : ""}${montant > 0 ? ` · ${argent(montant)}` : ""}`}</button>;
  } else if (brouillon) principal = <Link className="principal" href={`${COMMANDES}/${brouillon.id}`}><Icone nom="panier" taille={18} />Vérifier et envoyer la commande {brouillon.numero}</Link>;
  else if (etat === "ROUTE") principal = <Link className="principal" href={`${COMMANDES}/${f.route[0].id}`}><Icone nom="boite" taille={18} />Recevoir la commande {f.route[0].numero}</Link>;
  else if (aPayer) principal = <button type="button" className="principal" disabled={!factures.length} onClick={() => setPanneau("payer")}><Icone nom="banque" taille={18} />Payer{factures.length > 1 ? ` ${factures.length} factures` : ""}{factures.length > 0 && ` · ${argent(totalFactures(factures))}`}</button>;
  else if (!f.actif) principal = <button type="button" className="principal" onClick={reactiver} disabled={!!enCours}><Icone nom="crochet" taille={18} />Réactiver ce fournisseur</button>;
  else if (stock && f.genre !== "SERVICES") principal = <Link className="principal" href={`${COMMANDES}?fournisseur=${f.id}`}><Icone nom="panier" taille={18} />Nouvelle commande</Link>;
  else principal = <Link className="principal" href={`${COMPTES}?nouvelle=1&fournisseur=${f.id}`}><Icone nom="plus" taille={18} />Entrer une facture</Link>;

  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}{message.lien && <> <Link href={message.lien.href}>{message.lien.texte}</Link></>}</span></p>}
        <div className="vehicule">
          <span className="cliche">
            <ImageFournisseur f={f} />
            {f.logoLe
              ? <button type="button" className="prendre" onClick={photo.ouvrir} disabled={enCours === "logo"} title="Changer le logo" aria-label="Changer le logo"><Icone nom="camera" taille={16} /></button>
              : <button type="button" className="ajout" onClick={photo.ouvrir} disabled={enCours === "logo"} title="Choisis l'image de son logo : elle remplace celle-ci partout"><Icone nom="camera" taille={13} />{enCours === "logo" ? "Un instant…" : "Son logo"}</button>}
          </span>
          <div>
            <b>{genre && <i style={{ background: genre.couleur }} />}{genre?.nom || f.genre}</b>
            {f.telephone ? <a href={`tel:${tel}`}>{f.telephone}</a> : <span>Aucun téléphone</span>}
            {f.courriel && <a href={`mailto:${f.courriel}`} title={f.courriel}>{f.courriel}</a>}
            {(f.ville || f.adresse) && <span title={[f.adresse, ligneVille(f)].filter(Boolean).join(", ")}>{f.ville || f.adresse}</span>}
          </div>
        </div>
        {photo.element}

        {stock && <Onglets f={f} etat={etat} onEtat={onEtat} maintenant={maintenant} />}
        {lignes.length > 0 && (
          <div className="ensemble">
            <h3><span>{etat === "COMMANDER" ? "Pièces à commander" : "Ses factures"}</span>{lignes.length > 1 && <button type="button" onClick={() => setPris(tout ? [] : lignes.map((l) => l.id))}>{tout ? "Rien cocher" : "Tout cocher"}</button>}</h3>
            {lignes.map((l) => (
              <label key={l.id}><input type="checkbox" checked={pris.includes(l.id)} onChange={() => basculer(l.id)} disabled={panneau === "payer"} /><span>{l.nom}<small className={l.alerte ? "danger" : undefined}>{l.sous}</small></span><b>{argent(l.total)}</b></label>
            ))}
          </div>
        )}
        {etat === "COMMANDER" && f.brouillons.map((b) => <p key={b.id} className="derniere"><Icone nom="panier" taille={14} /><span>La <Link href={`${COMMANDES}/${b.id}`}>commande {b.numero}</Link> ({argent(b.total)}) n&apos;est pas encore envoyée</span></p>)}
        {etat === "ROUTE" && f.route.map((c, i) => <Livraison key={c.id} c={c} delai={f.delai} detail={i === 0} aujourdhui={cleJourQuebec(maintenant)} />)}
        <Annee f={f} sansMois={!!surFiche} mois={mois} achats={achats} maintenant={maintenant} />
      </div>
      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {panneau === "payer" ? <FormulairePaiementDepense depenses={factures} comptesTresorerie={comptesTresorerie} onTermine={(texte) => fait({ texte })} onAnnuler={() => setPanneau(null)} /> : (
          <>
            {principal}
            <div className="autres">
              {tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à sa fiche"><Icone nom="telephone" taille={16} />Appeler</button>}
              {f.courriel ? <a href={`mailto:${f.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a> : <button type="button" disabled title="Aucun courriel à sa fiche"><Icone nom="courriel" taille={16} />Écrire</button>}
              <button type="button" onClick={() => { setRefus(null); if (surFiche) surFiche.onModifier("coordonnees"); else setPanneau("corriger"); }}><Icone nom="crayon" taille={16} />Corriger</button>
            </div>
            {!surFiche && (
              <div className="liens">
                <Link href={`/gerant/fournisseurs/${f.id}`}>Voir la fiche complète</Link>
                {f.prix && <Link href={`/gerant/fournisseurs/${f.id}#liste-prix`}>Sa liste de prix</Link>}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

// Ce qu'il y a à faire chez lui : à commander, en route, à payer
function Onglets({ f, etat, onEtat, maintenant }) {
  const tard = facturesEchues(f, maintenant);
  const route = f.route[0];
  const onglets = [
    ["COMMANDER", f.commander.length ? nbPieces(f.commander.length) : f.brouillons.length ? "à envoyer" : ""],
    ["ROUTE", route && (route.retard > 0 ? "en retard" : route.relance ? "à relancer" : route.attendue ? `attendue ${jourBon(`${route.attendue}T12:00:00Z`)}` : `depuis le ${jourBon(route.le)}`), route && (route.retard > 0 || route.relance)],
    ["PAYER", tard.length ? `${tard.length} en retard` : f.payer.length ? (f.payer[0].dateEcheance ? `avant le ${jourBon(f.payer[0].dateEcheance)}` : "sans échéance") : "", tard.length > 0],
  ];
  return (
    <div className="onglets" role="group" aria-label="À faire chez ce fournisseur">
      {onglets.map(([e, note, alerte]) => (
        <button key={e} type="button" disabled={!note} aria-pressed={etat === e} style={{ "--c": ETATS[e].couleur }} onClick={() => onEtat(e)}>
          {ETATS[e].nom}<b>{note ? argent(valeurEtat(f, e), 0) : "Rien"}</b><small className={alerte ? "danger" : undefined}>{note || "\u00a0"}</small>
        </button>
      ))}
    </div>
  );
}

// Une commande en route : où elle en est d'après son délai habituel, et ce
// qu'elle contient encore (detail : la première ; les autres, en résumé)
function Livraison({ c, delai, detail, aujourdhui }) {
  const { texte, alerte } = texteLivraison(c, aujourdhui);
  return (
    <div className="ensemble">
      <h3><span>{detail ? `Commande ${c.numero}` : <Link href={`${COMMANDES}/${c.id}`}>Commande {c.numero}</Link>}, {nbPieces(piecesCommande(c))}</span><span>{argent(totalCommande(c))}</span></h3>
      <div className="arrivee"><p><span>Envoyée le {jourBon(c.le)}</span><b className={alerte ? "danger" : undefined}>{texte}</b></p><JaugeLivraison commande={c} delai={delai} /></div>
      {detail && c.lignes.map((l, i) => <div key={i} className="rangee"><span>{l.nom}<small>{formaterQte(l.reste)} à recevoir</small></span><b>{argent(l.reste * l.cout)}</b></div>)}
    </div>
  );
}

// Ses achats depuis le 1er janvier, et mois par mois (l'an dernier, en gris ;
// sansMois : la fiche les montre déjà)
function Annee({ f, sansMois, mois, achats, maintenant }) {
  const annee = mois[mois.length - 1].slice(0, 4);
  const haut = Math.max(...f.mois, 1);
  const compare = comparaisonAnnee(f.annee, f.avant);
  const part = partAchats(f.annee, achats);
  return (
    <div className="annee">
      <p><b>{argent(f.annee, 0)}</b><span>achetés en {annee}</span></p>
      {f.mois.some((n) => n > 0) ? !sansMois && (
        <div className="mois" aria-hidden="true">
          {mois.map((cle, i) => <span key={cle} className={cle.startsWith(annee) ? undefined : "avant"} title={`${libelleMois(cle)} : ${argent(f.mois[i], 0)}`}><u style={{ height: Math.max(2, (f.mois[i] / haut) * HAUTEUR) }} />{INITIALES[Number(cle.slice(5)) - 1]}</span>)}
        </div>
      ) : <p className="rien">{f.dernier ? `Dernier achat le ${dateFacture(f.dernier, maintenant)}` : "Aucune facture de lui encore"}</p>}
      {(compare || part || f.delai || f.prix) && (
        <ul>
          {(compare || part) && <li><Icone nom="tendance" taille={15} /><span>{compare && <><b>{compare.texte}</b> {compare.v === 0 ? "qu'" : "que "}l&apos;an dernier à la même date{part && ", "}</>}{part && `${part} de tes achats`}</span></li>}
          {f.delai && <li><Icone nom="camion" taille={15} /><span>Livre en <b>{pluriel(f.delai, "jour")} ouvrable{f.delai > 1 ? "s" : ""}</b> d&apos;habitude</span></li>}
          {f.prix && <li><Icone nom="etiquette" taille={15} /><span>{f.prix.nbHausses > 0 ? <><b>{f.prix.nbHausses} prix {f.prix.nbHausses > 1 ? "ont" : "a"} monté</b> dans sa liste</> : `${f.prix.nbArticles} articles dans sa liste`} du {dateFacture(f.prix.creeLe, maintenant)}</span></li>}
        </ul>
      )}
    </div>
  );
}
const INITIALES = [..."JFMAMJJASOND"];
