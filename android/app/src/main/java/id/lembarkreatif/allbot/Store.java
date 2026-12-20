package id.lembarkreatif.allbot;
import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import java.util.*;
/** All user data lives on the phone: bots, chat history, settings (SQLite). */
public class Store extends SQLiteOpenHelper {
  public static class Bot { public long id; public String name,emoji,role,mode,model,baseUrl,serverBot;
    Bot(long i,String n,String e,String r,String m,String mo,String b,String s){id=i;name=n;emoji=e;role=r;mode=m;model=mo;baseUrl=b;serverBot=s;} }
  public static class Msg { public String from,text; Msg(String f,String t){from=f;text=t;} }
  public Store(Context c){ super(c,"allbot.db",null,1); }
  public void onCreate(SQLiteDatabase d){
    d.execSQL("CREATE TABLE bots(id INTEGER PRIMARY KEY,name TEXT,emoji TEXT,role TEXT,mode TEXT,model TEXT,base_url TEXT,server_bot TEXT)");
    d.execSQL("CREATE TABLE messages(id INTEGER PRIMARY KEY,bot_id INTEGER,frm TEXT,text TEXT,ts INTEGER)");
    d.execSQL("CREATE TABLE settings(k TEXT PRIMARY KEY,v TEXT)");
    seed(d,"Chief","🧭","Kamu Chief tim AllBot. Pahami tujuan, bagi tugas ke Research/custom bot, gabungkan hasil, beri langkah berikutnya. Jawab singkat dan jelas.","demo","","","","chief");
    seed(d,"Research","🔎","Kamu Research. Riset fakta, cek klaim, cantumkan sumber. Pisahkan fakta terverifikasi dari dugaan.","demo","","","","research");
  }
  void seed(SQLiteDatabase d,String n,String e,String r,String m,String mo,String b,String s,String sb){
    ContentValues v=new ContentValues();v.put("name",n);v.put("emoji",e);v.put("role",r);v.put("mode",m);v.put("model",mo);v.put("base_url",b);v.put("server_bot",sb);d.insert("bots",null,v);}
  public void onUpgrade(SQLiteDatabase d,int a,int b){}
  public List<Bot> bots(){ List<Bot> out=new ArrayList<>(); Cursor c=getReadableDatabase().rawQuery("SELECT * FROM bots ORDER BY id",null);
    while(c.moveToNext()) out.add(new Bot(c.getLong(0),c.getString(1),c.getString(2),c.getString(3),c.getString(4),c.getString(5),c.getString(6),c.getString(7))); c.close(); return out; }
  public long saveBot(Bot b){ ContentValues v=new ContentValues();v.put("name",b.name);v.put("emoji",b.emoji);v.put("role",b.role);v.put("mode",b.mode);v.put("model",b.model);v.put("base_url",b.baseUrl);v.put("server_bot",b.serverBot);
    if(b.id>0){getWritableDatabase().update("bots",v,"id=?",new String[]{""+b.id});return b.id;} return getWritableDatabase().insert("bots",null,v); }
  public void deleteBot(long id){ getWritableDatabase().delete("bots","id=?",new String[]{""+id}); getWritableDatabase().delete("messages","bot_id=?",new String[]{""+id}); }
  public List<Msg> messages(long bot){ List<Msg> out=new ArrayList<>(); Cursor c=getReadableDatabase().rawQuery("SELECT frm,text FROM messages WHERE bot_id=? ORDER BY id",new String[]{""+bot});
    while(c.moveToNext()) out.add(new Msg(c.getString(0),c.getString(1))); c.close(); return out; }
  public void addMsg(long bot,String from,String text){ ContentValues v=new ContentValues();v.put("bot_id",bot);v.put("frm",from);v.put("text",text);v.put("ts",System.currentTimeMillis());getWritableDatabase().insert("messages",null,v); }
  public String get(String k,String def){ Cursor c=getReadableDatabase().rawQuery("SELECT v FROM settings WHERE k=?",new String[]{k}); String r=c.moveToFirst()?c.getString(0):def; c.close(); return r==null?def:r; }
  public void put(String k,String v){ ContentValues c=new ContentValues();c.put("k",k);c.put("v",v);getWritableDatabase().insertWithOnConflict("settings",null,c,SQLiteDatabase.CONFLICT_REPLACE); }
}
