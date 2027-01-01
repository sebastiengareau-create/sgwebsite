// Bilan : ce que l'entreprise a d'un côté, ce qu'elle doit et ce qui lui reste
// de l'autre. Un clic sur un compte ouvre son grand livre.

import { argent, nombre } from "@/lib/format";
import { rond } from "@/lib/comptaVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { RienIci } from "../../../components/CadrePage";
import { Section } from "../../../components/PiecesPage";
import { Parts } from "../../../components/TableauPage";
import PageCompta from "../PageCompta";

const BLEU = "#2563a8", AMBRE = "#b7791f", VERT = "#2f8f4f", ROUGE = "#c0392b", C = "/gerant/comptabilite";

// total : 100 % (sans pourcentage si un compte est dans le négatif) ; lignes : [{ id, numero, nom, solde }]
export function lignesComptes(lignes, total) {
  const max = Math.max(...lignes.map((l) => Math.abs(l.solde)), 1), pourcent = total > 0 && lignes.every((l) => l.solde >= 0);
  return lignes.map((l) => ({ cle: l.numero, avant: l.id && l.numero, nom: l.nom, href: l.id && `${C}/${l.id}`, valeur: argent(l.solde), note: pourcent ? `${nombre((l.solde / total) * 100, 0)} %` : "", part: Math.abs(l.solde) / max }));
}

export default function BilanClient({ lignes, resultatNetCumule }) {
  const genre = (type) => lignes.filter((l) => l.type === type && l.solde !== 0).sort((a, b) => b.solde - a.solde);
  const somme = (liste) => liste.reduce((s, l) => s + l.solde, 0);
  const actifs = genre("ACTIF"), passifs = genre("PASSIF"), capitaux = [...genre("CAPITAUX_PROPRES"), ...(resultatNetCumule !== 0 ? [{ numero: "RESULTAT", nom: "Résultat accumulé", solde: resultatNetCumule }] : [])];
  const actif = somme(actifs), passif = somme(passifs), propre = somme(capitaux), ecart = actif - passif - propre, juste = Math.abs(ecart) < 0.01;
  const papiers = [
    { id: "actif", href: "#actif", entete: "Bilan", nom: "Ce que tu as", detail: pluriel(actifs.length, "compte"), montant: rond(actif), texte: `Actif : ${argent(actif)}` },
    { id: "passif", href: "#passif", entete: "Bilan", nom: "Ce que tu dois", detail: pluriel(passifs.length, "compte"), montant: rond(passif), texte: `Passif : ${argent(passif)}` },
    { id: "capitaux", href: "#capitaux", entete: "Bilan", nom: "Ce qui reste", detail: "Capitaux propres", montant: rond(propre), tampon: juste ? "Équilibré" : "Écart", couleur: juste ? "#1f7a3d" : "#a5352a", texte: `Capitaux propres : ${argent(propre)}` },
  ];
  return (
    <PageCompta actif="bilan" bandeau={{ titre: "Bilan", phrase: actifs.length || passifs.length ? `Aujourd'hui, tu as ${argent(actif)} et tu dois ${argent(passif)}. ${juste ? "Les deux côtés s'équilibrent." : `Il y a un écart de ${argent(Math.abs(ecart))} entre les deux côtés.`}` : "Rien aux livres encore.", papiers }}
      cartes={<>
        <CarteBarres icone="banque" teinte={BLEU} titre="Actif" valeur={argent(actif)} note="ce que tu as" barres={[]} href="#actif" />
        <CarteBarres icone="document" teinte={AMBRE} titre="Passif" valeur={argent(passif)} note="ce que tu dois" barres={[]} href="#passif" />
        <CarteBarres icone="balance" teinte={propre < 0 ? ROUGE : VERT} titre="Capitaux propres" valeur={argent(propre)} note="ce qui reste à l'entreprise" barres={[]} href="#capitaux" />
        <CarteBarres icone={juste ? "crochet" : "alerte"} teinte={juste ? VERT : ROUGE} titre="Équilibre" valeur={juste ? "Juste" : argent(Math.abs(ecart))} note={juste ? "actif = passif + capitaux" : "d'écart à trouver"} barres={[]} />
      </>}>
      {actifs.length || passifs.length ? (
        <div className="abo-colonnes">
          <div><Section id="actif" icone="banque" titre="Actif" droite={<b>{argent(actif)}</b>}><Parts lignes={lignesComptes(actifs, actif)} couleur={BLEU} /></Section></div>
          <div>
            <Section id="passif" icone="document" titre="Passif" droite={<b>{argent(passif)}</b>}><Parts lignes={lignesComptes(passifs, passif)} couleur={AMBRE} vide="Aucune dette." /></Section>
            <Section id="capitaux" icone="balance" titre="Capitaux propres" droite={<b>{argent(propre)}</b>}><Parts lignes={lignesComptes(capitaux, propre)} couleur={propre < 0 ? ROUGE : VERT} /></Section>
          </div>
        </div>
      ) : <section className="bon-carte"><RienIci icone="balance">Ta première facture fera paraître les chiffres ici.</RienIci></section>}
    </PageCompta>
  );
}
