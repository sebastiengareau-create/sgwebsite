import { sessionCopro } from "@/lib/copropriete";
import { sessionImmo } from "@/lib/immobilier";

// Session du gestionnaire qui peut gérer ce module (COPRO, IMMO ou ABO), sinon null
export async function sessionModule(module) {
  if (module === "COPRO") return sessionCopro();
  if (module === "IMMO") return sessionImmo();
  if (module === "ABO") {
    const { sessionAbonnements } = await import("@/lib/abonnements");
    return sessionAbonnements();
  }
  return null;
}
