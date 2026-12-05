// Avertissement avant d'imprimer sur une feuille d'étiquettes : repasser une
// feuille déjà entamée dans l'imprimante se fait seulement au jet d'encre.
// Commun aux étiquettes de l'inventaire, de l'élevage et des pneus.
export default function AvisFeuilleEntamee({ depart = 1 }) {
  const entamee = Number(depart) > 1;
  return (
    <p
      role={entamee ? "alert" : undefined}
      style={{
        fontSize: 12, lineHeight: 1.45, margin: "0 0 10px", padding: "8px 10px", borderRadius: 8,
        border: `1px solid ${entamee ? "var(--danger)" : "rgba(232,163,61,0.6)"}`,
        background: entamee ? "var(--danger-fond)" : "rgba(232,163,61,0.12)", color: "var(--text)",
      }}
    >
      ⚠️ <strong>Feuille déjà entamée : jet d&apos;encre seulement.</strong> Une feuille d&apos;étiquettes ne se recharge plusieurs fois que dans une imprimante à jet d&apos;encre. Dans une imprimante laser, la chaleur peut décoller les étiquettes qui restent et les coincer dans l&apos;imprimante : utilisez alors une feuille neuve (commencer à l&apos;étiquette n° 1).
    </p>
  );
}
