package com.herosdailygainz.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HomeWidgetPlugin.class); // 홈 화면 위젯 갱신용
        super.onCreate(savedInstanceState);
        // 카카오톡 공유(JavaScript SDK)는 intent:// · kakaolink:// 주소로 카카오톡을 열어요.
        // 웹뷰는 이런 주소를 직접 못 열어서 여기서 받아 앱(카카오톡)으로 넘겨요.
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("intent:") || url.startsWith("kakaolink:") || url.startsWith("kakaotalk:")) {
                    openExternal(url);
                    return true;
                }
                return super.shouldOverrideUrlLoading(view, request);
            }
        });
    }

    private void openExternal(String url) {
        try {
            Intent intent = url.startsWith("intent:")
                ? Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                : new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.setComponent(null);
            intent.setSelector(null);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            // 카카오톡이 없으면 스토어로
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.kakao.talk")));
            } catch (Exception ignored) { }
        } catch (Exception ignored) { }
    }
}
