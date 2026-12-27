"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { resume, etapeInspection, ETATS_POINT, avecUnite, nomCourtGrille } from "@/lib/grillesInspection";
import { argent } from "@/lib/format";
import { Icone, Pastille } from "../components/StyleSection";
import { appeler } from "./outilsBon";

// Inspection numérique, en haut du bon (module Inspection, lib/inspections.js) :
// une ligne, avec un bouton par grille pour en commencer une ; dessous, celles
// déjà commencées et où elles en sont. Styles : .bon-insp, globals.css. grilles : celles offertes sur les bons (Paramètres
// → Grilles d'inspection). aRevoir : points notés à surveiller aux visites
// précédentes de ce véhicule (lib/inspections.js, pointsARevoir). modifiable :
// bon pas encore facturé ; comptoir : accès « Opérations ».
export default function CarteInspection({ bonId, inspections, grilles, aRevoir = [], modifiable, comptoir }) {
  const router = useRouter();
  const [choix, setChoix] = useState(false); // en commencer une autre
  const [enCours, setEnCours] = useState(null);
  const [erreur, setErreur] = useState("");
  // Points réglés ici (ajoutés au bon ou écartés) : gardés à l'écran avec leur
  // confirmation, même quand le bon rafraîchi ne les compte plus à revoir
  const [regles, setRegles] = useState([]); // [{ point, action: "ajoute" | "ecarte" }]
  const idsRegles = new Set(regles.map((r) => r.point.id));
  const liste = [...aRevoir.filter((p) => !idsRegles.has(p.id)).map((point) => ({ point })), ...regles];

  if (inspections.length === 0 && !modifiable && liste.length === 0) return null;

  async function regler(point, action) {
    setEnCours(point.id);
    setErreur("");
    const ajoute = action === "ajoute";
    const res = await appeler(`/api/inspections/rappels/${point.id}`, ajoute ? "POST" : "DELETE", ajoute ? { bonId } : undefined);
    setEnCours(null);
    if (!res.ok) return setErreur(res.erreur);
    setRegles((r) => [...r, { point, action }]);
    if (ajoute) router.refresh(); // la tâche apparaît sur le bon
  }

  async function commencer(grille) {
    setEnCours(grille);
    setErreur("");
    const res = await appeler(`/api/bons/${bonId}/inspections`, "POST", { grille });
    if (!res.ok) {
      setEnCours(null);
      return setErreur(res.erreur);
    }
    router.push(`/bons/${bonId}/inspection/${res.data.id}`);
  }

  const aCommencer = modifiable && grilles.length > 0;
  return (
    <section className="bon-carte bon-insp" aria-label="Inspection">
      <div className="ligne">
        <i><Icone nom="listePlate" taille={18} /></i>
        <span><b>Inspection</b><small>{inspections.length > 1 ? `${inspections.length} inspections` : inspections.length ? etapeInspection(inspections[0]).libelle : "Pas commencée"}</small></span>
        {aCommencer && (inspections.length === 0 || choix ? (
          <div>
            {grilles.map((g) => (
              <button key={g.cle} type="button" className="bon-bouton" onClick={() => commencer(g.cle)} disabled={!!enCours} title={`Commencer : ${g.titre}`}>
                {enCours === g.cle ? "Préparation…" : <>{nomCourtGrille(g.titre)}<small>{g.nbPoints} points</small></>}
              </button>
            ))}
          </div>
        ) : <button type="button" className="bon-lien" onClick={() => setChoix(true)}>+ Nouvelle</button>)}
      </div>
      {(inspections.length > 0 || liste.length > 0) && (
        <div className="suite">
          {inspections.map((i) => <LigneInspection key={i.id} bonId={bonId} inspection={i} />)}
          {liste.length > 0 && <h3>À revoir depuis la dernière visite</h3>}
          {liste.map(({ point: p, action }) => (
            <PointARevoir
              key={p.id} point={p} regle={action} enCours={enCours === p.id}
              peutAjouter={comptoir && modifiable} peutEcarter={comptoir}
              onAjouter={() => regler(p, "ajoute")} onEcarter={() => regler(p, "ecarte")}
            />
          ))}
        </div>
      )}
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
    </section>
  );
}

