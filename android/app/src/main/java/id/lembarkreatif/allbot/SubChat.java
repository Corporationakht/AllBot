package id.lembarkreatif.allbot;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;
/**
 * Chat adapters that spend the user's own subscription, from the phone.
 * Token comes from SubAuth (encrypted on-device). See
 * docs/SUBSCRIPTION-LOGIN.md for endpoints, sources and ToS risk.
 */
public class SubChat {
  public static String chat(Store store,Store.Bot bot,List<Store.Msg> hist,String msg,ApiClient.Sink sink) throws Exception {
    String id=bot.mode.substring(4); // sub-chatgpt -> chatgpt
    switch(id){
      case "chatgpt": return chatgpt(store,bot,hist,msg,sink);
      case "claude": return claude(store,bot,hist,msg,sink);
      case "gemini": return gemini(store,bot,hist,msg,sink);
      case "copilot": return copilot(store,bot,hist,msg,sink);
      case "grok": return grok(store,bot,hist,msg,sink);
      case "muse": return muse(store,bot,hist,msg,sink);
      default: throw new Exception("Provider langganan tidak dikenal: "+id);
    }
  }
  static String model(Store.Bot bot,String def){ return bot.model==null||bot.model.isEmpty()?def:bot.model; }
  static JSONArray openAiMsgs(Store.Bot bot,List<Store.Msg> h,String msg) throws Exception {
    return ApiClient.msgs(bot,h,msg,true);
  }
  static String openAiStream(String url,JSONObject body,String[][] headers,ApiClient.Sink sink) throws Exception {
    HttpURLConnection c=ApiClient.conn(url,body.toString(),headers);
    return ApiClient.streamSse(c,sink,line->{
      JSONObject j=new JSONObject(line); JSONArray ch=j.optJSONArray("choices");
      if(ch==null||ch.length()==0)return ""; JSONObject d=ch.getJSONObject(0).optJSONObject("delta");
      return d==null?"":d.optString("content",""); });
  }

  // ChatGPT subscription via Codex Responses backend.
  static String chatgpt(Store s,Store.Bot bot,List<Store.Msg> h,String msg,ApiClient.Sink sink) throws Exception {
    String token=SubAuth.accessToken(s,"chatgpt");
    JSONObject t=SubAuth.tokens(s,"chatgpt");
    String account=t==null?"":t.optString("account_id","");
    if(account.isEmpty()&&t!=null){ JSONObject idt=SubAuth.jwtPayload(t.optString("id_token",""));
      if(idt!=null){ JSONObject auth=idt.optJSONObject("https://api.openai.com/auth");
        if(auth!=null) account=auth.optString("chatgpt_account_id",""); } }
    JSONArray input=new JSONArray();
    int from=Math.max(0,h.size()-20);
    for(int i=from;i<h.size();i++){ Store.Msg m=h.get(i);
      input.put(new JSONObject().put("role","user".equals(m.from)?"user":"assistant").put("content",m.text)); }
    input.put(new JSONObject().put("role","user").put("content",msg));
    JSONObject body=new JSONObject().put("model",model(bot,"gpt-5.2-codex"))
      .put("instructions",bot.role==null||bot.role.isEmpty()?"You are a helpful assistant.":bot.role)
      .put("input",input).put("stream",true).put("store",false);
    List<String[]> hdrs=new ArrayList<>();
    hdrs.add(new String[]{"Authorization","Bearer "+token});
    if(!account.isEmpty()) hdrs.add(new String[]{"ChatGPT-Account-ID",account});
    hdrs.add(new String[]{"originator","codex_cli_rs"});
    hdrs.add(new String[]{"OpenAI-Beta","responses=experimental"});
    HttpURLConnection c=ApiClient.conn("https://chatgpt.com/backend-api/codex/responses",
      body.toString(),hdrs.toArray(new String[0][]));
    return ApiClient.streamSse(c,sink,line->{ JSONObject j=new JSONObject(line);
      if("response.output_text.delta".equals(j.optString("type"))) return j.optString("delta","");
      if("error".equals(j.optString("type"))) throw new Exception(j.optString("message",line));
      return ""; });
  }

