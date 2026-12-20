package id.lembarkreatif.allbot;
import android.app.*;
import android.graphics.*;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
/** Advanced/optional local terminal screen. Main login flow is the friendly
 *  Akun AI screen; this terminal is for users who want to look inside. */
public class TerminalActivity extends Activity {
  LocalTerm term; TextView out; ScrollView scroll; EditText input;
  Process proc; OutputStream stdin; final List<String> history=new ArrayList<>();
  int histPos=-1;
  protected void onCreate(Bundle b){ super.onCreate(b);
    term=new LocalTerm(this);
    LinearLayout root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
    root.setBackgroundColor(0xFF0D0D12); root.setPadding(dp(12),dp(12),dp(12),dp(12));
    TextView title=new TextView(this); title.setText("Terminal lokal (lanjutan)");
    title.setTextColor(Color.WHITE); title.setTextSize(19); title.setTypeface(Typeface.DEFAULT_BOLD);
    root.addView(title);
    TextView sub=new TextView(this);
    sub.setText("Alpine Linux di HP ini via PRoot. Login provider tidak perlu dari sini — pakai layar Akun AI yang ramah. Terminal ini opsional.");
    sub.setTextColor(0xFF9A9AB0); sub.setTextSize(12); root.addView(sub);
    scroll=new ScrollView(this); out=new TextView(this);
    out.setTextColor(0xFFD6F5D6); out.setTextSize(13);
    out.setTypeface(Typeface.MONOSPACE); out.setTextIsSelectable(true);
    scroll.addView(out); root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
    LinearLayout row=new LinearLayout(this); row.setGravity(Gravity.CENTER_VERTICAL);
    input=new EditText(this); input.setHint("perintah…"); input.setTextColor(Color.WHITE);
    input.setHintTextColor(0xFF777788); input.setTypeface(Typeface.MONOSPACE); input.setSingleLine(true);
    input.setOnEditorActionListener((v,a,e)->{ send(); return true; });
    row.addView(input,new LinearLayout.LayoutParams(0,-2,1));
    row.addView(smallBtn("Kirim",v->send()));
    row.addView(smallBtn("Ctrl-C",v->ctrlC()));
    row.addView(smallBtn("↑",v->hist(-1)));
    row.addView(smallBtn("↓",v->hist(1)));
    root.addView(row); setContentView(root);
    if(!term.rootfsReady()){ append("Terminal lokal belum disiapkan.\nBuka Akun AI → Siapkan terminal lokal.\n"); return; }
    start();
  }
  int dp(int v){ return (int)(v*getResources().getDisplayMetrics().density); }
  Button smallBtn(String s,View.OnClickListener l){ Button b=new Button(this);
    b.setText(s); b.setAllCaps(false); b.setOnClickListener(l); return b; }
  void append(String t){ runOnUiThread(()->{ out.append(t);
    if(out.length()>200_000) out.setText(out.getText().subSequence(out.length()-150_000,out.length()));
    scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN)); }); }
  void start(){ try{ proc=term.startShell(null); stdin=proc.getOutputStream();
      append("AllBot terminal lokal — Alpine di HP ini. Ketik: node --version\n$ ");
      new Thread(()->{ try(InputStream in=proc.getInputStream()){
        byte[] buf=new byte[8192]; int n;
        while((n=in.read(buf))>0) append(new String(buf,0,n,StandardCharsets.UTF_8));
        append("\n[shell selesai]\n");
      }catch(Exception e){ append("\n⚠️ "+e.getMessage()+"\n"); } }).start();
    }catch(Exception e){ append("⚠️ "+e.getMessage()+"\n"); } }
  void send(){ String cmd=input.getText().toString(); if(proc==null)return;
    input.setText(""); if(!cmd.trim().isEmpty()){ history.add(cmd); histPos=history.size(); }
    append(cmd+"\n");
    new Thread(()->{ try{ stdin.write((cmd+"\n").getBytes(StandardCharsets.UTF_8));
      stdin.flush(); }catch(Exception e){ append("⚠️ "+e.getMessage()+"\n"); } }).start(); }
  void ctrlC(){ if(proc==null)return; append("^C\n");
    new Thread(()->{ try{ stdin.write(3); stdin.flush(); }
      catch(Exception ignored){} }).start();
    // Pipe (non-PTY) shells may ignore ^C; offer hard stop via long process kill fallback.
    new Thread(()->{ try{ Thread.sleep(1500);
      if(proc!=null&&proc.isAlive()){ /* keep shell; user can close screen */ } }
      catch(Exception ignored){} }).start(); }
  void hist(int d){ if(history.isEmpty())return;
    histPos=Math.max(0,Math.min(history.size()-1,histPos+d));
    input.setText(history.get(histPos)); input.setSelection(input.length()); }
  protected void onDestroy(){ if(proc!=null) proc.destroyForcibly(); super.onDestroy(); }
}
