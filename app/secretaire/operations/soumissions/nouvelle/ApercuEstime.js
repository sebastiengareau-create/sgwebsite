"use client";

// À côté du formulaire d'une soumission : le véhicule, les travaux et le total
// avec les taxes, comme sur une facture ; la rentabilité (gérant) ; le bouton,
// et l'envoi au client une fois créée. Même panneau que le nouveau bon
// (.nbon-apercu) ; au téléphone, il suit le formulaire et garde le total.

import { argent } from "@/lib/format";
import BoutonEnvoiCourriel from "../../../../components/BoutonEnvoiCourriel";
import { Icone } from "../../../../components/StyleSection";
import TableauRentabilite from "../../../../components/TableauRentabilite";
import FicheVehicule, { DerniereVisite } from "../../../FicheVehicule";
import { VignetteTravail } from "../../../nouveau/TravauxDuBon";
import { useFicheVehicule } from "../../../nouveau/useFicheVehicule";

const heures = (n) => `${String(n).replace(".", ",")} h`;
const ENVOI = { flex: "1 1 100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, minHeight: 44, fontSize: 14, fontWeight: 700, background: "var(--surface)", borderRadius: 10, fontFamily: "inherit" };

// totaux : { temps, taux, mainOeuvre, pieces, avantTaxes, tps, tvq, total } ;
// rentabilite : { coutPieces, coutHoraire, sansCoutant }, ou faux
export default function ApercuEstime({ soumission, client, telephone, vehicule, libelle, taches, totaux: t, taxes, rentabilite: r, erreur, confirmation, enCours }) {
  const fiche = useFicheVehicule(vehicule);
  return (
    <aside className="facture-apercu bon-apercu nbon-apercu" aria-label="La soumission">
      <header><div><h2>{soumission ? `Soumission ${soumission.numero}` : "Nouvelle soumission"}</h2><span>{soumission ? "Enregistre avant de l'envoyer ou de l'imprimer" : "Son numéro se donne à la création"}</span></div></header>
      <div className="corps">
        <div className="tel-non">
          <FicheVehicule client={{ nom: client || "Client à choisir", telephone }} vehicule={fiche?.vehicule || null} photo={fiche?.photo || null} sans={libelle} />
          <DerniereVisite visite={fiche?.derniere} />
          <div className="prevus">
            <h3>Travaux{taches.length > 0 && <small>{taches.length}</small>}</h3>
            {taches.length ? <ul>{taches.map((x) => <li key={x.id}><VignetteTravail texte={x.description} /><span>{x.description}</span>{Number(x.tempsEstime) > 0 && <em>{heures(x.tempsEstime)}</em>}</li>)}</ul> : <p>Ils s&apos;ajoutent ici à mesure que tu les écris.</p>}
          </div>
        </div>
        <div className="totaux">
          <div><span>Main-d&apos;œuvre, {heures(t.temps)} à {argent(t.taux)}</span><span>{argent(t.mainOeuvre)}</span></div>
          <div><span>Pièces</span><span>{argent(t.pieces)}</span></div>
          <div className="total"><span>Avant les taxes</span><span>{argent(t.avantTaxes)}</span></div>
          <div title={taxes.tpsNumero ? `No ${taxes.tpsNumero}` : undefined}><span>TPS, {String(taxes.tps).replace(".", ",")} %</span><span>{argent(t.tps)}</span></div>
          <div title={taxes.tvqNumero ? `No ${taxes.tvqNumero}` : undefined}><span>TVQ, {String(taxes.tvq).replace(".", ",")} %</span><span>{argent(t.tvq)}</span></div>
          <div className="solde"><span>Total estimé</span><span>{argent(t.total)}</span></div>
        </div>
        {r && (
            <TableauRentabilite
              titre="Rentabilité soumission" document="de la soumission"
              coutPieces={r.coutPieces} coutMainOeuvre={t.temps * r.coutHoraire}
              libelleMainOeuvre={`Coût main-d'œuvre (${heures(t.temps)} estimées × ${argent(r.coutHoraire)} coûtant horaire)`}
              avantTaxes={t.avantTaxes} style={{ margin: "0 16px 16px" }}
              note={r.sansCoutant > 0 ? `${r.sansCoutant} pièce${r.sansCoutant > 1 ? "s" : ""} hors inventaire sans coûtant connu — comptée${r.sansCoutant > 1 ? "s" : ""} à 0 $ dans les dépenses.` : null}
            />
          )}
      </div>
      <div className="pied">
        {erreur && <p className="refus" role="alert">{erreur}</p>}
        {confirmation && <p className="fait" role="status"><Icone nom="crochet" taille={16} />{confirmation}</p>}
        <button type="submit" className="principal" disabled={enCours}><Icone nom="crochet" taille={19} />{enCours ? "Enregistrement…" : soumission ? "Enregistrer les modifications" : "Créer la soumission"}</button>
        {soumission && <div className="envoi"><BoutonEnvoiCourriel url={`/api/soumissions/${soumission.id}/envoyer`} courrielDefaut={soumission.client?.courriel} libelle={<><Icone nom="courriel" taille={17} />Envoyer par courriel</>} style={ENVOI} /></div>}
      </div>
    </aside>
  );
}