  // Claude subscription via Messages API with OAuth bearer.
  static String claude(Store s,Store.Bot bot,List<Store.Msg> h,String msg,ApiClient.Sink sink) throws Exception {
    String token=SubAuth.accessToken(s,"claude");
    String system="You are Claude Code, Anthropic's official CLI for Claude.";
    if(bot.role!=null&&!bot.role.isEmpty()) system+="\n\n"+bot.role;
    JSONObject body=new JSONObject().put("model",model(bot,"claude-sonnet-4-5"))
      .put("max_tokens",4096).put("stream",true).put("system",system)
      .put("messages",ApiClient.msgs(bot,h,msg,false));
    HttpURLConnection c=ApiClient.conn("https://api.anthropic.com/v1/messages?beta=true",body.toString(),
      new String[][]{{"Authorization","Bearer "+token},{"anthropic-version","2023-06-01"},
        {"anthropic-beta","oauth-2025-04-20,claude-code-20250219"},{"x-app","cli"},
        {"User-Agent","claude-cli/2.1.0 (external, cli)"}});
    return ApiClient.streamSse(c,sink,line->{ JSONObject j=new JSONObject(line);
      if(!"content_block_delta".equals(j.optString("type")))return "";
      JSONObject d=j.optJSONObject("delta"); return d==null?"":d.optString("text",""); });
  }

  // Gemini subscription via Antigravity Cloud Code internal API.
  static String gemini(Store s,Store.Bot bot,List<Store.Msg> h,String msg,ApiClient.Sink sink) throws Exception {
    String token=SubAuth.accessToken(s,"gemini");
    JSONObject t=SubAuth.tokens(s,"gemini");
    String project=t==null?"":t.optString("project_id","");
    String[][] hdrs={{"Authorization","Bearer "+token},
      {"User-Agent","antigravity/1.15.8 android/arm64"},
      {"X-Goog-Api-Client","google-cloud-sdk vscode_cloudshelleditor/0.1"}};
    if(project.isEmpty()){
      JSONObject meta=new JSONObject().put("metadata",new JSONObject()
        .put("ideType","ANTIGRAVITY").put("platform","PLATFORM_UNSPECIFIED").put("pluginType","GEMINI"));
      HttpURLConnection c=ApiClient.conn("https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist",meta.toString(),hdrs);
      if(c.getResponseCode()<400){
        JSONObject j=new JSONObject(new String(c.getInputStream().readAllBytes(),StandardCharsets.UTF_8));
        project=j.optString("cloudaicompanionProject","");
        if(project.isEmpty()){ JSONObject pr=j.optJSONObject("project"); if(pr!=null)project=pr.optString("id",""); }
        if(project.isEmpty()) project=j.optString("projectId","");
      }
      if(project.isEmpty()){
        JSONObject on=new JSONObject().put("tierId","free-tier").put("metadata",new JSONObject()
          .put("ideType","ANTIGRAVITY").put("platform","PLATFORM_UNSPECIFIED").put("pluginType","GEMINI"));
        HttpURLConnection c2=ApiClient.conn("https://cloudcode-pa.googleapis.com/v1internal:onboardUser",on.toString(),hdrs);
        if(c2.getResponseCode()<400){
          JSONObject j=new JSONObject(new String(c2.getInputStream().readAllBytes(),StandardCharsets.UTF_8));
          JSONObject resp=j.optJSONObject("response");
          if(resp!=null) project=resp.optString("cloudaicompanionProject","");
        }
      }
      if(!project.isEmpty()&&t!=null){ t.put("project_id",project); SubAuth.save(s,"gemini",t); }
    }
    JSONArray contents=new JSONArray();
    int from=Math.max(0,h.size()-20);
    for(int i=from;i<h.size();i++){ Store.Msg m=h.get(i);
      contents.put(new JSONObject().put("role","user".equals(m.from)?"user":"model")
        .put("parts",new JSONArray().put(new JSONObject().put("text",m.text)))); }
    contents.put(new JSONObject().put("role","user").put("parts",new JSONArray().put(new JSONObject().put("text",msg))));
    JSONObject req=new JSONObject().put("contents",contents);
    if(bot.role!=null&&!bot.role.isEmpty()) req.put("systemInstruction",
      new JSONObject().put("parts",new JSONArray().put(new JSONObject().put("text",bot.role))));
    req.put("sessionId",java.util.UUID.randomUUID().toString());
    JSONObject body=new JSONObject().put("model",model(bot,"gemini-2.5-pro"))
      .put("project",project).put("requestId","agent-"+java.util.UUID.randomUUID())
      .put("userAgent","antigravity").put("requestType","agent").put("request",req);
    HttpURLConnection c=ApiClient.conn(
      "https://cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse",body.toString(),hdrs);
    return ApiClient.streamSse(c,sink,line->{ JSONObject j=new JSONObject(line);
      JSONObject resp=j.optJSONObject("response"); if(resp==null)resp=j;
      JSONArray cand=resp.optJSONArray("candidates"); if(cand==null||cand.length()==0)return "";
      JSONObject content=cand.getJSONObject(0).optJSONObject("content"); if(content==null)return "";
      JSONArray parts=content.optJSONArray("parts"); if(parts==null)return "";
      StringBuilder sb=new StringBuilder();
      for(int i=0;i<parts.length();i++) sb.append(parts.getJSONObject(i).optString("text",""));
      return sb.toString(); });
  }

