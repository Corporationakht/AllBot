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
/** AllBot native Android. Bots/history/settings live on this phone.
 * Default roster is only Chief + Research, plus a Custom bot button.
 * The local terminal (PRoot + Alpine + Node + license-bundlable CLIs) is
 * bundled in the APK and extracted on first launch behind the scenes;
 * the user just logs in with Google / email / device code on each
 * provider's official site. Nobody else's VPS. */
public class MainActivity extends Activity {
  Store store; List<Store.Bot> bots; Store.Bot current;
  LinearLayout botBar,chatBox; ScrollView scroll; EditText input; TextView title;
  boolean dark; int bg,card,ink,muted,accent,line,green,amber,soft; String screen="chat";
  static final String DEFAULT_CLERK_PK="pk_test_YW1wbGUtZG92ZS0yNzQzLmNsZXJrLmFjY291bnRzLmRldiQ";
  protected void onCreate(Bundle b){ super.onCreate(b);
    store=new Store(this); dark="1".equals(store.get("dark","0")); palette();
    handleDeepLink(getIntent()); buildUi(); refreshBots();
    long last=Long.parseLong(store.get("lastBot","0"));
    for(Store.Bot bot:bots) if(bot.id==last) current=bot;
    if(current==null&&!bots.isEmpty()) current=bots.get(0);
    refreshBots(); showBot();
    LocalTerm term=new LocalTerm(this);
    if(term.hasBundledRootfs()&&term.supported()&&!term.bundledUpToDate()
        &&!term.bundledVersion().equals(store.get("bundled_failed",""))){
      progressScreen("Menyiapkan AllBot",term,(log,prog)->{
        try{ term.setup(log,prog); }
        catch(Exception e){ store.put("bundled_failed",term.bundledVersion()); throw e; }
      },()->{ screen="chat"; buildUi(); refreshBots(); showBot();
        toast("✅ Siap. Ketuk 🔑 Akun AI untuk login Google/email."); },
        ()->{ screen="chat"; buildUi(); refreshBots(); showBot(); });
    } }
  protected void onNewIntent(Intent i){ super.onNewIntent(i); handleDeepLink(i); }
  void palette(){ if(dark){bg=0xFF0F0F14;card=0xFF1C1C26;ink=0xFFF4F4F8;muted=0xFF9B9BAE;accent=0xFF8B6CFF;line=0xFF2C2C3C;soft=0xFF26263A;}
    else{bg=0xFFF6F4EF;card=0xFFFFFFFF;ink=0xFF17171F;muted=0xFF6E6E7E;accent=0xFF6D4AFF;line=0xFFE7E2D9;soft=0xFFEFEBFF;}
    green=0xFF16A34A; amber=0xFFD97706; }
  GradientDrawable cardBg(int fill,int r){ GradientDrawable g=round(fill,r); g.setStroke(dp(1),line); return g; }
  TextView pill(String s,int fg,int fill){ TextView t=tv(s,11,fg,true); t.setBackground(round(fill,999));
    t.setPadding(dp(9),dp(4),dp(9),dp(4)); return t; }
  TextView avatar(String text,int color,int size){ TextView t=tv(text,size,Color.WHITE,true);
    t.setGravity(Gravity.CENTER); t.setBackground(round(color,999));
    t.setLayoutParams(new LinearLayout.LayoutParams(dp(46),dp(46))); return t; }
  // Owner-supplied bot artwork (res/drawable-nodpi/bot_*.png).
  int botIconRes(Store.Bot bot){ String n=bot==null?"":bot.name.toLowerCase();
    if(n.contains("chief")||n.contains("ketua"))return R.drawable.bot_chief;
    if(n.contains("research")||n.contains("riset"))return R.drawable.bot_research;
    if(n.contains("konten")||n.contains("content"))return R.drawable.bot_konten;
    if(n.contains("server"))return R.drawable.bot_server;
    if(n.contains("coding")||n.contains("code"))return R.drawable.bot_coding;
    if(n.contains("penulis")||n.contains("writer"))return R.drawable.bot_penulis;
    if(n.contains("data"))return R.drawable.bot_data;
    return R.drawable.bot_custom; }
  ImageView botIconView(Store.Bot bot,int sizeDp){ ImageView v=new ImageView(this);
    v.setImageResource(botIconRes(bot)); v.setScaleType(ImageView.ScaleType.CENTER_CROP);
    v.setLayoutParams(new LinearLayout.LayoutParams(dp(sizeDp),dp(sizeDp))); return v; }
  Button primaryBtn(String s){ Button b=new Button(this); b.setText(s); b.setAllCaps(false);
    b.setTextColor(Color.WHITE); b.setTextSize(15); b.setTypeface(Typeface.DEFAULT_BOLD);
    b.setBackground(round(accent,16)); b.setPadding(dp(18),dp(13),dp(18),dp(13));
    b.setStateListAnimator(null); return b; }
  Button ghostBtn(String s){ Button b=new Button(this); b.setText(s); b.setAllCaps(false);
    b.setTextColor(ink); b.setTextSize(14); b.setBackground(cardBg(card,16));
    b.setPadding(dp(14),dp(11),dp(14),dp(11)); b.setStateListAnimator(null); return b; }
  LinearLayout cardBox(){ LinearLayout c=new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL);
    c.setBackground(cardBg(card,20)); c.setPadding(dp(16),dp(14),dp(16),dp(14));
    c.setElevation(dp(1)); return c; }
  public void onBackPressed(){ if(!"chat".equals(screen)){ screen="chat"; buildUi(); refreshBots(); showBot(); }
    else super.onBackPressed(); }
  int dp(int v){ return (int)(v*getResources().getDisplayMetrics().density); }
  GradientDrawable round(int color,int r){ GradientDrawable g=new GradientDrawable();g.setColor(color);g.setCornerRadius(dp(r));return g; }
  TextView tv(String s,int size,int color,boolean bold){ TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);
    if(bold)t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
  Button btn(String s){ return ghostBtn(s); }
  void buildUi(){ screen="chat";
    LinearLayout root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(bg);
    LinearLayout top=new LinearLayout(this); top.setPadding(dp(16),dp(16),dp(12),dp(4));
    top.setGravity(Gravity.CENTER_VERTICAL);
    ImageView logo=new ImageView(this); logo.setImageResource(R.drawable.ic_launcher_foreground);
    logo.setLayoutParams(new LinearLayout.LayoutParams(dp(46),dp(46))); top.addView(logo);
    LinearLayout titles=new LinearLayout(this); titles.setOrientation(LinearLayout.VERTICAL);
    titles.setPadding(dp(12),0,0,0);
    title=tv("AllBot",20,ink,true); titles.addView(title);
    titles.addView(tv("Semua AI-mu, satu aplikasi · lokal di HP ini",12,muted,false));
    top.addView(titles,new LinearLayout.LayoutParams(0,-2,1));
    Button theme=ghostBtn(dark?"☀":"🌙"); theme.setOnClickListener(v->{dark=!dark;store.put("dark",dark?"1":"0");palette();buildUi();refreshBots();showBot();});
    Button gear=ghostBtn("⚙"); gear.setOnClickListener(v->settings());
    top.addView(theme); LinearLayout.LayoutParams gp=new LinearLayout.LayoutParams(-2,-2);
    gp.leftMargin=dp(8); top.addView(gear,gp); root.addView(top);
    LinearLayout akunRow=new LinearLayout(this); akunRow.setPadding(dp(16),dp(10),dp(16),dp(2));
    Button akun=primaryBtn("🔑  Akun AI — hubungkan Claude, ChatGPT, Gemini…");
    akun.setOnClickListener(v->akunAi());
    akunRow.addView(akun,new LinearLayout.LayoutParams(-1,-2)); root.addView(akunRow);
    HorizontalScrollView hs=new HorizontalScrollView(this); hs.setHorizontalScrollBarEnabled(false);
    botBar=new LinearLayout(this); botBar.setPadding(dp(16),dp(12),dp(16),dp(6)); hs.addView(botBar); root.addView(hs);
    scroll=new ScrollView(this); chatBox=new LinearLayout(this); chatBox.setOrientation(LinearLayout.VERTICAL);
    chatBox.setPadding(dp(16),dp(4),dp(16),dp(16)); scroll.addView(chatBox);
    root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
    LinearLayout bottom=new LinearLayout(this); bottom.setPadding(dp(14),dp(8),dp(14),dp(16));
    bottom.setGravity(Gravity.BOTTOM);
    input=new EditText(this); input.setHint("Tulis pesan…"); input.setTextColor(ink);
    input.setHintTextColor(muted); input.setTextSize(16);
    input.setBackground(cardBg(card,24)); input.setPadding(dp(18),dp(14),dp(18),dp(14)); input.setMaxLines(5);
    Button send=new Button(this); send.setText("➤"); send.setAllCaps(false); send.setTextColor(Color.WHITE);
    send.setTextSize(18); send.setBackground(round(accent,999)); send.setStateListAnimator(null);
    send.setOnClickListener(v->send());
    bottom.addView(input,new LinearLayout.LayoutParams(0,-2,1));
    LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(dp(52),dp(52)); sp.leftMargin=dp(10);
    bottom.addView(send,sp); root.addView(bottom); setContentView(root); }
  void refreshBots(){ bots=store.bots(); if(botBar==null)return; botBar.removeAllViews();
    for(Store.Bot bot:bots){ boolean sel=current!=null&&bot.id==current.id;
      Button b=new Button(this); b.setText(bot.name); b.setAllCaps(false);
      android.graphics.drawable.Drawable ic=getDrawable(botIconRes(bot));
      if(ic!=null){ ic.setBounds(0,0,dp(28),dp(28)); b.setCompoundDrawables(ic,null,null,null);
        b.setCompoundDrawablePadding(dp(8)); }
      b.setTextSize(14); b.setTypeface(sel?Typeface.DEFAULT_BOLD:Typeface.DEFAULT);
      b.setTextColor(sel?Color.WHITE:ink); b.setBackground(sel?round(accent,999):cardBg(card,999));
      b.setPadding(dp(16),dp(10),dp(16),dp(10)); b.setStateListAnimator(null);
      b.setOnClickListener(v->{current=bot;store.put("lastBot",""+bot.id);refreshBots();showBot();});
      b.setOnLongClickListener(v->{editBot(bot);return true;});
      LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,-2); lp.rightMargin=dp(8);
      botBar.addView(b,lp); }
    Button add=ghostBtn("＋ Custom bot"); add.setBackground(cardBg(card,999));
    add.setOnClickListener(v->editBot(null)); botBar.addView(add); }
  void showBot(){ if(current==null||chatBox==null)return; title.setText(current.name);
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
    if(!me){ ImageView av=botIconView(current,34);
      LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(dp(34),dp(34));
      ap.rightMargin=dp(6); ap.topMargin=dp(8); row.addView(av,ap); }
    TextView t=tv(text.isEmpty()?"…":text,15,me?Color.WHITE:ink,false);
    t.setLineSpacing(0,1.25f);
    t.setBackground(me?round(accent,20):cardBg(card,20));
    t.setPadding(dp(15),dp(11),dp(15),dp(11)); t.setTextIsSelectable(true);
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
    Store.Bot bot=isNew?new Store.Bot(0,"Custom bot","✨","","demo","","",""):existing;
    LinearLayout box=new LinearLayout(this);
    EditText name=field(box,"Nama",bot.name,false);
    EditText emoji=field(box,"Emoji fallback (ikon bot otomatis dari nama)",bot.emoji,false);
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
  // Status renders instantly from local cache; one background PRoot call
  // refreshes every CLI at once (was up to 21 processes -> felt stuck).
  String[] cliCache(LocalTerm.Cli c){
    String v=store.get("cli_cache_"+c.id,"");
    if(v.isEmpty())return null; String[] f=v.split("\\|",3);
    return f.length>=2?f:null; }
  void cliCachePut(String id,String[] st){
    store.put("cli_cache_"+id,st[0]+"|"+st[1]+"|"+(st.length>2?st[2]:"")); }
  LinearLayout screenRoot(String heading,String sub,Runnable back){
    LinearLayout root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
    root.setBackgroundColor(bg);
    LinearLayout top=new LinearLayout(this); top.setPadding(dp(14),dp(16),dp(16),dp(2));
    top.setGravity(Gravity.CENTER_VERTICAL);
    Button b=ghostBtn("←"); b.setOnClickListener(v->back.run()); top.addView(b);
    LinearLayout titles=new LinearLayout(this); titles.setOrientation(LinearLayout.VERTICAL);
    titles.setPadding(dp(12),0,0,0);
    titles.addView(tv(heading,21,ink,true));
    if(sub!=null)titles.addView(tv(sub,12,muted,false));
    top.addView(titles,new LinearLayout.LayoutParams(0,-2,1)); root.addView(top);
    return root; }
  void akunAi(){ screen="akun"; LocalTerm term=new LocalTerm(this);
    LinearLayout root=screenRoot("Akun AI","Login pakai akunmu sendiri · semua lokal di HP ini",
      ()->{screen="chat";buildUi();refreshBots();showBot();});
    ScrollView sc=new ScrollView(this);
    LinearLayout box=new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL);
    box.setPadding(dp(16),dp(10),dp(16),dp(24)); sc.addView(box);
    root.addView(sc,new LinearLayout.LayoutParams(-1,0,1)); setContentView(root);
    box.addView(tv("Pilih provider, lalu login seperti biasa — via Google, email, atau akun lain — di situs resmi provider. CLI resmi provider jalan di HP ini di belakang layar. Yang bertanda terbundel langsung login tanpa unduh.",13,muted,false));
    // Terminal setup card
    LinearLayout setupCard=cardBox();
    LinearLayout.LayoutParams scp=new LinearLayout.LayoutParams(-1,-2); scp.topMargin=dp(14);
    setupCard.setLayoutParams(scp);
    LinearLayout srow=new LinearLayout(this); srow.setGravity(Gravity.CENTER_VERTICAL);
    srow.addView(avatar("⌨",accent,18));
    LinearLayout stx=new LinearLayout(this); stx.setOrientation(LinearLayout.VERTICAL);
    stx.setPadding(dp(12),0,0,0);
    stx.addView(tv("Terminal lokal",16,ink,true));
    stx.addView(tv(term.bundledUpToDate()?"Siap — Alpine + Node + Codex/Gemini/Copilot terbundel di APK."
      :term.ready()?"Siap — Linux + Node di HP ini."
      :term.hasBundledRootfs()?"Sudah terbundel di APK — aktifkan tanpa unduh. Butuh ruang kosong ±1,3 GB."
      :term.rootfsReady()?"Setengah siap — lanjutkan setup."
      :"Sekali setup: unduh ~4 MB + Node puluhan MB. Ruang kosong ±700 MB.",12,muted,false));
    srow.addView(stx,new LinearLayout.LayoutParams(0,-2,1));
    srow.addView(term.ready()&&(!term.hasBundledRootfs()||term.bundledUpToDate())
      ?pill("● Siap",green,0xFFE7F6EC)
      :term.hasBundledRootfs()?pill("Terbundel",accent,soft)
      :pill("Belum siap",amber,0xFFFEF3E2));
    setupCard.addView(srow);
    if(!term.ready()||(term.hasBundledRootfs()&&!term.bundledUpToDate())){
      Button setup=primaryBtn(term.hasBundledRootfs()
        ?"Aktifkan terminal lokal (tanpa unduh)":"Siapkan terminal lokal");
      LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-1,-2); bp.topMargin=dp(12);
      setup.setLayoutParams(bp);
      setup.setOnClickListener(v->{ store.put("bundled_failed","");
        progressScreen("Menyiapkan terminal lokal",term,
        (log,prog)->term.setup(log,prog),()->akunAi()); });
      setupCard.addView(setup); }
    box.addView(setupCard);
    // Provider cards, instant from cache
    java.util.Map<String,TextView> pills=new HashMap<>();
    java.util.Map<String,Button> buttons=new HashMap<>();
    for(LocalTerm.Cli cli:LocalTerm.CLIS){
      LinearLayout card=cardBox();
      LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2); cp.topMargin=dp(12);
      card.setLayoutParams(cp);
      LinearLayout row=new LinearLayout(this); row.setGravity(Gravity.CENTER_VERTICAL);
      row.addView(avatar(cli.label.substring(0,1),cli.color,18));
      LinearLayout tx=new LinearLayout(this); tx.setOrientation(LinearLayout.VERTICAL);
      tx.setPadding(dp(12),0,0,0);
      tx.addView(tv(cli.label,16,ink,true));
      tx.addView(tv(cli.note,12,muted,false));
      row.addView(tx,new LinearLayout.LayoutParams(0,-2,1));
      String[] cache=cliCache(cli);
      TextView st=statusPill(term,cli,cache); pills.put(cli.id,st); row.addView(st);
      card.addView(row);
      Button b=connectButton(term,cli,cache); buttons.put(cli.id,b);
      LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-1,-2); bp.topMargin=dp(12);
      b.setLayoutParams(bp); card.addView(b); box.addView(card);
    }
    // One background refresh for all CLIs
    if(term.ready()) new Thread(()->{ java.util.Map<String,String[]> all=term.statusAll();
      runOnUiThread(()->{ if(!"akun".equals(screen))return;
        for(LocalTerm.Cli cli:LocalTerm.CLIS){ String[] st=all.get(cli.id);
          if(st==null)continue; cliCachePut(cli.id,st);
          TextView old=pills.get(cli.id);
          if(old!=null){ TextView np=statusPill(term,cli,st);
            old.setText(np.getText()); old.setTextColor(np.getCurrentTextColor());
            old.setBackground(np.getBackground()); }
          Button b=buttons.get(cli.id);
          if(b!=null)b.setText(connectLabel(cli,st)); } });
    }).start();
    LinearLayout more=cardBox();
    LinearLayout.LayoutParams mp=new LinearLayout.LayoutParams(-1,-2); mp.topMargin=dp(18);
    more.setLayoutParams(mp);
    more.addView(tv("Lainnya",15,ink,true));
    more.addView(tv("Login OAuth eksperimental risikonya lebih tinggi. Terminal mentah hanya untuk lanjutan.",12,muted,false));
    Button clerk=ghostBtn("Login AllBot via Google/email (Clerk, opsional)");
    LinearLayout.LayoutParams clp=new LinearLayout.LayoutParams(-1,-2); clp.topMargin=dp(10);
    clerk.setLayoutParams(clp); clerk.setOnClickListener(v->clerkLogin()); more.addView(clerk);
    Button old=ghostBtn("Login OAuth eksperimental…");
    LinearLayout.LayoutParams op=new LinearLayout.LayoutParams(-1,-2); op.topMargin=dp(10);
    old.setLayoutParams(op); old.setOnClickListener(v->akunOAuth()); more.addView(old);
    Button adv=ghostBtn("Terminal lokal (lanjutan)");
    LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(-1,-2); ap.topMargin=dp(8);
    adv.setLayoutParams(ap);
    adv.setOnClickListener(v->startActivity(new Intent(this,TerminalActivity.class)));
    more.addView(adv); box.addView(more); }
  TextView statusPill(LocalTerm term,LocalTerm.Cli cli,String[] st){
    if(!term.ready())return cli.bundled&&term.hasBundledRootfs()
      ?pill("Terbundel · langsung login",accent,soft)
      :pill("Butuh setup",amber,0xFFFEF3E2);
    if(st==null)return pill("Mengecek…",muted,soft);
    if("1".equals(st[1]))return pill("● Terhubung",green,0xFFE7F6EC);
    if("1".equals(st[0]))return pill("Terpasang",accent,soft);
    if(cli.bundled&&term.cliBinaryExists(cli))return pill("Terbundel",accent,soft);
    return pill("Belum terpasang",muted,soft); }
  String connectLabel(LocalTerm.Cli cli,String[] st){
    if(st!=null&&"1".equals(st[1]))return "Login ulang "+cli.label;
    if(st!=null&&"1".equals(st[0]))return "Login "+cli.label;
    if(cli.bundled)return "Login "+cli.label+"  ·  terbundel, tanpa unduh";
    return "Hubungkan "+cli.label+"  ·  unduh resmi ±"+cli.sizeMb+" MB"; }
  Button connectButton(LocalTerm term,LocalTerm.Cli cli,String[] cache){
    boolean logged=cache!=null&&"1".equals(cache[1]);
    Button b=logged?ghostBtn(connectLabel(cli,cache)):primaryBtn(connectLabel(cli,cache));
    boolean canStart=term.ready()||term.hasBundledRootfs();
    b.setEnabled(canStart); if(!canStart)b.setAlpha(0.45f);
    b.setOnClickListener(v->connectCli(term,cli)); return b; }
  interface ProgressTask { void run(LocalTerm.Sink log,LocalTerm.Progress prog) throws Exception; }
  // Full-screen progress: stage + percent + elapsed + cancel. Heavy work
  // runs in background; UI never blocks or looks stuck.
  void progressScreen(String title,LocalTerm term,ProgressTask task,Runnable done){
    progressScreen(title,term,task,done,()->akunAi()); }
  void progressScreen(String title,LocalTerm term,ProgressTask task,Runnable done,Runnable back){
    screen="progress";
    LinearLayout root=screenRoot(title,null,back);
    LinearLayout box=new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL);
    box.setPadding(dp(20),dp(18),dp(20),dp(20));
    TextView stage=tv("Memulai…",17,ink,true); box.addView(stage);
    ProgressBar bar=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
    bar.setMax(100); bar.setProgress(2);
    LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-1,dp(10));
    bp.topMargin=dp(16); bar.setLayoutParams(bp); box.addView(bar);
    LinearLayout meta=new LinearLayout(this); meta.setPadding(0,dp(8),0,0);
    TextView pct=tv("2%",14,accent,true); meta.addView(pct,new LinearLayout.LayoutParams(0,-2,1));
    TextView elapsed=tv("0 dtk",13,muted,false); meta.addView(elapsed); box.addView(meta);
    TextView logView=tv("",11,muted,false); logView.setTypeface(Typeface.MONOSPACE);
    logView.setPadding(0,dp(16),0,0); logView.setMaxLines(8);
    logView.setEllipsize(android.text.TextUtils.TruncateAt.START); box.addView(logView);
    Button cancel=ghostBtn("Batalkan");
    LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2); cp.topMargin=dp(20);
    cancel.setLayoutParams(cp); box.addView(cancel);
    root.addView(box,new LinearLayout.LayoutParams(-1,0,1)); setContentView(root);
    long t0=System.currentTimeMillis(); boolean[] running={true};
    android.os.Handler h=new android.os.Handler(getMainLooper());
    Runnable tick=new Runnable(){ public void run(){ if(!running[0])return;
      long sec=(System.currentTimeMillis()-t0)/1000;
      elapsed.setText(sec<60?sec+" dtk":(sec/60)+" mnt "+(sec%60)+" dtk");
      h.postDelayed(this,1000); } };
    h.post(tick);
    cancel.setOnClickListener(v->{ running[0]=false; if(term!=null)term.cancelCurrent();
      toast("Dibatalkan"); back.run(); });
    StringBuilder acc=new StringBuilder();
    LocalTerm.Sink sink=t->{ acc.append(t); String all=acc.toString();
      String tail=all.length()>1200?all.substring(all.length()-1200):all;
      runOnUiThread(()->logView.setText(tail)); };
    LocalTerm.Progress prog=(st,p)->runOnUiThread(()->{ stage.setText(st);
      if(p>=0){ bar.setIndeterminate(false); bar.setProgress(p); pct.setText(p+"%"); }
      else { bar.setIndeterminate(true); pct.setText("…"); } });
    new Thread(()->{ try{ task.run(sink,prog); running[0]=false;
        runOnUiThread(()->{ toast("✅ Selesai"); if(done!=null)done.run(); });
      }catch(Exception e){ running[0]=false;
        runOnUiThread(()->{ stage.setText("⚠️ "+e.getMessage());
          bar.setIndeterminate(false); cancel.setText("Kembali"); }); } }).start(); }
  void connectCli(LocalTerm term,LocalTerm.Cli cli){
    String[] cache=cliCache(cli);
    boolean installed=(cache!=null&&"1".equals(cache[0]))||term.cliBinaryExists(cli);
    // Bundled CLI (license allows it) or already installed: straight to
    // the official Google/email/device-code login, no download dialog.
    if(installed||cli.bundled){ loginCli(term,cli); return; }
    new AlertDialog.Builder(this).setTitle("Hubungkan "+cli.label)
      .setMessage("Lisensi "+cli.label+" tidak mengizinkan CLI-nya dibundel ke dalam APK, jadi AllBot mengunduhnya sekali dari sumber resmi provider (±"+cli.sizeMb+" MB). Sesudah terpasang, login resmi "+cli.label+" langsung dibuka — via Google, email, atau akun lain.\n\nSemua lokal di HP ini.")
      .setPositiveButton("Unduh resmi & login", (d,w)->loginCli(term,cli))
      .setNegativeButton("Batal",null).show(); }
  void loginCli(LocalTerm term,LocalTerm.Cli cli){
    String[] cache=cliCache(cli);
    boolean installed=(cache!=null&&"1".equals(cache[0]))||term.cliBinaryExists(cli);
    progressScreen(installed||cli.bundled?"Login "+cli.label:"Hubungkan "+cli.label,term,(log,prog)->{
      if(!term.ready()||(term.hasBundledRootfs()&&!term.bundledUpToDate())){
        store.put("bundled_failed",""); term.setup(log,prog); }
      if(!term.cliBinaryExists(cli)){ term.installCli(cli,log,prog);
        cliCachePut(cli.id,new String[]{"1","0",""}); }
      prog.on("Membuka login resmi "+cli.label,-1);
      log.onChunk("\nMembuka login resmi "+cli.label+"…\n");
      boolean[] opened={false}; StringBuilder acc=new StringBuilder();
      LocalTerm.Sink sink=t->{ log.onChunk(t); acc.append(t); String all=acc.toString();
        java.util.regex.Matcher m=java.util.regex.Pattern
          .compile("https://[^\\s\"'<>]+").matcher(all);
        String url=null; while(m.find()) url=m.group();
        if(url!=null&&!opened[0]&&(url.contains("auth")||url.contains("login")
            ||url.contains("oauth")||url.contains("device")||url.contains("claude")
            ||url.contains("google")||url.contains("github")||url.contains("openai")
            ||url.contains("chatgpt")||url.contains("x.ai")||url.contains("meta"))){
          opened[0]=true; String open=url;
          runOnUiThread(()->{ prog.on("Selesaikan login di browser resmi, lalu kembali",-1);
            try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(open))); }
            catch(Exception e){ toast("Tidak ada browser"); } }); } };
      int rc=term.runShell(cli.login,null,sink,10*60_000);
      prog.on("Memeriksa status login",90);
      String[] st=term.statusAll().get(cli.id);
      if(st!=null)cliCachePut(cli.id,st);
      boolean logged=st!=null&&"1".equals(st[1]);
      if(logged) assignBotAfterLogin(cli.id);
      prog.on(logged?"✅ "+cli.label+" terhubung":"Login dijalankan (kode "+rc+")",100);
      if(!logged)throw new Exception("Login belum terdeteksi. Bila browser masih terbuka, selesaikan di sana, lalu cek lagi di Akun AI.");
    },()->{ refreshBots(); akunAi(); }); }
  // After a successful official login, point the default bots at that CLI
  // (Chief prefers Claude/Codex, Research prefers Antigravity/Gemini) so
  // chat works immediately. A bot the user already configured to a more
  // preferred CLI is left alone.
  void assignBotAfterLogin(String cliId){
    String[][] prefs={{"Chief","claude","codex","copilot","muse","grok","gemini","antigravity"},
                      {"Research","antigravity","gemini","codex","copilot","claude","muse","grok"}};
    for(String[] pref:prefs){
      int rank=Arrays.asList(pref).indexOf(cliId); if(rank<1)continue;
      for(Store.Bot bot:store.bots()){
        if(!pref[0].equals(bot.name))continue;
        String mode=bot.mode==null?"demo":bot.mode;
        int curRank=mode.startsWith("cli-")?Arrays.asList(pref).indexOf(mode.substring(4)):-1;
        if("demo".equals(mode)||(curRank>0&&rank<curRank)){
          bot.mode="cli-"+cliId; store.saveBot(bot);
          if(current!=null&&current.id==bot.id)current=bot; } } } }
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
