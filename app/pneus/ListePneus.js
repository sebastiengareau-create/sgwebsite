"use client";

// Les jeux de pneus en rangées : la place, le client et son véhicule, les
// pneus, l'usure du plus usé et ce qu'il y a à faire. Styles : .pn-liste,
// globals.css.

import { imageGenre } from "@/lib/visuelBon";
import { SAISONS } from "@/lib/pneusCalculs";
import { ETATS_PNEUS, couleurUsurePneu, jourCourt, jourHeure, largeurUsure, moisEntrepose, texte32, texteRaisons, texteVehicule } from "@/lib/pneusVisuel";
import { Icone } from "../components/StyleSection";

// etats : id → etatPneus ; vue : ce que la dernière colonne souligne ;
// coches : Set des jeux choisis pour l'impression, ou null
export default function ListePneus({ jeux, etats, etatDe, seuils, vue, choisi, coches, maintenant, onOuvrir }) {
  return (
    <div className="pn-liste">
      <div className="tete"><span>Place</span><span>Client et véhicule</span><span>Pneus</span><span>Usure</span><span>{vue === "REMPLACER" ? "Pourquoi" : "État"}</span></div>
      {jeux.map((j) => {
        const e = etats.get(j.id), montre = ETATS_PNEUS[etatDe?.(j)] || e, coche = coches?.has(j.id);
        const detail = vue === "REMPLACER" ? texteRaisons(e) : vue === "OUBLIES" ? `depuis ${moisEntrepose(j, maintenant)} mois` : montre.nom === ETATS_PNEUS.RDV.nom ? jourHeure(j.rdv.date) : montre.nom === ETATS_PNEUS.RAPPELE.nom ? `le ${jourCourt(j.rappelLe)}` : "";
        return (
          <button key={j.id} type="button" id={`jeu-${j.id}`} aria-current={(!coches && j.id === choisi) || undefined} aria-pressed={coches ? coche : undefined} onClick={() => onOuvrir(j)}>
            <span className="ou">{coches ? <i className={`coche${coche ? " oui" : ""}`}>{coche && <Icone nom="crochet" taille={14} couleur="#fff" />}</i> : <b>{j.statut === "ENTREPOSE" ? j.emplacement || "—" : <Icone nom={ETATS_PNEUS[j.statut].icone} taille={19} />}</b>}<small>{j.numero}</small></span>
            <span className="qui">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {j.vehicule && <img src={imageGenre(j.vehicule.genre)} alt="" />}
              <span><b>{j.client.nom}</b><small>{texteVehicule(j.vehicule)}{j.vehicule?.plaque ? `, ${j.vehicule.plaque}` : ""}</small></span>
            </span>
            <span className="quoi"><b>{j.dimension || "—"}</b><small>{j.quantite} {j.quantite > 1 ? "pneus" : "pneu"} {SAISONS[j.saison]?.deSaison}</small></span>
            <span className="use">{e.usureMin == null ? <small>—</small> : <><b>{texte32(e.usureMin)}</b><u><i style={{ width: largeurUsure(e.usureMin), background: couleurUsurePneu(e.usureMin, seuils) }} /></u></>}</span>
            <span className="fin"><span className="etat" style={{ "--c": montre.couleur }}><Icone nom={montre.icone} taille={13} />{montre.nom}</span>{detail && <small>{detail}</small>}</span>
          </button>
        );
      })}
    </div>
  );
}
