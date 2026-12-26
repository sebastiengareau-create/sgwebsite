"use client";

// Les gestes de l'Horodateur : démarrer ou arrêter un chrono (bon ou tâche
// interne), pointer son arrivée, sa pause, son dîner ou son départ, ajouter une
// photo à un travail. Un seul à la fois, et la page se relit après chacun : les
// boutons restent bloqués jusque-là, un double clic ne relance rien.

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { compresserImage } from "@/lib/images";
import { useChoixPhoto } from "../components/ChoixPhoto";

const AFFICHE_MS = 6000;
const QUARTS = { arrivee: "Arrivée pointée. Bonne journée.", diner: "Bon dîner.", pause: "Bonne pause.", retour: "Te revoilà au poste.", depart: "Départ pointé. Bonne fin de journée." };

async function envoyer(adresse, corps) {
  const res = await fetch(adresse, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  const data = (await res?.json().catch(() => null)) || {};
  if (!res?.ok) throw new Error(data.erreur || "Pas de réponse du serveur. Réessaie.");
  return data;
}

// → { occupe : ce qui se fait (« tache:… », « interne:… », « quart:… »,
// « photo:… »), bloque, avis : { texte, alerte }, fermerAvis, poinconner,
// interne, pointer, photo, element (le choix de la photo, à poser une fois) }
export function usePoincons() {
  const router = useRouter(), enCours = useRef(false), cible = useRef(null);
  const [occupe, setOccupe] = useState(""), [avis, setAvis] = useState(null), [relit, relire] = useTransition();
  useEffect(() => {
    if (!avis || avis.alerte) return;
    const minuterie = setTimeout(() => setAvis(null), AFFICHE_MS);
    return () => clearTimeout(minuterie);
  }, [avis]);

  async function agir(cle, geste) {
    if (enCours.current || relit) return false;
    enCours.current = true;
    setAvis(null);
    setOccupe(cle);
    let fait = true;
    try {
      setAvis({ texte: await geste() });
    } catch (e) {
      fait = false;
      setAvis({ texte: e.message, alerte: true });
    }
    enCours.current = false;
    setOccupe("");
    relire(() => router.refresh());
    return fait;
  }
  // arreter : ce que la page montrait quand on a cliqué ; le serveur s'y tient,
  // même si le chrono a été démarré ou arrêté ailleurs entre-temps
  const chrono = (cle, adresse, nom, arreter) => agir(cle, async () => {
    await envoyer(adresse, { action: arreter ? "arreter" : "demarrer" });
    return `${arreter ? "Chrono arrêté" : "Chrono en marche"} : ${nom}.`;
  });
  const photo = useChoixPhoto((fichiers) => {
    const { bonId, tacheId } = cible.current;
    // Envoyées une à une, arrêt à la première refusée : les précédentes restent
    agir(`photo:${tacheId}`, async () => {
      for (const f of fichiers) await envoyer(`/api/bons/${bonId}/photos`, { problemeId: tacheId, dataUrl: await compresserImage(f) });
      return `${pluriel(fichiers.length, "photo")} ajoutée${fichiers.length > 1 ? "s" : ""} au bon.`;
    });
  }, { multiple: true });

  return {
    occupe, bloque: !!occupe || relit, avis, fermerAvis: () => setAvis(null), element: photo.element,
    poinconner: (tache, arreter) => chrono(`tache:${tache.id}`, `/api/taches/${tache.id}/poinconner`, tache.nom, arreter),
    interne: (tache, arreter) => chrono(`interne:${tache.id}`, `/api/taches-internes/${tache.id}/poinconner`, tache.nom, arreter),
    pointer(action, nbChronos) {
      if (action === "depart" && !window.confirm(nbChronos > 0 ? "Pointer ton départ ? Tes chronos en cours seront arrêtés." : "Pointer ton départ ?")) return;
      agir(`quart:${action}`, async () => {
        const { chronosArretes: n } = await envoyer("/api/quarts/pointer", { action });
        return `${QUARTS[action]}${n > 0 ? ` ${pluriel(n, "chrono")} arrêté${n > 1 ? "s" : ""}.` : ""}`;
      });
    },
    photo(bonId, tacheId) { cible.current = { bonId, tacheId }; photo.ouvrir(); },
  };
}
