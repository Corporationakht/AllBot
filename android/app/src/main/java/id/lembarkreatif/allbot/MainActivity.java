package id.lembarkreatif.allbot;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.Menu;
import android.view.MenuItem;
import android.os.Message;
import android.webkit.CookieManager;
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
        // Clerk sign-in (Google/GitHub OAuth) needs third-party cookies and
        // popup windows inside the WebView.
        web.getSettings().setSupportMultipleWindows(true);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog,
                                          boolean isUserGesture, Message resultMsg) {
                WebView popup = new WebView(MainActivity.this);
                popup.getSettings().setJavaScriptEnabled(true);
                popup.getSettings().setDomStorageEnabled(true);
                CookieManager.getInstance().setAcceptThirdPartyCookies(popup, true);
                popup.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView v, String url) {
                        // OAuth finished and bounced back to the AllBot origin:
                        // close the popup and refresh the main view.
                        String server = prefs.getString("server", "");
                        if (server != null && !server.isEmpty() && url.startsWith(server)) {
                            setContentView(web);
                            web.reload();
                        }
                    }
                });
                setContentView(popup);
                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popup);
                resultMsg.sendToTarget();
                return true;
            }
        });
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
