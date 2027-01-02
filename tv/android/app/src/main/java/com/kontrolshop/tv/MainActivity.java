package com.kontrolshop.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

/**
 * Fire TV et Android TV : la vidéo (ExoPlayer) derrière, l'appli (la page de
 * tv/src) par-dessus, transparente là où l'image doit paraître.
 */
public class MainActivity extends Activity {
    private FrameLayout racine;
    private WebView page;
    private Lecteur lecteur;
    private MiseAJour maj;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        // Version d'essai seulement : la page s'inspecte de chrome://inspect, par adb
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        racine = new FrameLayout(this);
        racine.setBackgroundColor(Color.BLACK);
        setContentView(racine);
        lecteur = new Lecteur(this, racine, this::evenement);
        maj = new MiseAJour(this, this::evenement);
        ouvrirPage();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void ouvrirPage() {
        page = new WebView(this);
        page.setBackgroundColor(Color.TRANSPARENT);
        page.setOverScrollMode(View.OVER_SCROLL_NEVER);
        page.setVerticalScrollBarEnabled(false);
        page.setHorizontalScrollBarEnabled(false);
        WebSettings r = page.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(false);
        r.setTextZoom(100);
        r.setAllowFileAccess(false);
        r.setAllowContentAccess(false);
        r.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW); // logos des chaînes en http
        final Fichiers fichiers = new Fichiers(getAssets());
        page.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest d) {
                return fichiers.repondre(d.getUrl());
            }

            // Rien d'autre que l'appli ne s'ouvre ici : le pont Java lui est réservé
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest d) {
                return !Fichiers.HOTE.equals(d.getUrl().getHost());
            }

            // Mémoire pleine : le système ferme la page, on la rouvre
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                lecteur.arreter();
                racine.removeView(v);
                v.destroy();
                ouvrirPage();
                return true;
            }
        });
        // Pas d'icône de lecture grise pendant que la vidéo de démonstration s'ouvre
        page.setWebChromeClient(new WebChromeClient() {
            @Override
            public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
        });
        page.addJavascriptInterface(new Pont(), "KT_NATIF");
        racine.addView(page, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        page.requestFocus();
        page.loadUrl("https://" + Fichiers.HOTE + "/index.html");
    }

    private void evenement(String type, Object donnees) {
        String d = donnees instanceof String ? JSONObject.quote((String) donnees) : String.valueOf(donnees);
        page.evaluateJavascript("window.KT_EVENEMENT&&KT_EVENEMENT('" + type + "'," + d + ")", null);
    }

    private void touche(String nom) {
        page.evaluateJavascript("window.KT_TOUCHE&&KT_TOUCHE('" + nom + "')", null);
    }

    /** Les touches que la page ne reçoit pas d'elle-même. */
    private static String nomTouche(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_ESCAPE: return "retour";
            case KeyEvent.KEYCODE_MENU: return "options";
            case KeyEvent.KEYCODE_CHANNEL_UP:
            case KeyEvent.KEYCODE_PAGE_UP: return "chaine+";
            case KeyEvent.KEYCODE_CHANNEL_DOWN:
            case KeyEvent.KEYCODE_PAGE_DOWN: return "chaine-";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_MEDIA_PLAY:
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return "lecture";
            case KeyEvent.KEYCODE_MEDIA_STOP: return "arret";
            case KeyEvent.KEYCODE_MEDIA_REWIND: return "arriere";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return "avance";
            case KeyEvent.KEYCODE_GUIDE: return "guide";
            case KeyEvent.KEYCODE_INFO: return "info";
            default: return null;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        String nom = nomTouche(e.getKeyCode());
        if (nom == null) return super.dispatchKeyEvent(e);
        if (nom.equals("retour")) { toucheRetour(e); return true; }
        if (e.getAction() == KeyEvent.ACTION_DOWN && (e.getRepeatCount() == 0 || nom.startsWith("chaine"))) touche(nom);
        return true;
    }

    // Retour agit en relâchant ; tenu une demi-seconde, il ramène le plein écran
    private boolean retourEnfonce;
    private void toucheRetour(KeyEvent e) {
        boolean bas = e.getAction() == KeyEvent.ACTION_DOWN;
        if (bas && e.getRepeatCount() == 0) { retourEnfonce = true; return; }
        if (!retourEnfonce) return;
        boolean tenu = e.getEventTime() - e.getDownTime() >= 500;
        if (bas && !tenu) return;
        retourEnfonce = false;
        if (!e.isCanceled()) touche(tenu ? "plein" : "retour");
    }

    // Touche Accueil : la page l'apprend (visibilitychange) et ferme le flux, ce
    // qui libère la connexion du fournisseur ; le lecteur s'arrête de toute façon.
    @Override
    protected void onStop() {
        super.onStop();
        page.onPause();
        lecteur.arreter();
    }

    @Override
    protected void onStart() {
        super.onStart();
        page.onResume();
    }

    // Les réglages d'une télé s'ouvrent souvent par-dessus l'appli, sans l'arrêter
    @Override
    protected void onResume() {
        super.onResume();
        maj.retour();
    }

    @Override
    protected void onDestroy() {
        lecteur.liberer();
        racine.removeAllViews();
        page.destroy();
        super.onDestroy();
    }

    /** Ce que la page peut demander (window.KT_NATIF, voir src/moteurs.js). */
    private final class Pont {
        @JavascriptInterface public void jouer(String url, boolean direct, double positionMs) { runOnUiThread(() -> lecteur.jouer(url, direct, (long) positionMs)); }
        @JavascriptInterface public void arreter() { runOnUiThread(() -> lecteur.arreter()); }
        @JavascriptInterface public void pause() { runOnUiThread(() -> lecteur.pause()); }
        @JavascriptInterface public void reprendre() { runOnUiThread(() -> lecteur.reprendre()); }
        @JavascriptInterface public void chercher(double ms) { runOnUiThread(() -> lecteur.chercher((long) ms)); }
        @JavascriptInterface public void cadre(double x, double y, double l, double h) { runOnUiThread(() -> lecteur.cadre(x, y, l, h)); }
        @JavascriptInterface public void image(String mode) { runOnUiThread(() -> lecteur.image(mode)); }
        @JavascriptInterface public void piste(String genre, String id) { runOnUiThread(() -> lecteur.piste(genre, id)); }
        @JavascriptInterface public String site() { return BuildConfig.SITE; }
        @JavascriptInterface public void installer(String empreinte) { runOnUiThread(() -> maj.installer(empreinte)); }
        @JavascriptInterface public void permettreInstallation() { runOnUiThread(() -> maj.ouvrirPermission()); }
        @JavascriptInterface public void quitter() { runOnUiThread(() -> finishAndRemoveTask()); }
        @JavascriptInterface public void eveil(boolean oui) {
            runOnUiThread(() -> {
                if (oui) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        @JavascriptInterface public void clavier() {
            page.postDelayed(() -> {
                InputMethodManager m = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (m != null) m.showSoftInput(page, InputMethodManager.SHOW_IMPLICIT);
            }, 120);
        }
    }
}
