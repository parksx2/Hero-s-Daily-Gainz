package com.example.fitquest;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.RemoteViews;
import java.io.File;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

// 홈 화면 위젯 3종(작게 2x2 / 가로 4x1 / 크게 4x2)을 그림.
// 날짜가 바뀌어도 앱을 안 열면 값이 안 바뀌니까, '오늘' 관련 표시는 여기서 현재 날짜로 다시 계산함
public class WidgetRender {
    static final String PREFS = "dukgeun_widget";
    static final String HERO = "widget_hero.png";
    static final int KIND_SMALL = 0, KIND_WIDE = 1, KIND_LARGE = 2, KIND_TINY = 3;
    static final int[] DAY_IDS = { R.id.w_d0, R.id.w_d1, R.id.w_d2, R.id.w_d3, R.id.w_d4, R.id.w_d5, R.id.w_d6 };

    public static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        Class<?>[] cls = { WidgetSmall.class, WidgetWide.class, WidgetLarge.class, WidgetTiny.class };
        for (int k = 0; k < cls.length; k++) {
            int[] ids = m.getAppWidgetIds(new ComponentName(ctx, cls[k]));
            for (int id : ids) render(ctx, m, id, k);
        }
    }

    static int restIdx(LocalDate d) { // 0=일 ~ 6=토 (웹과 같은 번호)
        return d.getDayOfWeek().getValue() % 7;
    }

    public static void render(Context ctx, AppWidgetManager m, int id, int kind) {
        int layout = kind == KIND_TINY ? R.layout.widget_tiny : kind == KIND_SMALL ? R.layout.widget_small : kind == KIND_WIDE ? R.layout.widget_wide : R.layout.widget_large;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layout);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.w_root, pi);

        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONObject d;
        try {
            d = new JSONObject(sp.getString("data", "{}"));
        } catch (Exception e) {
            d = new JSONObject();
        }
        if (!d.has("lv")) {
            v.setTextViewText(R.id.w_status, kind == KIND_TINY ? "앱을 열어주세요" : "앱을 한 번 열어주세요");
            m.updateAppWidget(id, v);
            return;
        }

        LocalDate today = LocalDate.now();
        Set<String> done = new HashSet<>();
        JSONArray da = d.optJSONArray("done");
        if (da != null) for (int i = 0; i < da.length(); i++) done.add(da.optString(i));
        Set<Integer> rest = new HashSet<>();
        JSONArray ra = d.optJSONArray("rest");
        if (ra != null) for (int i = 0; i < ra.length(); i++) rest.add(ra.optInt(i));

        boolean dead = d.optBoolean("dead", false);
        boolean todayDone = done.contains(today.toString());
        boolean todayRest = rest.contains(restIdx(today));

        // 체력 감소까지 남은 날 (휴식일 제외)
        int decayLeft = 99;
        try {
            LocalDate last = LocalDate.parse(d.optString("last", today.toString()));
            int gap = 0;
            for (LocalDate x = last.plusDays(1); !x.isAfter(today); x = x.plusDays(1)) if (!rest.contains(restIdx(x))) gap++;
            decayLeft = d.optInt("grace", 3) - gap;
        } catch (Exception ignored) {
        }

        String status;
        int statusColor;
        if (dead) { status = "💀 쓰러짐 · 부활 필요"; statusColor = 0xFFFF6B6B; }
        else if (todayDone) { status = "✔ 오늘 운동 완료!"; statusColor = 0xFF8EE06B; }
        else if (todayRest) { status = "💤 오늘은 휴식일"; statusColor = 0xFF9FB6E0; }
        else if (decayLeft <= 0) { status = "⚠ 체력이 줄고 있어요!"; statusColor = 0xFFFF6B6B; }
        else { status = "⚔ 오늘 운동하러 가요"; statusColor = 0xFFF7C548; }
        v.setTextColor(R.id.w_status, statusColor);
        int streak = d.optInt("streak", 0);
        if (kind == KIND_TINY) {
            // 1x1: 상태 아이콘 + 연속 주
            v.setTextViewText(R.id.w_status, status.substring(0, status.indexOf(' ')) + " 🔥" + streak + "주");
        } else {
            v.setTextViewText(R.id.w_status, status);
        }

        // 주간 목표는 월요일 시작 주 기준 (앱의 주간 연속 기록과 같음)
        LocalDate mon = today.with(DayOfWeek.MONDAY);
        int weekDone = mon.toString().equals(d.optString("weekMon")) ? d.optInt("weekDone", 0) : 0;
        int weekNeed = d.optInt("weekNeed", 0);
        if (kind != KIND_TINY) {
            v.setTextViewText(R.id.w_streak, "🔥 " + streak + "주 연속");
            v.setTextViewText(R.id.w_week, (kind == KIND_LARGE ? "주간 목표 " : "목표 ") + Math.min(weekDone, weekNeed) + "/" + weekNeed);
            v.setTextColor(R.id.w_week, weekNeed > 0 && weekDone >= weekNeed ? 0xFFF7C548 : 0xFFE8DCC8);
            String lv = "Lv." + d.optInt("lv", 1) + (d.optInt("reb", 0) > 0 ? " ★" + d.optInt("reb", 0) : "");
            v.setTextViewText(R.id.w_lv, kind == KIND_LARGE ? lv + " " + d.optString("nick") + " · " + d.optString("title") : lv);
        }

        File f = new File(ctx.getFilesDir(), HERO);
        if (f.exists()) {
            Bitmap b = BitmapFactory.decodeFile(f.getAbsolutePath());
            if (b != null) v.setImageViewBitmap(R.id.w_hero, b);
        }

        // 요일 칸: 일요일 시작 (앱 달력과 같음). ✔ 운동한 날 / 파란 칸 휴식일 / 빨간 칸 빠진 날 / 금색 테두리 오늘
        if (kind != KIND_TINY) {
            LocalDate sun = today.minusDays(restIdx(today));
            String[] wd = { "일", "월", "화", "수", "목", "금", "토" };
            for (int i = 0; i < 7; i++) {
                LocalDate x = sun.plusDays(i);
                boolean isDone = done.contains(x.toString());
                boolean isRest = rest.contains(i);
                int bg;
                if (isDone) bg = R.drawable.w_day_done;
                else if (x.equals(today)) bg = R.drawable.w_day_today;
                else if (isRest) bg = R.drawable.w_day_rest;
                else if (x.isBefore(today)) bg = R.drawable.w_day_miss;
                else bg = R.drawable.w_day_future;
                v.setInt(DAY_IDS[i], "setBackgroundResource", bg);
                v.setTextViewText(DAY_IDS[i], isDone ? "✔" : wd[i]);
                v.setTextColor(DAY_IDS[i], isDone ? 0xFFFFFFFF : isRest ? 0xFFB9CCF0 : x.isBefore(today) ? 0xFFE8A0A0 : 0xFFE8DCC8);
            }
        }

        if (kind == KIND_LARGE) {
            int hp = d.optInt("hp", 0), hpMax = Math.max(1, d.optInt("hpMax", 100));
            int xp = d.optInt("xp", 0), xpNext = d.optInt("xpNext", 0);
            v.setProgressBar(R.id.w_hp, hpMax, hp, false);
            v.setTextViewText(R.id.w_hp_t, hp + "/" + hpMax);
            v.setProgressBar(R.id.w_xp, Math.max(1, xpNext), xpNext > 0 ? xp : 1, false);
            v.setTextViewText(R.id.w_xp_t, xpNext > 0 ? xp + "/" + xpNext : "MAX");
            v.setTextViewText(R.id.w_gold, "💰 " + d.optInt("gold", 0) + "G  🛡" + d.optInt("shields", 0));
            String decay;
            if (dead) decay = "부활하지 않으면 매일 Lv -1";
            else if (todayDone || decayLeft >= 99) decay = "체력 감소 걱정 없음";
            else if (decayLeft > 0) decay = "체력 감소까지 " + decayLeft + "일";
            else decay = "매일 체력이 줄고 있어요";
            v.setTextViewText(R.id.w_decay, decay);
            v.setTextColor(R.id.w_decay, !dead && (todayDone || decayLeft > 1) ? 0xFFB8A99A : 0xFFFF6B6B);
        }
        m.updateAppWidget(id, v);
    }
}
