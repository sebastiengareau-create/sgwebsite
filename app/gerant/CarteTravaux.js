"use client";

// Vue d'ensemble (profil depotsTravauxEnCours) : la carte des bons en attente
// et en cours, avec les dépôts reçus sur ceux-ci et de qui ils viennent. Sous
// les quatre chiffres, dans les trois vues. r : resumeTravaux
// (lib/ensembleVisuel.js) ; liens : la personne a accès aux bons. Styles : .ens-travaux, globals.css.

import { useState } from "react";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { useMontants } from "../components/Montants";
import { Icone } from "../components/StyleSection";

const MAX = 3; // dépôts nommés d'abord ; les autres au clic

export default function CarteTravaux({ r, liens }) {
  const { argent } = useMontants();
  const [tous, setTous] = useState(false);
  const { attente, cours, depots } = r, reste = depots.bons.length - MAX;
  const montres = tous || reste <= 1 ? depots.bons : depots.bons.slice(0, MAX); // jamais « et 1 autre » pour un seul de caché
  const bloc = (classe, href, contenu) => (liens ? <Link className={classe} href={href}>{contenu}</Link> : <div className={classe}>{contenu}</div>);
  return (
    <section className="ens-travaux" aria-label="Travaux en cours et dépôts reçus">
      <div className="bande">
        {bloc("somme", "/secretaire", (
          <>
            <span className="rond"><Icone nom="outils" taille={20} couleur="#fff" /></span>
            <span className="dit"><span>Travaux en cours</span><b>{argent(r.total, 0)}</b><small>À ce jour, avant taxes{r.internes > 0 && `, sans ${r.internes > 1 ? `les ${r.internes} bons internes` : "le bon interne"}`}</small></span>
          </>
        ))}
        {bloc("etape", "/secretaire?statut=EN_ATTENTE", <><span><i style={{ background: "#c98a0c" }} />En attente</span><b>{attente.n}</b><small>{attente.planifies ? `dont ${pluriel(attente.planifies, "planifié")}` : attente.n ? "à commencer" : "aucun bon"}</small></>)}
        {bloc("etape", "/secretaire?statut=EN_COURS", <><span><i style={{ background: "#2f6fbf" }} />En cours</span><b>{cours.n}</b><small>{cours.prets ? `dont ${pluriel(cours.prets, "prêt")} à facturer` : cours.n ? "à l'atelier" : "aucun bon"}</small></>)}
        <div className={`depots${depots.total > 0 ? "" : " vide"}`}>
          <span className="dit"><span><Icone nom="banque" taille={16} />Dépôts reçus</span><b>{argent(depots.total)}</b><small>{depots.total > 0 ? `sur ${pluriel(depots.bons.length, "bon")}` : "aucun sur ces bons"}</small></span>
          {montres.length > 0 && (
            <ul>
              {montres.map((b) => {
                const contenu = <><span>{b.client}</span><b>{argent(b.montant)}</b></>;
                return <li key={b.id}>{liens ? <Link href={`/bons/${b.id}`} title={`Bon ${b.numero}`}>{contenu}</Link> : <span title={`Bon ${b.numero}`}>{contenu}</span>}</li>;
              })}
              {reste > 1 && <li><button type="button" aria-expanded={tous} onClick={() => setTous(!tous)}>{tous ? "En montrer moins" : `Voir les ${reste} autres`}</button></li>}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
