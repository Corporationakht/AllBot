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
 * BUNDLED in the APK as assets/rootfs.tar.gz (Alpine + Node.js + the CLIs
 * whose licenses allow redistribution: Codex and Gemini CLI under
 * Apache-2.0, GitHub Copilot unmodified under its bundled-redistribution
 * grant). First launch extracts that asset locally — no setup download —
 * and the user goes straight to the official provider login (Google /
 * email / device code) behind the friendly AllBot UI.
 * CLIs without a redistribution grant (Claude Code, Antigravity, Grok,
 * Muse) are never bundled; tapping connect downloads them from the
 * provider's official source into this rootfs, then opens official login.
 * If a dev build has no bundled asset, setup falls back to downloading
 * Alpine from dl-cdn.alpinelinux.org with SHA-256 check + apk add Node.
 * Everything runs and stays on this phone only.
 */
public class LocalTerm {
  public interface Sink { void onChunk(String t); }
  public interface Progress { void on(String stage,int pct); }
  volatile Process currentProc;
  public void cancelCurrent(){ Process p=currentProc; if(p!=null) p.destroyForcibly(); }
  public static class Cli {
    public final String id,label,emoji,bin,install,login,note,license;
    public final int color,sizeMb;
    /** True when the CLI ships inside the APK rootfs (license allows it):
     *  connect goes straight to official login, nothing is downloaded. */
    public final boolean bundled;
    Cli(String i,String l,String e,String b,String ins,String log,String n,int col,int mb,
        boolean bun,String lic){
      id=i;label=l;emoji=e;bin=b;install=ins;login=log;note=n;color=col;sizeMb=mb;
      bundled=bun;license=lic; }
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
      "Login langganan Claude Pro/Max/Ultra di browser resmi Anthropic. Lisensi Anthropic tidak mengizinkan bundel, jadi CLI resmi diunduh sekali saat hubungkan.",0xFFD97757,400,false,"Proprietary (Anthropic) — tidak dibundel"),
    new Cli("codex","Codex (ChatGPT)","🟢","codex",
      "npm install -g --no-audit --no-fund --loglevel=error @openai/codex","codex login --device-auth",
      "Sudah terbundel di APK. Login ChatGPT resmi OpenAI pakai kode perangkat — tanpa unduh.",0xFF10A37F,150,true,"Apache-2.0"),
    new Cli("antigravity","Gemini / Antigravity","🔵","agy",
      "curl -fsSL https://antigravity.google/cli/install.sh -o /tmp/agy-install.sh && bash /tmp/agy-install.sh","agy",
      "Login Google resmi untuk Gemini. Lisensi Google tidak mengizinkan bundel binary agy, jadi diunduh resmi sekali saat hubungkan.",0xFF4285F4,110,false,"Proprietary (Google) — tidak dibundel"),
    new Cli("gemini","Gemini CLI","💎","gemini",
      "npm install -g --no-audit --no-fund --loglevel=error @google/gemini-cli","gemini",
      "Sudah terbundel di APK. Untuk akun Code Assist / API berbayar; langganan konsumen pindah ke Antigravity.",0xFF8E75B2,105,true,"Apache-2.0"),
    new Cli("copilot","GitHub Copilot","🐙","copilot",
      "npm install -g --no-audit --no-fund --loglevel=error @github/copilot","copilot login --device-code",
      "Sudah terbundel utuh di APK (lisensinya mengizinkan bundel dalam aplikasi). Login GitHub resmi pakai kode perangkat — tanpa unduh.",0xFF24292F,170,true,"GitHub Copilot CLI License (bundel utuh diizinkan)"),
    new Cli("grok","Grok Build","⚫","grok",
      "curl -fsSL https://x.ai/cli/unified/install.sh -o /tmp/grok-install.sh && bash /tmp/grok-install.sh","grok login --device-auth",
      "⚠️ Grok resmi butuh glibc; kemungkinan gagal di Alpine. Tidak dibundel (lisensi xAI).",0xFF000000,120,false,"Proprietary (xAI) — tidak dibundel"),
    new Cli("muse","Muse","🟣","muse",
      "curl -fsSL https://dev.meta.ai/install.sh -o /tmp/muse-install.sh && bash /tmp/muse-install.sh","muse",
      "⚠️ Eksperimental; sandbox Muse bisa gagal di Alpine. Tidak dibundel (lisensi Meta).",0xFF0082FB,120,false,"Proprietary (Meta) — tidak dibundel"),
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

