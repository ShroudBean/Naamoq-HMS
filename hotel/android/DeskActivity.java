package com.naamoq.hms.rnd;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.print.PrintManager;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class DeskActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://"+HOST+"/";
    private WebView desk;
    private ValueCallback<Uri[]> chooser;
    private String csv;

    private static boolean internal(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getAuthority());
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(246,247,249));
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if(Build.VERSION.SDK_INT>=30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        desk = new WebView(this);
        root.addView(desk, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebSettings options=desk.getSettings();
        options.setJavaScriptEnabled(true);
        options.setDomStorageEnabled(true);
        options.setAllowFileAccess(false);
        options.setAllowContentAccess(false);
        options.setBlockNetworkLoads(false);
        options.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        desk.addJavascriptInterface(new Export(),"PracticeExport");
        desk.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> result,FileChooserParams params) {
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=result;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/png","image/jpeg","image/webp","text/csv","text/plain","application/csv","application/vnd.ms-excel"});
                startActivityForResult(pick,1);
                return true;
            }
        });
        desk.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
                Uri u=request.getUrl();
                String path=u.getPath();
                if("https://naamoq-rnd.adventurepoke2.workers.dev/exchange".equals(u.toString())
                    && ("POST".equals(request.getMethod())||"OPTIONS".equals(request.getMethod())))return null;
                if(internal(u)&&"GET".equals(request.getMethod())&&path!=null&&
                   (path.equals("/")||path.matches("/assets/[a-zA-Z0-9_-]+[.](js|css)"))){
                    String file=path.equals("/")?"index.html":path.substring(1);
                    String type=file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":"text/html";
                    try{
                        return new WebResourceResponse(type,"UTF-8",200,"OK",
                            Collections.singletonMap("Cache-Control","no-store"),getAssets().open(file));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not found",
                    Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri u=request.getUrl();
                if(internal(u)&&"/".equals(u.getPath()))return false;
                if(request.hasGesture()&&"https".equals(u.getScheme())&&"nepaliport-new.immigration.gov.np".equals(u.getAuthority())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}
                }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                if(START.equals(url))verify(10);
            }
        });
        desk.loadUrl(START);
    }

    // Record only a readiness boolean, never names, balances, or document numbers.
    private void verify(int remaining){
        if(isDestroyed()||isFinishing())return;
        desk.evaluateJavascript("!!document.querySelector('.roomList .room,.desk .room') && !document.querySelector('.auth')",v->{
            if("true".equals(v))Log.i("NaamoqRnD","Offline front desk ready");
            else if(remaining>0)desk.postDelayed(()->verify(remaining-1),400);
            else Log.w("NaamoqRnD","Room screen unavailable");
        });
    }
    public final class Export {
        @JavascriptInterface public void printDesk(){
            runOnUiThread(()->{
                PrintManager p=(PrintManager)getSystemService(PRINT_SERVICE);
                p.print("Naamoq R&D",desk.createPrintDocumentAdapter("Naamoq R&D"),null);
            });
        }
        @JavascriptInterface public void saveCSV(String name,String text){
            if(text==null||text.length()>10000000||name==null||!name.matches("[a-zA-Z0-9_.-]{1,100}[.]csv"))return;
            runOnUiThread(()->{
                if(csv!=null)return;
                csv=text;
                Intent dest=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("text/csv").putExtra(Intent.EXTRA_TITLE,name);
                startActivityForResult(dest,2);
            });
        }
    }
    @Override protected void onActivityResult(int id,int result,Intent data){
        super.onActivityResult(id,result,data);
        Uri u=result==RESULT_OK&&data!=null?data.getData():null;
        if(u!=null&&!"content".equals(u.getScheme()))u=null;
        if(id==1&&chooser!=null){chooser.onReceiveValue(u==null?null:new Uri[]{u});chooser=null;}
        if(id==2&&csv!=null){
            final String text=csv;
            final Uri target=u;
            csv=null;
            if(target!=null)new Thread(()->{
                try(OutputStream stream=getContentResolver().openOutputStream(target,"wt")){
                    stream.write(text.getBytes(StandardCharsets.UTF_8));
                }catch(Exception ex){runOnUiThread(()->Toast.makeText(this,"Could not save CSV",Toast.LENGTH_LONG).show());}
            }).start();
        }
    }
    @Override public void onBackPressed(){
        desk.evaluateJavascript("window.practiceBack?.()",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){
        if(chooser!=null)chooser.onReceiveValue(null);
        desk.removeJavascriptInterface("PracticeExport");
        desk.destroy();
        super.onDestroy();
    }
}
