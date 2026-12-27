"use client";

// Fiche d'un bon de travail (ou d'une facture comptoir) : où en sont les
// travaux, l'inspection, les pièces, les tâches et, à droite, le client et la
// facturation. Chaque morceau a son fichier : BandeauBon, CarteInspection,
// PiecesBon, PiecesHorsInventaire, TacheBon, PanneauBon… Styles : .bon-page,
// globals.css. Données : app/bons/[id]/page.js.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { duree, etatBon, heuresFaites, phraseFicheBon, pluriel } from "@/lib/bonsVisuel";
import { CLIENT } from "@/lib/client";
import { preparerRecherchePieces } from "@/lib/codesBarres";
import { argent } from "@/lib/format";
import { nomCourtGrille } from "@/lib/grillesInspection";
import { nomClientBon } from "@/lib/nomClient";
import { deplacerTache as deplacerDansListe } from "@/lib/ordreTaches";
import { estLigneService, separerPiecesSoumission } from "@/lib/piecesSoumission";
import { etatTache, tempsTache } from "@/lib/suiviBon";
import { coutsBon, detailTotalBon } from "@/lib/totalBon";
import BanderoleBo from "../components/BanderoleBo";
import FichiersRendezVous from "../components/FichiersRendezVous";
import RecherchePieces from "../components/RecherchePieces";
import { ResultatPourBon } from "../components/ResultatsRecherchePieces";
import { Icone } from "../components/StyleSection";
import BandeauBon from "./BandeauBon";
import CarteInspection from "./CarteInspection";
import CartePneus from "./CartePneus";
import LignesService from "./LignesService";
import NoteInterne from "./NoteInterne";
import PanneauBon, { actionPrincipale } from "./PanneauBon";
import PiecesACommander from "./PiecesACommander";
import PiecesBon from "./PiecesBon";
import PiecesHorsInventaire from "./PiecesHorsInventaire";
import TacheBon, { JaugeTemps } from "./TacheBon";
import { appeler, useMaintenant } from "./outilsBon";
import { useActionsBon } from "./useActionsBon";

