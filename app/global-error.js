"use client";

// Toute l'appli a planté, jusqu'à sa mise en page (ex. base de données
// injoignable) : cette page remplace app/layout.js, sans ses styles — elle
// porte donc les siens, clairs ou sombres selon l'appareil.
import { useErreurPage } from "./components/useErreurPage";
import { image } from "@/lib/client";
import { SECTEUR } from "@/lib/marque";

const STYLES = `
  :root { --marque: ${SECTEUR.couleur}; --fond: #f6f4ee; --carte: #fff; --trait: #e1ddd0; --texte: #221f18; --discret: #6c675a; color-scheme: light dark; }
  @media (prefers-color-scheme: dark) { :root { --fond: #17150f; --carte: #201f1d; --trait: #2c2a24; --texte: #f2eee4; --discret: #a8a395; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; background: var(--fond); color: var(--texte); font-family: -apple-system, "Segoe UI", Inter, sans-serif; }
  main { width: 100%; max-width: 460px; padding: 32px 28px 26px; text-align: center; background: var(--carte); border: 1px solid var(--trait); border-top: 4px solid var(--marque); border-radius: 16px; box-shadow: 0 18px 50px rgba(0,0,0,.12); }
  .logo { display: inline-block; padding: 8px 14px; border-radius: 12px; background: #fff; }
  .logo img { display: block; width: 150px; height: 56px; object-fit: contain; }
  h1 { margin: 22px 0 8px; font-size: 21px; line-height: 1.25; text-wrap: balance; }
  p { margin: 0; font-size: 15px; line-height: 1.55; color: var(--discret); text-wrap: pretty; }
  button { min-height: 44px; margin-top: 20px; padding: 0 22px; border: 0; border-radius: 12px; background: linear-gradient(120deg, color-mix(in srgb, var(--marque) 80%, #000), var(--marque)); color: #fff; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
  button:focus-visible { outline: 3px solid color-mix(in srgb, var(--marque) 45%, transparent); outline-offset: 2px; }
  .note { margin-top: 20px; font-size: 12.5px; }
`;

export default function ErreurGenerale({ error }) {
  const recharge = useErreurPage(error);
  return (
    <html lang="fr">
      <head>
        <title>Service momentanément indisponible</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      </head>
      <body>
        <main>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="logo"><img src={image("logo.png")} alt="" /></span>
          <h1>{recharge ? "Mise à jour en cours" : "Service momentanément indisponible"}</h1>
          <p>{recharge ? "Un instant, la page se recharge." : "Nous n'arrivons pas à afficher cette page. Réessayez dans quelques instants."}</p>
          {!recharge && <button type="button" onClick={() => window.location.reload()}>Réessayer</button>}
          {error?.digest && <p className="note">Référence : {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
