package id.lembarkreatif.allbot;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.util.Base64;
import android.view.*;
import android.widget.*;
import java.util.*;
/** AllBot native Android. Bots/history/settings live on this phone. Direct API
 * bots use the user's own keys; subscription CLIs go through the user's own
 * AllBot server (they cannot run on Android). Nobody else's VPS. */
public class MainActivity extends Activity {
  Store store; List<Store.Bot> bots; Store.Bot current;
  LinearLayout botBar,chatBox; ScrollView scroll; EditText input; TextView title;
  boolean dark; int bg,card,ink,muted,accent;
  static final String DEFAULT_CLERK_PK="pk_test_YW1wbGUtZG92ZS0yNzQzLmNsZXJrLmFjY291bnRzLmRldiQ";
  protected void onCreate(Bundle b){ super.onCreate(b);
    store=new Store(this); dark="1".equals(store.get("dark","0")); palette();
    handleDeepLink(getIntent()); buildUi(); refreshBots();
    long last=Long.parseLong(store.get("lastBot","0"));
    for(Store.Bot bot:bots) if(bot.id==last) current=bot;
    if(current==null&&!bots.isEmpty()) current=bots.get(0);
    refreshBots(); showBot(); }
  protected void onNewIntent(Intent i){ super.onNewIntent(i); handleDeepLink(i); }
  void palette(){ if(dark){bg=0xFF121218;card=0xFF1E1E28;ink=0xFFF2F2F7;muted=0xFF9A9AB0;accent=0xFF8B6CFF;}
    else{bg=0xFFF7F5F2;card=0xFFFFFFFF;ink=0xFF14141C;muted=0xFF6B6B7B;accent=0xFF6D4AFF;} }
  int dp(int v){ return (int)(v*getResources().getDisplayMetrics().density); }
  GradientDrawable round(int color,int r){ GradientDrawable g=new GradientDrawable();g.setColor(color);g.setCornerRadius(dp(r));return g; }
  TextView tv(String s,int size,int color,boolean bold){ TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);
    if(bold)t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
  Button btn(String s){ Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setTextColor(ink);
    b.setBackground(round(card,14)); b.setPadding(dp(12),dp(6),dp(12),dp(6)); return b; }
  void buildUi(){
    LinearLayout root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(bg);
    LinearLayout top=new LinearLayout(this); top.setPadding(dp(16),dp(14),dp(10),dp(6)); top.setGravity(Gravity.CENTER_VERTICAL);
    title=tv("AllBot",22,ink,true); top.addView(title,new LinearLayout.LayoutParams(0,-2,1));
    Button theme=btn(dark?"☀️":"🌙"); theme.setOnClickListener(v->{dark=!dark;store.put("dark",dark?"1":"0");palette();buildUi();refreshBots();showBot();});
    Button gear=btn("⚙"); gear.setOnClickListener(v->settings());
    Button akun=btn("🔑 Akun AI"); akun.setOnClickListener(v->akunAi());
    top.addView(theme); top.addView(akun); top.addView(gear); root.addView(top);
    TextView sub=tv("Bot, riwayat & key tersimpan di HP ini. Bukan di VPS orang lain.",12,muted,false);
    sub.setPadding(dp(16),0,dp(16),dp(8)); root.addView(sub);
    HorizontalScrollView hs=new HorizontalScrollView(this); hs.setHorizontalScrollBarEnabled(false);
    botBar=new LinearLayout(this); botBar.setPadding(dp(12),dp(2),dp(12),dp(8)); hs.addView(botBar); root.addView(hs);
    scroll=new ScrollView(this); chatBox=new LinearLayout(this); chatBox.setOrientation(LinearLayout.VERTICAL);
    chatBox.setPadding(dp(14),dp(6),dp(14),dp(14)); scroll.addView(chatBox);
    root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
    LinearLayout bottom=new LinearLayout(this); bottom.setPadding(dp(12),dp(8),dp(12),dp(14)); bottom.setGravity(Gravity.BOTTOM);
    input=new EditText(this); input.setHint("Tulis pesan…"); input.setTextColor(ink); input.setHintTextColor(muted);
    input.setBackground(round(card,20)); input.setPadding(dp(16),dp(12),dp(16),dp(12)); input.setMaxLines(5);
    Button send=new Button(this); send.setText("Kirim"); send.setAllCaps(false); send.setTextColor(Color.WHITE);
    send.setBackground(round(accent,20)); send.setPadding(dp(18),dp(12),dp(18),dp(12));
    send.setOnClickListener(v->send());
    bottom.addView(input,new LinearLayout.LayoutParams(0,-2,1));
    LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(-2,-2); sp.leftMargin=dp(8); bottom.addView(send,sp);
    root.addView(bottom); setContentView(root); }
  void refreshBots(){ bots=store.bots(); if(botBar==null)return; botBar.removeAllViews();
    for(Store.Bot bot:bots){ Button b=btn(bot.emoji+" "+bot.name);
      if(current!=null&&bot.id==current.id){ b.setBackground(round(accent,16)); b.setTextColor(Color.WHITE); }
      b.setOnClickListener(v->{current=bot;store.put("lastBot",""+bot.id);refreshBots();showBot();});
      b.setOnLongClickListener(v->{editBot(bot);return true;});
      LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,-2); lp.rightMargin=dp(8); botBar.addView(b,lp); }
    Button add=btn("＋ Bot"); add.setOnClickListener(v->editBot(null)); botBar.addView(add); }
  void showBot(){ if(current==null||chatBox==null)return; title.setText(current.emoji+" "+current.name);
    chatBox.removeAllViews(); List<Store.Msg> ms=store.messages(current.id);
    if(ms.isEmpty()) bubble("bot","Halo, aku "+current.name+" ("+modeLabel(current.mode)+"). "+
      (current.mode!=null&&current.mode.startsWith("cli-")?"Bot ini menjalankan CLI resmi provider di terminal lokal HP ini. Hubungkan dulu lewat 🔑 Akun AI."
       :"server".equals(current.mode)?"Bot ini lewat server AllBot milikmu sendiri (opsional)."
       :"demo".equals(current.mode)?"Mode demo lokal. Hubungkan CLI resmi lewat 🔑 Akun AI, atau isi API key-mu di Pengaturan."
       :"Bot ini langsung dari HP-mu pakai akun/key milikmu sendiri."));
    for(Store.Msg m:ms) bubble(m.from,m.text);
    scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN)); }
  String modeLabel(String m){ if(m!=null&&m.startsWith("cli-")){ LocalTerm.Cli c=LocalTerm.byId(m.substring(4));
      return "CLI resmi "+(c==null?m:c.label)+" di HP ini"; }
    if(m!=null&&m.startsWith("sub-")){ SubAuth.Provider pr=SubAuth.byId(m.substring(4));
      return "langganan "+(pr==null?m:pr.label)+" (eksperimental)"; }
    switch(m){case "openai":return "API langsung";case "anthropic":return "Anthropic API";
    case "gemini":return "Gemini API";case "server":return "server sendiri / CLI";default:return "demo lokal";} }
  TextView bubble(String from,String text){ boolean me="user".equals(from);
    LinearLayout row=new LinearLayout(this); row.setGravity(me?Gravity.END:Gravity.START);
    if(!me){ TextView av=tv(current==null?"🤖":current.emoji,18,ink,false); av.setBackground(round(card,18));
      av.setPadding(dp(8),dp(6),dp(8),dp(6)); LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(-2,-2);
      ap.rightMargin=dp(6); row.addView(av,ap); }
    TextView t=tv(text.isEmpty()?"…":text,15,me?Color.WHITE:ink,false);
    t.setBackground(round(me?accent:card,18)); t.setPadding(dp(14),dp(10),dp(14),dp(10)); t.setTextIsSelectable(true);
    LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,-2); lp.topMargin=dp(8);
    lp.width=(int)(getResources().getDisplayMetrics().widthPixels*0.78);
    row.addView(t,lp); chatBox.addView(row);
    scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN)); return t; }
  ApiClient.Keys keys(){ ApiClient.Keys k=new ApiClient.Keys(); k.store=store; k.context=this;
    k.openai=Crypto.dec(store.get("key_openai","")); k.anthropic=Crypto.dec(store.get("key_anthropic",""));
    k.gemini=Crypto.dec(store.get("key_gemini","")); k.serverUrl=store.get("server_url","");
    String tok=Crypto.dec(store.get("server_token","")); String sess=Crypto.dec(store.get("clerk_session",""));
    k.serverToken=!sess.isEmpty()?sess:tok; return k; }
  void send(){ String msg=input.getText().toString().trim(); if(msg.isEmpty()||current==null)return;
    input.setText(""); store.addMsg(current.id,"user",msg); bubble("user",msg);
    List<Store.Msg> hist=store.messages(current.id); hist.remove(hist.size()-1);
    TextView out=bubble("bot",""); StringBuilder acc=new StringBuilder();
    Store.Bot bot=current; ApiClient.Keys k=keys();
    new Thread(()->{ try{ String full=ApiClient.chat(bot,hist,msg,k,chunk->runOnUiThread(()->{
        acc.append(chunk); out.setText(acc.toString()); scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN)); }));
        store.addMsg(bot.id,"bot",full); runOnUiThread(()->out.setText(full));
      }catch(Exception e){ runOnUiThread(()->out.setText("⚠️ "+e.getMessage())); } }).start(); }
  EditText field(LinearLayout box,String label,String value,boolean secret){
    TextView l=tv(label,13,muted,true); l.setPadding(0,dp(12),0,dp(2)); box.addView(l);
    EditText e=new EditText(this); e.setText(value); e.setTextColor(ink); e.setSingleLine(!label.contains("Peran"));
    if(secret) e.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
    e.setBackground(round(bg,10)); e.setPadding(dp(10),dp(8),dp(10),dp(8)); box.addView(e); return e; }
  ScrollView dialogScroll(LinearLayout box){ box.setOrientation(LinearLayout.VERTICAL); box.setPadding(dp(18),dp(6),dp(18),dp(10));
    ScrollView s=new ScrollView(this); s.addView(box); return s; }
  void settings(){ LinearLayout box=new LinearLayout(this);
    box.addView(tv("Key tersimpan terenkripsi di HP ini (Android KeyStore). Tiap pengguna pakai key/servernya sendiri.",13,muted,false));
    EditText ko=field(box,"API key OpenAI-compatible (OpenAI, Grok, OpenRouter, dll)",Crypto.dec(store.get("key_openai","")),true);
    EditText ka=field(box,"API key Anthropic (Claude API)",Crypto.dec(store.get("key_anthropic","")),true);
    EditText kg=field(box,"API key Google Gemini",Crypto.dec(store.get("key_gemini","")),true);
    EditText su=field(box,"URL server AllBot milikmu (opsional, untuk CLI langganan)",store.get("server_url",""),false);
    EditText st=field(box,"Token server (ALLBOT_TOKEN, opsional)",Crypto.dec(store.get("server_token","")),true);
    EditText pk=field(box,"Clerk publishable key",store.get("clerk_pk",DEFAULT_CLERK_PK),false);
    TextView note=tv("Login Clerk membuka browser sistem (bukan WebView tertanam). Sesi dipakai untuk server AllBot milikmu. Mode API langsung tidak butuh login.",12,muted,false);
    note.setPadding(0,dp(12),0,0); box.addView(note);
    new AlertDialog.Builder(this).setTitle("Pengaturan").setView(dialogScroll(box))
      .setPositiveButton("Simpan",(d,w)->{ store.put("key_openai",Crypto.enc(ko.getText().toString().trim()));
        store.put("key_anthropic",Crypto.enc(ka.getText().toString().trim()));
        store.put("key_gemini",Crypto.enc(kg.getText().toString().trim()));
        store.put("server_url",su.getText().toString().trim());
        store.put("server_token",Crypto.enc(st.getText().toString().trim()));
        store.put("clerk_pk",pk.getText().toString().trim()); toast("Tersimpan di HP ini"); })
      .setNeutralButton("Login Clerk",(d,w)->{ store.put("clerk_pk",pk.getText().toString().trim()); clerkLogin(); })
      .setNegativeButton("Batal",null).show(); }
  String clerkFrontend(String pk){ try{ String body=pk.replaceFirst("^pk_(test|live)_","");
      String dec=new String(Base64.decode(body,Base64.DEFAULT),"UTF-8").replaceAll("\\$$","");
      return "https://"+dec; }catch(Exception e){ return ""; } }
  void clerkLogin(){ String pk=store.get("clerk_pk",DEFAULT_CLERK_PK); String fe=clerkFrontend(pk);
    if(fe.isEmpty()){ toast("Publishable key Clerk tidak valid"); return; }
    String url=fe+"/sign-in?redirect_url="+Uri.encode("allbot://auth-callback");
    try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url))); }
    catch(Exception e){ toast("Tidak ada browser"); }
    toast("Selesaikan login di browser, lalu kembali ke AllBot"); }
  void handleDeepLink(Intent i){ if(i==null||i.getData()==null)return; Uri u=i.getData();
    if(!"allbot".equals(u.getScheme()))return;
    String token=u.getQueryParameter("__clerk_db_jwt");
    if(token==null)token=u.getQueryParameter("token");
    if(token==null)token=u.getQueryParameter("session");
    if(token!=null&&!token.isEmpty()){ store.put("clerk_session",Crypto.enc(token)); toast("Login Clerk tersimpan"); }
    else toast("Login selesai di browser. Bila servermu minta sesi, tempel token sesi di Pengaturan."); }
  void editBot(Store.Bot existing){ boolean isNew=existing==null;
    Store.Bot bot=isNew?new Store.Bot(0,"Bot baru","🤖","","demo","","",""):existing;
    LinearLayout box=new LinearLayout(this);
    EditText name=field(box,"Nama",bot.name,false);
    EditText emoji=field(box,"Emoji avatar",bot.emoji,false);
    EditText role=field(box,"Peran / instruksi",bot.role,false);
    String[] modes={"demo","cli-claude","cli-codex","cli-antigravity","cli-gemini","cli-copilot","cli-grok","cli-muse","openai","anthropic","gemini","server","sub-chatgpt","sub-claude","sub-gemini","sub-copilot","sub-grok","sub-muse"};
    String[] labels={"Demo lokal","CLI resmi Claude Code (HP ini)","CLI resmi Codex/ChatGPT (HP ini)","CLI resmi Gemini/Antigravity (HP ini)","CLI resmi Gemini CLI (HP ini)","CLI resmi Copilot (HP ini)","CLI resmi Grok (HP ini, glibc)","CLI resmi Muse (HP ini, eksperimental)","API langsung (OpenAI-compatible)","Anthropic API","Google Gemini API","Server sendiri (opsional)","Langganan ChatGPT (OAuth eksperimental)","Langganan Claude (OAuth eksperimental)","Langganan Gemini (OAuth eksperimental)","Langganan Copilot (OAuth eksperimental)","Langganan Grok (OAuth eksperimental)","Langganan Muse (OAuth eksperimental)"};
    Spinner mode=new Spinner(this); mode.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,labels));
    int sel=Arrays.asList(modes).indexOf(bot.mode); mode.setSelection(sel<0?0:sel);
    box.addView(tv("Jalur engine",13,muted,true)); box.addView(mode);
    EditText model=field(box,"Model (mis. gpt-4o-mini, claude-sonnet-4-5, gemini-2.5-flash)",bot.model,false);
    EditText base=field(box,"Base URL API (kosong = OpenAI)",bot.baseUrl,false);
    EditText sb=field(box,"ID bot di server (mode server)",bot.serverBot,false);
    AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(isNew?"Bot baru":"Ubah bot").setView(dialogScroll(box))
      .setPositiveButton("Simpan",(d,w)->{ bot.name=name.getText().toString().trim(); bot.emoji=emoji.getText().toString().trim();
        bot.role=role.getText().toString().trim(); bot.mode=modes[mode.getSelectedItemPosition()];
        bot.model=model.getText().toString().trim(); bot.baseUrl=base.getText().toString().trim();
        bot.serverBot=sb.getText().toString().trim(); bot.id=store.saveBot(bot); current=bot;
        refreshBots(); showBot(); })
      .setNegativeButton("Batal",null);
    if(!isNew) b.setNeutralButton("Hapus",(d,w)->{ store.deleteBot(bot.id); current=null; refreshBots();
      if(!bots.isEmpty())current=bots.get(0); refreshBots(); showBot(); });
    b.show(); }
  // Friendly account screen: pick a provider, tap connect, log in on the
  // provider's official site (Google / email / other account). AllBot runs
  // the official CLI login behind the scenes in the local terminal; the
  // user never has to type terminal commands. Terminal is advanced-only.
  void akunAi(){ LocalTerm term=new LocalTerm(this);
    LinearLayout box=new LinearLayout(this);
    box.addView(tv("Hubungkan akun AI-mu sendiri. Pilih provider, lalu login seperti biasa — via Google, email, atau akun lain — di situs resmi provider. AllBot menjalankan CLI resmi provider di HP ini di belakang layar; kamu tidak perlu melihat terminal. Semua lokal di HP ini, bukan VPS siapa pun.",13,muted,false));
    TextView status=tv(term.ready()?"✅ Terminal lokal siap (Alpine + Node di HP ini)."
      :term.rootfsReady()?"Terminal lokal setengah siap — lanjutkan setup."
      :"Terminal lokal belum disiapkan. Setup sekali: unduh Alpine ~3,8 MB + Node (puluhan MB). Butuh ruang kosong ~700 MB, HP arm64.",13,ink,true);
    status.setPadding(0,dp(14),0,dp(4)); box.addView(status);
    if(!term.ready()){ Button setup=btn("▶ Siapkan terminal lokal");
      setup.setTextSize(17); setup.setPadding(dp(16),dp(14),dp(16),dp(14));
      setup.setOnClickListener(v->runProgress("Menyiapkan terminal lokal",
        log->{ term.setup(log); },()->akunAi()));
      box.addView(setup); }
    for(LocalTerm.Cli cli:LocalTerm.CLIS){
      TextView head=tv(cli.emoji+" "+cli.label,16,ink,true);
      head.setPadding(0,dp(18),0,dp(2)); box.addView(head);
      box.addView(tv(cli.note,12,muted,false));
      TextView st=tv(term.ready()?"Mengecek status…":"Siapkan terminal lokal dulu.",12,muted,false);
      box.addView(st);
      Button b=btn("Hubungkan "+cli.label);
      b.setTextSize(16); b.setPadding(dp(16),dp(12),dp(16),dp(12));
      b.setEnabled(term.ready());
      b.setOnClickListener(v->connectCli(term,cli));
      box.addView(b);
      if(term.ready()) new Thread(()->{ boolean inst=term.cliInstalled(cli);
        boolean logged=inst&&term.cliLoggedIn(cli); String ver=inst?term.cliVersion(cli):"";
        runOnUiThread(()->{ st.setText(inst?("Terpasang"+(ver.isEmpty()?"":" "+ver)
          +" · "+(logged?"✅ sudah login":"belum login")):"Belum terpasang");
          b.setText(logged?"Login ulang "+cli.label:inst?"Login "+cli.label:"Pasang + login "+cli.label); });
      }).start();
    }
    TextView exp=tv("Jalur lama: login langganan OAuth pihak ketiga (eksperimental, risiko suspend lebih tinggi). Jalur CLI resmi di atas lebih aman karena yang login dan jalan adalah CLI resmi provider di HP-mu.",12,muted,false);
    exp.setPadding(0,dp(20),0,dp(4)); box.addView(exp);
    Button old=btn("Login OAuth eksperimental…");
    old.setOnClickListener(v->akunOAuth()); box.addView(old);
    Button adv=btn("Terminal lokal (lanjutan, opsional)");
    adv.setOnClickListener(v->startActivity(new Intent(this,TerminalActivity.class)));
    box.addView(adv);
    new AlertDialog.Builder(this).setTitle("🔑 Akun AI").setView(dialogScroll(box))
      .setNegativeButton("Tutup",null).show(); }
  interface ProgressTask { void run(LocalTerm.Sink log) throws Exception; }
  void runProgress(String title,ProgressTask task,Runnable done){
    LinearLayout box=new LinearLayout(this);
    TextView logView=tv("",12,ink,false); logView.setTypeface(Typeface.MONOSPACE);
    logView.setTextIsSelectable(true); box.addView(logView);
    AlertDialog dlg=new AlertDialog.Builder(this).setTitle(title)
      .setView(dialogScroll(box)).setNegativeButton("Tutup",null).show();
    StringBuilder acc=new StringBuilder();
    new Thread(()->{ try{ task.run(t->{ acc.append(t);
        runOnUiThread(()->logView.setText(acc.toString())); });
        runOnUiThread(()->{ toast("✅ Selesai"); if(done!=null)done.run(); });
      }catch(Exception e){ acc.append("\n⚠️ ").append(e.getMessage());
        runOnUiThread(()->logView.setText(acc.toString())); } }).start(); }
  void connectCli(LocalTerm term,LocalTerm.Cli cli){
    new AlertDialog.Builder(this).setTitle("Hubungkan "+cli.label)
      .setMessage("AllBot akan memasang CLI resmi "+cli.label+" di HP ini (bila belum ada), lalu membuka login resminya. Kamu login seperti biasa — via Google, email, atau akun lain — di situs resmi provider. Tidak perlu mengetik perintah terminal.\n\nJalur ini lebih aman daripada token OAuth pihak ketiga karena yang login dan berjalan adalah CLI resmi provider di perangkatmu sendiri. Tetap ikuti ketentuan provider.")
      .setPositiveButton("Lanjut login", (d,w)->loginCli(term,cli))
      .setNegativeButton("Batal",null).show(); }
  void loginCli(LocalTerm term,LocalTerm.Cli cli){
    LinearLayout box=new LinearLayout(this);
    TextView hint=tv("Menyiapkan login "+cli.label+"…",14,ink,true); box.addView(hint);
    TextView logView=tv("",12,muted,false); logView.setTypeface(Typeface.MONOSPACE);
    logView.setTextIsSelectable(true); box.addView(logView);
    AlertDialog dlg=new AlertDialog.Builder(this).setTitle("Login "+cli.label)
      .setView(dialogScroll(box)).setNegativeButton("Tutup",null).show();
    StringBuilder acc=new StringBuilder(); boolean[] opened={false};
    LocalTerm.Sink sink=t->{ acc.append(t); String all=acc.toString();
      runOnUiThread(()->logView.setText(all));
      // Open the official provider login page as soon as the CLI prints it.
      java.util.regex.Matcher m=java.util.regex.Pattern
        .compile("https://[^\\s\"'<>]+").matcher(all);
      String url=null; while(m.find()) url=m.group();
      if(url!=null&&!opened[0]&&(url.contains("auth")||url.contains("login")
          ||url.contains("oauth")||url.contains("device")||url.contains("claude")
          ||url.contains("google")||url.contains("github")||url.contains("openai")
          ||url.contains("chatgpt")||url.contains("x.ai")||url.contains("meta"))){
        opened[0]=true; String open=url;
        runOnUiThread(()->{ hint.setText("Selesaikan login di browser resmi provider, lalu kembali ke AllBot.");
          try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(open))); }
          catch(Exception e){ toast("Tidak ada browser"); } }); }
    };
    new Thread(()->{ try{
        if(!term.cliInstalled(cli)){ sink.onChunk("Memasang CLI resmi "+cli.label+" di HP ini…\n");
          int rc=term.runShell(cli.install,null,sink,20*60_000);
          if(rc!=0) throw new Exception("Pemasangan "+cli.label+" gagal (kode "+rc+"). Lihat log."); }
        sink.onChunk("\nMembuka login resmi "+cli.label+"…\n");
        int rc=term.runShell(cli.login,null,sink,10*60_000);
        boolean logged=term.cliLoggedIn(cli);
        runOnUiThread(()->{ hint.setText(logged?"✅ "+cli.label+" terhubung di HP ini."
          :"Login selesai dijalankan (kode "+rc+"). Bila browser masih terbuka, selesaikan di sana lalu cek status di Akun AI.");
          toast(logged?"✅ "+cli.label+" terhubung":"Cek status "+cli.label+" di Akun AI"); });
      }catch(Exception e){ runOnUiThread(()->hint.setText("⚠️ "+e.getMessage())); } }).start(); }
  void akunOAuth(){ LinearLayout box=new LinearLayout(this);
    box.addView(tv("⚠️ Eksperimental: token langganan dipakai aplikasi pihak ketiga. Risiko dibatasi/disuspend lebih tinggi daripada jalur CLI resmi. Token tersimpan terenkripsi di HP ini saja.",13,muted,false));
    for(SubAuth.Provider pr:SubAuth.PROVIDERS){
      boolean on=SubAuth.connected(store,pr.id);
      TextView head=tv(pr.emoji+" "+pr.label+" — "+(on?"✅ terhubung":"belum terhubung"),15,ink,true);
      head.setPadding(0,dp(16),0,dp(2)); box.addView(head);
      if(pr.note!=null) box.addView(tv(pr.note,12,muted,false));
      Button b=btn(on?"Putuskan "+pr.label:"Hubungkan "+pr.label);
      if("unavailable".equals(pr.kind)) b.setEnabled(false);
      b.setOnClickListener(v->{ if(on){ SubAuth.disconnect(store,pr.id); toast(pr.label+" diputuskan, token dihapus dari HP"); }
        else confirmConnect(pr); });
      box.addView(b);
    }
    new AlertDialog.Builder(this).setTitle("Login OAuth eksperimental").setView(dialogScroll(box))
      .setNegativeButton("Tutup",null).show(); }
  void confirmConnect(SubAuth.Provider pr){
    String extra="claude".equals(pr.id)?"\n\n⚠️ Anthropic paling tegas: sejak 2026 mereka melarang token langganan dipakai tool pihak ketiga dan menegakkannya. Risiko suspend Claude paling nyata."
      :"muse".equals(pr.id)?"\n\n⚠️ Meta membatasi kredensial langganan Muse ke Muse Code dan sudah menegakkannya (403). Label: eksperimental."
      :"";
    new AlertDialog.Builder(this).setTitle("Hubungkan "+pr.label+"?")
      .setMessage("Kamu akan login di situs resmi "+pr.label+" lewat browser HP ini. Token akses tersimpan terenkripsi (Android KeyStore) hanya di HP ini; chat memakai langgananmu langsung dari HP.\n\n⚠️ Ini bukan jalur resmi untuk aplikasi pihak ketiga — AllBot memakai jalur login CLI resmi provider. Provider bisa menganggapnya pelanggaran ketentuan dan membatasi/mensuspend akunmu. Lanjut hanya bila kamu paham dan menerima risikonya."+extra)
      .setPositiveButton("Saya paham, lanjut login",(d,w)->connect(pr))
      .setNegativeButton("Batal",null).show(); }
  void connect(SubAuth.Provider pr){
    if("pkce".equals(pr.kind)){
      new Thread(()->{ try{
        String[] pk=SubAuth.pkce();
        String url=SubAuth.authUrl(pr,pk[1],pk[2]);
        runOnUiThread(()->{ toast("Login "+pr.label+" di browser, lalu kembali ke AllBot");
          try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url))); }
          catch(Exception e){ toast("Tidak ada browser"); } });
        Map<String,String> q=SubAuth.waitCallback(pr,5*60_000);
        if(q.containsKey("error")) throw new Exception("Login ditolak: "+q.get("error"));
        if(!pk[2].equals(q.get("state"))) throw new Exception("State login tidak cocok, coba lagi.");
        String code=q.get("code"); if(code==null||code.isEmpty()) throw new Exception("Kode login tidak diterima.");
        SubAuth.exchangeCode(store,pr,code,pk[0],pk[2]);
        runOnUiThread(()->{ toast("✅ "+pr.label+" terhubung di HP ini"); akunAi(); });
      }catch(Exception e){ runOnUiThread(()->toast("⚠️ "+e.getMessage())); } }).start();
    } else if("device".equals(pr.kind)){
      new Thread(()->{ try{
        org.json.JSONObject start=SubAuth.deviceStart(pr);
        String userCode=start.optString("user_code","");
        String uri=start.optString("verification_uri_complete","");
        if(uri.isEmpty()) uri=start.optString("verification_uri",pr.verificationUrl);
        String open=uri;
        runOnUiThread(()->{ new AlertDialog.Builder(this).setTitle("Login "+pr.label)
          .setMessage("Masukkan kode ini di situs resmi:\n\n"+userCode+"\n\nBrowser akan dibuka. Setelah setuju, kembali ke AllBot — login selesai otomatis.")
          .setPositiveButton("Buka situs login",(d,w)->{
            try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(open))); }catch(Exception e){ toast("Tidak ada browser"); } })
          .setNegativeButton("Batal",null).show(); });
        SubAuth.devicePoll(store,pr,start.optString("device_code",""),
          Math.max(2,start.optInt("interval",5)),Math.min(900,start.optInt("expires_in",900)));
        runOnUiThread(()->{ toast("✅ "+pr.label+" terhubung di HP ini"); akunAi(); });
      }catch(Exception e){ runOnUiThread(()->toast("⚠️ "+e.getMessage())); } }).start();
    }
  }
  void toast(String s){ Toast.makeText(this,s,Toast.LENGTH_LONG).show(); }
}
