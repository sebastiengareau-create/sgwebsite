import { sessionCopro } from "@/lib/copropriete";
import { sessionImmo } from "@/lib/immobilier";

// Session du gestionnaire qui peut gérer ce module (COPRO ou IMMO), sinon null
export async function sessionModule(module) {
  if (module === "COPRO") return sessionCopro();
  if (module === "IMMO") return sessionImmo();
  return null;
}
