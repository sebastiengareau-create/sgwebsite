"use client";

// Les relevés d'emploi : ceux à terminer, ceux transmis, et à côté de quoi en
// préparer un au départ de quelqu'un.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { RAISONS } from "@/lib/releveEmploiCalculs";
import CarteBarres from "../../../components/CarteBarres";
import { Cote, Liste, Rang, RienIci } from "../../../components/CadrePage";
import { Champ, dateCourte, envoyer, useAgir } from "../../../components/PiecesPage";
import { Avatar } from "../../../components/StyleSection";
import PagePaie from "../PagePaie";

const C = { AMBRE: "#b7791f", VERT: "#2f8f4f", BLEU: "#2563a8", ROUGE: "#c0392b" };
const jour = (d) => dateCourte(`${d.slice(0, 10)}T17:00:00Z`);

export default function RelevesClient({ releves, employes }) {
  const router = useRouter(), { agir, occupe, message } = useAgir();
  const [vue, setVue] = useState("tous"), [employeId, setEmployeId] = useState("");
  const aFinir = releves.filter((r) => r.statut !== "TRANSMIS"), transmis = releves.filter((r) => r.statut === "TRANSMIS"), avec = new Set(releves.map((r) => r.employe.id)), partis = employes.filter((e) => !e.actif && !avec.has(e.id));
  const liste = { tous: releves, finir: aFinir, transmis }[vue];
  const creer = async (e) => { e.preventDefault(); const d = await agir("creer", () => envoyer("/api/paie/releves-emploi", "POST", { employeId })); if (d) router.push(`/gerant/paie/releves-emploi/${d.id}`); };
  return (
    <PagePaie actif="releves-emploi" message={message}
      bandeau={{ decor: "lettres", titre: "Relevés d'emploi", phrase: aFinir.length ? `${pluriel(aFinir.length, "relevé")} à terminer, pour ${aFinir.slice(0, 2).map((r) => r.employe.nom).join(" et ")}.` : partis.length ? `${partis[0].nom} n'est plus actif et n'a pas de relevé.` : "Au départ de quelqu'un, son relevé se prépare avec ses paies.",
        papiers: [...aFinir, ...transmis].slice(0, 3).map((r) => ({ id: r.id, href: `/gerant/paie/releves-emploi/${r.id}`, entete: "Relevé d'emploi", nom: r.employe.nom, detail: RAISONS[r.raison] || "Raison à choisir", tampon: r.statut === "TRANSMIS" ? "Transmis" : "À terminer", couleur: r.statut === "TRANSMIS" ? C.VERT : C.AMBRE, texte: `Relevé de ${r.employe.nom}` })) }}
      cartes={<>
        <CarteBarres icone="crayon" teinte={C.AMBRE} titre="À terminer" valeur={aFinir.length} note="pas encore dans RE Web" actif={vue === "finir"} onClick={() => setVue(vue === "finir" ? "tous" : "finir")} barres={[]} />
        <CarteBarres icone="crochet" teinte={C.VERT} titre="Transmis" valeur={transmis.length} note={transmis.length ? `le dernier pour ${transmis[0].employe.nom.split(" ")[0]}` : "aucun encore"} actif={vue === "transmis"} onClick={() => setVue(vue === "transmis" ? "tous" : "transmis")} barres={[]} />
        <CarteBarres icone="sortie" teinte={partis.length ? C.ROUGE : C.BLEU} titre="Partis sans relevé" valeur={partis.length} note={partis.length ? partis.map((e) => e.nom.split(" ")[0]).slice(0, 3).join(", ") : "personne n'attend"} barres={[]} />
        <CarteBarres icone="horloge" teinte={C.BLEU} titre="Délai" valeur="5 jours" note="après la fin de la dernière paie" barres={[]} />
      </>}>
      <Liste nom="Relevés d'emploi" vue={vue} onVue={setVue} vues={[["tous", "Tous", releves.length], ["finir", "À terminer", aFinir.length], ["transmis", "Transmis", transmis.length]]}
        apercu={(
          <Cote titre="Nouveau relevé" sous="Préparé avec ses paies">
            <div className="corps"><section>
              {employes.length ? <form id="releve" onSubmit={creer}><Champ label="Pour qui ?"><select className="champ" required value={employeId} onChange={(e) => setEmployeId(e.target.value)}><option value="">Choisir</option>{employes.map((e) => <option key={e.id} value={e.id}>{e.nom}{e.actif ? "" : " (inactif)"}</option>)}</select></Champ></form> : <p className="doux">Personne n&apos;a encore de paie versée.</p>}
              <p className="doux" style={{ marginTop: 9 }}>Dates, heures et gains assurables viennent des paies versées. Tu les vérifies, tu choisis la raison du départ, puis tu téléverses le fichier dans RE Web.</p>
            </section></div>
            {employes.length > 0 && <div className="pied"><button type="submit" form="releve" className="bon-bouton grand plein" disabled={!employeId || !!occupe}>{occupe ? "Un instant…" : "Préparer le relevé"}</button></div>}
          </Cote>
        )}>
        {liste.map((r) => <Rang key={r.id} href={`/gerant/paie/releves-emploi/${r.id}`} image={<Avatar nom={r.employe.nom} taille={38} />} titre={r.employe.nom} sous={`Dernier jour payé : ${jour(r.dernierJourPaye)}. ${RAISONS[r.raison] || "Raison à choisir"}`} etat={r.statut === "TRANSMIS" ? "Transmis" : "À terminer"} etatCouleur={r.statut === "TRANSMIS" ? C.VERT : C.AMBRE} etatSous={r.numeroSerie || undefined} />)}
        {!liste.length && <RienIci icone="document">{releves.length ? "Rien ici." : "Aucun relevé encore."}</RienIci>}
      </Liste>
    </PagePaie>
  );
}