  /** Version of the rootfs asset bundled in this APK, or "" if none. */
  public String bundledVersion(){
    try(InputStream in=ctx.getAssets().open("rootfs-manifest.txt")){
      String text=new String(in.readAllBytes(),StandardCharsets.UTF_8);
      for(String line:text.split("\n"))
        if(line.startsWith("version=")) return line.substring(8).trim();
    }catch(Exception ignored){}
    return ""; }
  public boolean hasBundledRootfs(){ return !bundledVersion().isEmpty(); }
  File bundledMarker(){ return new File(base(),"bundled-version"); }
  public boolean bundledUpToDate(){
    if(!hasBundledRootfs()||!ready()) return false;
    try{ return bundledVersion().equals(new String(
      java.nio.file.Files.readAllBytes(bundledMarker().toPath()),
      StandardCharsets.UTF_8).trim());
    }catch(Exception e){ return false; } }
  /** True when this CLI's binary already exists in the local rootfs. */
  public boolean cliBinaryExists(Cli c){
    return new File(rootfs(),"usr/local/bin/"+c.bin).exists()
        || new File(rootfs(),"usr/bin/"+c.bin).exists(); }

  /** Make the local terminal ready. Bundled APK: extract the rootfs asset
   *  locally (no download). Dev build without asset: download fallback. */
  public void setup(Sink log) throws Exception { setup(log,null); }
  public void setup(Sink log,Progress prog) throws Exception {
    if(!supported()) throw new Exception("Terminal lokal AllBot saat ini hanya untuk HP arm64 (arm64-v8a). HP ini: "
      +Arrays.toString(Build.SUPPORTED_ABIS));
    if(!prootBundled()) throw new Exception("Binary PRoot tidak ada di APK ini (nativeLibraryDir kosong).");
    if(hasBundledRootfs()){ setupBundled(log,prog); return; }
    setupDownload(log,prog); }
  void setupBundled(Sink log,Progress prog) throws Exception {
    if(bundledUpToDate()){ if(prog!=null)prog.on("Terminal lokal sudah siap",100);
      log.onChunk("Terminal lokal sudah siap, tidak ada yang diunduh.\n"); return; }
    long free=freeBytes();
    if(!ready()&&free>0&&free<1300L*1024*1024)
      throw new Exception("Ruang kosong kurang dari ~1,3 GB untuk terminal lokal terbundel (Alpine + Node + Codex/Gemini/Copilot). Kosongkan ruang dulu, lalu coba lagi.");
    if(prog!=null)prog.on("Menyiapkan terminal lokal dari APK (tanpa unduh)",2);
    log.onChunk("Mengekstrak Alpine + Node.js + Codex/Gemini/Copilot dari dalam APK…\n");
    long total=-1;
    try{ total=ctx.getAssets().openFd("rootfs.tar.gz").getLength(); }catch(Exception ignored){}
    rootfs().mkdirs(); home().mkdirs();
    try(InputStream in=new BufferedInputStream(ctx.getAssets().open("rootfs.tar.gz"),1<<16)){
      extractTarGz(in,rootfs(),total,prog); }
    writeFile(new File(rootfs(),"etc/resolv.conf"),"nameserver 1.1.1.1\nnameserver 8.8.8.8\n");
    home().mkdirs();
    if(!ready()) throw new Exception("Ekstrak rootfs terbundel selesai tapi Node tidak ditemukan. Coba lagi, atau laporkan bug ini.");
    base().mkdirs(); writeFile(bundledMarker(),bundledVersion()+"\n");
    if(prog!=null)prog.on("Terminal lokal siap — langsung login",100);
    log.onChunk("\n✅ Terminal lokal siap tanpa unduh. Node: ");
    runShell("node --version && codex --version 2>/dev/null | head -1 && gemini --version 2>/dev/null | head -1 && copilot --version 2>/dev/null | head -1",
      null,log,60_000); }
  void setupDownload(Sink log,Progress prog) throws Exception {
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
      rootfs().mkdirs(); try(InputStream in=new BufferedInputStream(new FileInputStream(tar))){ extractTarGz(in,rootfs(),tar.length(),null); } tar.delete();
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
  /** Counting wrapper so extraction progress follows compressed bytes. */
  static class Counting extends FilterInputStream {
    long count; Counting(InputStream in){ super(in); }
    public int read() throws IOException { int r=super.read(); if(r>=0)count++; return r; }
    public int read(byte[] b,int o,int l) throws IOException {
      int r=super.read(b,o,l); if(r>0)count+=r; return r; }
    public long skip(long n) throws IOException {
      long r=super.skip(n); count+=r; return r; } }
  /** Tar extractor: files, dirs, symlinks, hardlinks-as-copies, plus
   *  pax ('x' path=) and GNU longname ('L'/'K') headers so deep
   *  node_modules paths survive. Path traversal is rejected. */
  static void extractTarGz(InputStream rawGz,File dest,long totalBytes,Progress prog) throws Exception {
    String destPath=dest.getCanonicalPath();
    Counting counting=new Counting(rawGz);
    int lastPct=-1;
    try(InputStream in=new GZIPInputStream(counting,1<<16)){
      byte[] h=new byte[512];
      String longName=null,longLink=null;
      while(true){
        int read=readFully(in,h); if(read<512) break;
        if(h[0]==0) break;
        String name=tarStr(h,0,100);
        String prefix=tarStr(h,345,155);
        if(!prefix.isEmpty()) name=prefix+"/"+name;
        long size=tarNum(h,124,12); int mode=(int)tarNum(h,100,8);
        char type=(char)h[156]; String link=tarStr(h,157,100);
        if(type=='x'||type=='g'){ // pax extended header
          byte[] data=readN(in,size); skipPad(in,size);
          if(type=='x'){ String text=new String(data,StandardCharsets.UTF_8);
            for(String rec:text.split("\n")){
              int sp=rec.indexOf(' '); if(sp<0)continue;
              String kv=rec.substring(sp+1);
              if(kv.startsWith("path=")) longName=kv.substring(5);
              if(kv.startsWith("linkpath=")) longLink=kv.substring(9); } }
          continue; }
        if(type=='L'||type=='K'){ // GNU long name/link
          byte[] data=readN(in,size); skipPad(in,size);
          String text=new String(data,StandardCharsets.UTF_8).replace("\0","");
          if(type=='L') longName=text; else longLink=text;
          continue; }
        if(longName!=null){ name=longName; longName=null; }
        if(longLink!=null){ link=longLink; longLink=null; }
        File out=new File(dest,name);
        if(!out.getCanonicalPath().startsWith(destPath)) throw new Exception("Arsip tidak aman: "+name);
        boolean consumed=false;
        if(type=='5'){ out.mkdirs(); }
        else if(type=='2'){ out.getParentFile().mkdirs(); out.delete();
          try{ java.nio.file.Files.createSymbolicLink(out.toPath(),
            java.nio.file.Paths.get(link)); }catch(Exception ignored){} }
        else if(type=='1'){ out.getParentFile().mkdirs(); out.delete();
          File src=new File(dest,link);
          if(src.exists()){ try(InputStream i2=new FileInputStream(src);
            OutputStream o2=new FileOutputStream(out)){ i2.transferTo(o2); } } }
        else if(type=='0'||type=='\0'){ out.getParentFile().mkdirs();
          if(out.exists()&&out.isDirectory()) deleteTree(out);
          try(OutputStream o=new FileOutputStream(out)){
            long left=size; byte[] buf=new byte[65536];
            while(left>0){ int n=in.read(buf,0,(int)Math.min(buf.length,left));
              if(n<0)break; o.write(buf,0,n); left-=n; } }
          if((mode&0111)!=0) out.setExecutable(true,false);
          consumed=true;
        }
        if(!consumed&&size>0){ long skip=((size+511)/512)*512;
          long skipped=0; while(skipped<skip){ long sk=in.skip(skip-skipped);
            if(sk<=0){ if(in.read()<0)break; sk=1; } skipped+=sk; } }
        else skipPad(in,size);
        if(prog!=null&&totalBytes>0){
          int pct=2+(int)Math.min(96,counting.count*96/totalBytes);
          if(pct>lastPct){ lastPct=pct;
            prog.on("Menyiapkan terminal lokal dari APK (tanpa unduh)",pct); } }
      }
    }
  }
  static byte[] readN(InputStream in,long size) throws Exception {
    ByteArrayOutputStream o=new ByteArrayOutputStream();
    long left=size; byte[] buf=new byte[8192];
    while(left>0){ int n=in.read(buf,0,(int)Math.min(buf.length,left));
      if(n<0)break; o.write(buf,0,n); left-=n; }
    return o.toByteArray(); }
  static void skipPad(InputStream in,long size) throws Exception {
    long skip=((size+511)/512)*512-size;
    long skipped=0; while(skipped<skip){ long sk=in.skip(skip-skipped);
      if(sk<=0){ if(in.read()<0)break; sk=1; } skipped+=sk; } }
  static void deleteTree(File f){
    File[] kids=f.listFiles(); if(kids!=null) for(File k:kids) deleteTree(k);
    f.delete(); }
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
    if(cli.bundled){ setup(log,prog);
      if(!cliBinaryExists(cli)) throw new Exception(cli.label+" terbundel tidak ditemukan setelah ekstrak. Laporkan bug ini.");
      return; }
    if(prog!=null)prog.on("Mengunduh resmi & memasang "+cli.label+" (~"+cli.sizeMb+" MB)",10);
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
