package id.lembarkreatif.allbot;
import android.content.Context;
import android.os.Build;
import android.os.StatFs;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.GZIPInputStream;
/**
 * Local terminal bridge: PRoot (bundled native lib, arm64) + Alpine rootfs
 * downloaded on first setup from dl-cdn.alpinelinux.org with SHA-256 check.
 * Official provider CLIs are installed by the user inside this rootfs and
 * logged in through their own official flows, on this phone only.
 * AllBot chat is a friendly UI on top of those local CLIs.
 */
public class LocalTerm {
  public interface Sink { void onChunk(String t); }
  public interface Progress { void on(String stage,int pct); }
  volatile Process currentProc;
  public void cancelCurrent(){ Process p=currentProc; if(p!=null) p.destroyForcibly(); }
  public static class Cli {
    public final String id,label,emoji,bin,install,login,note;
    public final int color,sizeMb;
    Cli(String i,String l,String e,String b,String ins,String log,String n,int col,int mb){
      id=i;label=l;emoji=e;bin=b;install=ins;login=log;note=n;color=col;sizeMb=mb; }
    public String[] headless(String prompt,String model){
      switch(id){
        case "claude": return model.isEmpty()
          ? new String[]{"claude","-p",prompt}
          : new String[]{"claude","-p","--model",model,prompt};
        case "codex": return model.isEmpty()
          ? new String[]{"codex","exec","--skip-git-repo-check",prompt}
          : new String[]{"codex","exec","--skip-git-repo-check","-m",model,prompt};
        case "antigravity": return new String[]{"agy","-p",prompt};
        case "gemini": return new String[]{"gemini","-p",prompt};
        case "copilot": return new String[]{"copilot","-p",prompt,"-s","--allow-all-tools"};
        case "grok": return new String[]{"grok","-p",prompt};
        case "muse": return new String[]{"muse","exec",prompt};
        default: return new String[]{bin,"-p",prompt};
      }
    }
  }
  public static final Cli[] CLIS={
    new Cli("claude","Claude Code","🟠","claude",
      "npm install -g --no-audit --no-fund --loglevel=error @anthropic-ai/claude-code","claude",
      "Login langganan Claude Pro/Max/Ultra di browser resmi Anthropic.",0xFFD97757,400),
    new Cli("codex","Codex (ChatGPT)","🟢","codex",
      "npm install -g --no-audit --no-fund --loglevel=error @openai/codex","codex login --device-auth",
      "Login ChatGPT resmi OpenAI pakai kode perangkat.",0xFF10A37F,150),
    new Cli("antigravity","Gemini / Antigravity","🔵","agy",
      "curl -fsSL https://antigravity.google/cli/install.sh -o /tmp/agy-install.sh && bash /tmp/agy-install.sh","agy",
      "Login Google resmi untuk Gemini.",0xFF4285F4,110),
    new Cli("gemini","Gemini CLI","💎","gemini",
      "npm install -g --no-audit --no-fund --loglevel=error @google/gemini-cli","gemini",
      "Untuk akun Code Assist / API berbayar. Langganan konsumen pindah ke Antigravity.",0xFF8E75B2,105),
    new Cli("copilot","GitHub Copilot","🐙","copilot",
      "npm install -g --no-audit --no-fund --loglevel=error @github/copilot","copilot login --device-code",
      "Login GitHub resmi pakai kode perangkat.",0xFF24292F,170),
    new Cli("grok","Grok Build","⚫","grok",
      "curl -fsSL https://x.ai/cli/unified/install.sh -o /tmp/grok-install.sh && bash /tmp/grok-install.sh","grok login --device-auth",
      "⚠️ Grok resmi butuh glibc; kemungkinan gagal di Alpine.",0xFF000000,120),
    new Cli("muse","Muse","🟣","muse",
      "curl -fsSL https://dev.meta.ai/install.sh -o /tmp/muse-install.sh && bash /tmp/muse-install.sh","muse",
      "⚠️ Eksperimental; sandbox Muse bisa gagal di Alpine.",0xFF0082FB,120),
  };
  public static Cli byId(String id){ for(Cli c:CLIS) if(c.id.equals(id))return c; return null; }

  static final String ALPINE_VER="3.24.4";
  static final String ALPINE_URL="https://dl-cdn.alpinelinux.org/alpine/v3.24/releases/aarch64/alpine-minirootfs-"
    +ALPINE_VER+"-aarch64.tar.gz";
  // SHA-256 published next to the archive on dl-cdn.alpinelinux.org (checked 2026-12-20).
  static final String ALPINE_SHA256="4b14c18f7e90a063b61462ea1462a5732c154bf6adad594974fe6487cd98a8de";