// vehicule, photo : pour le bandeau (lib/apercuVehicule.js) ; prevus : heures
// prévues par tâche ; taxes : { tps, tvq, tpsNumero, tvqNumero } ; droits :
// { modifier, commander, envoyer (en déplacement), poinconner, arreterChrono,
// gerant } ; inspection : { grilles, aRevoir } et pneus : null si le module
// n'est pas actif ; heure : celle du chargement
export default function BonDetailClient({ bon, vehicule, photo, prevus, nomEntreprise, inventaire, fournisseurs, employes, postesRevenu, comptesTresorerie, clients, sitesPieces, tauxHoraire, coutHoraire, taxes, creditClient, droits, moi, inspection, pneus, paiementEnLigne, heure }) {
  const router = useRouter();
  const relire = () => router.refresh();
  useEffect(() => preparerRecherchePieces(inventaire), [inventaire]);

  // Un bon facturé est figé (tâches, pièces, temps, photos) : seul « Annuler la
  // facture » le débloque
  const facture = bon.facture;
  // Facture comptoir (lib/comptoir.js) : sans véhicule ni poinçon, ses
  // services et sa main-d'œuvre sont des lignes à prix fixe
  const comptoir = !!bon.comptoir;
  const modifiable = droits.modifier && !facture;
  // Les pièces vont toutes sur une même tâche (profil piecesEnHautDuBon, ou
  // facture comptoir) ; sinon, chacune à sa tâche
  const piecesParTache = !CLIENT.piecesEnHautDuBon && !comptoir;

  const { pieces: lignesFixes, taches: tachesDuBon } = separerPiecesSoumission(bon.problemes);
  const { taches, erreurOrdre, deplacer } = useOrdreTaches(bon, tachesDuBon, relire);
  // Facture comptoir : ses pièces d'inventaire vont sur la ligne « Vente au
  // comptoir » (la première au poste Main-d'œuvre), qui n'est montrée que si
  // elle porte du temps ou une note
  const services = comptoir ? taches.filter(estLigneService) : [];
  const ligneDesPieces = (comptoir && taches.find((pr) => !estLigneService(pr))) || taches[0];
  const cartes = comptoir ? taches.filter((pr) => !estLigneService(pr) && (pr.id !== ligneDesPieces?.id || pr.entreesTemps.length > 0 || pr.notes)) : taches;
  const pieces = taches.flatMap((pr) => pr.pieces);

  const chronos = bon.problemes.flatMap((pr) => (pr.entreesTemps || []).filter((t) => !t.fin));
  const maintenant = useMaintenant(heure, chronos.length > 0);
  const etat = etatBon(bon, { chrono: chronos.length > 0 });
  const temps = tachesDuBon.map(tempsTache);
  const faites = temps.reduce((s, t) => s + heuresFaites(t, maintenant), 0);
  const prevues = tachesDuBon.length && tachesDuBon.every((pr) => prevus[pr.id]) ? tachesDuBon.reduce((s, pr) => s + prevus[pr.id], 0) : null;

  const detail = detailTotalBon(bon, tauxHoraire);
  const tps = (detail.total * taxes.tps) / 100, tvq = (detail.total * taxes.tvq) / 100;
  const compte = { ...detail, tps, tvq, totalTaxes: detail.total + tps + tvq };
  const total = facture ? facture.totalAvecTaxes : compte.totalTaxes;
  // Rentabilité : au gérant, sur la facture (pas un retour, négatif) ; avant,
  // selon le profil rentabiliteBonEtSoumission
  const avantTaxes = facture ? facture.totalFacture : CLIENT.rentabiliteBonEtSoumission ? detail.total : 0;

  const actions = useActionsBon({ bon, total, onRafraichir: relire });
  const [panneau, setPanneau] = useState(false); // ouvert par-dessus la page, sur un petit écran
  const [encaisse, setEncaisse] = useState(false);
  const encaisser = () => { setEncaisse(true); setPanneau(true); };
  const principal = droits.modifier ? actionPrincipale({ bon, etat, total, actions, onEncaisser: encaisser }) : null;

  // Une tâche ouverte à la fois : d'abord celle où je travaille, sinon celle
  // où quelqu'un travaille, sinon la première
  const enMarche = (pr, moiSeul) => pr.entreesTemps.some((t) => !t.fin && (!moiSeul || t.employeId === moi));
  const [ouverte, setOuverte] = useState(() => (cartes.find((pr) => enMarche(pr, true)) || cartes.find((pr) => enMarche(pr)) || (facture && cartes.length > 1 ? null : cartes[0]))?.id || null);
  const [nouvelle, setNouvelle] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  // Recherche chez les fournisseurs : null (fermée) ou la pièce de départ. Il
  // faut au moins le NIV, ou la marque et le modèle
  const [recherche, setRecherche] = useState(null);
  const recherchable = !!bon.vehicule && !!(bon.vehicule.niv || (bon.vehicule.marque && bon.vehicule.modele));
  const chercher = modifiable && recherchable ? () => setRecherche("") : null;

  async function agir(url, methode, corps) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(url, methode, corps);
    setEnCours(false);
    if (!res.ok) { setErreur(res.erreur); return null; }
    relire();
    return res.data;
  }
  async function ajouterTache(e) {
    e.preventDefault();
    if (!nouvelle.trim()) return;
    const tache = await agir(`/api/bons/${bon.id}/problemes`, "POST", { description: nouvelle.trim() });
    if (!tache) return;
    setNouvelle("");
    setOuverte(tache.id);
  }
  function supprimerTache(pr) {
    if (window.confirm(`Supprimer la tâche « ${pr.description} » ?${pr.pieces.length ? " Ses pièces retourneront en stock." : ""}`)) agir(`/api/bons/${bon.id}/problemes/${pr.id}`, "DELETE");
  }
  async function supprimerBon() {
    if (!window.confirm(`Supprimer définitivement le bon ${bon.numero} ? Les pièces utilisées seront remises en stock. Cette action est irréversible.`)) return;
    const res = await appeler(`/api/bons/${bon.id}`, "DELETE");
    if (!res.ok) return setErreur(res.erreur);
    router.push("/secretaire");
    router.refresh();
  }
  const autres = [
    droits.envoyer && !facture && !comptoir && { icone: "camion", titre: "Travail en déplacement", detail: "Envoyer un mécanicien chez le client", href: `/gerant/jobs-deplacement?bon=${bon.id}` },
    modifiable && { icone: "poubelle", titre: comptoir ? "Supprimer la facture comptoir" : "Supprimer le bon", danger: true, inactif: enCours, action: supprimerBon },
  ];

  const nom = nomClientBon(bon);
  const montrePieces = droits.modifier && taches.length > 0 && !(facture && pieces.length === 0);
  const noteInterne = CLIENT.noteInterneBon && <NoteInterne bonId={bon.id} note={bon.noteInterne || ""} modifiable={droits.modifier} onRafraichir={relire} />;
  const suivi = {
    etat, comptoir, interne: !!bon.vehiculeVente, qui: [...new Set(chronos.map((t) => t.employe?.nom).filter(Boolean))], depuis: chronos.map((t) => t.debut).sort()[0],
    fait: temps.reduce((s, t) => s + t.fait, 0), datePrevue: bon.datePrevue, pretLe: bon.pretLe, avisLe: bon.avisPretLe, facture,
  };

  return (
    <div className="conteneur-page bon-page">
      <button type="button" className="bon-retour-page" onClick={() => (window.history.length > 1 ? router.back() : router.push(droits.modifier ? "/secretaire" : "/"))}><Icone nom="chevronGauche" taille={14} />Retour</button>
      <BandeauBon bon={bon} etat={etat} titre={comptoir ? nom : vehicule?.libelle || nom} sousTitre={comptoir || !vehicule?.libelle ? null : nom} phrase={phraseFicheBon(suivi, maintenant)} vehicule={vehicule} photo={photo} maintenant={maintenant} peutModifier={droits.modifier} autres={autres} onRafraichir={relire} />
      {facture && <p className="bon-avis"><Icone nom="cadenas" taille={16} /><span>Bon facturé : il se consulte, mais ne se modifie plus.{droits.gerant && " Pour le corriger, annule la facture, sous le total."}</span></p>}
      <BanderoleBo bon={bon} style={{ marginBottom: 12, whiteSpace: "normal" }} />
      <FichiersRendezVous fichiers={bon.rendezVous?.fichiers} style={{ marginBottom: 12 }} />

      <div className="bon-deux">
        <div className={`bon-main${piecesParTache ? "" : " haut"}`}>
          {inspection && !comptoir && <CarteInspection bonId={bon.id} inspections={bon.inspections || []} grilles={inspection.grilles} aRevoir={inspection.aRevoir} modifiable={!facture} comptoir={droits.modifier} />}

          {(montrePieces || lignesFixes.length > 0 || modifiable) && (
            <div className="bon-cote">
              {montrePieces && (
                <PiecesBon
                  bonId={bon.id} pieces={pieces} problemeId={(piecesParTache && taches.find((pr) => pr.id === ouverte) || ligneDesPieces).id}
                  taches={piecesParTache ? taches.map((pr) => ({ id: pr.id, nom: pr.description })) : []}
                  inventaire={inventaire} fournisseurs={fournisseurs} peutCommander={droits.commander} verrouille={!!facture} onRechercherPieces={chercher} onRafraichir={relire}
                />
              )}
              <PiecesHorsInventaire bonId={bon.id} lignes={lignesFixes} modifiable={modifiable} onRafraichir={relire} />
            </div>
          )}

          {/* Écrite, la note se lit avant les travaux (demande de VR Premium) ; vide, elle attend plus bas */}
          {noteInterne && bon.noteInterne && <div className="bon-carte bon-note-lue">{noteInterne}</div>}

          {comptoir && <LignesService bonId={bon.id} lignes={services} postesRevenu={postesRevenu} tauxHoraire={detail.tauxHoraire} coutHoraire={droits.gerant ? coutHoraire : null} modifiable={modifiable} peutRetirer={bon.problemes.length > 1} onRafraichir={relire} />}

          {(cartes.length > 0 || !comptoir) && (
            <section className="bon-carte bon-travaux" aria-label={comptoir ? "Lignes" : "Travaux"}>
              <div className="bon-tete">
                <h2>{comptoir ? "Lignes" : "Travaux"}<small>{cartes.length}</small></h2>
                {faites > 0 && <span className="temps"><span><b>{duree(faites)}</b>{prevues ? ` sur ${duree(prevues)}` : " de travail"}</span><JaugeTemps faites={faites} prevues={prevues} /></span>}
              </div>
              {cartes.map((pr, i) => (
                <TacheBon
                  key={pr.id} tache={pr} index={i} bonId={bon.id} etat={etatTache(bon, pr)} prevues={prevus[pr.id]} maintenant={maintenant}
                  ouverte={ouverte === pr.id} onBasculer={() => setOuverte(ouverte === pr.id ? null : pr.id)}
                  comptoir={comptoir} verrouille={!!facture} droits={droits} moi={moi} employes={employes} postesRevenu={postesRevenu}
                  piecesParTache={piecesParTache} inventaire={inventaire} fournisseurs={fournisseurs} peutCommander={droits.commander}
                  onMonter={!comptoir && i > 0 ? () => deplacer(pr.id, -1) : null} onDescendre={!comptoir && i < cartes.length - 1 ? () => deplacer(pr.id, 1) : null}
                  onSupprimer={(comptoir ? pr.id !== ligneDesPieces?.id : taches.length > 1) ? () => supprimerTache(pr) : null}
                  onRechercherPieces={recherchable ? () => setRecherche(pr.description) : null} onRafraichir={relire}
                />
              ))}
              {erreurOrdre && <p role="alert" className="bon-erreur">{erreurOrdre}</p>}
              {modifiable && !comptoir && (
                <form className="bon-nouvelle" onSubmit={ajouterTache}>
                  <input className="champ" value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} placeholder="Ajouter une tâche…" aria-label="Nouvelle tâche" />
                  <button type="submit" className="bon-bouton plein" disabled={enCours || !nouvelle.trim()}>Ajouter</button>
                </form>
              )}
              {/* Inspection en tâche : le mécanicien l'ouvre de l'horodateur et poinçonne son temps dessus */}
              {modifiable && !comptoir && inspection?.grilles.length > 0 && (
                <p className="bon-en-tache">Ou une inspection à faire en tâche :{inspection.grilles.map((g) => (
                  <button key={g.cle} type="button" className="bon-lien" disabled={enCours} title={`Ajoute la tâche « ${g.titre} » (${pluriel(g.nbPoints, "point")}), à faire de l'horodateur`} onClick={() => agir(`/api/bons/${bon.id}/inspections`, "POST", { grille: g.cle, enTache: true })}>{nomCourtGrille(g.titre)}</button>
                ))}</p>
              )}
            </section>
          )}
          {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}

          <div className="bon-carte bon-reste">
            <PiecesACommander bon={bon} lignes={bon.piecesACommander || []} inventaire={inventaire.filter((p) => !p.estKit)} fournisseurs={fournisseurs} modifiable={droits.modifier} peutCommander={droits.commander} verrouille={!!facture} onRechercher={chercher} />
            {pneus && <CartePneus bonId={bon.id} clientId={bon.clientId} vehiculeId={bon.vehiculeId} {...pneus} modifiable={!facture} comptoir={droits.modifier} />}
            {!bon.noteInterne && noteInterne}
          </div>
        </div>

        <PanneauBon
          bon={bon} etat={etat} compte={compte} taxes={taxes} couts={droits.gerant && avantTaxes > 0 ? coutsBon(bon, coutHoraire) : null} chrono={chronos.length > 0}
          ouvert={panneau} onFermer={() => setPanneau(false)} encaisse={encaisse} setEncaisse={setEncaisse} actions={actions} droits={droits} autres={autres}
          nomEntreprise={nomEntreprise} comptesTresorerie={comptesTresorerie} creditClient={creditClient} clients={clients} tauxDefaut={tauxHoraire} paiementEnLigne={paiementEnLigne}
          onRechercher={CLIENT.rechercheSousVehicule ? chercher : null} onRafraichir={relire}
        />
      </div>

      {/* Petit écran : le total et la suite toujours à portée de main */}
      <div className="bon-bas">
        <button type="button" className="ouvrir" onClick={() => setPanneau(true)}><b>{argent(total)}</b><small>Client et facturation ›</small></button>
        {principal && <button type="button" className="bon-bouton plein" onClick={principal.action} disabled={principal.inactif}><Icone nom={principal.icone} taille={18} />{principal.attente || principal.texte.replace(/ [\d−-].*$/, "")}</button>}
      </div>

      {recherche !== null && (
        <RecherchePieces
          vehicule={bon.vehicule} sites={sitesPieces} pieceInitiale={recherche} onFermer={() => setRecherche(null)}
          resultat={droits.modifier ? { explication: "elle s'ajoute aux pièces à commander du bon.", rendre: (r) => <ResultatPourBon bonId={bon.id} sites={sitesPieces} {...r} /> } : null}
        />
      )}
    </div>
  );
}

// Ordre des tâches refait à la main : montré tout de suite, puis enregistré un
// déplacement à la fois, dans l'ordre des clics ; la page relue remplace cet
// ordre local
function useOrdreTaches(bon, tachesDuBon, relire) {
  const [ordre, setOrdre] = useState(null);
  const [erreurOrdre, setErreurOrdre] = useState("");
  const file = useRef(Promise.resolve());
  const enAttente = useRef(0);
  useEffect(() => setOrdre(null), [bon.problemes]);
  const taches = ordre ? ordre.map((id) => tachesDuBon.find((pr) => pr.id === id)).filter(Boolean) : tachesDuBon;

  function deplacer(id, sens) {
    const ids = deplacerDansListe(taches.map((pr) => pr.id), id, sens);
    setOrdre(ids);
    setErreurOrdre("");
    enAttente.current += 1;
    file.current = file.current.then(async () => {
      const res = await appeler(`/api/bons/${bon.id}/problemes`, "PUT", { taches: ids });
      if (!res.ok) {
        setErreurOrdre(res.erreur);
        setOrdre(null);
      }
      enAttente.current -= 1;
      if (enAttente.current === 0) relire(); // une fois le dernier enregistré
    });
  }
  return { taches, erreurOrdre, deplacer };
}
