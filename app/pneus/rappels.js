// Appel de l'API des rappels (app/api/pneus/rappels) → sa réponse, ou une
// erreur à montrer
export async function appelRappels(corps) {
  const res = await fetch("/api/pneus/rappels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  return data;
}
