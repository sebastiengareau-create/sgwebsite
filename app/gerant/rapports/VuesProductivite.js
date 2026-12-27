"use client";

// Les vues de la Productivité : la journée de chacun (heure par heure, sa
// présence, ce qu'il rapporte et ce qu'il coûte), le travail bon par bon, et la
// rentabilité de chacun sur une période. Styles : .prd, .fdt-rang, globals.css.

import Link from "next/link";
import { numeroCourt, texteHeures, texteOubli } from "@/lib/employesVisuel";
import { libelleHeure } from "@/lib/calendrierVisuel";
import { argent } from "@/lib/format";
import { COULEURS_RATIO, ETATS_JOUR, etatJour, nomEtat, ordonnerJour, ORDRE_JOUR, reperesJour, travauxDuJour } from "@/lib/productiviteVisuel";
import { NIVEAUX_RENTABILITE, niveauRentabilite, tauxMarge } from "@/lib/rentabiliteVisuel";
import { Icone } from "../../components/StyleSection";
import { Av } from "../feuilles-temps/MorceauxFeuilles";
import { M } from "../paie/MorceauxPaie";
import { Frise, Marge, Montant, Pastille, peinture, plage, pourcent } from "./MorceauxProductivite";

const Entete = ({ groupe, n, couleur }) => <p className="mois" style={{ "--c": couleur }}><i className="rond" />{groupe} <span>{n}</span></p>;
const Taux = ({ valeur, couleur }) => <span className="prd-taux" style={{ "--c": couleur }}><b>{pourcent(valeur)}</b><span className="prd-jauge" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, valeur ?? 0))}%` }} /></span></span>;

// Ce qu'il fait, ou ce qu'il a fait
function texteJournee(p, { jour, aujourdhui, nomsRoles }) {
  const enMarche = [...p.entrees, ...p.taches].filter((x) => x.marche);
  if (enMarche.length) return enMarche.map((x) => <span key={x.id} className="en-cours"><Pastille x={x} />{x.genre === "bon" ? `Bon ${numeroCourt(x.bon.numero)}, ${x.travail}` : x.travail}</span>);
  if (p.absent) return nomsRoles[p.role];
  const bons = new Set(p.entrees.map((x) => x.bon.id)).size;
  return [bons ? `${bons} bon${bons > 1 ? "s" : ""}` : "Aucun bon", p.internes > 0.005 && `${texteHeures(p.internes)} à l'interne`, !p.entrees.length && !p.taches.length && jour <= aujourdhui && `${texteHeures(p.heuresJour)} sans poinçon`].filter(Boolean).join(", ");
}

// Les couleurs du jour : ses bons, puis ses tâches internes
function Legende({ personnes }) {
  const { bons, internes } = travauxDuJour(personnes), parNumero = (a, b) => numeroCourt(a.bon.numero).localeCompare(numeroCourt(b.bon.numero), "fr", { numeric: true });
  return (
    <p className="fdt-legende">
      {[...bons].sort(parNumero).map((g) => <span key={g.bon.id} title={[g.bon.client, g.bon.vehicule].filter(Boolean).join(", ")}><i {...peinture(g.lignes[0], true)} />Bon {numeroCourt(g.bon.numero)}</span>)}
      {internes.map((g) => <span key={g.tache.id} title="Tâche interne"><i {...peinture(g.lignes[0], true)} />{g.tache.nom}</span>)}
      <span><i className="ouvert" />Heures ouvertes</span>
    </p>
  );
}

// La journée. personnes : celles trouvées ; tri : un des quatre chiffres, ou
// rien (par groupe) ; contexte : { jour, aujourdhui, fenetre, heures, nomsRoles }
export function VueJournee({ personnes, tri, choisi, onChoisir, contexte }) {
  const { jour, aujourdhui, fenetre } = contexte, liste = ordonnerJour(personnes, tri), ceJour = jour === aujourdhui;
  const Rang = (p) => {
    const etat = etatJour(p), oubli = p.oublis[0];
    return (
      <button key={p.id} id={`prd-${p.id}`} type="button" className={`fdt-rang prd-rang${p.absent ? " absent" : ""}`} aria-current={p.id === choisi || undefined} onClick={() => onChoisir(p.id)}>
        <Av e={p} couleur={ETATS_JOUR[etat].couleur} />
        <span className="qui"><b>{p.nom}</b><small>{oubli ? <span className="voir">{texteOubli(oubli, aujourdhui).court}</span> : texteJournee(p, contexte)}</small></span>
        {p.absent ? <span className="prd-rien">{p.compte ? "Sans poinçon" : ""}</span> : (
          <>
            <Frise p={p} {...contexte} />
            <Taux valeur={p.ratio} couleur={COULEURS_RATIO[p.niveau]} />
            <span className="chiffre revenu"><Montant v={p.revenu} /></span>
            <span className="chiffre cout"><Montant v={p.cout} /></span>
            <Marge revenu={p.revenu} cout={p.cout} />
          </>
        )}
      </button>
    );
  };
  return (
    <>
      <div className="fdt-tete prd-tete" aria-hidden="true">
        <span>Employé</span><span className="heures">{reperesJour(fenetre).map((h) => <i key={h} style={{ left: `${((h - fenetre.debut) / (fenetre.fin - fenetre.debut)) * 100}%` }}>{libelleHeure(h)}</i>)}</span><span>Présence</span><span>Revenu</span><span className="cout">Coût</span><span>Marge</span>
      </div>
      {tri ? liste.map(Rang) : ORDRE_JOUR.map((etat) => {
        const siens = liste.filter((p) => etatJour(p) === etat);
        return siens.length > 0 && <section key={etat}><Entete groupe={nomEtat(etat, { ceJour }).replace(/^A travaillé$/, siens.length > 1 ? "Ont travaillé" : "A travaillé")} n={siens.length} couleur={ETATS_JOUR[etat].couleur} />{siens.map(Rang)}</section>;
      })}
      <Legende personnes={personnes} />
    </>
  );
}

