package com.kontrolshop.tv;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.SurfaceView;
import android.widget.FrameLayout;

import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.CueGroup;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.ts.DefaultTsPayloadReaderFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.SubtitleView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** ExoPlayer, avec les mêmes commandes et signaux que les autres lecteurs de src/moteurs.js. */
@OptIn(markerClass = UnstableApi.class)
final class Lecteur implements Player.Listener {
    static final String AGENT = "kontrolshopTV/1.0";

    interface Signal { void dire(String type, Object donnees); }

    private final FrameLayout racine;
    private final FrameLayout boite;
    private final AspectRatioFrameLayout image;
    private final SubtitleView sousTitres;
    private final ExoPlayer exo;
    private final Signal signal;
    private final Handler horloge = new Handler(Looper.getMainLooper());
    private final Runnable battement = new Runnable() {
        @Override public void run() {
            try {
                long duree = exo.getDuration();
                signal.dire("temps", new JSONObject().put("pos", exo.getCurrentPosition() / 1000.0).put("duree", direct || duree == C.TIME_UNSET ? 0 : duree / 1000.0));
            } catch (JSONException e) { /* nombres seulement */ }
            horloge.postDelayed(this, 1000);
        }
    };
    private boolean direct;
    private double[] cadre = {0, 0, 1, 1};

    Lecteur(Context c, FrameLayout racine, Signal signal) {
        this.racine = racine;
        this.signal = signal;
        boite = new FrameLayout(c);
        image = new AspectRatioFrameLayout(c);
        SurfaceView surface = new SurfaceView(c);
        image.addView(surface, new FrameLayout.LayoutParams(-1, -1));
        boite.addView(image, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        sousTitres = new SubtitleView(c);
        sousTitres.setUserDefaultStyle();
        sousTitres.setUserDefaultTextSize();
        boite.addView(sousTitres, new FrameLayout.LayoutParams(-1, -1));
        racine.addView(boite, 0, new FrameLayout.LayoutParams(-1, -1));
        racine.addOnLayoutChangeListener((v, g, h, d, b, ag, ah, ad, ab) -> { if (d - g != ad - ag || b - h != ab - ah) racine.post(this::poser); });

        DefaultHttpDataSource.Factory reseau = new DefaultHttpDataSource.Factory()
                .setUserAgent(AGENT).setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(12000).setReadTimeoutMs(15000);
        // Flux TS des fournisseurs : souvent sans vraie image clé au début
        DefaultExtractorsFactory formats = new DefaultExtractorsFactory()
                .setTsExtractorFlags(DefaultTsPayloadReaderFactory.FLAG_ALLOW_NON_IDR_KEYFRAMES | DefaultTsPayloadReaderFactory.FLAG_DETECT_ACCESS_UNITS);
        exo = new ExoPlayer.Builder(c)
                .setRenderersFactory(new DefaultRenderersFactory(c).setEnableDecoderFallback(true))
                .setMediaSourceFactory(new DefaultMediaSourceFactory(reseau, formats))
                // Départ après 1 s d'avance pour zapper vite ; 30 s au plus, pour la mémoire d'un Fire Stick
                .setLoadControl(new DefaultLoadControl.Builder().setBufferDurationsMs(15000, 30000, 1000, 2500).build())
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
                .build();
        exo.setVideoSurfaceView(surface);
        exo.addListener(this);
    }

    void jouer(String url, boolean direct, long positionMs) {
        this.direct = direct;
        exo.setTrackSelectionParameters(exo.getTrackSelectionParameters().buildUpon().clearOverrides().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false).build());
        MediaItem media = MediaItem.fromUri(url);
        if (positionMs > 0) exo.setMediaItem(media, positionMs); else exo.setMediaItem(media);
        exo.prepare();
        exo.play();
        horloge.removeCallbacks(battement);
        horloge.postDelayed(battement, 1000);
    }

    void arreter() {
        horloge.removeCallbacks(battement);
        exo.stop();
        exo.clearMediaItems();
    }

    void pause() { exo.pause(); }
    void reprendre() { exo.play(); }
    void chercher(long ms) { exo.seekTo(ms); }
    void liberer() { horloge.removeCallbacks(battement); exo.release(); }

    void cadre(double x, double y, double l, double h) { cadre = new double[]{x, y, l, h}; poser(); }

