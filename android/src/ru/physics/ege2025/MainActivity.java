package ru.physics.ege2025;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.content.*;
import android.net.Uri;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private String pendingText = "";
    private static final int SAVE = 41, OPEN = 42;
    private static final String HOME = "file:///android_asset/trainer/index.html";
    private static final String SECTIONS = "trainer_v2";

    private static class Api33Back {
        static void register(Activity a, Runnable onBack) {
            a.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                onBack::run
            );
        }
    }

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) {
            pendingText = state.getString("pendingText", "");
        }
        if (pendingText == null || pendingText.isEmpty()) {
            pendingText = readPendingFile();
        }
        web = new WebView(this);
        web.setBackgroundColor(0xfff5f5f5);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setScrollBarStyle(View.SCROLLBARS_INSIDE_OVERLAY);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings w = web.getSettings();
        w.setJavaScriptEnabled(true);
        w.setDomStorageEnabled(true);
        w.setAllowContentAccess(false);
        w.setAllowFileAccess(false); // file:///android_asset/ works without it
        w.setBlockNetworkLoads(true);
        w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        w.setBuiltInZoomControls(false);

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                android.util.Log.i("WEB_CONSOLE", cm.message() + " [" + cm.sourceId() + ":" + cm.lineNumber() + "]");
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.startsWith(HOME)) return false;
                if (!u.startsWith("https://")) return true;
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(u));
                    startActivity(intent);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Не удалось открыть браузер", Toast.LENGTH_SHORT).show();
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.startsWith("file:///android_asset/trainer/") || u.startsWith("data:") || u.startsWith("blob:")) {
                    return null;
                }
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
        });

        web.addJavascriptInterface(new Store(), "OfflineStore");
        if (Build.VERSION.SDK_INT >= 33) {
            Api33Back.register(this, this::handleBack);
        }
        String initUrl = HOME;
        if (getIntent() != null && getIntent().getDataString() != null) {
            String d = getIntent().getDataString();
            if (d.startsWith(HOME)) initUrl = d;
        }
        web.loadUrl(initUrl);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.getDataString() != null && intent.getDataString().startsWith(HOME)) {
            web.loadUrl(intent.getDataString());
        }
    }

    public class Store {
        // Legacy single-string progress (<= 0.5.3). Read once for migration.
        @JavascriptInterface
        public String loadState() {
            return getSharedPreferences("trainer", MODE_PRIVATE).getString("state", "");
        }

        @JavascriptInterface
        public boolean clearLegacyState() {
            return getSharedPreferences("trainer", MODE_PRIVATE).edit().remove("state").commit();
        }

        // 0.6.0+: progress is stored per section (one key per section) in
        // SharedPreferences "trainer_v2". Only changed sections are sent.
        @JavascriptInterface
        public String loadSections() {
            JSONObject out = new JSONObject();
            try {
                for (java.util.Map.Entry<String, ?> e : getSharedPreferences(SECTIONS, MODE_PRIVATE).getAll().entrySet()) {
                    if (e.getValue() instanceof String) out.put(e.getKey(), e.getValue());
                }
            } catch (Exception ignored) {
            }
            return out.toString();
        }

        @JavascriptInterface
        public boolean saveSections(String json) {
            if (json == null || json.length() > 6000000) return false;
            try {
                JSONObject in = new JSONObject(json);
                SharedPreferences.Editor ed = getSharedPreferences(SECTIONS, MODE_PRIVATE).edit();
                java.util.Iterator<String> keys = in.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    if (!k.matches("[a-zA-Z]{1,24}")) continue;
                    if (in.isNull(k)) ed.remove(k);
                    else ed.putString(k, in.getString(k));
                }
                return ed.commit();
            } catch (Exception ignored) {
                return false;
            }
        }

        // Kept for backward compatibility with an older web bundle.
        @JavascriptInterface
        public void saveState(String text) {
            if (text != null && text.length() <= 6000000)
                getSharedPreferences("trainer", MODE_PRIVATE).edit().putString("state", text).apply();
        }

        @JavascriptInterface
        public void exportFile(final String text, final String mime, final String filename) {
            if (text == null || text.isEmpty() || text.getBytes(StandardCharsets.UTF_8).length > 6000000) {
                runOnUiThread(() -> error("Файл пуст или больше 6 МБ"));
                return;
            }
            runOnUiThread(() -> {
                pendingText = text;
                writePendingFile(text);
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("text/plain".equals(mime) ? "text/plain" : "application/json");
                i.putExtra(Intent.EXTRA_TITLE, filename.replaceAll("[^a-zA-Z0-9._-]", "_"));
                try {
                    startActivityForResult(i, SAVE);
                } catch (Exception e) {
                    error("Не удалось открыть выбор файла");
                }
            });
        }

        @JavascriptInterface
        public void importBackup() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(i, OPEN);
                } catch (Exception e) {
                    error("Не удалось открыть выбор файла");
                }
            });
        }

        @JavascriptInterface
        public void shareReport(final String text) {
            if (text == null) return;
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(i, "Отправить отчёт"));
                } catch (Exception e) {
                    error("Не удалось открыть меню отправки");
                }
            });
        }
    }

    private File pendingCacheFile() {
        return new File(getCacheDir(), "pending_export.txt");
    }

    private void writePendingFile(String text) {
        File f = pendingCacheFile();
        if (text == null || text.isEmpty()) {
            if (f.exists()) f.delete();
            return;
        }
        try (FileOutputStream fos = new FileOutputStream(f)) {
            fos.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignored) {
        }
    }

    private String readPendingFile() {
        File f = pendingCacheFile();
        if (!f.exists() || f.length() > 6000000) return "";
        try (FileInputStream fis = new FileInputStream(f);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int r;
            while ((r = fis.read(buf)) != -1) out.write(buf, 0, r);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception ignored) {
            return "";
        }
    }

    private void error(String message) {
        runOnUiThread(() -> {
            if (web != null && !isFinishing() && !isDestroyed()) {
                web.evaluateJavascript("window.nativeFileError&&window.nativeFileError(" + JSONObject.quote(message) + ")", null);
            }
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (pendingText != null && !pendingText.isEmpty()) {
            writePendingFile(pendingText);
            if (pendingText.length() <= 131072) {
                outState.putString("pendingText", pendingText);
            }
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) {
            if (request == SAVE) { pendingText = ""; writePendingFile(""); }
            return;
        }
        Uri uri = data.getData();
        if (request == SAVE) {
            final String payload = (pendingText != null && !pendingText.isEmpty()) ? pendingText : readPendingFile();
            if (payload == null || payload.isEmpty()) {
                error("Не удалось сохранить файл: пустые данные");
                return;
            }
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("Null output stream");
                    out.write(payload.getBytes(StandardCharsets.UTF_8));
                    runOnUiThread(() -> {
                        pendingText = "";
                        writePendingFile("");
                        Toast.makeText(this, "Файл сохранён", Toast.LENGTH_SHORT).show();
                    });
                } catch (Exception e) {
                    error("Не удалось прочитать или сохранить файл");
                }
            }).start();
        } else if (request == OPEN) {
            new Thread(() -> {
                try {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        if (in == null) throw new IOException("Null input stream");
                        byte[] buf = new byte[8192];
                        int read;
                        while ((read = in.read(buf)) != -1) {
                            if (out.size() + read > 6000000) throw new IOException("Слишком большой файл");
                            out.write(buf, 0, read);
                        }
                    }
                    final String text = out.toString("UTF-8");
                    runOnUiThread(() -> {
                        if (web != null && !isFinishing() && !isDestroyed()) {
                            web.evaluateJavascript("window.receiveNativeBackup&&window.receiveNativeBackup(" + JSONObject.quote(text) + ")", null);
                        }
                    });
                } catch (Exception e) {
                    error("Не удалось прочитать или сохранить файл");
                }
            }).start();
        }
    }

    private void handleBack() {
        if (isFinishing() || isDestroyed()) return;
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("window.appBack?window.appBack():false", value -> {
            if (!"true".equals(value) && !isFinishing() && !isDestroyed()) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("OfflineStore");
            web.destroy();
        }
        super.onDestroy();
    }
}
