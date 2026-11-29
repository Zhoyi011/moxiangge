package com.moxiangge.app;

import android.os.Bundle;
import android.view.KeyEvent;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VolumeKeyPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (VolumeKeyPlugin.handleHardwareKeyEvent(event)) {
            return true;
        }
        return super.dispatchKeyEvent(event);
    }
}