    private void poser() {
        int L = racine.getWidth(), H = racine.getHeight();
        if (L == 0) return;
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams((int) Math.round(cadre[2] * L), (int) Math.round(cadre[3] * H));
        p.leftMargin = (int) Math.round(cadre[0] * L);
        p.topMargin = (int) Math.round(cadre[1] * H);
        boite.setLayoutParams(p);
    }

    void image(String mode) {
        image.setResizeMode("zoom".equals(mode) ? AspectRatioFrameLayout.RESIZE_MODE_ZOOM : "etire".equals(mode) ? AspectRatioFrameLayout.RESIZE_MODE_FILL : AspectRatioFrameLayout.RESIZE_MODE_FIT);
    }

    /** id : « groupe:piste », ou « -1 » pour aucun sous-titre. */
    void piste(String genre, String id) {
        int type = genre.equals("audio") ? C.TRACK_TYPE_AUDIO : C.TRACK_TYPE_TEXT;
        androidx.media3.common.TrackSelectionParameters.Builder b = exo.getTrackSelectionParameters().buildUpon().clearOverridesOfType(type);
        String[] m = id.split(":");
        if (m.length != 2) {
            b.setTrackTypeDisabled(type, true);
        } else {
            int g = Integer.parseInt(m[0]);
            if (g >= exo.getCurrentTracks().getGroups().size()) return;
            b.setTrackTypeDisabled(type, false).setOverrideForType(new TrackSelectionOverride(exo.getCurrentTracks().getGroups().get(g).getMediaTrackGroup(), Integer.parseInt(m[1])));
        }
        exo.setTrackSelectionParameters(b.build());
    }

    private void direEtat() {
        switch (exo.getPlaybackState()) {
            case Player.STATE_BUFFERING: signal.dire("etat", "chargement"); break;
            case Player.STATE_READY: signal.dire("etat", exo.getPlayWhenReady() ? "lecture" : "pause"); break;
            case Player.STATE_ENDED: signal.dire("etat", "fin"); break;
            default: break; // arrêté : la page le sait déjà
        }
    }

    @Override public void onPlaybackStateChanged(int etat) { direEtat(); }
    @Override public void onPlayWhenReadyChanged(boolean joue, int raison) { direEtat(); }
    @Override public void onCues(CueGroup textes) { sousTitres.setCues(textes.cues); }

    @Override public void onVideoSizeChanged(VideoSize t) {
        if (t.height == 0) return;
        image.setAspectRatio(t.width * t.pixelWidthHeightRatio / t.height);
        Format f = exo.getVideoFormat();
        double ips = f != null && f.frameRate > 0 ? f.frameRate : 0; // le flux ne le dit pas toujours
        try { signal.dire("info", new JSONObject().put("l", t.width).put("h", t.height).put("ips", ips)); } catch (JSONException e) { /* nombres seulement */ }
    }

    @Override public void onPlayerError(PlaybackException e) {
        // Trop loin derrière le direct (mise en attente, réseau lent) : on rejoint le direct
        if (e.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) { exo.seekToDefaultPosition(); exo.prepare(); return; }
        int statut = e.getCause() instanceof HttpDataSource.InvalidResponseCodeException ? ((HttpDataSource.InvalidResponseCodeException) e.getCause()).responseCode : 0;
        try { signal.dire("erreur", new JSONObject().put("statut", statut)); } catch (JSONException x) { /* nombres seulement */ }
    }

    @Override public void onTracksChanged(Tracks pistes) {
        try {
            JSONArray audio = new JSONArray(), texte = new JSONArray();
            for (int g = 0; g < pistes.getGroups().size(); g++) {
                Tracks.Group groupe = pistes.getGroups().get(g);
                JSONArray liste = groupe.getType() == C.TRACK_TYPE_AUDIO ? audio : groupe.getType() == C.TRACK_TYPE_TEXT ? texte : null;
                if (liste == null) continue;
                for (int i = 0; i < groupe.length; i++) {
                    if (!groupe.isTrackSupported(i)) continue;
                    liste.put(new JSONObject().put("id", g + ":" + i).put("langue", groupe.getTrackFormat(i).language).put("titre", groupe.getTrackFormat(i).label).put("active", groupe.isTrackSelected(i)));
                }
            }
            signal.dire("pistes", new JSONObject().put("audio", audio).put("texte", texte));
        } catch (JSONException e) { /* textes et nombres seulement */ }
    }
}
