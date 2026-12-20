package id.lembarkreatif.allbot;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.json.*;
/**
 * Two honest paths per bot:
 * 1) Direct from the phone with the user's own API key (OpenAI-compatible,
 *    Anthropic, Google Gemini API) — no AllBot server involved.
 * 2) Official provider CLIs running in AllBot's local terminal on this
 *    phone (PRoot + Alpine), logged in by the user through official flows.
 * 3) The user's own AllBot server (optional), or experimental subscription
 *    OAuth (sub-* modes).
 */
public class ApiClient {
  public interface Sink { void onChunk(String t); }
  public static class Keys { public String openai="",anthropic="",gemini="",serverUrl="",serverToken=""; public Store store; public android.content.Context context; }

  public static String chat(Store.Bot bot, List<Store.Msg> history, String message, Keys k, Sink sink) throws Exception {
    if(bot.mode!=null&&bot.mode.startsWith("cli-"))
      return new LocalTerm(k.context).chatCli(bot,bot.mode.substring(4),history,message,t->sink.onChunk(t));
    if(bot.mode!=null&&bot.mode.startsWith("sub-")) return SubChat.chat(k.store,bot,history,message,sink);
    switch(bot.mode){
      case "demo": { String t="Mode demo lokal di HP-mu. Hubungkan CLI resmi lewat 🔑 Akun AI (jalan di terminal lokal HP ini), atau isi API key milikmu di Pengaturan (⚙). Pesanmu: “"+message+"”";
        for(String w:t.split("(?<= )")){ sink.onChunk(w); Thread.sleep(12);} return t; }
      case "anthropic": return anthropic(bot,history,message,k,sink);
      case "gemini": return gemini(bot,history,message,k,sink);
      case "server": return server(bot,message,k,sink);
      default: return openai(bot,history,message,k,sink);
    }
  }
  static JSONArray msgs(Store.Bot bot,List<Store.Msg> h,String message,boolean systemInArray) throws Exception {
    JSONArray a=new JSONArray();
    if(systemInArray&&bot.role!=null&&!bot.role.isEmpty()) a.put(new JSONObject().put("role","system").put("content",bot.role));
    int from=Math.max(0,h.size()-20);
    for(int i=from;i<h.size();i++){ Store.Msg m=h.get(i);
      a.put(new JSONObject().put("role","user".equals(m.from)?"user":"assistant").put("content",m.text)); }
    a.put(new JSONObject().put("role","user").put("content",message)); return a;
  }
  static HttpURLConnection post(String url,String body) throws Exception {
    HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
    c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(20000); c.setReadTimeout(180000);
    c.setRequestProperty("Content-Type","application/json"); c.setRequestProperty("Accept","text/event-stream, application/x-ndjson");
    try(OutputStream o=c.getOutputStream()){ o.write(body.getBytes(StandardCharsets.UTF_8)); } return c;
  }
  static String readErr(HttpURLConnection c) throws Exception {
    InputStream e=c.getErrorStream(); if(e==null)return "HTTP "+c.getResponseCode();
    return "HTTP "+c.getResponseCode()+": "+new String(e.readAllBytes(),StandardCharsets.UTF_8);
  }
  static String openai(Store.Bot bot,List<Store.Msg> h,String msg,Keys k,Sink sink) throws Exception {
    if(k.openai.isEmpty()) throw new Exception("API key OpenAI-compatible belum diisi di Pengaturan.");
    String base=(bot.baseUrl==null||bot.baseUrl.isEmpty())?"https://api.openai.com/v1":bot.baseUrl.replaceAll("/$","");
    JSONObject body=new JSONObject().put("model",bot.model.isEmpty()?"gpt-4o-mini":bot.model).put("stream",true).put("messages",msgs(bot,h,msg,true));
    HttpURLConnection c=conn(base+"/chat/completions",body.toString(),
      new String[][]{{"Authorization","Bearer "+k.openai}});
    return streamSse(c,sink,line->{
      JSONObject j=new JSONObject(line); JSONArray ch=j.optJSONArray("choices");
      if(ch==null||ch.length()==0)return ""; JSONObject d=ch.getJSONObject(0).optJSONObject("delta");
      return d==null?"":d.optString("content",""); });
  }
  interface Pick { String pick(String line) throws Exception; }
  static String streamSse(HttpURLConnection c,Sink sink,Pick pick) throws Exception {
    if(c.getResponseCode()>=400) throw new Exception(readErr(c));
    StringBuilder all=new StringBuilder();
    try(BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
      String line; while((line=r.readLine())!=null){ line=line.trim();
        if(!line.startsWith("data:"))continue; String data=line.substring(5).trim();
        if(data.equals("[DONE]"))break; String t=pick.pick(data);
        if(t!=null&&!t.isEmpty()){ all.append(t); sink.onChunk(t);} } }
    return all.toString();
  }
  static String anthropic(Store.Bot bot,List<Store.Msg> h,String msg,Keys k,Sink sink) throws Exception {
    if(k.anthropic.isEmpty()) throw new Exception("API key Anthropic belum diisi di Pengaturan.");
    JSONObject body=new JSONObject().put("model",bot.model.isEmpty()?"claude-sonnet-4-5":bot.model)
      .put("max_tokens",4096).put("stream",true).put("system",bot.role==null?"":bot.role).put("messages",msgs(bot,h,msg,false));
    HttpURLConnection c=conn("https://api.anthropic.com/v1/messages",body.toString(),
      new String[][]{{"x-api-key",k.anthropic},{"anthropic-version","2023-06-01"}});
    return streamSse(c,sink,line->{ JSONObject j=new JSONObject(line);
      if(!"content_block_delta".equals(j.optString("type")))return "";
      JSONObject d=j.optJSONObject("delta"); return d==null?"":d.optString("text",""); });
  }
  static String gemini(Store.Bot bot,List<Store.Msg> h,String msg,Keys k,Sink sink) throws Exception {
    if(k.gemini.isEmpty()) throw new Exception("API key Gemini belum diisi di Pengaturan.");
    String model=bot.model.isEmpty()?"gemini-2.5-flash":bot.model;
    JSONArray contents=new JSONArray();
    int from=Math.max(0,h.size()-20);
    for(int i=from;i<h.size();i++){ Store.Msg m=h.get(i);
      contents.put(new JSONObject().put("role","user".equals(m.from)?"user":"model")
        .put("parts",new JSONArray().put(new JSONObject().put("text",m.text)))); }
    contents.put(new JSONObject().put("role","user").put("parts",new JSONArray().put(new JSONObject().put("text",msg))));
    JSONObject body=new JSONObject().put("contents",contents);
    if(bot.role!=null&&!bot.role.isEmpty()) body.put("systemInstruction",
      new JSONObject().put("parts",new JSONArray().put(new JSONObject().put("text",bot.role))));
    HttpURLConnection c=conn("https://generativelanguage.googleapis.com/v1beta/models/"+model+
      ":streamGenerateContent?alt=sse&key="+URLEncoder.encode(k.gemini,"UTF-8"),body.toString(),new String[0][]);
    return streamSse(c,sink,line->{ JSONObject j=new JSONObject(line); JSONArray cand=j.optJSONArray("candidates");
      if(cand==null||cand.length()==0)return ""; JSONObject content=cand.getJSONObject(0).optJSONObject("content");
      if(content==null)return ""; JSONArray parts=content.optJSONArray("parts"); if(parts==null)return "";
      StringBuilder sb=new StringBuilder(); for(int i=0;i<parts.length();i++) sb.append(parts.getJSONObject(i).optString("text",""));
      return sb.toString(); });
  }
  static String server(Store.Bot bot,String msg,Keys k,Sink sink) throws Exception {
    if(k.serverUrl.isEmpty()) throw new Exception("URL server AllBot milikmu belum diisi di Pengaturan. Alternatif tanpa server: mode CLI lokal di HP ini lewat 🔑 Akun AI.");
    String base=k.serverUrl.replaceAll("/$","");
    String id=(bot.serverBot==null||bot.serverBot.isEmpty())?"ketua":bot.serverBot;
    JSONObject body=new JSONObject().put("message",msg);
    String[][] hdrs=k.serverToken.isEmpty()?new String[0][]:new String[][]{{"Authorization","Bearer "+k.serverToken}};
    HttpURLConnection c=conn(base+"/api/bots/"+id+"/chat",body.toString(),hdrs);
    if(c.getResponseCode()>=400) throw new Exception(readErr(c));
    StringBuilder all=new StringBuilder();
    try(BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
      String line; while((line=r.readLine())!=null){ if(line.trim().isEmpty())continue;
        JSONObject j=new JSONObject(line); String type=j.optString("type");
        if("chunk".equals(type)){ String t=j.optString("text",""); all.append(t); sink.onChunk(t); }
        else if("error".equals(type)) throw new Exception(j.optString("error","server error"));
        else if("done".equals(type)&&all.length()==0){ String t=j.optString("text",""); all.append(t); sink.onChunk(t);} } }
    return all.toString();
  }
  static HttpURLConnection conn(String url,String body,String[][] headers) throws Exception {
    HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
    c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(20000); c.setReadTimeout(300000);
    c.setRequestProperty("Content-Type","application/json");
    for(String[] h:headers) c.setRequestProperty(h[0],h[1]);
    try(OutputStream o=c.getOutputStream()){ o.write(body.getBytes(StandardCharsets.UTF_8)); } return c;
  }
}
