package id.lembarkreatif.allbot;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import org.json.*;
/**
 * Subscription login that stays on this phone.
 *
 * The user taps "Hubungkan", signs in on the provider's own site in the
 * system browser, and the resulting access+refresh tokens are stored
 * encrypted with Android KeyStore (Crypto) in the app's local settings.
 * Tokens never go to any AllBot server or the project owner's VPS.
 *
 * These flows reuse the public OAuth clients of the providers' own CLIs
 * (Codex, Claude Code, Antigravity, VS Code Copilot Chat, Grok CLI).
 * That is NOT an officially supported third-party integration: providers
 * may treat it as a terms violation and suspend the account. The UI
 * shows that risk and requires explicit opt-in before every login.
 * See docs/SUBSCRIPTION-LOGIN.md for sources per provider.
 */
public class SubAuth {
  public static class Provider {
    public String id,label,emoji,kind; // kind: pkce | device | unavailable
    public String authUrl,tokenUrl,clientId,redirectUri,scope,extraAuth,note;
    public int port; public String deviceUrl,deviceTokenUrl,verificationUrl,clientSecret;
    public String defaultModel;
    Provider(String id,String label,String emoji,String kind){this.id=id;this.label=label;this.emoji=emoji;this.kind=kind;}
  }
  public static final List<Provider> PROVIDERS=new ArrayList<>();
  static {
    Provider p;
    p=new Provider("chatgpt","ChatGPT / Codex","💬","pkce");
    p.authUrl="https://auth.openai.com/oauth/authorize"; p.tokenUrl="https://auth.openai.com/oauth/token";
    p.clientId="app_EMoamEEZ73f0CkXaXp7hrann"; p.port=1455; p.redirectUri="http://localhost:1455/auth/callback";
    p.scope="openid profile email offline_access api.connectors.read api.connectors.invoke";
    p.extraAuth="&id_token_add_organizations=true&codex_cli_simplified_flow=true&originator=codex_cli_rs";
    p.defaultModel="gpt-5.2-codex"; PROVIDERS.add(p);

    p=new Provider("claude","Claude","🧠","pkce");
    p.authUrl="https://claude.ai/oauth/authorize"; p.tokenUrl="https://platform.claude.com/v1/oauth/token";
    p.clientId="9d1c250a-e61b-44d9-88ed-5944d1962f5e"; p.port=54545; p.redirectUri="http://localhost:54545/callback";
    p.scope="org:create_api_key user:profile user:inference user:sessions:claude_code user:mcp_servers user:file_upload";
    p.extraAuth="&code=true";
    p.defaultModel="claude-sonnet-4-5"; PROVIDERS.add(p);

    p=new Provider("gemini","Gemini / Antigravity","✨","pkce");
    p.authUrl="https://accounts.google.com/o/oauth2/v2/auth"; p.tokenUrl="https://oauth2.googleapis.com/token";
    p.clientId="1071006060591-"+"tmhssin2h21lcre235vtolojh4g403ep"+".apps.googleusercontent.com"; // public Antigravity client
    p.port=51121; p.redirectUri="http://localhost:51121/oauth-callback";
    p.scope="openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/cclog https://www.googleapis.com/auth/experimentsandconfigs https://www.googleapis.com/auth/aicode";
    p.extraAuth="&access_type=offline&prompt=consent";
    p.clientSecret="GOCSPX-"+"K58FWR486LdLJ1mLB8sXC4z6qDAf"; // public installed-app secret shipped in Antigravity
    p.defaultModel="gemini-2.5-pro"; PROVIDERS.add(p);

    p=new Provider("copilot","Muse","🐙","device");
    p.deviceUrl="https://github.com/login/device/code"; p.deviceTokenUrl="https://github.com/login/oauth/access_token";
    p.clientId="Iv1.b507a08c87ecfe98"; p.scope="read:user";
    p.verificationUrl="https://github.com/login/device";
    p.defaultModel="gpt-4o"; PROVIDERS.add(p);

    p=new Provider("grok","Grok / xAI","🚀","device");
    p.deviceUrl="https://auth.x.ai/oauth2/device/code"; p.deviceTokenUrl="https://auth.x.ai/oauth2/token";
    p.clientId="b1a00492-073a-47ea-816f-4c329264a828"; p.scope="openid profile email offline_access grok-cli:access api:access conversations:read conversations:write workspaces:read workspaces:write";
    p.verificationUrl="https://accounts.x.ai/oauth2/device";
    p.defaultModel="grok-4"; PROVIDERS.add(p);

    p=new Provider("muse","Meta Muse","🌀","device");
    p.deviceUrl="https://auth.meta.com/oidc/device/authorization/"; p.deviceTokenUrl="https://auth.meta.com/oidc/device/token/";
    p.clientId="1031625952748946"; p.scope="";
    p.verificationUrl="https://auth.meta.com/oauth/device/";
    p.defaultModel="muse-spark-1.3"; PROVIDERS.add(p);
  }
  public static Provider byId(String id){ for(Provider p:PROVIDERS) if(p.id.equals(id)) return p; return null; }

