package com.moxiangge.app;

import android.view.KeyEvent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;

@CapacitorPlugin(name = "VolumeKey")
public class VolumeKeyPlugin extends Plugin {
    private static volatile boolean captureEnabled = false;
    private static volatile WeakReference<VolumeKeyPlugin> activeInstance = new WeakReference<>(null);

    @Override
    public void load() {
        super.load();
        activeInstance = new WeakReference<>(this);
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        // Release hardware volume interception whenever app goes to background
        captureEnabled = false;
    }

    @Override
    protected void handleOnDestroy() {
        captureEnabled = false;
        VolumeKeyPlugin current = activeInstance.get();
        if (current == this) {
            activeInstance.clear();
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void setCaptureEnabled(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled", false);
        captureEnabled = Boolean.TRUE.equals(enabled);
        JSObject result = new JSObject();
        result.put("enabled", captureEnabled);
        call.resolve(result);
    }

    @PluginMethod
    public void getCaptureEnabled(PluginCall call) {
        JSObject result = new JSObject();
        result.put("enabled", captureEnabled);
        call.resolve(result);
    }

    public static boolean isCaptureEnabled() {
        return captureEnabled && activeInstance.get() != null;
    }

    public static boolean handleHardwareKeyEvent(KeyEvent event) {
        if (!isCaptureEnabled() || event == null) {
            return false;
        }

        int keyCode = event.getKeyCode();
        if (keyCode != KeyEvent.KEYCODE_VOLUME_DOWN && keyCode != KeyEvent.KEYCODE_VOLUME_UP) {
            return false;
        }

        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            // Turn one page per press, and throttle long-press repeats
            if (event.getRepeatCount() == 0 || event.getRepeatCount() % 3 == 0) {
                VolumeKeyPlugin plugin = activeInstance.get();
                if (plugin != null) {
                    JSObject payload = new JSObject();
                    payload.put("direction", keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ? "next" : "prev");
                    payload.put("keyCode", keyCode);
                    plugin.notifyListeners("volumeKeyPressed", payload);
                }
            }
        }

        // Consume both ACTION_DOWN and ACTION_UP so Android does not alter system volume or show the volume HUD
        return true;
    }
}
