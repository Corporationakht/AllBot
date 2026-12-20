package id.lembarkreatif.allbot;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.Menu;
import android.view.MenuItem;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;

/**
 * AllBot Android shell. The chat UI is the responsive web UI served by your
 * AllBot server (bot list, avatars, bubbles, light/dark), so phone and
 * browser always show the same app. Menu "Server" sets the server URL.
 */
public class MainActivity extends Activity {
    private WebView web;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences("allbot", MODE_PRIVATE);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        setContentView(web);
        String url = prefs.getString("server", "");
        if (url == null || url.isEmpty()) askServer();
        else web.loadUrl(url);
    }

    private void askServer() {
        final EditText input = new EditText(this);
        input.setHint("https://your-server.example  (AllBot server URL)");
        input.setText(prefs.getString("server", ""));
        new AlertDialog.Builder(this)
            .setTitle("AllBot server")
            .setMessage("Enter the address of your AllBot server (VPS). Bots and AI sign-ins live there.")
            .setView(input)
            .setPositiveButton("Connect", (dialog, which) -> {
                String url = input.getText().toString().trim();
                prefs.edit().putString("server", url).apply();
                if (!url.isEmpty()) web.loadUrl(url);
            })
            .setCancelable(false)
            .show();
    }

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {
        menu.add(0, 1, 0, "Server");
        menu.add(0, 2, 0, "Reload");
        return true;
    }

    @Override
    public boolean onOptionsItemSelected(MenuItem item) {
        if (item.getItemId() == 1) askServer();
        else if (item.getItemId() == 2) web.reload();
        return true;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
