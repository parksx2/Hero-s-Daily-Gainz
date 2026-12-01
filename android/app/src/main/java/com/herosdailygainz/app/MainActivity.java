package com.herosdailygainz.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HomeWidgetPlugin.class); // 홈 화면 위젯 갱신용
        super.onCreate(savedInstanceState);
    }
}
