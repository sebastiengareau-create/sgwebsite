"use client";

// La fiche complète d'un fournisseur : en tête, ses camions en route (sinon le
// sien, avec son compte) ; ses quatre chiffres ; à droite, ce qu'il y a à faire
// chez lui (le même aperçu que dans les Fournisseurs, ApercuFournisseur.js) ; à
// gauche, son dossier en cartes. Modifier ouvre un seul panneau. Styles :
// .emp-fiche et .fiche-cartes, globals.css.

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ligneVille } from "@/lib/adresse";
import { pluriel } from "@/lib/bonsVisuel";
import { texteDelai, trancheDepense } from "@/lib/comptesAPayerVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { anneeFacture, camionCompte, camionLivraison, etatsDe, facturesEchues, phraseFournisseur, totalFactures } from "@/lib/fournisseurVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { CarteLignes, CarteListe } from "../../../components/CarteDossier";
import { Icone } from "../../../components/StyleSection";
import { CoteFournisseur } from "../ApercuFournisseur";
import { ModifierFournisseur } from "../FormulaireFournisseur";
import ChiffresFournisseur from "./ChiffresFournisseur";
import ListePrix from "./ListePrix";

const PAGE = "/gerant/fournisseurs", FORMULAIRE = "fiche-fournisseur", COMPTES = "/gerant/comptabilite/comptes-a-payer";