  final Context ctx;
  public LocalTerm(Context c){ ctx=c.getApplicationContext(); }
  public File base(){ return new File(ctx.getFilesDir(),"linux"); }
  public File rootfs(){ return new File(base(),"rootfs"); }
  public File home(){ return new File(rootfs(),"root"); }
  public boolean supported(){ for(String a:Build.SUPPORTED_ABIS) if("arm64-v8a".equals(a))return true; return false; }
  public boolean ready(){ return new File(rootfs(),"bin/sh").exists() && new File(rootfs(),"usr/bin/node").exists(); }
  public boolean rootfsReady(){ return new File(rootfs(),"bin/sh").exists(); }
  public long freeBytes(){ try{ StatFs s=new StatFs(ctx.getFilesDir().getAbsolutePath());
    return s.getAvailableBytes(); }catch(Exception e){ return -1; } }
  String nativeDir(){ return ctx.getApplicationInfo().nativeLibraryDir; }
  public boolean prootBundled(){ return new File(nativeDir(),"libproot.so").exists(); }

  /** Setup wizard step 1: download + verify + extract Alpine, then apk add Node etc. */
  public void setup(Sink log) throws Exception { setup(log,null); }
  public void setup(Sink log,Progress prog) throws Exception {
    if(!supported()) throw new Exception("Terminal lokal AllBot saat ini hanya untuk HP arm64 (arm64-v8a). HP ini: "
      +Arrays.toString(Build.SUPPORTED_ABIS));
    if(!prootBundled()) throw new Exception("Binary PRoot tidak ada di APK ini (nativeLibraryDir kosong).");
    long free=freeBytes();
    if(free>0&&free<700L*1024*1024) throw new Exception("Ruang kosong kurang dari ~700 MB. Kosongkan ruang dulu, lalu coba lagi.");
    if(ready()){ if(prog!=null)prog.on("Terminal lokal sudah siap",100); log.onChunk("Terminal lokal sudah siap, tidak ada yang diunduh.\n"); return; }
    if(!rootfsReady()){
      if(prog!=null)prog.on("Mengunduh Alpine Linux (~3,8 MB)",5);
      log.onChunk("Mengunduh Alpine Linux "+ALPINE_VER+" arm64 (~3,8 MB) dari dl-cdn.alpinelinux.org…\n");
      File dl=new File(base(),"downloads"); dl.mkdirs();
      File tar=new File(dl,"alpine-minirootfs.tar.gz");
      download(ALPINE_URL,tar,log,prog);
      String sha=sha256(tar);
      if(!ALPINE_SHA256.equals(sha)){ tar.delete();
        throw new Exception("Checksum Alpine tidak cocok, unduhan dibuang. Coba lagi dengan koneksi stabil."); }
      if(prog!=null)prog.on("Mengekstrak Linux lokal",35);
      log.onChunk("Checksum SHA-256 cocok. Mengekstrak rootfs ke penyimpanan aplikasi…\n");
      rootfs().mkdirs(); extractTarGz(tar,rootfs()); tar.delete();
      writeFile(new File(rootfs(),"etc/resolv.conf"),"nameserver 1.1.1.1\nnameserver 8.8.8.8\n");
      home().mkdirs();
    } else log.onChunk("Rootfs Alpine sudah ada.\n");
    if(prog!=null)prog.on("Memasang Node.js & alat (puluhan MB, sekali saja)",50);
    log.onChunk("Memasang Node.js, npm, git, bash, curl di Alpine (unduhan puluhan MB, sekali saja)…\n");
    int rc=runShell("apk update && apk add --no-cache nodejs npm git bash curl ca-certificates openssh-client ripgrep bubblewrap libssl3 libcrypto3 libgcc",
      null,log,15*60_000);
    if(rc!=0) throw new Exception("apk add gagal (kode "+rc+"). Lihat log di atas, periksa koneksi, lalu ulangi setup.");
    if(prog!=null)prog.on("Terminal lokal siap",100);
    log.onChunk("\n✅ Terminal lokal siap. Node: ");
    runShell("node --version && npm --version && uname -m",null,log,60_000);
  }
  void download(String url,File out,Sink log,Progress prog) throws Exception {
    HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
    c.setConnectTimeout(20000); c.setReadTimeout(120000);
    c.setRequestProperty("User-Agent","AllBot-Android");
    if(c.getResponseCode()>=400) throw new Exception("Unduhan gagal HTTP "+c.getResponseCode());
    long total=c.getContentLengthLong(), done=0; int lastPct=-1;
    try(InputStream in=c.getInputStream(); OutputStream o=new FileOutputStream(out)){
      byte[] buf=new byte[65536]; int n;
      while((n=in.read(buf))>0){ o.write(buf,0,n); done+=n;
        if(total>0){ int pct=(int)(done*100/total);
          if(pct>lastPct){ lastPct=pct; if(prog!=null)prog.on("Mengunduh Alpine Linux",5+pct*25/100);
            if(pct%25==0)log.onChunk("  "+pct+"% ("+(done/1024)+" KB)\n"); } } }
    }
  }
  static String sha256(File f) throws Exception {
    MessageDigest md=MessageDigest.getInstance("SHA-256");
    try(InputStream in=new FileInputStream(f)){ byte[] b=new byte[65536]; int n;
      while((n=in.read(b))>0) md.update(b,0,n); }
    StringBuilder s=new StringBuilder();
    for(byte x:md.digest()) s.append(String.format("%02x",x));
    return s.toString();
  }
  static void writeFile(File f,String text) throws Exception {
    f.getParentFile().mkdirs();
    try(OutputStream o=new FileOutputStream(f)){ o.write(text.getBytes(StandardCharsets.UTF_8)); }
  }
  /** Minimal ustar extractor: files, dirs, symlinks, hardlinks-as-copies. */
  static void extractTarGz(File tar,File dest) throws Exception {
    String destPath=dest.getCanonicalPath();
    try(InputStream in=new GZIPInputStream(new BufferedInputStream(new FileInputStream(tar)))){
      byte[] h=new byte[512];
      while(true){
        int read=readFully(in,h); if(read<512) break;
        if(h[0]==0) break;
        String name=tarStr(h,0,100);
        String prefix=tarStr(h,345,155);
        if(!prefix.isEmpty()) name=prefix+"/"+name;
        long size=tarNum(h,124,12); int mode=(int)tarNum(h,100,8);
        char type=(char)h[156]; String link=tarStr(h,157,100);
        File out=new File(dest,name);
        if(!out.getCanonicalPath().startsWith(destPath)) throw new Exception("Arsip tidak aman: "+name);
        if(type=='5'){ out.mkdirs(); }
        else if(type=='2'){ out.getParentFile().mkdirs(); out.delete();
          try{ java.nio.file.Files.createSymbolicLink(out.toPath(),
            java.nio.file.Paths.get(link)); }catch(Exception ignored){} }
        else if(type=='1'){ out.getParentFile().mkdirs();
          File src=new File(dest,link);
          if(src.exists()){ try(InputStream i2=new FileInputStream(src);
            OutputStream o2=new FileOutputStream(out)){ i2.transferTo(o2); } } }
        else if(type=='0'||type=='\0'){ out.getParentFile().mkdirs();
          try(OutputStream o=new FileOutputStream(out)){
            long left=size; byte[] buf=new byte[65536];
            while(left>0){ int n=in.read(buf,0,(int)Math.min(buf.length,left));
              if(n<0)break; o.write(buf,0,n); left-=n; } }
          if((mode&0111)!=0) out.setExecutable(true,false);
          size=0; // already consumed
        }
        long skip=((size+511)/512)*512-size;
        if(type!='0'&&type!='\0') skip=((size+511)/512)*512;
        long skipped=0; while(skipped<skip){ long s=in.skip(skip-skipped);
          if(s<=0){ if(in.read()<0)break; s=1; } skipped+=s; }
      }
    }
  }
  static int readFully(InputStream in,byte[] b) throws Exception {
    int off=0; while(off<b.length){ int n=in.read(b,off,b.length-off);
      if(n<0)break; off+=n; } return off;
  }
  static String tarStr(byte[] h,int off,int len){
    int end=off; while(end<off+len&&h[end]!=0)end++;
    return new String(h,off,end-off,StandardCharsets.UTF_8).trim();
  }
  static long tarNum(byte[] h,int off,int len){
    String s=tarStr(h,off,len).trim(); if(s.isEmpty())return 0;
    try{ return Long.parseLong(s,8); }catch(Exception e){ return 0; }
  }

