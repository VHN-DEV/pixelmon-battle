package com.pixelmonbattle.demo;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.HashMap;
import java.util.Map;

// The demo in a WebView. It plays the part of scripts/dev-server.js: every request to HOST is answered from the APK's assets
// (the merged web root); anything missing is a 404.
public class MainActivity extends Activity {
  static final String HOST = "appassets.androidplatform.net";   // reserved by Android for exactly this use
  static final Map<String, String> TYPES = new HashMap<>();   // (Map.of needs Android 11; minSdk is 24)
  static {
    String[] t = { "html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "json", "application/json", "css", "text/css",
        "png", "image/png", "webp", "image/webp", "gif", "image/gif", "svg", "image/svg+xml", "xml", "text/xml", "mp3", "audio/mpeg",
        "ogg", "audio/ogg", "wav", "audio/wav", "wasm", "application/wasm", "woff2", "font/woff2", "ttf", "font/ttf", "glb", "model/gltf-binary" };
    for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
  }
  WebView web;
  final Map<String, long[]> packed = new HashMap<>();   // path -> { offset in the APK file, length }: the files build.gradle packs
  FileChannel pack;                                     // the APK file, read at those offsets (pread: safe across request threads)

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    try (BufferedReader idx = new BufferedReader(new InputStreamReader(getAssets().open("pack.idx"), "UTF-8"))) {
      AssetFileDescriptor fd = getAssets().openFd("pack.bin");
      pack = fd.createInputStream().getChannel();
      for (String l; (l = idx.readLine()) != null; ) {
        String[] f = l.split("\t");
        packed.put(f[0], new long[] { fd.getStartOffset() + Long.parseLong(f[1]), Long.parseLong(f[2]) });
      }
    } catch (IOException e) { throw new RuntimeException(e); }
    WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
    web = new WebView(this);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);                    // localStorage: music pick and the site's settings
    s.setMediaPlaybackRequiresUserGesture(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        return HOST.equals(u.getHost()) ? serve(u.getPath()) : null;
      }
    });
    web.loadUrl("https://" + HOST + "/index.html");
  }

  WebResourceResponse serve(String path) {
    if (path == null || path.equals("/")) path = "/index.html";
    String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase();
    String mime = TYPES.getOrDefault(ext, "application/octet-stream");
    String enc = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("svg+xml") ? "utf-8" : null;
    try {
      long[] p = packed.get(path.substring(1));
      if (p == null) return new WebResourceResponse(mime, enc, getAssets().open(path.substring(1)));
      ByteBuffer b = ByteBuffer.allocate((int) p[1]);
      while (b.hasRemaining() && pack.read(b, p[0] + b.position()) > 0) {}
      return new WebResourceResponse(mime, enc, new ByteArrayInputStream(b.array()));
    } catch (IOException ignored) {}
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
  }

  // Back goes to the page before (Battle Royale and the adventure are pages of their own) before it leaves the app
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

  // pause the page (music, battle) while the app is in the background
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
