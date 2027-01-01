"use client";

// À côté de la liste des véhicules à vendre : celui choisi (ce qu'il a coûté,
// son prix, ce qu'il reste à faire avant de le vendre) ou la fiche d'un
// nouveau. Sa fiche complète : [id]. Styles : .veh-*, globals.css.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { argent, nombre } from "@/lib/format";
import { ETATS_VENTE, coutantDe, etatVente, margeDe, nomCourt, phraseVehicule, prixDe, profitDe } from "@/lib/vehiculesVenteVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import ChampsVehicule, { VEHICULE_VIDE } from "../../../components/ChampsVehicule";
import Panneau, { envoyer } from "../../../components/PanneauApercu";
import { Icone } from "../../../components/StyleSection";
import { ClicheVehicule, CreditPhoto } from "../../FicheVehicule";
import { usePhotoModele } from "../../usePhotoModele";

const PAGE = "/secretaire/inventaire/vehicules";

// La photo d'une de ses arrivées à l'atelier, sinon du même modèle, sinon un dessin
export function PhotoVente({ v }) {
  const modele = usePhotoModele(v.photo ? null : { annee: v.vehicule.annee, marque: v.vehicule.marque, modele: v.vehicule.modele, genre: v.genre, voisins: v.voisins });
  return <div className="veh-photo"><ClicheVehicule vehicule={{ genre: v.genre }} photo={v.photo} modele={modele} /><CreditPhoto photo={v.photo} modele={modele} pas="celui-ci" /></div>;
}

// Achat, bons faits dessus, total, prix et ce qu'il reste
export function CompteVehicule({ v }) {
  const profit = profitDe(v);
  return (
    <dl className="veh-compte">
      <div><dt>Achat</dt><dd>{argent(v.coutantAchat)}</dd></div>
      {v.bons.map((b) => <div key={b.id}><dt><Link href={`/bons/${b.id}`}>Bon {b.numero}</Link>{b.problemes[0] && <small>{b.problemes[0].description}</small>}</dt><dd>{b.facture ? argent(b.facture.statut === "ANNULEE" ? 0 : b.facture.totalFacture) : <em>À facturer</em>}</dd></div>)}
      <div className="total"><dt>Coûtant{v.vente ? " à la vente" : ""}</dt><dd>{argent(coutantDe(v))}</dd></div>
      <div><dt>{v.vente ? "Vendu, avant taxes" : "Prix demandé, avant taxes"}</dt><dd>{prixDe(v) > 0 ? argent(prixDe(v)) : "Pas encore"}</dd></div>
      {profit !== null && <div className={`reste${profit < 0 ? " perte" : ""}`}><dt>{profit < 0 ? "Perte" : "Profit"}{v.vente ? "" : " prévu"}</dt><dd>{argent(Math.abs(profit))}<small>{nombre(Math.abs(margeDe(v)), 0)} % du prix</small></dd></div>}
    </dl>
  );
}

// Le bouton de la situation, puis les autres
export function gestesVehicule(v, peutBon) {
  const ouvert = v.bons.find((b) => !b.facture), base = `${PAGE}/${v.id}`;
  if (v.vente) return [v.vente.statut === "PAYEE" ? null : { cle: "encaisser", nom: "Encaisser", icone: "crochet", href: `${base}?faire=encaisser` }, { cle: "facture", nom: "Imprimer la facture", icone: "imprimante", href: `${base}/facture`, dehors: true }].filter(Boolean);
  return [
    ouvert && peutBon ? { cle: "facturer", nom: `Facturer le bon ${ouvert.numero}`, icone: "document", href: `/bons/${ouvert.id}` } : v.prixDemande > 0 ? { cle: "vendre", nom: "Vendre", icone: "crochet", href: `${base}?faire=vendre` } : { cle: "modifier", nom: "Mettre un prix", icone: "crayon", href: `${base}?faire=modifier` },
    peutBon && { cle: "bon", nom: "Nouveau bon", icone: "outils", href: `${base}?faire=bon` },
    (v.prixDemande > 0 || ouvert) && { cle: "modifier", nom: "Modifier", icone: "crayon", href: `${base}?faire=modifier` },
  ].filter(Boolean);
}

