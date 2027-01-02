<?php
// Boîte aux lettres entre le téléphone et la télé (kontrolshop tv, connexion par
// code QR). Le site ne peut pas lire ce qui passe : tout est chiffré pour la télé
// (src/jumelage.js). Ni base de données, ni témoin, ni adresse IP gardée.
//   POST c=<boîte>&m=<message>     le téléphone dépose
//   GET  ?c=<boîte>                la télé relève             {"m": "…"} ou {}
//   GET  ?c=<boîte>&e=<résultat>   la télé répond ; le message est effacé
//   GET  ?c=<boîte>&suivi=1        le téléphone suit          {"e": "ok"} ou {}
declare(strict_types=1);

const DUREE = 600;    // une boîte vit 10 minutes
const TAILLE = 4000;  // caractères par message
const BOITES = 2000;  // au plus à la fois

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *'); // les télés LG et Samsung n'ont pas d'adresse web
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

function repondre(array $r, int $statut = 200): void
{
    http_response_code($statut);
    echo json_encode((object) $r);
    exit;
}
function parametre(array $source, string $nom, string $motif): ?string
{
    $v = $source[$nom] ?? null;
    return is_string($v) && preg_match($motif, $v) === 1 ? $v : null;
}

$depot = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
$source = $depot ? $_POST : $_GET;
$boite = parametre($source, 'c', '/\A[0-9a-f]{32}\z/');
if ($boite === null) repondre(['erreur' => 'boite'], 400);

// Hors du site : jamais servi par le serveur web
$dossier = sys_get_temp_dir() . '/kontrolshop-tv-' . substr(sha1(__DIR__), 0, 12);
if (!is_dir($dossier) && !@mkdir($dossier, 0700) && !is_dir($dossier)) repondre(['erreur' => 'dossier'], 500);
$fichier = "$dossier/$boite";

$lire = static function () use ($fichier): array {
    $t = @filemtime($fichier);
    $r = $t !== false && $t > time() - DUREE ? json_decode((string) @file_get_contents($fichier), true) : null;
    return is_array($r) ? $r : [];
};
$ecrire = static function (array $r) use ($fichier): void {
    if (@file_put_contents($fichier, json_encode((object) $r), LOCK_EX) === false) repondre(['erreur' => 'ecriture'], 500);
};

if ($depot) {
    $message = parametre($_POST, 'm', '/\A[A-Za-z0-9_-]{80,' . TAILLE . '}\z/');
    if ($message === null) repondre(['erreur' => 'message'], 400);
    $n = 0;
    foreach (glob("$dossier/*") ?: [] as $f) {
        if ((int) @filemtime($f) <= time() - DUREE) @unlink($f);
        else $n++;
    }
    if ($n >= BOITES && !is_file($fichier)) repondre(['erreur' => 'plein'], 503);
    $ecrire(['m' => $message]);
    repondre(['depose' => true]);
}
$r = $lire();
if (isset($_GET['e'])) {
    $resultat = parametre($_GET, 'e', '/\A[a-z]{2,12}\z/');
    if ($resultat === null) repondre(['erreur' => 'resultat'], 400);
    // Un message déposé depuis reste à relever : la télé dit auquel elle répond
    if ($r && (!isset($r['m']) || hash_equals(substr($r['m'], 0, 20), (string) parametre($_GET, 'd', '/\A[A-Za-z0-9_-]{20}\z/')))) $ecrire(['e' => $resultat]);
    repondre([]);
}
repondre(array_intersect_key($r, isset($_GET['suivi']) ? ['e' => 1] : ['m' => 1]));
