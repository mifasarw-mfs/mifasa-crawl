package rw.mifasarw.app;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.*;
import android.view.inputmethod.EditorInfo;
import android.webkit.*;
import android.widget.*;
import java.io.OutputStream;
import java.util.*;

public class BrowserActivity extends Activity {
  static final String HOME = "https://mifasarw.neocities.org/";
  WebView web; EditText bar; ProgressBar load; ValueCallback<Uri[]> picker; SharedPreferences store;

  public void onCreate(Bundle state) {
    super.onCreate(state);
    store = getSharedPreferences("browser", 0);
    getWindow().setStatusBarColor(Color.rgb(193, 18, 31));
    LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setFitsSystemWindows(true);
    bar = new EditText(this); bar.setSingleLine(); bar.setHint("Shakisha cyangwa andika aderesi"); bar.setImeOptions(EditorInfo.IME_ACTION_GO); bar.setSelectAllOnFocus(true);
    bar.setOnEditorActionListener((v, id, e) -> { go(bar.getText().toString()); return true; });
    load = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    s.setBuiltInZoomControls(true); s.setDisplayZoomControls(false); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true);
    web.setWebViewClient(new WebViewClient() {
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        String scheme = r.getUrl().getScheme();
        if ("http".equals(scheme) || "https".equals(scheme)) return false;
        if ("tel".equals(scheme) || "mailto".equals(scheme) || "whatsapp".equals(scheme)) open(new Intent(Intent.ACTION_VIEW, r.getUrl()));
        return true;
      }
      public void doUpdateVisitedHistory(WebView v, String url, boolean reload) { if (!bar.hasFocus()) bar.setText(url); if (!reload) save("history", url); }
    });
    web.setWebChromeClient(new WebChromeClient() {
      public void onProgressChanged(WebView v, int p) { load.setProgress(p); load.setVisibility(p == 100 ? View.GONE : View.VISIBLE); }
      public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
        if (picker != null) picker.onReceiveValue(null);
        picker = cb;
        try { startActivityForResult(params.createIntent(), 1); } catch (Exception e) { picker = null; return false; }
        return true;
      }
    });
    web.setDownloadListener((url, agent, disposition, mime, size) -> download(url, agent, disposition, mime));
    LinearLayout nav = new LinearLayout(this);
    button(nav, "←", v -> { if (web.canGoBack()) web.goBack(); });
    button(nav, "→", v -> { if (web.canGoForward()) web.goForward(); });
    button(nav, "⌂", v -> web.loadUrl(HOME));
    button(nav, "✨ AI", v -> web.loadUrl(HOME + "mifasa-ai.html"));
    button(nav, "⟳", v -> web.reload());
    button(nav, "⋮", this::menu);
    root.addView(bar); root.addView(load, new LinearLayout.LayoutParams(-1, 8));
    root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1)); root.addView(nav);
    setContentView(root);
    Uri link = getIntent().getData();
    if (state == null || web.restoreState(state) == null) web.loadUrl(link != null ? link.toString() : HOME);
  }

  void button(LinearLayout row, String text, View.OnClickListener act) {
    Button b = new Button(this, null, android.R.attr.borderlessButtonStyle);
    b.setText(text); b.setOnClickListener(act); b.setMinWidth(0); b.setMinimumWidth(0);
    row.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
  }
  void go(String text) {
    String q = text.trim(); if (q.isEmpty()) return;
    String url = q.matches("(?i)https?://.+") ? q : q.matches("[^\\s]+\\.[a-zA-Z]{2,}(/.*)?") ? "https://" + q : "https://www.google.com/search?q=" + Uri.encode(q);
    bar.clearFocus(); ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(bar.getWindowToken(), 0);
    web.loadUrl(url);
  }
  List<String> list(String key) { return new ArrayList<>(Arrays.asList(store.getString(key, "").split("\n"))); }
  void save(String key, String url) {
    List<String> l = list(key); l.remove(url); l.remove(""); l.add(0, url);
    store.edit().putString(key, android.text.TextUtils.join("\n", l.subList(0, Math.min(l.size(), 100)))).apply();
  }
  void show(String title, String key) {
    List<String> l = list(key); l.remove("");
    new AlertDialog.Builder(this).setTitle(title).setItems(l.toArray(new String[0]), (d, i) -> web.loadUrl(l.get(i)))
      .setNeutralButton("Siba byose", (d, i) -> store.edit().remove(key).apply()).setPositiveButton("Funga", null).show();
  }
  void menu(View v) {
    PopupMenu m = new PopupMenu(this, v);
    String[] items = {"Bika iyi paji", "Bookmarks", "History", "Sangiza", "Fungura muri Chrome"};
    for (int i = 0; i < items.length; i++) m.getMenu().add(0, i, i, items[i]);
    m.setOnMenuItemClickListener(x -> {
      String url = web.getUrl(); if (url == null) url = HOME;
      switch (x.getItemId()) {
        case 0: save("marks", url); toast("Byabitswe"); break;
        case 1: show("Bookmarks", "marks"); break;
        case 2: show("History", "history"); break;
        case 3: open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, url), "Sangiza")); break;
        default: open(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage("com.android.chrome"));
      }
      return true;
    });
    m.show();
  }
  void download(String url, String agent, String disposition, String mime) {
    if (Build.VERSION.SDK_INT < 29) { open(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); return; }
    try {
      if (url.startsWith("data:")) {
        int comma = url.indexOf(',');
        String type = url.substring(5, url.indexOf(';'));
        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, "mifasa-" + System.currentTimeMillis() + "." + MimeTypeMap.getSingleton().getExtensionFromMimeType(type));
        v.put(MediaStore.Downloads.MIME_TYPE, type);
        Uri file = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        try (OutputStream out = getContentResolver().openOutputStream(file)) { out.write(Base64.decode(url.substring(comma + 1), Base64.DEFAULT)); }
      } else if (url.startsWith("http")) {
        String name = URLUtil.guessFileName(url, disposition, mime);
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
        r.addRequestHeader("User-Agent", agent);
        r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
        ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
      } else { toast("Iyi file yifungurire muri Chrome (menu ⋮)"); return; }
      toast("Download…");
    } catch (Exception e) { toast("Download yanze"); }
  }
  void open(Intent i) { try { startActivity(i); } catch (Exception e) { toast("Nta app ibifungura"); } }
  void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_SHORT).show(); }
  protected void onActivityResult(int code, int result, Intent data) {
    if (code == 1 && picker != null) { picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); picker = null; }
  }
  protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getData() != null) web.loadUrl(i.getData().toString()); }
  protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
  public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