  // Copilot: exchange GitHub token for short-lived Copilot session token.
  static String copilot(Store s,Store.Bot bot,List<Store.Msg> h,String msg,ApiClient.Sink sink) throws Exception {
    JSONObject t=SubAuth.tokens(s,"copilot");
    if(t==null) throw new Exception("Akun Copilot belum terhubung. Buka Akun AI lalu Hubungkan.");
    String gh=t.optString("access_token","");
    String[][] eh={{"Authorization","token "+gh},{"Editor-Version","vscode/1.104.0"},
      {"Editor-Plugin-Version","copilot-chat/0.32.0"},{"User-Agent","GitHubCopilotChat/0.32.0"},
      {"X-GitHub-Api-Version","2025-04-01"}};
    JSONObject ex=SubAuth.getJson("https://api.github.com/copilot_internal/v2/token",eh);
    String session=ex.optString("token","");
    if(session.isEmpty()) throw new Exception("Tukar token Copilot gagal (punya langganan Copilot aktif?): "
      +ex.optString("message",ex.toString()));
    String api="https://api.githubcopilot.com";
    JSONObject eps=ex.optJSONObject("endpoints");
    if(eps!=null&&!eps.optString("api","").isEmpty()) api=eps.optString("api").replaceAll("/$","");
    JSONObject body=new JSONObject().put("model",model(bot,"gpt-4o")).put("stream",true)
      .put("messages",openAiMsgs(bot,h,msg));
    return openAiStream(api+"/chat/completions",body,new String[][]{
      {"Authorization","Bearer "+session},{"Copilot-Integration-Id","vscode-chat"},
      {"Editor-Version","vscode/1.104.0"},{"Editor-Plugin-Version","copilot-chat/0.32.0"},
      {"User-Agent","GitHubCopilotChat/0.32.0"},{"Openai-Intent","conversation-agent"},
      {"X-GitHub-Api-Version","2025-04-01"}},sink);
  }

  // Grok subscription via CLI chat proxy.
  static String grok(Store s,Store.Bot bot,List<Store.Msg> h,String msg,ApiClient.Sink sink) throws Exception {
    String token=SubAuth.accessToken(s,"grok");
    String version=s.get("grok_cli_version","");
    if(version.isEmpty()){
      try{ HttpURLConnection c=(HttpURLConnection)new URL("https://x.ai/cli/stable").openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(10000);
        version=new String(c.getInputStream().readAllBytes(),StandardCharsets.UTF_8).trim();
        if(!version.isEmpty()) s.put("grok_cli_version",version);
      }catch(Exception e){ version="0.1.0"; }
    }
    JSONObject body=new JSONObject().put("model",model(bot,"grok-4")).put("stream",true)
      .put("messages",openAiMsgs(bot,h,msg));
    return openAiStream("https://cli-chat-proxy.grok.com/v1/chat/completions",body,new String[][]{
      {"Authorization","Bearer "+token},{"X-XAI-Token-Auth","xai-grok-cli"},
      {"x-grok-client-version",version},{"x-grok-client-identifier","grok-shell"}},sink);
  }

  // Meta Muse: mint subscription API key from device token, then Model API.
  static String muse(Store s,Store.Bot bot,List<Store.Msg> h,String msg,ApiClient.Sink sink) throws Exception {
    JSONObject t=SubAuth.tokens(s,"muse");
    if(t==null) throw new Exception("Akun Muse belum terhubung. Buka Akun AI lalu Hubungkan.");
    String key=t.optString("api_key","");
    if(key.isEmpty()||System.currentTimeMillis()-t.optLong("minted_at",0)>20*3600_000L){
      String dca=t.optString("access_token","");
      HttpURLConnection c=ApiClient.conn("https://api.meta.ai/muse-code/key",
        new JSONObject().put("onboard",key.isEmpty()).toString(),
        new String[][]{{"Authorization","Bearer "+dca},{"x-api-version","1.0.0"}});
      if(c.getResponseCode()>=400) throw new Exception("Mint key Muse gagal: "+ApiClient.readErr(c)
        +" — hubungkan ulang di Akun AI.");
      JSONObject j=new JSONObject(new String(c.getInputStream().readAllBytes(),StandardCharsets.UTF_8));
      key=j.optString("api_key","");
      if(key.isEmpty()) throw new Exception("Mint key Muse tidak mengembalikan api_key.");
      t.put("api_key",key); t.put("minted_at",System.currentTimeMillis()); SubAuth.save(s,"muse",t);
    }
    JSONObject body=new JSONObject().put("model",model(bot,"muse-spark-1.3")).put("stream",true)
      .put("messages",openAiMsgs(bot,h,msg));
    return openAiStream("https://api.meta.ai/v1/chat/completions",body,
      new String[][]{{"Authorization","Bearer "+key}},sink);
  }
}
