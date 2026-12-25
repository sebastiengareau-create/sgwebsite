"use client";

// Image, étapes d'un bon, carte du tableau et rangée de la liste, dans les
// Clients. Styles : .carte-piece, .jauge, .inv-rangs et .cli-*, globals.css.

import { ETATS_CLIENT as ETATS, carteClient, etatsDe, facturesEnRetard, nomCourtVehicule, nomVehicule, quandAttendu, totalDu, vehiculeEtat } from "@/lib/clientsVisuel";
import { estVr } from "@/lib/client";
import { argent } from "@/lib/format";
import { imageGenre } from "@/lib/visuelBon";
import { Icone } from "../../components/StyleSection";

export const PALE = `color-mix(in srgb, ${ETATS.DOIT.couleur} 28%, var(--surface))`;
const PAS = { FAIT: "fini", VIF: "encours", COMMENCE: "encours" };

// La vraie photo du véhicule quand il y en a une au dossier, sinon le dessin
// de son genre ; sans véhicule : une silhouette
export function ImageVehicule({ v }) {
  if (!v) return <Icone nom="personne" taille={22} couleur="#7c838c" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={v.photo ? "vraie" : undefined} src={v.photo ? v.photo.src : imageGenre(v.genre)} alt="" loading="lazy" decoding="async" />;
}

// Un trait par travail du bon : plein quand il est fait, rayé quand il est
// commencé
export const EtapesBon = ({ travaux = [] }) => (travaux.length ? <span className="cli-pas" aria-hidden="true">{travaux.slice(0, 12).map((t, i) => <i key={i} className={PAS[t.etat]} />)}</span> : null);

// Une barre par facture impayée, en rouge plein si elle est en retard
function JaugeFactures({ c, maintenant }) {
  const tard = facturesEnRetard(c, maintenant), total = totalDu(c);
  return <span className="jauge parts" aria-hidden="true">{c.du.slice(0, 12).map((f) => <i key={f.id} style={{ width: `${(f.solde / total) * 100}%`, background: tard.includes(f) ? ETATS.DOIT.couleur : PALE }} />)}</span>;
}

// choisie : montrée dans l'aperçu ; pareil : le même client, choisi dans une
// autre colonne
export function CarteClient({ c, etat, maintenant, choisie, pareil, onClick }) {
  const v = vehiculeEtat(c, etat);
  const { gauche, droite, ton } = carteClient(c, etat, maintenant);
  return (
    <button type="button" id={`client-${c.id}-${etat}`} className={`carte-atelier carte-piece${pareil ? " pareil" : ""}`} aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo"><ImageVehicule v={v} /></span>
      <span className="qui"><b>{c.nom}</b><span className="ref" title={nomVehicule(v)}>{nomCourtVehicule(v, estVr) || "Véhicule à préciser"}</span></span>
      {etat === "CHEZ" && <EtapesBon travaux={c.bons[0].travaux} />}
      {etat === "DOIT" && <JaugeFactures c={c} maintenant={maintenant} />}
      <span className="bas"><small className={ton}>{gauche}</small><b>{droite}</b></span>
    </button>
  );
}

const pastille = (c, e, maintenant) => (e === "DOIT" ? `Doit ${argent(totalDu(c), 0)}` : e === "ATTENDU" ? `Attendu ${quandAttendu(c.rdv.date, maintenant)}` : ETATS[e].pastille);

export function RangeesClients({ clients, maintenant, choisi, onOuvrir }) {
  const plusGros = Math.max(...clients.map((c) => c.paye || 0), 1);
  return (
    <div className="inv-rangs fourn-rangs cli-rangs">
      {clients.map((c) => {
        const v = vehiculeEtat(c, etatsDe(c)[0]), autres = (c.vehicules?.length || 0) - 1, etats = etatsDe(c);
        return (
          <button key={c.id} type="button" id={`client-${c.id}`} onClick={() => onOuvrir(c)} aria-current={c.id === choisi || undefined} style={{ "--c": "transparent" }}>
            <span className="im"><ImageVehicule v={v} /></span>
            <span className="quoi"><b>{c.nom}</b><small>{nomVehicule(v) || "Aucun véhicule au dossier"}{autres > 0 && ` et ${autres} autre${autres > 1 ? "s" : ""}`}</small></span>
            <span className="ou">{c.telephone || "—"}<small>{c.ville}</small></span>
            <span className="etat">{(etats.length ? etats : ["JOUR"]).map((e) => <i key={e} style={{ "--c": e === "DOIT" && !facturesEnRetard(c, maintenant).length ? ETATS.CHEZ.couleur : ETATS[e].couleur }}>{pastille(c, e, maintenant)}</i>)}</span>
            <span className="nb"><b>{argent(c.paye || 0, 0)}</b><span className="jauge" style={{ "--c": ETATS.ATTENDU.couleur }} aria-hidden="true"><u style={{ width: `${((c.paye || 0) / plusGros) * 100}%` }} /></span></span>
          </button>
        );
      })}
    </div>
  );
}
