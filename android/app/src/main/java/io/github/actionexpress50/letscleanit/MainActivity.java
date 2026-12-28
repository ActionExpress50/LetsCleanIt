package io.github.actionexpress50.letscleanit;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Od téhle šířky kratší strany (dp) je to tablet nebo rozložený skládací telefon. */
    private static final int LARGE_SCREEN_DP = 600;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        updateOrientation(getResources().getConfiguration());
        super.onCreate(savedInstanceState);
        drawAroundCutout();
        // Tlačítko / gesto Zpět obsluhuje hra sama přes plugin @capacitor/app (src/core/backButton.ts):
        // na úvodu a na mapě hru zavře, v místnosti nic neudělá.
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        updateOrientation(newConfig);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /**
     * Na telefonu se hraje jen naležato (nastojato by hra byla maličká). Na velké obrazovce se hra otáčí
     * a mění velikost volně, jak to chce Google Play a jak si to Android 16+ stejně vynutí.
     */
    private void updateOrientation(Configuration config) {
        // V rozděleném okně je smallestScreenWidthDp rozměr okna, ne obrazovky, a orientace se stejně neřídí námi.
        if (isInMultiWindowMode()) return;
        int wanted =
            config.smallestScreenWidthDp >= LARGE_SCREEN_DP
                ? ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        if (getRequestedOrientation() != wanted) setRequestedOrientation(wanted);
    }

    /**
     * Barva pozadí hry sahá i k výřezu pro kameru. Od Androidu 15 to tak je samo.
     * Schválně ne přes EdgeToEdge.enable() ani WindowCompat.enableEdgeToEdge(): obě uvnitř volají zastaralé
     * setStatusBarColor() a spol., na které Google Play upozorňuje, a barvy lišt hra nepotřebuje (lišty jsou schované).
     */
    private void drawAroundCutout() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
        WindowManager.LayoutParams attrs = getWindow().getAttributes();
        attrs.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        getWindow().setAttributes(attrs);
    }

    /** Celá obrazovka: lišty se schovají, tahem od okraje se na chvíli ukážou a zase zmizí. */
    private void hideSystemBars() {
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }
}
