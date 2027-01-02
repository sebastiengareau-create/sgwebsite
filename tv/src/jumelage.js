// Accès entrés au téléphone : la télé montre un code QR, le téléphone ouvre
// kontrolshop.com/tv/ et y écrit les accès, chiffrés pour cette télé seulement.
//   1. la télé crée une paire de clés ; le code QR porte la clé publique, après
//      le « # » de l'adresse : le navigateur ne l'envoie jamais au site
//   2. le téléphone chiffre (nacl.box, clé jetable) et dépose le message dans la
//      boîte de cette clé (telephone/relais.php), que la télé relève
//   3. seule la télé a l'autre clé : ni le site, ni qui photographie le code ne
//      peut lire le message
// Partagé par la télé et la page du téléphone (src/telephone/).
import nacl from "tweetnacl";

const enTexte = (o) => { let s = ""; for (let i = 0; i < o.length; i++) s += String.fromCharCode(o[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const enOctets = (t) => { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };

export function creerJumelage() {
  const k = nacl.box.keyPair();
  return { cle: enTexte(k.publicKey), secret: k.secretKey };
}
export const cleValide = (c) => /^[A-Za-z0-9_-]{43}$/.test(c);
// Le nom de la boîte, tiré de la clé sans la révéler
export const boite = (cle) => { const h = nacl.hash(enOctets(cle)); let t = ""; for (let i = 0; i < 16; i++) t += ("0" + h[i].toString(16)).slice(-2); return t; };

export function chiffrer(objet, cle) {
  let t = JSON.stringify(objet);
  while (t.length % 256) t += " "; // la longueur ne dit rien du mot de passe
  const k = nacl.box.keyPair(), n = nacl.randomBytes(24), c = nacl.box(new TextEncoder().encode(t), n, enOctets(cle), k.secretKey);
  const m = new Uint8Array(56 + c.length);
  m.set(k.publicKey); m.set(n, 32); m.set(c, 56);
  return enTexte(m);
}
// null : message abîmé, ou pas pour cette télé
export function dechiffrer(message, secret) {
  try {
    const m = enOctets(message), c = nacl.box.open(m.subarray(56), m.subarray(32, 56), m.subarray(0, 32), secret);
    return c ? JSON.parse(new TextDecoder().decode(c)) : null;
  } catch (e) { return null; }
}
