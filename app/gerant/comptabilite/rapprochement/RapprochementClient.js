"use client";

// Conciliation : comparer le relevé de la banque à ses livres. Coche ce qui est
// sur le relevé ; quand le solde concorde, enregistre, et les lignes cochées ne
// se changent plus. Ce qui n'est pas coché est encore en circulation.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { jourEcrit, rond, texteEcriture } from "@/lib/comptaVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { ChampRecherche } from "../../../components/BarreListe";
import CarteBarres from "../../../components/CarteBarres";
import { Cote, Liste, Rang, RienIci } from "../../../components/CadrePage";
import { Champ, Details, Icone, Link, dateCourte, envoyer, useAgir } from "../../../components/PiecesPage";
import PageCompta from "../PageCompta";

const VERT = "#2f8f4f", ROUGE = "#c0392b", AMBRE = "#b7791f", BLEU = "#2563a8", C = "/gerant/comptabilite";
const signe = (m) => `${m >= 0 ? "+" : "−"}${argent(Math.abs(m))}`, somme = (l) => l.reduce((s, x) => s + x.montant, 0);

export default function RapprochementClient({ comptesTresorerie, compteId, categorie, soldeOuverture, lignes, historique, releveSuggere }) {
  const router = useRouter();
  const [solde, setSolde] = useState(releveSuggere ? releveSuggere.solde.toFixed(2) : "");
  const [date, setDate] = useState(releveSuggere?.date || dateAujourdhuiQuebec);
  const [vue, setVue] = useState("circulation");
  const [recherche, setRecherche] = useState("");
  const { agir, occupe, message } = useAgir();

  // Seules les lignes datées jusqu'au relevé comptent ; les autres attendent le prochain
  const periode = lignes.filter((l) => l.dateStr <= date), cochees = periode.filter((l) => l.rapproche), circulation = periode.filter((l) => !l.rapproche), apres = lignes.length - periode.length;
  const concilie = soldeOuverture + somme(cochees), ecart = solde === "" ? null : Number(solde) - concilie, concorde = ecart !== null && Math.abs(ecart) < 0.01;
  const banque = comptesTresorerie.find((c) => c.id === compteId), carte = categorie === "CARTE_CREDIT", mots = motsRecherche(recherche);
  const montrees = (vue === "circulation" ? circulation : cochees).filter((l) => !mots.length || correspondRecherche(mots, l.description, l.ecriture, l.numero, l.dateStr, String(Math.abs(l.montant)), argent(Math.abs(l.montant))));

  const cocher = (l) => agir(l.id, () => envoyer(`/api/comptabilite/lignes/${l.id}`, "PATCH", { rapproche: !l.rapproche }));
  const finir = () => window.confirm(`Enregistrer la conciliation au ${jourEcrit(date)} ? ${cochees.length > 1 ? `Les ${cochees.length} lignes cochées ne se changeront plus.` : "Ce qui est coché ne se changera plus."}`) && agir("finir", () => envoyer("/api/comptabilite/rapprochement", "POST", { compteTresorerieId: compteId, dateRapprochement: date, soldeReleve: solde }), "Conciliation enregistrée.").then((d) => d && setSolde(""));
  const annuler = (h) => window.confirm("Annuler cette conciliation ? Ses lignes pourront être changées ; elles restent cochées.") && agir("annuler", () => envoyer(`/api/comptabilite/rapprochement/${h.id}`, "DELETE"), "Conciliation annulée.");

  const papiers = [
    { id: "releve", href: "#lignes", entete: dateCourte(date), nom: banque?.nom, detail: "Selon la banque", montant: solde === "" ? "?" : rond(Number(solde)), tampon: concorde ? "Ça concorde" : "À concilier", couleur: concorde ? "#1f7a3d" : "#8a5a10", texte: "Le relevé de la banque" },
    { id: "livres", href: "#lignes", entete: "Tes livres", nom: "Coché", detail: pluriel(cochees.length, "ligne"), montant: rond(concilie), texte: "Le solde concilié" },
    { id: "circulation", href: "#lignes", entete: "Tes livres", nom: "En circulation", detail: pluriel(circulation.length, "ligne"), montant: rond(somme(circulation)), texte: "Pas encore à la banque" },
  ];
  const phrase = concorde ? "Ça concorde avec le relevé : enregistre la conciliation." : solde === "" ? "Entre le solde de ton relevé, puis coche ce qui y paraît." : `Il reste un écart de ${argent(Math.abs(ecart))} : coche ce qui paraît sur le relevé.`;
  return (
    <PageCompta actif="rapprochement" message={message}
      bandeau={{ decor: "releves", titre: "Conciliation bancaire", phrase, papiers }}
      boutons={<Link className="bouton-bandeau second" href={`${C}/transactions-bancaires?compte=${compteId || ""}`}><Icone nom="document" taille={17} /><span>Importer le relevé</span></Link>}
      cartes={<>
        <CarteBarres icone="banque" teinte={BLEU} titre={carte ? "Dû selon la banque" : "Selon la banque"} valeur={solde === "" ? "À entrer" : argent(Number(solde))} note={`au ${dateCourte(date)}`} barres={[]} />
        <CarteBarres icone="livre" teinte={BLEU} titre="Solde concilié" valeur={argent(concilie)} note={`${cochees.length} sur ${periode.length} cochées`} actif={vue === "cochees"} onClick={() => setVue("cochees")} barres={[]} />
        <CarteBarres icone={concorde ? "crochet" : "alerte"} teinte={concorde ? VERT : ecart === null ? AMBRE : ROUGE} titre="Écart" valeur={ecart === null ? "À voir" : argent(ecart)} note={concorde ? "ça concorde" : "doit arriver à zéro"} barres={[]} />
        <CarteBarres icone="horloge" teinte={AMBRE} titre="En circulation" valeur={argent(somme(circulation))} note="aux livres, pas à la banque" actif={vue === "circulation"} onClick={() => setVue("circulation")} barres={[]} />
      </>}>
      <div id="lignes" className="adm-ancre">
        <Liste nom="Écritures à concilier" vue={vue} onVue={setVue} vues={[["circulation", "À cocher", circulation.length], ["cochees", "Cochées", cochees.length], ["passees", "Conciliations", historique.length]]}
          recherche={vue !== "passees" && <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Nom, montant…" label="Chercher une écriture" />}
          apercu={
            <Cote titre="Ton relevé" sous={banque?.nom} couleur={concorde ? VERT : ecart === null ? AMBRE : ROUGE}>
              <div className="corps">
                <section className="abo-champs deux">
                  {comptesTresorerie.length > 1 && <Champ label="Compte" large><select className="champ" value={compteId || ""} onChange={(e) => router.push(`${C}/rapprochement?compte=${e.target.value}`)}>{comptesTresorerie.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></Champ>}
                  <Champ label="Date du relevé"><input className="champ" type="date" max="9999-12-31" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Champ>
                  <Champ label={carte ? "Solde dû" : "Solde du relevé"}><input className="champ" type="number" step="0.01" inputMode="decimal" placeholder="0,00" value={solde} onChange={(e) => setSolde(e.target.value)} /></Champ>
                </section>
                <section><Details paires={[["Dernière conciliation", argent(soldeOuverture)], ["Lignes cochées", signe(somme(cochees))], ["Solde concilié", argent(concilie)], ["Écart", ecart !== null && argent(ecart)]]} /></section>
                <section><Details paires={[["En circulation", argent(somme(circulation))], ["Selon tes livres", argent(concilie + somme(circulation))]]} />
                  {ecart !== null && !concorde && <p className="doux">S&apos;il manque quelque chose, comme des frais de banque, <Link href={`${C}/ecriture-manuelle`}>ajoute l&apos;écriture</Link>.</p>}</section>
              </div>
              <div className="pied"><button type="button" className="bon-bouton grand plein" disabled={!concorde || !!occupe} onClick={finir}>{occupe === "finir" ? "Un instant…" : "Enregistrer la conciliation"}</button></div>
            </Cote>
          }>
          {vue !== "passees" && montrees.map((l) => (
            <label key={l.id} className="cpt-coche" aria-busy={occupe === l.id}>
              <input type="checkbox" checked={l.rapproche} disabled={occupe === l.id} onChange={() => cocher(l)} />
              <span><b>{texteEcriture(l.description)}</b><small>{dateCourte(l.dateStr)}, {l.numero}{l.ecriture && `, ${texteEcriture(l.ecriture)}`}</small></span>
              <strong className={l.montant >= 0 ? "plus" : undefined}>{signe(l.montant)}</strong>
            </label>
          ))}
          {vue !== "passees" && !montrees.length && <RienIci icone={mots.length ? "loupe" : "crochet"}>{mots.length ? "Aucune écriture ne correspond." : vue === "circulation" ? "Tout est coché jusqu'à cette date." : "Rien de coché encore."}</RienIci>}
          {vue !== "passees" && apres > 0 && <p className="cpt-reste">{apres > 1 ? `${apres} écritures datées` : "Une écriture datée"} après le {jourEcrit(date)} : au prochain relevé.</p>}
          {vue === "passees" && historique.map((h, i) => (
            <div key={h.id} className="cpt-passee">
              <Rang icone="crochet" couleur={Math.abs(h.ecart) < 0.01 ? VERT : ROUGE} titre={`Au ${dateCourte(h.dateRapprochement)}`} sous={h._count.lignes ? `${pluriel(h._count.lignes, "ligne")} à l'abri des changements` : "Ancienne conciliation"} etat={Math.abs(h.ecart) < 0.01 ? "Ça concorde" : `Écart de ${argent(h.ecart)}`} montant={argent(h.soldeReleve)} />
              {i === 0 && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => annuler(h)}>Annuler</button>}
            </div>
          ))}
          {vue === "passees" && !historique.length && <RienIci icone="calendrier">Aucune conciliation encore.</RienIci>}
        </Liste>
      </div>
    </PageCompta>
  );
}
