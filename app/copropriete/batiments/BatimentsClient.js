"use client";

import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { NavCopro } from "../ui";
import { ListeBatiments } from "../unites/UnitesClient";

export default function BatimentsClient(props) {
  return (
    <div className="conteneur-page">
      <BandeauCopro icone="🏢" titre="Bâtiments" sousTitre="Immeubles de la copropriété, leur plan par étages, stationnements et rangements." />
      <NavCopro actif="/copropriete/batiments" />
      <ListeBatiments {...props} />
    </div>
  );
}
