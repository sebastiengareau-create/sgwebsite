"use client";

// La fiche complète d'un client : en tête, les clés de ses véhicules au
// tableau ; ses quatre chiffres ; à droite, sa situation et ce qu'on peut faire
// maintenant (le même aperçu que dans les Clients, ApercuClient.js) ; à gauche,
// son dossier en cartes. Modifier ouvre un seul panneau. Styles : .emp-fiche et
// .fiche-cartes, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ligneVille } from "@/lib/adresse";
import { estVr } from "@/lib/client";
import { clesDuClient, etatsDe, nomVehicule, phraseClient } from "@/lib/clientsVisuel";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { CarteLignes } from "../../../components/CarteDossier";
import { Icone } from "../../../components/StyleSection";
import { CoteClient } from "../ApercuClient";
import { ModifierClient } from "../FormulaireClient";
import CartePortail from "./CartePortail";
import { CarteBons, CarteSoumissions } from "./CartesClient";
import ChiffresClient from "./ChiffresClient";
import DossierVehicules from "./DossierVehicules";
import SectionCreditClient from "./SectionCreditClient";

const PAGE = "/secretaire/clients", FORMULAIRE = "fiche-client";

// client : son dossier (page.js) ; situation : chargerClients ; detail :
// apercuDuClient ; acces : { bons, calendrier, lettre, geste } ; heure : celle
// du serveur
export default function ClientDetailClient({ client, situation: c, detail, comptesTresorerie, nomEntreprise, portail, acces, heure }) {
  const router = useRouter();
  const [partie, setPartie] = useState(null); // le formulaire ouvert, et où
  const [choix, setChoix] = useState(null); // la situation montrée à droite
  const [message, setMessage] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState("");
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  const haut = useRef(null);
  useEffect(() => setMaintenant(new Date()), [heure]);

  const etats = etatsDe(c), etat = [choix, "CHEZ", etats[0]].find((e) => etats.includes(e)) || "JOUR";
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
  async function supprimer() {
    if (!window.confirm(`Supprimer le client « ${client.nom} » ? Impossible si des bons de travail lui sont associés.`)) return;
    setRefus("");
    setEnCours(true);
    const res = await fetch(`/api/clients/${client.id}`, { method: "DELETE" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setEnCours(false);
    if (res?.ok) router.push(PAGE);
    else setRefus(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  }

  // Bandeau : une clé par véhicule, celui dont on parle d'abord. La clé ouvre
  // le bon en cours, sinon le véhicule dans son dossier.
  const dernieres = {};
  for (const b of client.bons) if (b.vehiculeId && !(c.bons || []).some((x) => x.id === b.id) && new Date(b.creeLe) <= maintenant && !dernieres[b.vehiculeId]) dernieres[b.vehiculeId] = b.creeLe;
  const papiers = clesDuClient(c, dernieres, maintenant).slice(0, 3).map(({ v, bon, pied }) => {
    const nom = nomVehicule(v) || "Véhicule", detailCle = [v.annee, v.plaque].filter(Boolean).join(" · ");
    return { id: v.id, href: bon ? `/bons/${bon.id}` : "#vehicules", genre: "fiche", nom, detail: detailCle, pied, texte: [nom, detailCle, pied.join(", ")].filter(Boolean).join(", ") };
  });
  const derniere = Object.values(dernieres).sort((a, b) => new Date(b) - new Date(a))[0];
  const tel = client.telephone?.replace(/[^\d+]/g, "");
  const coordonnees = [
    ...(client.numero ? [["Numéro", client.numero]] : []),
    ["Téléphone", tel && <a href={`tel:${tel}`}>{client.telephone}</a>, "coordonnees"],
    ["Courriel", client.courriel && <a href={`mailto:${client.courriel}`}>{client.courriel}</a>, "coordonnees"],
    ["Adresse", client.adresse, "adresse"],
    ["Ville", ligneVille(client), "adresse"],
    ["Garantie prolongée", client.garantieProlongee && `Contrat ${client.garantieProlongee}`, "garantie"],
  ];
  const pour = `client=${client.id}`;

  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes">
      <BandeauPhoto decor="clients" titre={client.nom} phrase={phraseClient(c, { depuis: detail.depuis, derniere, vr: estVr, maintenant })} papiers={papiers}>
        <div className="rangee">
          {/* key : deux boutons distincts, sinon le clic sur Modifier enverrait aussitôt le formulaire */}
          {partie ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Un instant…" : "Enregistrer"}</button>
            : <button key="modifier" type="button" className="bouton-bandeau" onClick={() => modifier()}><Icone nom="crayon" taille={16} />Modifier<span className="long">la fiche</span></button>}
          <Link className="bouton-bandeau second" href={PAGE}><Icone nom="chevronGauche" taille={18} />Clients</Link>
        </div>
      </BandeauPhoto>
      <div ref={haut} className="suite">
        {partie ? (
          <ModifierClient
            {...{ id: FORMULAIRE, client, partie }} onEnCours={setEnCours} onAnnuler={() => setPartie(null)}
            onCorrige={() => { setPartie(null); change({ texte: "Fiche enregistrée." }); montrer(); }}
          />
        ) : (
          <>
            <ChiffresClient {...{ client, c, detail, maintenant }} />
            {(acces.bons || acces.calendrier || acces.lettre) && (
              <nav className="gestion" aria-label="Pour ce client">
                {acces.bons && <Link href={`/secretaire/nouveau?${pour}`}><Icone nom="presse" taille={16} />Nouveau bon</Link>}
                {acces.calendrier && <Link href={`/secretaire/calendrier/nouveau?${pour}`}><Icone nom="calendrier" taille={16} />Rendez-vous</Link>}
                {acces.bons && <Link href={`/secretaire/operations/soumissions/nouvelle?${pour}`}><Icone nom="document" taille={16} />Soumission</Link>}
                {acces.lettre && <Link href={`/gerant/documents?destinataire=CLIENT&pour=${client.id}`}><Icone nom="courriel" taille={16} />Lui écrire une lettre</Link>}
              </nav>
            )}
            <div className="nbon-grille">
              <CoteClient {...{ c, detail, etat, onEtat: setChoix, acces, comptesTresorerie, nomEntreprise, maintenant, message }} onChange={(avis) => { setChoix(etat); change(avis); }} onModifier={modifier} />
              <div>
                <div className="paires">
                  <div>
                    <DossierVehicules clientId={client.id} vehicules={client.vehicules} situation={c} />
                    <CarteBons bons={client.bons} maintenant={maintenant} />
                  </div>
                  <div>
                    <CarteLignes icone="personne" titre="Coordonnées" partie="coordonnees" lignes={coordonnees} onModifier={modifier} />
                    {client.soumissions.length > 0 && <CarteSoumissions soumissions={client.soumissions} bons={client.bons} maintenant={maintenant} />}
                    <SectionCreditClient clientId={client.id} credits={client.credits} comptesTresorerie={comptesTresorerie} peutModifier={acces.bons} peutAccorderGeste={acces.geste} maintenant={maintenant} />
                    {portail && <CartePortail client={client} portail={portail} />}
                  </div>
                </div>
                <div className="compte">
                  <p>Entré en double ou par erreur ? Un client sans bon ni crédit peut être supprimé.</p>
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