const DATE_COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto" });

function PointARevoir({ point, regle, enCours, peutAjouter, peutEcarter, onAjouter, onEcarter }) {
  const etat = ETATS_POINT[point.etat];
  return (
    <div className={`revoir${regle ? " regle" : ""}`} style={{ borderLeftColor: etat.couleur }}>
      <span>
        <b>{point.recommandation || point.libelle}</b>
        <small>
          <strong style={{ color: etat.couleur }}>{etat.libelle}</strong>
          {point.recommandation ? ` · ${point.libelle}` : ""}{point.mesure ? ` · ${avecUnite(point.mesure, point.unite)}` : ""}
          {` · ${DATE_COURTE.format(new Date(point.date))}, bon ${point.bonNumero}`}
          {point.approbation === "REFUSE" ? " · refusé par le client" : ""}
        </small>
        {point.constat && <small>{point.constat}</small>}
      </span>
      {point.prixEstime != null && <b className="prix">{argent(point.prixEstime)}</b>}
      {regle ? <small className={regle === "ajoute" ? "bon-succes" : undefined}>{regle === "ajoute" ? "Ajouté au bon" : "Écarté : ne reviendra plus"}</small> : (peutAjouter || peutEcarter) && (
        <span className="bon-boutons">
          {peutAjouter && <button type="button" className="bon-bouton" onClick={onAjouter} disabled={enCours}><Icone nom="plus" taille={15} />Ajouter au bon</button>}
          {peutEcarter && <button type="button" className="bon-lien" onClick={onEcarter} disabled={enCours} title="Le point ne reviendra plus (ex. fait ailleurs)">Écarter</button>}
        </span>
      )}
    </div>
  );
}

function LigneInspection({ bonId, inspection }) {
  const r = resume(inspection.points);
  const etape = etapeInspection(inspection);
  const approuves = inspection.points.filter((pt) => pt.approbation === "APPROUVE");
  const aAjouter = approuves.filter((pt) => !pt.problemeId).length;
  const date = new Date(inspection.creeLe).toLocaleDateString("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });

  return (
    <Link href={`/bons/${bonId}/inspection/${inspection.id}`} className="faite">
      <span className="nom"><b>{inspection.titre}</b><small>{date}{inspection.problemeId && ", en tâche"}</small></span>
      <span className="comptes">
        {inspection.statut !== "TERMINEE" && <span>{r.total - r.aVerifier} sur {r.total} vérifiés</span>}
        <Compte couleur="var(--danger)" n={r.URGENT} libelle={`${ETATS_POINT.URGENT.libelle.toLowerCase()}${r.URGENT > 1 && ETATS_POINT.URGENT.libelle === "Urgent" ? "s" : ""}`} />
        <Compte couleur="var(--avertissement)" n={r.SURVEILLER} libelle={ETATS_POINT.SURVEILLER.libelle.toLowerCase()} />
        <Compte couleur="var(--success)" n={r.OK} libelle={ETATS_POINT.OK.libelle === "OK" ? "OK" : ETATS_POINT.OK.libelle.toLowerCase()} />
        {approuves.length > 0 && <span className={aAjouter ? "bon-succes" : undefined}>{approuves.length} approuvé{approuves.length > 1 ? "s" : ""}{aAjouter ? `, ${aAjouter} à ajouter au bon` : ", sur le bon"}</span>}
      </span>
      <Pastille couleur={etape.couleur} fond="var(--surface-alt)">{etape.libelle}</Pastille>
      <Icone nom="chevron" taille={16} />
    </Link>
  );
}

function Compte({ couleur, n, libelle }) {
  return n > 0 && <span><i style={{ background: couleur }} /><b>{n}</b> {libelle}</span>;
}