  // ---- token storage (encrypted, on-device only) ----
  public static JSONObject tokens(Store s,String id){
    String raw=Crypto.dec(s.get("sub_"+id,""));
    if(raw.isEmpty()) return null;
    try{ return new JSONObject(raw); }catch(Exception e){ return null; }
  }
  public static boolean connected(Store s,String id){ JSONObject t=tokens(s,id);
    return t!=null&&!t.optString("access_token","").isEmpty(); }
  public static void save(Store s,String id,JSONObject t){ s.put("sub_"+id,Crypto.enc(t.toString())); }
  public static void disconnect(Store s,String id){ s.put("sub_"+id,""); }

  // ---- PKCE helpers ----
  static String b64url(byte[] b){ return Base64.encodeToString(b,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING); }
  public static String[] pkce() throws Exception {
    byte[] v=new byte[32]; new SecureRandom().nextBytes(v);
    String verifier=b64url(v);
    String challenge=b64url(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.UTF_8)));
    byte[] st=new byte[32]; new SecureRandom().nextBytes(st);
    return new String[]{verifier,challenge,b64url(st)};
  }
  public static String authUrl(Provider p,String challenge,String state) throws Exception {
    return p.authUrl+"?response_type=code&client_id="+enc(p.clientId)
      +"&redirect_uri="+enc(p.redirectUri)+"&scope="+enc(p.scope)
      +"&code_challenge="+challenge+"&code_challenge_method=S256&state="+state+(p.extraAuth==null?"":p.extraAuth);
  }
  static String enc(String s) throws Exception { return URLEncoder.encode(s,"UTF-8"); }

  /** Wait on 127.0.0.1:port for the provider redirect; returns query params. */
  public static Map<String,String> waitCallback(Provider p,int timeoutMs) throws Exception {
    try(ServerSocket ss=new ServerSocket(p.port,1,InetAddress.getByName("127.0.0.1"))){
      ss.setSoTimeout(timeoutMs);
      try(Socket sock=ss.accept();
          BufferedReader r=new BufferedReader(new InputStreamReader(sock.getInputStream(),StandardCharsets.UTF_8));
          OutputStream o=sock.getOutputStream()){
        String line=r.readLine(); Map<String,String> q=new HashMap<>();
        if(line!=null){ String[] parts=line.split(" ");
          if(parts.length>1){ String path=parts[1]; int i=path.indexOf('?');
            if(i>=0) for(String kv:path.substring(i+1).split("&")){ String[] e=kv.split("=",2);
              q.put(URLDecoder.decode(e[0],"UTF-8"),e.length>1?URLDecoder.decode(e[1],"UTF-8"):""); } } }
        String html="<!doctype html><meta charset=utf-8><title>AllBot</title>"
          +"<body style='font-family:sans-serif;text-align:center;padding:40px'>"
          +"<h2>✅ Login selesai</h2><p>Kembali ke aplikasi AllBot.</p>";
        o.write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: "
          +html.getBytes(StandardCharsets.UTF_8).length+"\r\nConnection: close\r\n\r\n"+html).getBytes(StandardCharsets.UTF_8));
        o.flush(); return q;
      }
    }
  }

  // ---- HTTP form/json helpers ----
  public static JSONObject postForm(String url,Map<String,String> form,String[][] headers) throws Exception {
    StringBuilder b=new StringBuilder();
    for(Map.Entry<String,String> e:form.entrySet()){ if(b.length()>0)b.append('&');
      b.append(enc(e.getKey())).append('=').append(enc(e.getValue())); }
    HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
    c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(20000); c.setReadTimeout(60000);
    c.setRequestProperty("Content-Type","application/x-www-form-urlencoded");
    c.setRequestProperty("Accept","application/json");
    if(headers!=null) for(String[] h:headers) c.setRequestProperty(h[0],h[1]);
    try(OutputStream o=c.getOutputStream()){ o.write(b.toString().getBytes(StandardCharsets.UTF_8)); }
    int code=c.getResponseCode();
    InputStream in=code>=400?c.getErrorStream():c.getInputStream();
    String text=in==null?"":new String(in.readAllBytes(),StandardCharsets.UTF_8);
    JSONObject j; try{ j=new JSONObject(text); }catch(Exception e){ j=new JSONObject(); j.put("raw",text); }
    j.put("_http",code); return j;
  }
  public static JSONObject getJson(String url,String[][] headers) throws Exception {
    HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
    c.setConnectTimeout(20000); c.setReadTimeout(60000); c.setRequestProperty("Accept","application/json");
    if(headers!=null) for(String[] h:headers) c.setRequestProperty(h[0],h[1]);
    int code=c.getResponseCode();
    InputStream in=code>=400?c.getErrorStream():c.getInputStream();
    String text=in==null?"":new String(in.readAllBytes(),StandardCharsets.UTF_8);
    JSONObject j; try{ j=new JSONObject(text); }catch(Exception e){ j=new JSONObject(); j.put("raw",text); }
    j.put("_http",code); return j;
  }

  /** Exchange authorization code -> tokens, store encrypted. */
  public static JSONObject exchangeCode(Store s,Provider p,String code,String verifier,String state) throws Exception {
    Map<String,String> f=new LinkedHashMap<>();
    f.put("grant_type","authorization_code"); f.put("code",code);
    f.put("redirect_uri",p.redirectUri); f.put("client_id",p.clientId); f.put("code_verifier",verifier);
    if("claude".equals(p.id)&&state!=null) f.put("state",state);
    if(p.clientSecret!=null) f.put("client_secret",p.clientSecret);
    JSONObject j=tokenPost(p,f);
    if(j.optInt("_http")>=400||j.optString("access_token","").isEmpty())
      throw new Exception("Tukar kode gagal: "+j.optString("error_description",j.optString("error",j.toString())));
    stamp(j); save(s,p.id,j); return j;
  }
  /** Claude token endpoint wants JSON; others form-encoded. */
  static JSONObject tokenPost(Provider p,Map<String,String> f) throws Exception {
    String url=p.tokenUrl!=null?p.tokenUrl:p.deviceTokenUrl;
    if(!"claude".equals(p.id)) return postForm(url,f,null);
    JSONObject body=new JSONObject(); for(Map.Entry<String,String> e:f.entrySet()) body.put(e.getKey(),e.getValue());
    HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
    c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(20000); c.setReadTimeout(60000);
    c.setRequestProperty("Content-Type","application/json"); c.setRequestProperty("Accept","application/json");
    c.setRequestProperty("anthropic-beta","oauth-2025-04-20");
    c.setRequestProperty("User-Agent","axios/1.15.2");
    try(OutputStream o=c.getOutputStream()){ o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
    int code=c.getResponseCode();
    InputStream in=code>=400?c.getErrorStream():c.getInputStream();
    String text=in==null?"":new String(in.readAllBytes(),StandardCharsets.UTF_8);
    JSONObject j; try{ j=new JSONObject(text); }catch(Exception e){ j=new JSONObject(); j.put("raw",text); }
    j.put("_http",code); return j;
  }
  static void stamp(JSONObject j) throws Exception {
    long exp=j.optLong("expires_in",3600);
    j.put("expires_at",System.currentTimeMillis()+exp*1000);
  }
  /** Valid access token, refreshing first when expired. */
  public static String accessToken(Store s,String id) throws Exception {
    Provider p=byId(id); JSONObject t=tokens(s,id);
    if(t==null) throw new Exception("Akun "+(p==null?id:p.label)+" belum terhubung. Buka Akun AI lalu Hubungkan.");
    if(System.currentTimeMillis()<t.optLong("expires_at",0)-60000) return t.optString("access_token");
    String refresh=t.optString("refresh_token","");
    if(refresh.isEmpty()) return t.optString("access_token");
    String url="device".equals(p.kind)&&"copilot".equals(id)?null:p.tokenUrl!=null?p.tokenUrl:p.deviceTokenUrl;
    if(url==null) return t.optString("access_token");
    Map<String,String> f=new LinkedHashMap<>();
    f.put("grant_type","refresh_token"); f.put("refresh_token",refresh); f.put("client_id",p.clientId);
    if(p.clientSecret!=null) f.put("client_secret",p.clientSecret);
    JSONObject j=tokenPost(p,f);
    if(j.optString("access_token","").isEmpty())
      throw new Exception("Refresh token "+p.label+" gagal, hubungkan ulang di Akun AI. ("+j.optString("error","")+")");
    if(j.optString("refresh_token","").isEmpty()) j.put("refresh_token",refresh);
    if(t.has("account_id")) j.put("account_id",t.optString("account_id"));
    if(t.has("id_token")) j.put("id_token",t.optString("id_token"));
    stamp(j); save(s,id,j); return j.optString("access_token");
  }
  /** Device-code start; returns JSON with user_code + verification uri. */
  public static JSONObject deviceStart(Provider p) throws Exception {
    Map<String,String> f=new LinkedHashMap<>();
    f.put("client_id",p.clientId); if(p.scope!=null&&!p.scope.isEmpty()) f.put("scope",p.scope);
    JSONObject j=postForm(p.deviceUrl,f,deviceHeaders(p));
    if(j.optString("device_code","").isEmpty())
      throw new Exception("Mulai device login gagal: "+j.optString("error_description",j.toString()));
    return j;
  }
  static String[][] deviceHeaders(Provider p){
    return "muse".equals(p.id)?new String[][]{{"x-api-version","1.0.0"}}:null; }
  /** Poll device token endpoint until approved or timeout. */
  public static JSONObject devicePoll(Store s,Provider p,String deviceCode,int intervalSec,int timeoutSec) throws Exception {
    long deadline=System.currentTimeMillis()+timeoutSec*1000L;
    while(System.currentTimeMillis()<deadline){
      Thread.sleep(Math.max(2,intervalSec)*1000L);
      Map<String,String> f=new LinkedHashMap<>();
      f.put("client_id",p.clientId); f.put("device_code",deviceCode);
      f.put("grant_type","urn:ietf:params:oauth:grant-type:device_code");
      JSONObject j=postForm(p.deviceTokenUrl,f,deviceHeaders(p));
      String err=j.optString("error","");
      if(!j.optString("access_token","").isEmpty()){ stamp(j); save(s,p.id,j); return j; }
      if("slow_down".equals(err)){ intervalSec+=5; continue; }
      if(!"authorization_pending".equals(err))
        throw new Exception("Device login gagal: "+j.optString("error_description",err));
    }
    throw new Exception("Device login kedaluwarsa, coba lagi.");
  }
  /** Decode a JWT payload without verifying (only to read account id/email). */
  public static JSONObject jwtPayload(String jwt){
    try{ String[] parts=jwt.split("\\."); if(parts.length<2)return null;
      return new JSONObject(new String(Base64.decode(parts[1],Base64.URL_SAFE),StandardCharsets.UTF_8));
    }catch(Exception e){ return null; }
  }
}
