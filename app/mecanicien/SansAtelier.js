import { estGerantOuDev } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mesEnvois, monQuart } from "@/lib/tableauHorodateur";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { VARIANTE_SECTEUR } from "../components/BandeauSection";
import HeroRue from "../components/HeroRue";
import SceneDeclinaison from "../components/SceneDeclinaison";
import { TEINTES, CarteLien, Pastille, TitrePanneau, stylePanneau, Avatar } from "../components/StyleSection";
import SectionTachesInternes from "./SectionTachesInternes";
import MonQuart from "./MonQuart";

// Horodateur d'une installation sans atelier (ex. la Ferme, sections du garage
// retirées) : les quarts et les tâches internes, sous la scène de la
// déclinaison (sans elle au téléphone) ; ni bons de travail, ni bons à venir.
// Le garage et le VR ont HorodateurClient.js.
export default async function SansAtelier({ session }) {
  const estGerant = estGerantOuDev(session);
  const [taches, quart, { envoyees, avertir }, { nomEntreprise }] = await Promise.all([
    prisma.tacheInterne.findMany({
      where: { actif: true }, orderBy: { creeLe: "asc" },
      select: { id: true, nom: true, entreesTemps: { select: { id: true, employeId: true, debut: true, fin: true, employe: { select: { nom: true } } } } },
    }),
    monQuart(session), mesEnvois(session), obtenirInfosEntreprise(),
  ]);
  const poincons = taches.flatMap((t) => t.entreesTemps.filter((e) => !e.fin).map((e) => ({ ...e, tache: t.nom })));
  const mesChronos = poincons.filter((t) => t.employeId === session.id).length, nbEquipe = poincons.length;
  const visuel = momentQuebec();
  const puce = { display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 999, background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.22)", whiteSpace: "nowrap", fontSize: 12.5, fontWeight: 700, textShadow: "none" };
  return (
    <div className="conteneur-page">
      <div className="hor-scene"><HeroRue
        visuel={{ ...visuel, prenom: (session.nom || "").trim().split(/\s+/)[0] }} badge="⏱️ HORODATEUR"
        phrase={estGerant ? "Qui est au travail, en ce moment." : "Pointe ton quart et tes tâches de la journée."}
        scene={<SceneDeclinaison variante={VARIANTE_SECTEUR} moment={visuel.moment} saison={visuel.saison} mois={visuel.mois} nomEntreprise={nomEntreprise} hauteurMax={230} cle="horodateur" />}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          <span style={{ ...puce, background: (estGerant ? nbEquipe : mesChronos) > 0 ? "rgba(63,174,90,0.55)" : puce.background }}>
            ⏱️ {estGerant ? `${nbEquipe} poinçonné${nbEquipe > 1 ? "s" : ""} en ce moment` : `${mesChronos} chrono${mesChronos > 1 ? "s" : ""} à moi en marche`}
          </span>
        </div>
      </HeroRue>
      <div style={{ height: 14 }} /></div>

      {(envoyees > 0 || avertir) && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          {envoyees > 0 && (
            <CarteLien
              href="/mes-taches" icone="presse" teinte={TEINTES.ambre}
              label={`${envoyees} tâche${envoyees > 1 ? "s" : ""} t'${envoyees > 1 ? "ont" : "a"} été envoyée${envoyees > 1 ? "s" : ""}`}
              detail="Voir mes tâches"
            />
          )}
          {avertir && <CarteLien href="/mes-taches" icone="cloche" teinte={TEINTES.bleu} label="Active les notifications" detail="Pour être averti quand un bon t'est envoyé" />}
        </div>
      )}

      {quart && <MonQuart travail={quart.travail} coupure={quart.coupure} nbChronos={mesChronos} />}

      <div style={{ height: 8 }} />

      <SectionTachesInternes taches={taches} monId={session.id} />

      {estGerant && (
        <div style={stylePanneau}>
          <TitrePanneau
            icone="horloge" teinte={TEINTES.vert} titre="Poinçons actifs"
            sousTitre={nbEquipe === 0 ? "Personne n'est poinçonné actuellement." : "Qui travaille sur quoi, en ce moment."}
            droite={<Pastille couleur="var(--success)" fond="var(--success-fond)">{nbEquipe}</Pastille>}
          />
          {poincons.map((t, i) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
              <Avatar nom={t.employe.nom} taille={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{t.employe.nom}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.tache}</div>
              </div>
              <Pastille couleur="var(--success)" fond="var(--success-fond)">En cours</Pastille>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
