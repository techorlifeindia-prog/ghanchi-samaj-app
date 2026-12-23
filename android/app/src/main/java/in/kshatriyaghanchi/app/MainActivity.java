package in.kshatriyaghanchi.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private boolean lightStatusIcons = true;
    private boolean statusBarVisible = true;
    private String pendingContactCallbackId = null;
    private String pendingSpeechCallbackId = null;
    private String pendingSpeechLang = "hi-IN";

    private final ActivityResultLauncher<String> micPermissionLauncher =
        registerForActivityResult(new ActivityResultContracts.RequestPermission(), isGranted -> {
            String cbId = pendingSpeechCallbackId;
            if (isGranted) {
                launchSpeechRecognizer(cbId, pendingSpeechLang);
            } else {
                pendingSpeechCallbackId = null;
                boolean permanent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    && !shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO);
                if (cbId != null) dispatchSpeechResult(cbId, permanent ? "denied_permanent" : "denied", "");
            }
        });

    private final ActivityResultLauncher<Intent> speechLauncher =
        registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            String cbId = pendingSpeechCallbackId;
            pendingSpeechCallbackId = null;
            if (cbId == null) return;

            String spoken = "";
            if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty() && matches.get(0) != null) {
                    spoken = matches.get(0).trim();
                }
            }
            dispatchSpeechResult(cbId, spoken.isEmpty() ? "cancelled" : "ok", spoken);
        });

    private void launchSpeechRecognizer(String cbId, String lang) {
        if (cbId == null) return;
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang != null && !lang.isEmpty() ? lang : "hi-IN");
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "बोलिए...");
            speechLauncher.launch(intent);
        } catch (Exception e) {
            pendingSpeechCallbackId = null;
            dispatchSpeechResult(cbId, "unavailable", "");
        }
    }

    private void dispatchSpeechResult(String cbId, String status, String text) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("status", status);
            payload.put("text", text);
            String js = "window.__gsaResolveSpeech && window.__gsaResolveSpeech("
                + JSONObject.quote(cbId) + "," + payload.toString() + ");";
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(js, null);
                }
            });
        } catch (Exception ignored) {}
    }

    private final ActivityResultLauncher<Intent> contactPickerLauncher =
        registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            String cbId = pendingContactCallbackId;
            pendingContactCallbackId = null;
            if (cbId == null) return;

            String phone = "";
            String name = "";
            boolean cancelled = true;

            if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
                Uri contactUri = result.getData().getData();
                String[] projection = new String[] {
                    ContactsContract.CommonDataKinds.Phone.NUMBER,
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME
                };
                try (Cursor cursor = getContentResolver().query(contactUri, projection, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        String rawNumber = cursor.getString(0);
                        String rawName = cursor.getString(1);
                        String digits = rawNumber != null ? rawNumber.replaceAll("\\D", "") : "";
                        phone = digits.length() > 10 ? digits.substring(digits.length() - 10) : digits;
                        name = rawName != null ? rawName.trim() : "";
                        cancelled = phone.isEmpty() && name.isEmpty();
                    }
                } catch (Exception ignored) {}
            }

            dispatchContactResult(cbId, phone, name, cancelled);
        });

    private void dispatchContactResult(String cbId, String phone, String name, boolean cancelled) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("phone", phone);
            payload.put("name", name);
            payload.put("cancelled", cancelled);
            String js = "window.__gsaResolveContact && window.__gsaResolveContact("
                + JSONObject.quote(cbId) + "," + payload.toString() + ");";
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(js, null);
                }
            });
        } catch (Exception ignored) {}
    }

    private class SystemBarBridge {
        @JavascriptInterface
        public void setLightStatus(final boolean light) {
            runOnUiThread(() -> {
                lightStatusIcons = light;
                Window window = getWindow();
                WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
                if (controller != null) {
                    controller.setAppearanceLightStatusBars(light);
                }
            });
        }

        @JavascriptInterface
        public void setStatusBarVisible(final boolean visible) {
            runOnUiThread(() -> {
                statusBarVisible = visible;
                Window window = getWindow();
                WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
                if (controller != null) {
                    if (visible) {
                        controller.show(WindowInsetsCompat.Type.statusBars());
                    } else {
                        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                        controller.hide(WindowInsetsCompat.Type.statusBars());
                    }
                }
            });
        }
    }

    private class ContactsBridge {
        @JavascriptInterface
        public void pickContact(final String callbackId) {
            runOnUiThread(() -> {
                pendingContactCallbackId = callbackId;
                try {
                    Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
                    contactPickerLauncher.launch(intent);
                } catch (Exception e) {
                    String cbId = pendingContactCallbackId;
                    pendingContactCallbackId = null;
                    if (cbId != null) dispatchContactResult(cbId, "", "", true);
                }
            });
        }
    }

    private class VoiceBridge {
        @JavascriptInterface
        public void startListening(final String callbackId, final String lang) {
            runOnUiThread(() -> {
                pendingSpeechCallbackId = callbackId;
                pendingSpeechLang = lang != null && !lang.isEmpty() ? lang : "hi-IN";
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    launchSpeechRecognizer(callbackId, pendingSpeechLang);
                } else {
                    micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO);
                }
            });
        }

        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null));
                    startActivity(intent);
                } catch (Exception ignored) {}
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new SystemBarBridge(), "AndroidSystemBar");
            getBridge().getWebView().addJavascriptInterface(new ContactsBridge(), "AndroidContacts");
            getBridge().getWebView().addJavascriptInterface(new VoiceBridge(), "AndroidSpeech");
        }
        applyFullScreenImmersive();
        getWindow().getDecorView().post(this::applyFullScreenImmersive);
    }

    @Override
    public void onResume() {
        super.onResume();
        applyFullScreenImmersive();
        getWindow().getDecorView().post(this::applyFullScreenImmersive);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyFullScreenImmersive();
        }
    }

    private void applyFullScreenImmersive() {
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            if (statusBarVisible) {
                controller.show(WindowInsetsCompat.Type.statusBars());
            } else {
                controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsetsCompat.Type.statusBars());
            }
            controller.setAppearanceLightStatusBars(lightStatusIcons);
            controller.setAppearanceLightNavigationBars(true);
        }

        View content = findViewById(android.R.id.content);
        if (content != null) {
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                Insets cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
                int topInset = Math.max(bars.top, cutout.top);
                v.setPadding(bars.left, 0, bars.right, 0);
                return new WindowInsetsCompat.Builder(insets)
                    .setInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(),
                        Insets.of(0, topInset, 0, bars.bottom)
                    )
                    .build();
            });
            ViewCompat.requestApplyInsets(content);
        }
    }
}
