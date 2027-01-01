// Journal des fermetures : chaque mois fermé, par qui et quand, et pourquoi il
// a été rouvert s'il l'a été.

import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { cleMois, titreMois } from "@/lib/comptaVisuel";
import { dateHeure } from "@/lib/datesCourtes";
import CarteBarres from "../../../../components/CarteBarres";
import { Rang, RienIci } from "../../../../components/CadrePage";
import { Icone } from "../../../../components/StyleSection";
import PageCompta from "../../PageCompta";

const VERT = "#2f8f4f", ROUGE = "#c0392b", BLEU = "#2563a8", C = "/gerant/comptabilite/fermeture";

export default function HistoriqueFermeturesClient({ lignes }) {
  const rouverts = lignes.filter((l) => l.reouverture).length, nom = (p) => titreMois(cleMois(p.annee, p.mois)), adresse = (p) => `${C}/${p.annee}/${p.mois}`;
  const papiers = lignes.slice(0, 3).map(({ fermeture: f, reouverture: r, periode }) => ({ id: f.id, href: adresse(periode), entete: "Livres", nom: nom(periode), detail: `par ${f.parNom}`, tampon: r ? "Rouvert" : "Fermé", couleur: r ? "#a5352a" : "#1f7a3d", texte: `${nom(periode)}, fermé par ${f.parNom}` }));
  return (
    <PageCompta actif="fermeture" bandeau={{ titre: "Journal des fermetures", phrase: lignes.length ? `${pluriel(lignes.length, "fermeture")}, la plus récente d'abord. ${rouverts ? `${rouverts > 1 ? `${rouverts} ont été rouvertes` : "Une a été rouverte"} ensuite, avec la raison.` : "Aucune n'a été rouverte."}` : "Aucun mois n'a encore été fermé.", papiers }}
      boutons={<Link className="bouton-bandeau second" href={C}><Icone nom="chevronGauche" taille={18} /><span>Les mois</span></Link>}
      cartes={<>
        <CarteBarres icone="cadenas" teinte={BLEU} titre="Fermetures" valeur={lignes.length} note="au total" barres={[]} />
        <CarteBarres icone="crochet" teinte={VERT} titre="Toujours fermées" valeur={lignes.length - rouverts} note="jamais rouvertes" barres={[]} />
        <CarteBarres icone="echange" teinte={rouverts ? ROUGE : VERT} titre="Rouvertes" valeur={rouverts} note="avec leur raison" barres={[]} />
        <CarteBarres icone="calendrier" teinte={BLEU} titre="Dernière fermeture" valeur={lignes[0] ? nom(lignes[0].periode) : "Aucune"} note={lignes[0] ? `par ${lignes[0].fermeture.parNom}` : "pour l'instant"} barres={[]} />
      </>}>
      <section className="factures-liste bons-liste" aria-label="Fermetures">
        {lignes.map(({ fermeture: f, reouverture: r, periode }) => <Rang key={f.id} href={adresse(periode)} icone={r ? "echange" : "cadenas"} couleur={r ? ROUGE : VERT} titre={nom(periode)} sous={<>Fermé le {dateHeure(f.creeLe)} par {f.parNom}{r && <><br />Rouvert le {dateHeure(r.creeLe)} par {r.parNom} : {r.motif}</>}</>} etat={r ? "Rouvert" : "Fermé"} />)}
        {!lignes.length && <RienIci icone="cadenas">Aucun mois fermé pour l&apos;instant.</RienIci>}
      </section>
    </PageCompta>
  );
}
