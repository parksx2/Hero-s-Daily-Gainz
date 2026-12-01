package com.herosdailygainz.app;

import android.content.Context;
import android.util.Base64;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

// 웹 화면이 위젯에 보여줄 값(JSON)과 캐릭터 그림(PNG)을 넘겨주면 저장하고 위젯을 다시 그림
@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        String data = call.getString("data");
        String img = call.getString("img");
        if (data != null) {
            ctx.getSharedPreferences(WidgetRender.PREFS, Context.MODE_PRIVATE).edit().putString("data", data).apply();
        }
        if (img != null && !img.isEmpty()) {
            try {
                String b64 = img.contains(",") ? img.substring(img.indexOf(',') + 1) : img;
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                try (FileOutputStream fo = new FileOutputStream(new File(ctx.getFilesDir(), WidgetRender.HERO))) {
                    fo.write(bytes);
                }
            } catch (Exception ignored) {
            }
        }
        try {
            WidgetRender.updateAll(ctx);
        } catch (Exception ignored) {
        }
        call.resolve();
    }
}