  /** Build the PRoot command that enters the Alpine rootfs. */
  public List<String> prootCmd(File workDir,String[] guest){
    List<String> cmd=new ArrayList<>();
    cmd.add(new File(nativeDir(),"libproot.so").getAbsolutePath());
    cmd.add("--link2symlink"); cmd.add("-0");
    cmd.add("-r"); cmd.add(rootfs().getAbsolutePath());
    cmd.add("-b"); cmd.add("/dev"); cmd.add("-b"); cmd.add("/proc");
    cmd.add("-b"); cmd.add("/sys");
    File tmp=new File(base(),"tmp"); tmp.mkdirs();
    cmd.add("-b"); cmd.add(tmp.getAbsolutePath()+":/tmp");
    if(workDir!=null){ workDir.mkdirs();
      cmd.add("-b"); cmd.add(workDir.getAbsolutePath()+":/workspace"); }
    cmd.add("-w"); cmd.add(workDir!=null?"/workspace":"/root");
    cmd.add("/usr/bin/env"); cmd.add("-i");
    cmd.add("HOME=/root"); cmd.add("TERM=xterm-256color"); cmd.add("LANG=C.UTF-8");
    cmd.add("PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/root/.local/bin");
    cmd.add("TMPDIR=/tmp");
    Collections.addAll(cmd,guest);
    return cmd;
  }
  ProcessBuilder builder(File workDir,String[] guest){
    ProcessBuilder pb=new ProcessBuilder(prootCmd(workDir,guest));
    pb.redirectErrorStream(true);
    Map<String,String> env=pb.environment();
    env.put("LD_LIBRARY_PATH",nativeDir());
    env.put("PROOT_LOADER",new File(nativeDir(),"libproot_loader.so").getAbsolutePath());
    env.put("PROOT_TMP_DIR",new File(base(),"tmp").getAbsolutePath());
    new File(base(),"tmp").mkdirs();
    return pb;
  }
  /** Run a guest shell command, streaming output. Returns exit code. */
  public int runShell(String shell,File workDir,Sink sink,long timeoutMs) throws Exception {
    return run(workDir,new String[]{"/bin/sh","-lc",shell},null,sink,timeoutMs);
  }
  public int run(File workDir,String[] guest,String stdin,Sink sink,long timeoutMs) throws Exception {
    if(!rootfsReady()) throw new Exception("Terminal lokal belum disiapkan. Buka Akun AI → Siapkan terminal lokal dulu.");
    Process p=builder(workDir,guest).start(); currentProc=p;
    Thread feeder=new Thread(()->{ try(OutputStream o=p.getOutputStream()){
      if(stdin!=null) o.write(stdin.getBytes(StandardCharsets.UTF_8)); }catch(Exception ignored){} });
    feeder.setDaemon(true); feeder.start();
    StringBuilder err=new StringBuilder();
    Thread reader=new Thread(()->{ try(InputStream in=p.getInputStream()){
      byte[] buf=new byte[8192]; int n;
      while((n=in.read(buf))>0){ String t=new String(buf,0,n,StandardCharsets.UTF_8);
        err.append(t); if(sink!=null)sink.onChunk(t); }
    }catch(Exception ignored){} });
    reader.setDaemon(true); reader.start();
    boolean done=p.waitFor(timeoutMs,java.util.concurrent.TimeUnit.MILLISECONDS);
    if(currentProc==p)currentProc=null;
    if(!done){ p.destroyForcibly(); throw new Exception("Perintah lokal melewati batas waktu dan dihentikan."); }
    reader.join(3000);
    return p.exitValue();
  }
  /** Start an interactive guest shell for the terminal screen. Caller owns I/O. */
  public Process startShell(File workDir) throws Exception {
    if(!rootfsReady()) throw new Exception("Terminal lokal belum disiapkan.");
    return builder(workDir,new String[]{"/bin/sh","-l"}).start();
  }
  public boolean cliInstalled(Cli c){
    if(!ready())return false;
    try{ StringBuilder sb=new StringBuilder();
      int rc=runShell("command -v "+c.bin+" >/dev/null 2>&1 && "+c.bin+" --version 2>/dev/null | head -1",
        null,t->sb.append(t),30_000);
      return rc==0; }catch(Exception e){ return false; }
  }
  public String cliVersion(Cli c){
    if(!ready())return "";
    try{ StringBuilder sb=new StringBuilder();
      runShell(c.bin+" --version 2>/dev/null | head -1",null,t->sb.append(t),30_000);
      return sb.toString().trim(); }catch(Exception e){ return ""; }
  }
  /** Heuristic login status read from the CLI's own local config dirs. */
  public boolean cliLoggedIn(Cli c){
    if(!ready())return false;
    String check;
    switch(c.id){
      case "claude": check="test -f ~/.claude/.credentials.json || test -f ~/.claude.json"; break;
      case "codex": check="test -f ~/.codex/auth.json"; break;
      case "antigravity": check="ls ~/.gemini ~/.config/antigravity ~/.antigravity >/dev/null 2>&1"; break;
      case "gemini": check="test -f ~/.gemini/oauth_creds.json"; break;
      case "copilot": check="ls ~/.config/github-copilot ~/.copilot >/dev/null 2>&1"; break;
      case "grok": check="test -f ~/.grok/auth.json || ls ~/.config/grok >/dev/null 2>&1"; break;
      default: check="false";
    }
    try{ return runShell(check,null,null,20_000)==0; }catch(Exception e){ return false; }
  }
  /** One PRoot call for every CLI status (was up to 21 processes). */
  public Map<String,String[]> statusAll(){
    Map<String,String[]> out=new HashMap<>();
    if(!ready())return out;
    StringBuilder sh=new StringBuilder();
    for(Cli c:CLIS){
      String login;
      switch(c.id){
        case "claude": login="[ -f ~/.claude/.credentials.json ] || [ -f ~/.claude.json ]"; break;
        case "codex": login="[ -f ~/.codex/auth.json ]"; break;
        case "antigravity": login="ls ~/.gemini ~/.config/antigravity ~/.antigravity >/dev/null 2>&1"; break;
        case "gemini": login="[ -f ~/.gemini/oauth_creds.json ]"; break;
        case "copilot": login="ls ~/.config/github-copilot ~/.copilot >/dev/null 2>&1"; break;
        case "grok": login="[ -f ~/.grok/auth.json ] || ls ~/.config/grok >/dev/null 2>&1"; break;
        default: login="false";
      }
      sh.append("if command -v ").append(c.bin).append(" >/dev/null 2>&1; then v=$(")
        .append(c.bin).append(" --version 2>/dev/null | head -1); if ").append(login)
        .append("; then l=1; else l=0; fi; echo \"").append(c.id)
        .append("|1|$l|$v\"; else echo \"").append(c.id).append("|0|0|\"; fi;\n");
    }
    try{ StringBuilder sb=new StringBuilder();
      runShell(sh.toString(),null,t->sb.append(t),60_000);
      for(String line:sb.toString().split("\n")){
        String[] f=line.trim().split("\\|",4);
        if(f.length>=3&&byId(f[0])!=null)
          out.put(f[0],new String[]{f[1],f[2],f.length>3?f[3]:""});
      }
    }catch(Exception ignored){}
    return out;
  }
  public void installCli(Cli cli,Sink log,Progress prog) throws Exception {
    if(prog!=null)prog.on("Mengunduh & memasang "+cli.label+" (~"+cli.sizeMb+" MB)",10);
    int rc=runShell(cli.install,null,log,20*60_000);
    if(rc!=0)throw new Exception("Pemasangan "+cli.label+" gagal (kode "+rc+"). Periksa koneksi lalu coba lagi.");
    if(prog!=null)prog.on(cli.label+" terpasang",70);
  }
  public File botWorkspace(long botId){
    File f=new File(ctx.getFilesDir(),"bots/"+botId+"/workspace"); f.mkdirs(); return f;
  }
  /** Chat bridge: run the official CLI headless in the local terminal. */
  public String chatCli(Store.Bot bot,String cliId,List<Store.Msg> history,String message,Sink sink) throws Exception {
    Cli cli=byId(cliId);
    if(cli==null) throw new Exception("CLI tidak dikenal: "+cliId);
    if(!ready()) throw new Exception("Terminal lokal belum siap. Buka 🔑 Akun AI → Siapkan terminal lokal, lalu hubungkan "+cli.label+".");
    StringBuilder prompt=new StringBuilder();
    if(bot.role!=null&&!bot.role.isEmpty()) prompt.append(bot.role).append("\n\n");
    int from=Math.max(0,history.size()-10);
    for(int i=from;i<history.size();i++){ Store.Msg m=history.get(i);
      prompt.append("user".equals(m.from)?"Pengguna: ":"Asisten: ").append(m.text).append("\n"); }
    prompt.append("Pengguna: ").append(message)
      .append("\n\nJawab pesan terakhir pengguna. Folder kerja bot ini adalah /workspace di HP pengguna.");
    String model=bot.model==null?"":bot.model.trim();
    StringBuilder all=new StringBuilder();
    int rc=run(botWorkspace(bot.id),cli.headless(prompt.toString(),model),null,
      t->{ all.append(t); sink.onChunk(t); },10*60_000);
    String out=all.toString().trim();
    if(rc!=0) throw new Exception(cli.label+" lokal gagal (kode "+rc+"). "
      +(out.isEmpty()?"Buka Akun AI dan pastikan sudah terhubung/login.":out));
    if(out.isEmpty()) throw new Exception(cli.label+" lokal tidak memberi jawaban. Cek status login di Akun AI.");
    return out;
  }
}
