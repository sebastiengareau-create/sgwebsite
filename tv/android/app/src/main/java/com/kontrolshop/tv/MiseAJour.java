package com.kontrolshop.tv;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Télécharge la nouvelle version (BuildConfig.SITE + « tv.apk », jamais une autre
 * adresse), vérifie son empreinte, puis l'ouvre dans l'installateur de la télé,
 * qui demande la confirmation et refuse un fichier signé d'une autre clé.
 */
final class MiseAJour {
    interface Signal { void dire(String type, Object donnees); }

    private final Activity appli;
    private final Signal signal; // reçu sur le fil de l'écran
    private boolean occupe, attendPermission;

    MiseAJour(Activity appli, Signal signal) { this.appli = appli; this.signal = signal; }

    void installer(String empreinte) {
        if (occupe) return;
        // Android 8 et plus : chaque appli demande sa propre permission d'installer
        if (!permis()) { dire("permission", 0); return; }
        occupe = true;
        new Thread(() -> {
            File f = new File(new File(appli.getCacheDir(), "maj"), "kontrolshop-tv.apk");
            String resultat;
            try { resultat = empreinte.equalsIgnoreCase(telecharger(f)) ? "pret" : "different"; } catch (Exception e) { resultat = "reseau"; }
            final String r = resultat;
            appli.runOnUiThread(() -> {
                occupe = false;
                if (r.equals("pret")) ouvrir(f); else { f.delete(); dire(r, 0); }
            });
        }).start();
    }

    private boolean permis() { return Build.VERSION.SDK_INT < 26 || appli.getPackageManager().canRequestPackageInstalls(); }

    /** L'appli revient en avant : de retour des réglages, la page continue où elle était. */
    void retour() {
        if (!attendPermission) return;
        attendPermission = false;
        dire(permis() ? "permis" : "refusee", 0);
    }

    /** Rend l'empreinte SHA-256 du fichier reçu. */
    private String telecharger(File f) throws Exception {
        f.getParentFile().mkdirs();
        HttpURLConnection lien = (HttpURLConnection) new URL(BuildConfig.SITE + "tv.apk").openConnection();
        try {
            lien.setConnectTimeout(15000);
            lien.setReadTimeout(30000);
            lien.setRequestProperty("User-Agent", Lecteur.AGENT);
            if (lien.getResponseCode() != 200) throw new java.io.IOException();
            long total = lien.getContentLength(), recu = 0;
            int montre = -1;
            MessageDigest calcul = MessageDigest.getInstance("SHA-256");
            byte[] bloc = new byte[65536];
            try (InputStream e = lien.getInputStream(); FileOutputStream s = new FileOutputStream(f)) {
                for (int n; (n = e.read(bloc)) > 0; ) {
                    s.write(bloc, 0, n);
                    calcul.update(bloc, 0, n);
                    recu += n;
                    int pct = total > 0 ? (int) (recu * 100 / total) : 0;
                    if (pct / 5 != montre) { montre = pct / 5; appli.runOnUiThread(() -> dire("telechargement", pct)); }
                }
            }
            StringBuilder t = new StringBuilder();
            for (byte b : calcul.digest()) t.append(String.format("%02x", b));
            return t.toString();
        } finally {
            lien.disconnect();
        }
    }

    private void ouvrir(File f) {
        // À part de l'appli : Android ferme celle-ci en la remplaçant, et l'installateur doit rester pour offrir « Ouvrir »
        Uri u = FileProvider.getUriForFile(appli, appli.getPackageName() + ".fichiers", f);
        try {
            appli.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
            dire("ouvert", 100);
        } catch (ActivityNotFoundException e) { dire("refus", 0); }
    }

    /** La page des réglages où permettre à l'appli d'installer ; sinon les réglages. */
    void ouvrirPermission() {
        attendPermission = true;
        try {
            if (Build.VERSION.SDK_INT >= 26) { appli.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + appli.getPackageName()))); return; }
        } catch (ActivityNotFoundException | SecurityException e) { /* page absente de cette télé */ }
        try { appli.startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (ActivityNotFoundException e) { dire("refus", 0); }
    }

    private void dire(String etat, int pct) {
        try { signal.dire("maj", new JSONObject().put("etat", etat).put("pct", pct)); } catch (JSONException e) { /* textes et nombres seulement */ }
    }
}