// fournisseur, mois, genre, achats : comme dans l'aperçu ; factures : les plus
// récentes ; parAnnee : achatsParAnnee ; heure : celle du serveur
export default function FournisseurDetailClient({ fournisseur: f, factures, parAnnee, listePrix, mois, stock, genre, achats, comptesTresorerie, heure }) {
  const router = useRouter();
  const [partie, setPartie] = useState(null); // le formulaire ouvert, et où
  const [choix, setChoix] = useState(null); // ce qui est montré à droite
  const [message, setMessage] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState("");
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  const haut = useRef(null);
  useEffect(() => setMaintenant(new Date()), [heure]);

  const etats = etatsDe(f, stock, maintenant), etat = etats.includes(choix) ? choix : etats[0] || "JOUR";
  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function modifier(ou = "coordonnees") {
    setMessage(null);
    setPartie(ou);
    montrer();
  }
  function change(avis) {
    setMessage(avis);
    router.refresh();
  }
  // → true quand c'est fait
  async function envoyer(adresse, method, corps) {
    setRefus("");
    setEnCours(true);
    const res = await fetch(adresse, { method, ...(corps && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setEnCours(false);
    if (!res?.ok) setRefus(data?.erreur || "Pas de réponse du serveur. Réessaie.");
    return !!res?.ok;
  }
  const adresse = `/api/fournisseurs/${f.id}`;
  const basculer = async () => { if (await envoyer(adresse, "PATCH", { actif: !f.actif })) change({ texte: f.actif ? "Fournisseur désactivé." : "Fournisseur réactivé." }); };
  const retirerLogo = async () => { if (await envoyer(`${adresse}/logo`, "DELETE")) change({ texte: "Logo retiré." }); };
  const supprimer = async () => { if (window.confirm(`Supprimer définitivement le fournisseur « ${f.nom} » ? Irréversible.`) && await envoyer(adresse, "DELETE")) router.push(PAGE); };

  const echues = facturesEchues(f, maintenant), jour = cleJourQuebec(maintenant);
  const papiers = f.route.length
    ? f.route.slice(0, 3).map((c) => ({ ...camionLivraison(c, f.nom, jour), href: `/secretaire/inventaire/commandes/${c.id}` }))
    : [{ ...camionCompte(f, echues.length ? "RETARD" : f.payer.length ? "PAYER" : "JOUR", maintenant), href: `${COMPTES}?fournisseur=${f.id}` }];
  const tel = f.telephone?.replace(/[^\d+]/g, "");
  const coordonnees = [
    ...(f.numero ? [["Numéro", f.numero]] : []),
    ["Téléphone", tel && <a href={`tel:${tel}`}>{f.telephone}</a>, "coordonnees"],
    ["Courriel", f.courriel && <a href={`mailto:${f.courriel}`}>{f.courriel}</a>, "coordonnees"],
    ["Adresse", f.adresse, "adresse"],
    ["Ville", ligneVille(f), "adresse"],
    ["Au dossier depuis", dateFacture(f.creeLe, maintenant)],
  ];
  const phrase = phraseFournisseur({ soldeDu: totalFactures(f.payer), nbImpayees: f.payer.length, enRetard: totalFactures(echues), nbEnRetard: echues.length, achatsAnnee: f.annee, enRoute: f.route.length });

  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes">
      <BandeauPhoto decor={stock ? "fournisseurs" : "fournisseurs-boites"} titre={f.nom} phrase={`${f.actif ? "" : "Désactivé. "}${phrase}`} papiers={papiers}>
        <div className="rangee">
          {/* key : deux boutons distincts, sinon le clic sur Modifier enverrait aussitôt le formulaire */}
          {partie ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Un instant…" : "Enregistrer"}</button>
            : <button key="modifier" type="button" className="bouton-bandeau" onClick={() => modifier()}><Icone nom="crayon" taille={16} />Modifier<span className="long">la fiche</span></button>}
          <Link className="bouton-bandeau second" href={PAGE}><Icone nom="chevronGauche" taille={18} />Fournisseurs</Link>
        </div>
      </BandeauPhoto>
      <div ref={haut} className="suite">
        {partie ? (
          <ModifierFournisseur
            {...{ id: FORMULAIRE, fournisseur: f, partie }} onEnCours={setEnCours} onAnnuler={() => setPartie(null)}
            onCorrige={() => { setPartie(null); change({ texte: "Fiche enregistrée." }); montrer(); }}
          />
        ) : (
          <>
            <ChiffresFournisseur {...{ f, factures, parAnnee, mois, stock, maintenant }} />
            <nav className="gestion" aria-label="Pour ce fournisseur">
              <Link href={`${COMPTES}?fournisseur=${f.id}`}><Icone nom="banque" taille={16} />Comptes à payer</Link>
              <Link href={`${COMPTES}?nouvelle=1&fournisseur=${f.id}`}><Icone nom="document" taille={16} />Entrer une facture</Link>
              {stock && <Link href={`/secretaire/inventaire/commandes?fournisseur=${f.id}`}><Icone nom="panier" taille={16} />Commander</Link>}
              {stock && <Link href={`/gerant/comptabilite/rapports/inventaire-fournisseurs?fournisseur=${f.id}`} target="_blank"><Icone nom="imprimante" taille={16} />Ses pièces en stock</Link>}
            </nav>
            <div className="nbon-grille">
              <CoteFournisseur {...{ f, etat, onEtat: setChoix, genre, stock, mois, achats, comptesTresorerie, maintenant, message }} onChange={(avis) => { setChoix(etat); change(avis); }} onModifier={modifier} />
              <div>
                <div className="paires">
                  <div><CarteFactures {...{ factures, parAnnee, maintenant }} /></div>
                  <div>
                    <CarteLignes icone="immeuble" titre="Coordonnées" partie="coordonnees" lignes={coordonnees} onModifier={modifier} />
                    <ListePrix fournisseur={f} nbArticles={listePrix.nbArticles} imports={listePrix.imports} />
                  </div>
                </div>
                <div className="compte">
                  <p>{f.actif ? "Tu n'achètes plus chez lui ? Désactive-le : son historique reste." : "Fournisseur désactivé : son historique est gardé."}</p>
                  {f.logoLe && <button type="button" className="bon-bouton" onClick={retirerLogo} disabled={enCours}><Icone nom="camera" taille={16} />Retirer son logo</button>}
                  <button type="button" className="bon-bouton" onClick={basculer} disabled={enCours}><Icone nom={f.actif ? "bloque" : "crochet"} taille={16} />{f.actif ? "Désactiver" : "Réactiver"}</button>
                  <button type="button" className="bon-bouton danger" onClick={supprimer} disabled={enCours}><Icone nom="poubelle" taille={16} />Supprimer</button>
                  {refus && <p className="erreur" role="alert">{refus}</p>}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Ses factures, les plus récentes d'abord ; les totaux de chaque année
// comptent toutes ses factures
function CarteFactures({ factures, parAnnee, maintenant }) {
  return (
    <CarteListe
      icone="document" titre="Factures et achats" lignes={factures} vide="Aucune facture de lui encore."
      ligne={(d, i, montrees) => {
        const an = anneeFacture(d.dateFacture), totaux = parAnnee.find((a) => a.annee === an), tard = trancheDepense(d, maintenant) === "RETARD";
        return (
          <Fragment key={d.id}>
            {(i === 0 || anneeFacture(montrees[i - 1].dateFacture) !== an) && <li className="annee"><b>{an}</b><span>{totaux && `${pluriel(totaux.nb, "facture")}, ${argent(totaux.total)}`}</span></li>}
            <li><Link href={`${COMPTES}/${d.id}`}>
              <span>{d.description || "Facture"}{d.statut !== "IMPAYEE" ? <em className="vert">Payée</em> : <em className={tard ? "danger" : "ambre"}>{tard ? "En retard" : "À payer"}</em>}<small>{dateFacture(d.dateFacture, maintenant)}{d.statut === "IMPAYEE" && `, ${texteDelai(d, maintenant).toLowerCase()}`}</small></span>
              <b>{argent(d.montant)}</b>
            </Link></li>
          </Fragment>
        );
      }}
    />
  );
}
