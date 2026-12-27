package com.volpesla.oryth;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.URLUtil;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(result);
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String downloadUrl = call.getString("url");
        if (downloadUrl == null || !URLUtil.isHttpsUrl(downloadUrl)) {
            call.reject("آدرس دانلود معتبر نیست.");
            return;
        }
        try {
            URL parsed = new URL(downloadUrl);
            String host = parsed.getHost().toLowerCase();
            if (!host.equals("nyfkbsrgvqwhrdotanuy.supabase.co")
                || !parsed.getPath().startsWith("/storage/v1/object/sign/oryth-updates/")) {
                call.reject("دانلود فقط از فضای خصوصی به‌روزرسانی ORYTH مجاز است.");
                return;
            }
        } catch (Exception error) {
            call.reject("آدرس دانلود معتبر نیست.");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection connection = null;
            File apkFile = null;
            try {
                URL url = new URL(downloadUrl);
                connection = (HttpURLConnection) url.openConnection();
                connection.setInstanceFollowRedirects(true);
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(60000);
                connection.setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream");
                connection.connect();

                URL finalUrl = connection.getURL();
                String finalHost = finalUrl.getHost().toLowerCase();
                if (!"https".equalsIgnoreCase(finalUrl.getProtocol())
                    || !finalHost.equals("nyfkbsrgvqwhrdotanuy.supabase.co")
                    || !finalUrl.getPath().startsWith("/storage/v1/object/sign/oryth-updates/")) {
                    throw new Exception("مقصد دانلود معتبر نیست.");
                }
                int status = connection.getResponseCode();
                if (status < 200 || status >= 300) {
                    throw new Exception("دانلود نسخهٔ جدید ناموفق بود (HTTP " + status + ").");
                }
                long length = connection.getContentLengthLong();
                if (length > 150L * 1024L * 1024L) {
                    throw new Exception("حجم فایل از حد مجاز بیشتر است.");
                }

                File updateDir = new File(getContext().getCacheDir(), "updates");
                if (!updateDir.exists() && !updateDir.mkdirs()) {
                    throw new Exception("فضای موقت برای دریافت فایل ساخته نشد.");
                }
                apkFile = new File(updateDir, "ORYTH-update.apk");
                File tempFile = new File(updateDir, "ORYTH-update.apk.part");
                long total = 0;
                byte[] buffer = new byte[64 * 1024];
                try (InputStream input = connection.getInputStream();
                     FileOutputStream output = new FileOutputStream(tempFile)) {
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        total += count;
                        if (total > 150L * 1024L * 1024L) {
                            throw new Exception("حجم فایل از حد مجاز بیشتر است.");
                        }
                        output.write(buffer, 0, count);
                    }
                    output.flush();
                }
                if (total < 1024 || (length > 0 && total != length)) {
                    throw new Exception("فایل APK ناقص دریافت شد.");
                }
                if (apkFile.exists() && !apkFile.delete()) {
                    throw new Exception("فایل قبلی پاک نشد.");
                }
                if (!tempFile.renameTo(apkFile)) {
                    throw new Exception("ذخیرهٔ فایل APK ناموفق بود.");
                }

                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(installIntent);
                        call.resolve();
                    } catch (Exception error) {
                        call.reject("باز کردن نصب‌کنندهٔ اندروید ممکن نشد.", error);
                    }
                });
            } catch (Exception error) {
                if (apkFile != null && apkFile.exists()) apkFile.delete();
                call.reject(error.getMessage() == null ? "دریافت یا آماده‌سازی APK ناموفق بود." : error.getMessage(), error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdown();
        super.handleOnDestroy();
    }
}
