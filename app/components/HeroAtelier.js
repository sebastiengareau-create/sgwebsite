"use client";

// En-tête illustré de l'atelier (Vue d'ensemble du gérant, Horodateur) : la
// salutation, la journée en chiffres et l'atelier dessiné à partir des bons
// pas encore facturés — chaque véhicule à sa porte ou dans la cour, monté
// sur le pont avec le mécanicien quand un chrono est en marche ; un clic
// ouvre le bon. atelier : { bons, enChrono, nomEntreprise, aVendre } ;
// children : sous les puces (ex. le choix du mois, mes chronos).

import HeroRue from "./HeroRue";
import { AtelierIllustre } from "./AtelierIllustre";
import { SECTEURS } from "@/lib/marque";
import { ETATS_VEHICULE, vehiculesAtelier, dispositionAtelier, vehiculesAVendrePourAtelier } from "@/lib/garageVisuel";

// En-tête de la Vue d'ensemble : le ciel du moment, la salutation, la
// journée de l'atelier en chiffres et l'atelier illustré — une scène plus
// petite sur un téléphone ; chaque véhicule mène à son bon
export default function HeroAtelier({ nomUtilisateur, atelier, vr, visuel, children }) {
  const prenom = (nomUtilisateur || "").trim().split(/\s+/)[0] || "";
  if (!visuel || !atelier) {
    return (
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Bonjour {prenom} 👋</h1>
        {children}
      </div>
    );
  }
  const { portes, cour } = vehiculesAtelier(atelier.bons, atelier.enChrono);
  const aVendre = vehiculesAVendrePourAtelier(atelier.aVendre || []);
  const compte = {};
  for (const v of [...portes, ...cour, ...aVendre]) compte[v.etat] = (compte[v.etat] || 0) + 1;
  const auChrono = new Set(Object.values(atelier.enChrono).flat()).size;
  const s = (n) => (n > 1 ? "s" : "");
  const vehicules = vr ? "VR" : "véhicule";
  const total = portes.length + cour.length;
  const phrase = total === 0
    ? "L'atelier est calme : aucun bon ouvert pour le moment."
    : `Aujourd'hui : ${total} ${vehicules}${vr ? "" : s(total)} au garage${auChrono ? ` · ${auChrono} employé${s(auChrono)} au travail` : ""}${compte.PRET ? ` · ${compte.PRET} prêt${s(compte.PRET)} à repartir` : ""}`;
  const puces = [
    ...(compte.TRAVAIL || compte.COURS ? [`🔧 ${(compte.TRAVAIL || 0) + (compte.COURS || 0)} en cours`] : []),
    ...(compte.ATTENTE ? [`⏱️ ${compte.ATTENTE} en attente`] : []),
    ...(compte.PRET ? [`✅ ${compte.PRET} prêt${s(compte.PRET)}`] : []),
    ...(compte.VENTE ? [`🏷️ ${compte.VENTE} ${vehicules}${vr ? "" : s(compte.VENTE)} à vendre`] : []),
  ];
  const couleur = (SECTEURS[vr ? "premium" : "garage"] || SECTEURS.garage).couleur;
  // [classe, portes, places par rangée de la cour, VR à vendre] : une
  // vingtaine de bons tiennent dans la grande scène, le téléphone en montre
  // un échantillon de chaque état
  const scenes = [["atelier-large", vr ? 6 : 8, 7, vr ? 3 : 4], ["atelier-etroite", 3, 2, 1]];
  return (
    <>
      <HeroRue
        visuel={{ ...visuel, prenom }} badge={vr ? "🚐 ATELIER VR" : "🔧 ATELIER"} phrase={phrase} puces={puces}
        scene={scenes.map(([classe, maxPortes, maxParRangee, maxVente]) => {
          const d = dispositionAtelier({ portes, cour }, { maxPortes, maxParRangee });
          const cachees = d.cachees;
          return (
            <div key={classe} className={classe}>
              <AtelierIllustre
                cle={classe} portes={d.portes} cour={d.fond} devant={d.devant} maxPortes={maxPortes} vr={vr} couleurEnseigne={couleur}
                aVendre={aVendre.slice(0, maxVente)} hrefVente={(v) => `/secretaire/inventaire/vehicules/${v.id}`}
                nomEntreprise={atelier.nomEntreprise} moment={visuel.moment} saison={visuel.saison} mois={visuel.mois} hrefDe={(v) => `/bons/${v.id}`}
              />
              {cachees > 0 && (
                <a href="/secretaire" style={{ position: "absolute", right: 12, top: 4, fontSize: 12, fontWeight: 800, color: "#fff", background: "rgba(30,20,10,0.6)", padding: "4px 10px", borderRadius: 999, textDecoration: "none" }}>
                  + {cachees} autre{s(cachees)} →
                </a>
              )}
            </div>
          );
        })}
      >
        {children}
      </HeroRue>
      {total + aVendre.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "6px 14px", margin: "0 4px 14px", fontSize: 12, color: "var(--text-muted)" }}>
          <span style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
            {Object.entries(ETATS_VEHICULE).filter(([code]) => compte[code]).map(([code, e]) => (
              <span key={code} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: e.couleur }} />
                {e.label} ({compte[code]})
              </span>
            ))}
          </span>
          <span>Touche un {vr ? "VR" : "véhicule"} pour ouvrir son bon{aVendre.length ? " ou sa fiche de vente" : ""}</span>
        </div>
      )}
    </>
  );
}
