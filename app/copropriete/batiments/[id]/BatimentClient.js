"use client";

import { avecRappels } from "@/lib/memosCalculs";
import FilMemos from "@/app/components/FilMemos";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import PhotoBatiment from "../../../components/PhotoBatiment";
import { FacadeIllustree } from "../../../components/RueIllustree";
import { adresseComplete } from "@/lib/photoBatiment";
import { adresseComplete as adresseLisible } from "@/lib/adresse";
import { etatUnite, ETATS_UNITE, batimentsPourRue } from "@/lib/coproprieteVisuel";
import { TYPES_ESPACE, MODES_ESPACE, STATUTS_DEMANDE, STATUTS_TRAVAIL, argent, pourcent, libelle, trouver, nomsProprietaires } from "@/lib/coproprieteCalculs";
import { champsUnite, champsBatiment } from "../../unites/UnitesClient";
import { NavCopro, Retour, Section, Formulaire, BoutonTexte, BoutonSupprimer, Vide, PastilleCode, Statistique, valeursDe } from "../../ui";
import { PlanEtages, LegendePlan } from "../../PlanUnites";


export default function BatimentClient({ batiment: b, batiments, soldes, retards = {}, duCeMois, demandesDe, vueRue, visuel, memos, rappelsFen = {}, memosUnites = {} }) {
  const etats = Object.fromEntries(b.unites.map((u) => [u.id, etatUnite({ enRetard: retards[u.id] || 0, demandes: demandesDe[u.id] || 0, proprietaires: u.proprietes.length })]));
  const infos = avecRappels(Object.fromEntries(b.unites.map((u) => [u.id, { etat: etats[u.id], texte: [`Unité ${u.numero}`, nomsProprietaires(u), ETATS_UNITE[etats[u.id]].toLowerCase()].filter(Boolean).join(" · ") }])), rappelsFen);
  const facade = batimentsPourRue([b], b.unites)[0];
  const quoteParts = b.unites.reduce((s, u) => s + (u.quotePart || 0), 0);
  const cotisations = b.unites.reduce((s, u) => s + (duCeMois[u.id] || 0), 0);
  const enRetard = b.unites.filter((u) => etats[u.id] === "RETARD").length;
  const habitables = b.unites.filter((u) => u.type === "LOGEMENT" || u.type === "COMMERCIAL").length;
  return (
    <div className="conteneur-page">
      <div style={{ marginBottom: 10 }}><Retour href="/copropriete/unites?onglet=BATIMENTS">Bâtiments</Retour></div>
      <BandeauCopro icone="🏢" titre={b.nom} sousTitre={adresseLisible(b) || "Plan par étages, unités, stationnements et rangements du bâtiment."} />
      <NavCopro actif="/copropriete/unites" />
      <PhotoBatiment
        urlApi={`/api/copropriete/batiments/${b.id}/photo`} photoLe={b.photo?.ajouteeLe} adresse={adresseComplete(b)} vueRue={vueRue} hauteur={220}
        illustration={visuel && <FacadeIllustree immeuble={facade} infos={infos} moment={visuel.moment} saison={visuel.saison} hauteur={220} />}
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={b.unites.length} label={`Unité${b.unites.length > 1 ? "s" : ""}${habitables !== b.unites.length ? ` · ${habitables} habitable${habitables > 1 ? "s" : ""}` : ""}`} teinte="var(--bleu)" />
        <Statistique
          valeur={pourcent(quoteParts)} label="Quotes-parts du bâtiment"
          teinte={Math.abs(quoteParts - 100) > 0.001 && b.unites.length ? "var(--danger)" : "var(--accent)"}
          note={Math.abs(quoteParts - 100) > 0.001 && b.unites.length ? "devraient faire 100 %" : undefined}
        />
        <Statistique valeur={argent(cotisations)} label="Cotisations du mois" teinte="var(--success)" />
        <Statistique valeur={enRetard} label="Unités en retard" teinte={enRetard ? "var(--danger)" : "var(--success)"} />
      </div>
      <Plan batiment={b} etats={etats} soldes={soldes} rappelsFen={rappelsFen} memosUnites={memosUnites} />
      <Fiche batiment={b} />
      <Espaces batiment={b} />
      <Ouverts batiment={b} />
      {memos && <FilMemos {...memos} libelle={b.nom} />}
      {batiments.length > 1 && (
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 14px" }}>
          Autres bâtiments : {batiments.filter((x) => x.id !== b.id).map((x, i) => <span key={x.id}>{i > 0 && " · "}<Link href={`/copropriete/batiments/${x.id}`} style={{ color: "var(--accent)", fontWeight: 700 }}>{x.nom}</Link></span>)}
        </p>
      )}
    </div>
  );
}