// Le travail du jour, bon par bon, puis les tâches internes. filtre(ligne) :
// les poinçons à montrer
export function VueBons({ personnes, filtre, taux, choisi, onChoisir }) {
  const garder = (l) => l.map((g) => ({ ...g, lignes: g.lignes.filter((x) => filtre(x, g)) })).filter((g) => g.lignes.length), { bons, internes } = travauxDuJour(personnes);
  const [surBons, taches] = [garder(bons), garder(internes)];
  const Ligne = (x) => (
    <button key={x.id} type="button" className="prd-ligne" aria-current={x.p.id === choisi || undefined} onClick={() => onChoisir(x.p.id)}>
      <Av e={x.p} petit /><span><b>{x.p.nom}</b><small>{x.genre === "bon" && x.nbTaches > 1 && <Pastille x={x} />}{x.genre === "bon" ? `${x.nbTaches > 1 ? `${x.rang}. ` : ""}${x.travail}` : x.ajoute ? "Ajouté à la main" : "Poinçonné"}</small></span><span className="quand">{x.suspect ? <em>{plage(x)}</em> : plage(x)}</span><b>{texteHeures(x.heures)}</b>
    </button>
  );
  return (
    <>
      {surBons.map((g) => (
        <section key={g.bon.id} className="prd-bon">
          <header><i {...peinture(g.lignes[0], true)} aria-hidden="true" /><Link href={`/bons/${g.bon.id}`} title="Ouvrir ce bon"><b>Bon {g.bon.numero}</b><small>{[g.bon.client, g.bon.vehicule].filter(Boolean).join(", ")}</small></Link><span><b>{texteHeures(g.heures)}</b><small><M>{argent(g.heures * taux.client, 0)}</M></small></span></header>
          {g.lignes.map(Ligne)}
        </section>
      ))}
      {taches.map((g) => (
        <section key={g.tache.id} className="prd-bon">
          <header><i {...peinture(g.lignes[0], true)} aria-hidden="true" /><span className="nom"><b>{g.tache.nom}</b><small>Tâche interne</small></span><span><b>{texteHeures(g.heures)}</b><small><M>{`−${argent(g.heures * taux.cout, 0)}`}</M></small></span></header>
          {g.lignes.map(Ligne)}
        </section>
      ))}
    </>
  );
}

// La rentabilité de chacun : ce qu'il rapporte, ce que coûte son temps
export function VueRentabilite({ donnees, choisi, onChoisir, nomsRoles }) {
  const max = Math.max(1, ...donnees.flatMap((d) => [d.revenuGenere, d.coutReel]));
  return (
    <>
      <div className="fdt-tete prd-tete" aria-hidden="true"><span>Employé</span><span /><span>Rentabilité</span><span>Revenu</span><span className="cout">Coût</span><span>Marge</span></div>
      {donnees.map((d) => {
        const e = d.employe, taux = tauxMarge(d.marge, d.revenuGenere), n = NIVEAUX_RENTABILITE[niveauRentabilite(taux)];
        return (
          <button key={e.id} id={`prd-${e.id}`} type="button" className="fdt-rang prd-rang" aria-current={e.id === choisi || undefined} onClick={() => onChoisir(e.id)}>
            <Av e={e} couleur={n.couleur} />
            <span className="qui"><b>{e.nom}</b><small>{nomsRoles[e.role]}, {texteHeures(d.heuresFacturables)} sur les bons</small></span>
            <span className="prd-deux" aria-hidden="true"><i className="revenu" style={{ width: `${(d.revenuGenere / max) * 100}%` }} /><i className="cout" style={{ width: `${(d.coutReel / max) * 100}%` }} /></span>
            <Taux valeur={taux} couleur={n.couleur} />
            <span className="chiffre revenu"><Montant v={d.revenuGenere} /></span>
            <span className="chiffre cout"><Montant v={d.coutReel} /></span>
            <Marge revenu={d.revenuGenere} cout={d.coutReel} />
          </button>
        );
      })}
      <p className="fdt-legende"><span><i className="revenu" />Revenu : ses heures sur les bons</span><span><i className="cout" />Coût : ses heures payées</span></p>
    </>
  );
}

export const Vide = ({ icone, children }) => <div className="vide"><span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={icone} taille={26} couleur="var(--success)" /></span><p>{children}</p></div>;