export function ApercuVehicule({ v, ouvert, peutBon, maintenant, onFermer }) {
  const e = ETATS_VENTE[etatVente(v)], [principal, ...autres] = gestesVehicule(v, peutBon);
  const dehors = (g) => (g.dehors ? { target: "_blank", rel: "noopener" } : {});
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={nomCourt(v)} sous={[v.numero, v.vehicule.plaque].filter(Boolean).join(" · ")} couleur={e.couleur} classe="veh-apercu"
      badge={<span className={`facture-statut ${e.classe}`}><Icone nom={e.icone} taille={13} />{e.nom}</span>}>
      <div className="corps">
        <PhotoVente v={v} />
        <section><p className="ntf-mot">{phraseVehicule(v, maintenant)}</p></section>
        <section><CompteVehicule v={v} /></section>
        {(v.description || v.vehicule.niv || v.provenance) && (
          <section>
            {v.description && <p className="veh-description">{v.description}</p>}
            {v.vehicule.niv && <p>NIV {v.vehicule.niv}</p>}
            {v.provenance && <p>Provenance : {v.provenance}</p>}
          </section>
        )}
      </div>
      <div className="pied">
        <Link className="principal" href={principal.href} {...dehors(principal)}><Icone nom={principal.icone} taille={18} />{principal.nom}</Link>
        {autres.length > 0 && <div className="autres">{autres.map((g) => <Link key={g.cle} href={g.href} {...dehors(g)}><Icone nom={g.icone} taille={16} />{g.nom}</Link>)}</div>}
        <div className="liens"><Link href={`${PAGE}/${v.id}`}>Ouvrir sa fiche</Link></div>
      </div>
    </Panneau>
  );
}

export const FICHE_VIDE = { coutantAchat: "", prixDemande: "", dateAchat: "", provenance: "", kilometrage: "", description: "" };

export function NouveauVehicule({ ouvert, onFermer }) {
  const router = useRouter();
  const [vehicule, setVehicule] = useState(VEHICULE_VIDE);
  const [fiche, setFiche] = useState(FICHE_VIDE);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const champ = (cle) => ({ className: "champ", value: fiche[cle], onChange: (e) => setFiche((f) => ({ ...f, [cle]: e.target.value })) });

  async function creer(ev) {
    ev.preventDefault();
    setErreur("");
    setOccupe(true);
    try {
      const { id } = await envoyer("/api/vehicules-a-vendre", "POST", { ...fiche, vehicule });
      router.push(`${PAGE}/${id}`);
    } catch (e) {
      setErreur(e.message);
      setOccupe(false);
    }
  }

  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Nouveau véhicule à vendre" sous="Il entre en stock à son coûtant d'achat">
      <form className="ntf-form veh-form" onSubmit={creer}>
        <div className="corps">
          <ChampsVehicule valeur={vehicule} onChange={setVehicule} sansKilometrage />
          <div className="deux">
            <label>Payé (avant taxes)<input inputMode="decimal" placeholder="0,00" {...champ("coutantAchat")} /></label>
            <label>Prix demandé<input inputMode="decimal" placeholder="Plus tard au besoin" {...champ("prixDemande")} /></label>
            <label>Date d&apos;achat<input type="date" max="9999-12-31" {...champ("dateAchat")} /></label>
            <label>Kilométrage<input inputMode="numeric" {...champ("kilometrage")} /></label>
          </div>
          <label>Acheté de<input placeholder="Vendeur, encan, échange…" {...champ("provenance")} /></label>
          <label>Description <i>(facultative)</i><textarea rows={3} placeholder="Équipement, état…" {...champ("description")} /></label>
        </div>
        <div className="pied">
          {erreur && <p className="refus" role="alert">{erreur}</p>}
          <button type="submit" className="principal" disabled={occupe || !vehicule.marque || !vehicule.modele}><Icone nom="crochet" taille={18} />{occupe ? "Un instant…" : vehicule.marque && vehicule.modele ? `Ajouter ${libelleVehicule(vehicule)}` : "Choisis la marque et le modèle"}</button>
        </div>
      </form>
    </Panneau>
  );
}
