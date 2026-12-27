"use client";

// Ses dernières paies : la fin de la période et le net ; un clic ouvre le talon

import Link from "next/link";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { Icone } from "../../../components/StyleSection";

export default function PaiesEmploye({ paies, maintenant }) {
  return (
    <section className="bon-carte" id="paies">
      <header className="bon-tete"><i><Icone nom="document" taille={17} /></i><h2>Paies récentes</h2></header>
      {paies.length ? (
        <ul>
          {paies.map((p) => (
            <li key={p.id} className={p.statut === "CORRIGEE" ? "corrigee" : undefined}>
              <Link href={`/gerant/paie/${p.id}/talon`} title="Voir le talon"><span>{p.typePaie === "VACANCES" ? "Vacances, " : "Période au "}{dateFacture(p.periodeFin, maintenant)}{p.statut === "CORRIGEE" && <small>Corrigée</small>}</span><b>{argent(p.salaireNet)}</b><Icone nom="chevron" taille={16} /></Link>
            </li>
          ))}
        </ul>
      ) : <p className="rien">Aucune paie encore.</p>}
    </section>
  );
}