function Plan({ batiment: b, etats, soldes, rappelsFen = {}, memosUnites = {} }) {
  const [ajout, setAjout] = useState(false);
  return (
    <Section titre="Plan du bâtiment" droite={<BoutonTexte onClick={() => setAjout((v) => !v)}>{ajout ? "Annuler" : "+ Unité"}</BoutonTexte>}>
      {ajout && <Formulaire champs={champsUnite([])} extra={{ batimentId: b.id }} url="/api/copropriete/unites" bouton={`Ajouter l'unité à ${b.nom}`} onFini={() => setAjout(false)} />}
      {b.unites.length === 0 ? <Vide>Aucune unité dans ce bâtiment : ajoute ses unités avec leur étage (« RC », « 2 », « Sous-sol »…) pour dessiner le plan.</Vide> : (
        <>
          <LegendePlan etats={etats} memosUnites={memosUnites} />
          <PlanEtages unites={b.unites} etats={etats} soldes={soldes} rappelsFen={rappelsFen} memosUnites={memosUnites} />
        </>
      )}
    </Section>
  );
}

function Fiche({ batiment: b }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  const ligne = (label, valeur) => valeur != null && valeur !== "" && <div className="ligne-info"><span>{label}</span><span>{valeur}</span></div>;
  return (
    <Section titre="Fiche" droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : "Modifier"}</BoutonTexte>}>
      {edition ? (
        <>
          <Formulaire cadre={false} champs={champsBatiment} initial={valeursDe(b, champsBatiment)} url={`/api/copropriete/batiments/${b.id}`} methode="PATCH" onFini={() => setEdition(false)} />
          <div style={{ marginTop: 10 }}>
            <BoutonSupprimer url={`/api/copropriete/batiments/${b.id}`} confirmation={`Supprimer ${b.nom} ? Ses unités resteront, sans bâtiment ; ses budgets sont supprimés (les cotisations déjà générées restent).`} onFini={() => router.push("/copropriete/unites?onglet=BATIMENTS")}>Supprimer le bâtiment</BoutonSupprimer>
          </div>
        </>
      ) : (
        <>
          {ligne("Adresse", adresseLisible(b) || "—")}
          {ligne("Étages", b.nbEtages)}
          {ligne("Construit en", b.anneeConstruction)}
          {ligne("Construit par", b.entrepreneur)}
          {b.notes && <p style={{ fontSize: 13, whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{b.notes}</p>}
        </>
      )}
    </Section>
  );
}

function Espaces({ batiment: b }) {
  if (b.espaces.length === 0) return null;
  return (
    <Section titre="Stationnements et rangements" droite={<Link href="/copropriete/unites?onglet=ESPACES" style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>Gérer</Link>}>
      {b.espaces.map((e) => (
        <div key={e.id} className="ligne-info">
          <span>{trouver(TYPES_ESPACE, e.type)?.icone} <strong>{e.numero}</strong>{e.emplacement && <span style={{ color: "var(--text-muted)" }}> · {e.emplacement}</span>} <span style={{ color: "var(--text-muted)", fontSize: 12 }}>· {libelle(MODES_ESPACE, e.mode).toLowerCase()}</span></span>
          <span>{e.unite ? <Link href={`/copropriete/unites/${e.unite.id}`} style={{ color: "var(--accent)" }}>Unité {e.unite.numero}</Link> : <span style={{ color: "var(--success)" }}>Libre</span>}</span>
        </div>
      ))}
    </Section>
  );
}

// Demandes de réparation et bons de travail ouverts dans le bâtiment
function Ouverts({ batiment: b }) {
  return (
    <Section titre="Demandes et travaux en cours" droite={<Link href="/copropriete/entretien" style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>Entretien</Link>}>
      {b.demandes.length + b.travaux.length === 0 ? <Vide>Aucune demande ni aucun bon de travail ouvert.</Vide> : (
        <>
          {b.demandes.map((d) => (
            <Link key={d.id} href={`/copropriete/demandes/${d.id}`} className="ligne-info ligne-pastilles" style={{ textDecoration: "none", color: "inherit", gap: 8 }}>
              <span style={{ minWidth: 0 }}>🛠️ {d.numero} {d.titre} <span style={{ color: "var(--text-muted)", fontSize: 12 }}>· {d.unite ? `unité ${d.unite.numero}` : "parties communes"}</span></span>
              <PastilleCode liste={STATUTS_DEMANDE} code={d.statut} />
            </Link>
          ))}
          {b.travaux.map((t) => (
            <Link key={t.id} href={`/copropriete/travaux/${t.id}`} className="ligne-info ligne-pastilles" style={{ textDecoration: "none", color: "inherit", gap: 8 }}>
              <span style={{ minWidth: 0 }}>🧾 {t.numero} {t.titre} <span style={{ color: "var(--text-muted)", fontSize: 12 }}>· {t.unite ? `unité ${t.unite.numero}` : "parties communes"}</span></span>
              <PastilleCode liste={STATUTS_TRAVAIL} code={t.statut} />
            </Link>
          ))}
        </>
      )}
    </Section>
  );
}
