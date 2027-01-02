package com.kontrolshop.tv;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Sert la page depuis l'appli (https://tv.kontrolshop.invalid/…), et va chercher
 * pour elle les réponses du fournisseur (/relais?u=…), qu'un navigateur
 * refuserait : http, sans CORS.
 */
final class Fichiers {
    static final String HOTE = "tv.kontrolshop.invalid";
    private final AssetManager assets;

    Fichiers(AssetManager assets) { this.assets = assets; }

    WebResourceResponse repondre(Uri u) {
        if (!HOTE.equals(u.getHost())) return null;
        String chemin = u.getPath() == null ? "/" : u.getPath();
        if (chemin.equals("/relais")) return reponse("application/json", 200, new Relais(u.getQueryParameter("u")));
        try {
            String f = chemin.equals("/") ? "index.html" : chemin.substring(1);
            return reponse(type(f), 200, assets.open(f));
        } catch (IOException e) {
            return reponse("text/plain", 404, new ByteArrayInputStream(new byte[0]));
        }
    }

    private static WebResourceResponse reponse(String type, int statut, InputStream corps) {
        Map<String, String> entetes = new HashMap<>();
        entetes.put("Cache-Control", "no-store");
        boolean texte = type.startsWith("text/") || type.endsWith("json");
        return new WebResourceResponse(type, texte ? "utf-8" : null, statut, statut == 200 ? "OK" : "Introuvable", entetes, corps);
    }

    private static String type(String f) {
        if (f.endsWith(".html")) return "text/html";
        if (f.endsWith(".js")) return "text/javascript";
        if (f.endsWith(".css")) return "text/css";
        if (f.endsWith(".woff2")) return "font/woff2";
        if (f.endsWith(".mp4")) return "video/mp4";
        if (f.endsWith(".webm")) return "video/webm";
        return "application/octet-stream";
    }

    /**
     * Ne se connecte qu'à la première lecture : un fournisseur lent ne retient
     * ainsi ni les logos ni les autres demandes. Une panne devient du JSON,
     * {"__erreur": statut} (0 : pas de réponse), que lireJson reconnaît.
     */
    private static final class Relais extends InputStream {
        private final String adresse;
        private HttpURLConnection lien;
        private InputStream flux;

        Relais(String adresse) { this.adresse = adresse; }

        private InputStream flux() {
            if (flux != null) return flux;
            int statut = 0;
            try {
                URL url = new URL(adresse);
                for (int saut = 0; saut < 6; saut++) {
                    if (!url.getProtocol().equals("http") && !url.getProtocol().equals("https")) break;
                    lien = (HttpURLConnection) url.openConnection();
                    lien.setConnectTimeout(15000);
                    lien.setReadTimeout(60000);
                    lien.setInstanceFollowRedirects(false); // http → https n'est pas suivi sinon
                    lien.setRequestProperty("User-Agent", Lecteur.AGENT);
                    statut = lien.getResponseCode();
                    String suite = statut >= 300 && statut < 400 ? lien.getHeaderField("Location") : null;
                    if (suite == null) break;
                    lien.disconnect();
                    url = new URL(url, suite);
                }
                if (statut >= 200 && statut < 300) return flux = lien.getInputStream();
            } catch (Exception e) {
                statut = 0;
            }
            return flux = new ByteArrayInputStream(("{\"__erreur\":" + statut + "}").getBytes(StandardCharsets.UTF_8));
        }

        @Override public int read() throws IOException { return flux().read(); }
        @Override public int read(byte[] b, int d, int n) throws IOException { return flux().read(b, d, n); }
        @Override public int available() { return 0; }

        @Override public void close() throws IOException {
            if (flux != null) flux.close();
            if (lien != null) lien.disconnect();
        }
    }
}
