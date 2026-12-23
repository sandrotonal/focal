const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const WIDGET_PROVIDER_NAME = 'FocalWidgetProvider';
const TIMER_SERVICE_NAME = 'FocalTimerService';
const ALARM_RECEIVER_NAME = 'FocalTimerAlarmReceiver';

function writeFileEnsureDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

const withFocalAndroidWidget = (config) => {
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults;
    const permissions = manifest.manifest['uses-permission'] || [];
    const requiredPerms = [
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.WAKE_LOCK',
    ];
    for (const perm of requiredPerms) {
      if (!permissions.some((p) => p.$?.['android:name'] === perm)) {
        permissions.push({ $: { 'android:name': perm } });
      }
    }
    manifest.manifest['uses-permission'] = permissions;

    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);

    // 1. Home-screen AppWidgetProvider receiver
    const receivers = mainApp.receiver || [];
    const widgetReceiverName = `.${WIDGET_PROVIDER_NAME}`;
    if (!receivers.some((r) => r.$?.['android:name'] === widgetReceiverName)) {
      receivers.push({
        $: {
          'android:name': widgetReceiverName,
          'android:exported': 'true',
          'android:label': 'FOCAL',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/focal_widget_info',
            },
          },
        ],
      });
    }

    // 2. Exact-alarm completion BroadcastReceiver
    const alarmReceiverName = `.${ALARM_RECEIVER_NAME}`;
    if (!receivers.some((r) => r.$?.['android:name'] === alarmReceiverName)) {
      receivers.push({
        $: {
          'android:name': alarmReceiverName,
          'android:exported': 'false',
        },
      });
    }
    mainApp.receiver = receivers;

    // 3. Foreground Service for live ticking background countdown
    const services = mainApp.service || [];
    const serviceName = `.${TIMER_SERVICE_NAME}`;
    if (!services.some((s) => s.$?.['android:name'] === serviceName)) {
      services.push({
        $: {
          'android:name': serviceName,
          'android:exported': 'false',
          'android:foregroundServiceType': 'specialUse',
        },
        property: [
          {
            $: {
              'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
              'android:value': 'focus_timer_countdown',
            },
          },
        ],
      });
    }
    mainApp.service = services;

    return modConfig;
  });

  config = withMainApplication(config, (modConfig) => {
    const pkg = AndroidConfig.Package.getPackage(modConfig);
    let contents = modConfig.modResults.contents;
    if (!contents.includes('FocalWidgetPackage')) {
      if (contents.includes('import expo.modules.ApplicationLifecycleDispatcher')) {
        contents = contents.replace(
          'import expo.modules.ApplicationLifecycleDispatcher',
          `import ${pkg}.FocalWidgetPackage\nimport expo.modules.ApplicationLifecycleDispatcher`
        );
      } else {
        contents = `import ${pkg}.FocalWidgetPackage\n${contents}`;
      }
      if (contents.includes('PackageList(this).packages.apply {')) {
        contents = contents.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n              add(FocalWidgetPackage())'
        );
      }
      modConfig.modResults.contents = contents;
    }
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const pkg = AndroidConfig.Package.getPackage(modConfig);
      const root = modConfig.modRequest.platformProjectRoot;
      const projectRoot = modConfig.modRequest.projectRoot;
      const javaDir = path.join(root, 'app/src/main/java', ...pkg.split('.'));
      const resDir = path.join(root, 'app/src/main/res');

      // Copy transparent Focal brand logo, monochrome small icon, and widget preview image
      const assetCopies = [
        ['assets/focal-logo.png', 'drawable/focal_widget_logo.png'],
        ['assets/notification-icon.png', 'drawable/ic_focal_notif.png'],
        ['assets/focal-widget-preview.png', 'drawable/focal_widget_preview.png'],
      ];
      for (const [srcRel, destRel] of assetCopies) {
        const src = path.join(projectRoot, srcRel);
        const dest = path.join(resDir, destRel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, dest);
        }
      }

      writeFileEnsureDir(
        path.join(resDir, 'drawable/focal_widget_bg_dark.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="#111215" />
  <stroke android:width="1dp" android:color="#25272D" />
  <corners android:radius="22dp" />
</shape>
`
      );

      writeFileEnsureDir(
        path.join(resDir, 'drawable/focal_widget_bg_light.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="#FFFFFF" />
  <stroke android:width="1dp" android:color="#D2D2D7" />
  <corners android:radius="22dp" />
</shape>
`
      );

      writeFileEnsureDir(
        path.join(resDir, 'drawable/focal_widget_action_dark.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
  <solid android:color="#0A84FF" />
</shape>
`
      );

      writeFileEnsureDir(
        path.join(resDir, 'drawable/focal_widget_action_light.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
  <solid android:color="#007AFF" />
</shape>
`
      );

      writeFileEnsureDir(
        path.join(resDir, 'drawable/ic_focal_play.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="16dp"
  android:height="16dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#FFFFFF"
    android:pathData="M8,5.14v13.72c0,0.79 0.87,1.27 1.54,0.84l10.67,-6.86c0.61,-0.39 0.61,-1.29 0,-1.68L9.54,4.3C8.87,3.87 8,4.35 8,5.14z" />
</vector>
`
      );

      writeFileEnsureDir(
        path.join(resDir, 'drawable/ic_focal_pause.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="16dp"
  android:height="16dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#FFFFFF"
    android:pathData="M7,5h3.5v14H7V5zM13.5,5H17v14h-3.5V5z" />
</vector>
`
      );

      // Includes previewImage fallback for Android <12 and strict OEM pickers alongside previewLayout
      writeFileEnsureDir(
        path.join(resDir, 'xml/focal_widget_info.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:minWidth="140dp"
  android:minHeight="110dp"
  android:targetCellWidth="2"
  android:targetCellHeight="2"
  android:updatePeriodMillis="0"
  android:initialLayout="@layout/focal_widget"
  android:previewImage="@drawable/focal_widget_preview"
  android:previewLayout="@layout/focal_widget"
  android:resizeMode="horizontal|vertical"
  android:widgetCategory="home_screen" />
`
      );

      // Uses native Android <Chronometer> when running so the widget ticks live without JS IPC spam
      writeFileEnsureDir(
        path.join(resDir, 'layout/focal_widget.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/focal_widget_bg_dark"
  android:orientation="vertical"
  android:padding="15dp">

  <LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal">

    <ImageView
      android:id="@+id/widget_logo"
      android:layout_width="20dp"
      android:layout_height="20dp"
      android:contentDescription="Focal"
      android:scaleType="fitCenter"
      android:src="@drawable/focal_widget_logo" />

    <TextView
      android:id="@+id/widget_stage"
      android:layout_width="0dp"
      android:layout_height="wrap_content"
      android:layout_marginStart="8dp"
      android:layout_weight="1"
      android:letterSpacing="0.1"
      android:text="ODAK"
      android:textColor="#8E909B"
      android:textSize="10sp"
      android:textStyle="bold" />
  </LinearLayout>

  <LinearLayout
    android:layout_width="match_parent"
    android:layout_height="0dp"
    android:layout_weight="1"
    android:gravity="center_vertical"
    android:orientation="vertical">

    <TextView
      android:id="@+id/widget_time"
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:fontFamily="sans-serif-light"
      android:letterSpacing="-0.03"
      android:text="25:00"
      android:textColor="#F5F5F7"
      android:textSize="32sp" />

    <Chronometer
      android:id="@+id/widget_chronometer"
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:countDown="true"
      android:fontFamily="sans-serif-light"
      android:letterSpacing="-0.03"
      android:textColor="#F5F5F7"
      android:textSize="32sp"
      android:visibility="gone" />
  </LinearLayout>

  <LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal">

    <TextView
      android:id="@+id/widget_today"
      android:layout_width="0dp"
      android:layout_height="wrap_content"
      android:layout_weight="1"
      android:text="0 dk"
      android:textColor="#8E909B"
      android:textSize="12sp"
      android:textStyle="bold" />

    <FrameLayout
      android:id="@+id/widget_action_btn"
      android:layout_width="34dp"
      android:layout_height="34dp"
      android:background="@drawable/focal_widget_action_dark">

      <ImageView
        android:id="@+id/widget_action_icon"
        android:layout_width="16dp"
        android:layout_height="16dp"
        android:layout_gravity="center"
        android:contentDescription="Start or Pause"
        android:src="@drawable/ic_focal_play" />
    </FrameLayout>
  </LinearLayout>

</LinearLayout>
`
      );

      writeFileEnsureDir(
        path.join(javaDir, `${WIDGET_PROVIDER_NAME}.kt`),
        `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews

class ${WIDGET_PROVIDER_NAME} : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray
  ) {
    for (appWidgetId in appWidgetIds) {
      updateAppWidget(context, appWidgetManager, appWidgetId)
    }
  }

  companion object {
    private const val PREFS_NAME = "focal_widget_prefs"

    fun updateAll(context: Context) {
      try {
        val manager = AppWidgetManager.getInstance(context)
        val component = ComponentName(context, ${WIDGET_PROVIDER_NAME}::class.java)
        val ids = manager.getAppWidgetIds(component)
        for (id in ids) {
          updateAppWidget(context, manager, id)
        }
      } catch (_: Throwable) {
        // Never crash launcher IPC
      }
    }

    private fun updateAppWidget(
      context: Context,
      appWidgetManager: AppWidgetManager,
      appWidgetId: Int
    ) {
      try {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val systemNight = (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val theme = prefs.getString("theme", if (systemNight) "dark" else "light") ?: "dark"
        val isDark = theme == "dark"

        val todayText = prefs.getString("todayText", "0 dk") ?: "0 dk"
        val timeText = prefs.getString("remainingText", "25:00") ?: "25:00"
        val stageText = prefs.getString("stageLabel", "ODAK") ?: "ODAK"
        val isRunning = prefs.getBoolean("isRunning", false)
        val endAtMs = prefs.getLong("endAtMs", 0L)
        val nowMs = System.currentTimeMillis()
        val remainingMs = endAtMs - nowMs
        val canUseChronometer = isRunning && remainingMs > 1000L && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
        val effectiveTimeText = if (isRunning && remainingMs <= 0L) "00:00" else timeText
        val effectiveRunning = isRunning && remainingMs > 0L

        val views = RemoteViews(context.packageName, R.layout.focal_widget)
        views.setInt(
          R.id.widget_root,
          "setBackgroundResource",
          if (isDark) R.drawable.focal_widget_bg_dark else R.drawable.focal_widget_bg_light
        )
        views.setInt(
          R.id.widget_action_btn,
          "setBackgroundResource",
          if (isDark) R.drawable.focal_widget_action_dark else R.drawable.focal_widget_action_light
        )
        views.setImageViewResource(
          R.id.widget_action_icon,
          if (effectiveRunning) R.drawable.ic_focal_pause else R.drawable.ic_focal_play
        )

        val primaryColor = Color.parseColor(if (isDark) "#F5F5F7" else "#1D1D1F")
        val mutedColor = Color.parseColor(if (isDark) "#8E909B" else "#6E6E73")
        val accentColor = Color.parseColor(if (isDark) "#0A84FF" else "#007AFF")

        views.setTextColor(R.id.widget_today, mutedColor)
        views.setTextColor(R.id.widget_time, primaryColor)
        views.setTextColor(R.id.widget_chronometer, primaryColor)
        views.setTextColor(R.id.widget_stage, if (effectiveRunning) accentColor else mutedColor)

        views.setTextViewText(R.id.widget_today, todayText)
        views.setTextViewText(R.id.widget_stage, stageText)

        if (canUseChronometer) {
          val baseElapsedRealtime = SystemClock.elapsedRealtime() + remainingMs
          views.setViewVisibility(R.id.widget_time, View.GONE)
          views.setViewVisibility(R.id.widget_chronometer, View.VISIBLE)
          views.setChronometerCountDown(R.id.widget_chronometer, true)
          views.setChronometer(R.id.widget_chronometer, baseElapsedRealtime, "%s", true)
        } else {
          views.setChronometer(R.id.widget_chronometer, SystemClock.elapsedRealtime(), "%s", false)
          views.setViewVisibility(R.id.widget_chronometer, View.GONE)
          views.setViewVisibility(R.id.widget_time, View.VISIBLE)
          views.setTextViewText(R.id.widget_time, effectiveTimeText)
        }

        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("focal://toggle")).apply {
          setPackage(context.packageName)
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
          context,
          appWidgetId,
          intent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
        views.setOnClickPendingIntent(R.id.widget_action_btn, pendingIntent)

        appWidgetManager.updateAppWidget(appWidgetId, views)
      } catch (_: Throwable) {
        // Guard against launcher RemoteViews inflation edge cases
      }
    }
  }
}
`
      );

      // Exact completion BroadcastReceiver: posts high-priority alert with Focal brand largeIcon & stops FGS
      writeFileEnsureDir(
        path.join(javaDir, `${ALARM_RECEIVER_NAME}.kt`),
        `package ${pkg}

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationCompat

class ${ALARM_RECEIVER_NAME} : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    try {
      val finishTitle = intent.getStringExtra("finishTitle") ?: "Odak Seansı Tamamlandı"
      val finishBody = intent.getStringExtra("finishBody") ?: "Hedeflenen odak süresine ulaştın."

      // Immediately stop the ongoing foreground service so it never lingers after completion
      try {
        context.stopService(Intent(context, ${TIMER_SERVICE_NAME}::class.java))
      } catch (_: Throwable) {
      }

      // Reset widget running state to paused/ready
      try {
        val prefs = context.getSharedPreferences("focal_widget_prefs", Context.MODE_PRIVATE)
        prefs.edit().putBoolean("isRunning", false).putLong("endAtMs", 0L).apply()
        ${WIDGET_PROVIDER_NAME}.updateAll(context)
      } catch (_: Throwable) {
      }

      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val channelId = "focus-completion"
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        if (manager.getNotificationChannel(channelId) == null) {
          val channel = NotificationChannel(
            channelId,
            "Odak Seansları",
            NotificationManager.IMPORTANCE_HIGH
          ).apply {
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 250, 250, 250)
            lightColor = Color.parseColor("#0A84FF")
          }
          manager.createNotificationChannel(channel)
        }
      }

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      val contentPending = if (launchIntent != null) {
        PendingIntent.getActivity(
          context,
          9002,
          launchIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      } else null

      val largeLogo = try {
        BitmapFactory.decodeResource(context.resources, R.drawable.focal_widget_logo)
      } catch (_: Throwable) {
        null
      }

      val notification = NotificationCompat.Builder(context, channelId)
        .setSmallIcon(R.drawable.ic_focal_notif)
        .setLargeIcon(largeLogo)
        .setColor(Color.parseColor("#0A84FF"))
        .setContentTitle(finishTitle)
        .setContentText(finishBody)
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setAutoCancel(true)
        .setDefaults(NotificationCompat.DEFAULT_ALL)
        .apply {
          if (contentPending != null) setContentIntent(contentPending)
        }
        .build()

      manager.notify(9002, notification)
    } catch (_: Throwable) {
      // Safe receiver guard
    }
  }
}
`
      );

      // Real Android Foreground Service with live ticking Chronometer + Focal Large Icon + Exact Alarm
      writeFileEnsureDir(
        path.join(javaDir, `${TIMER_SERVICE_NAME}.kt`),
        `package ${pkg}

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.BitmapFactory
import android.graphics.Color
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class ${TIMER_SERVICE_NAME} : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val endAtMs = intent?.getLongExtra(EXTRA_END_AT_MS, 0L) ?: 0L
    val stageTitle = intent?.getStringExtra(EXTRA_STAGE_TITLE) ?: "FOCAL · Odak Aktif"
    val finishTitle = intent?.getStringExtra(EXTRA_FINISH_TITLE) ?: "Odak Seansı Tamamlandı"
    val finishBody = intent?.getStringExtra(EXTRA_FINISH_BODY) ?: "Hedeflenen odak süresine ulaştın."

    ensureOngoingChannel()

    // Always satisfy Android 8+ startForeground() contract even if endAtMs already elapsed
    val isExpired = endAtMs <= System.currentTimeMillis()
    val notification = buildOngoingNotification(stageTitle, if (isExpired) System.currentTimeMillis() else endAtMs)

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
    } catch (_: Throwable) {
      stopSelf()
      return START_NOT_STICKY
    }

    if (isExpired) {
      cancelScheduledAlarm(this)
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    scheduleCompletionAlarm(this, endAtMs, finishTitle, finishBody)
    return START_NOT_STICKY
  }

  private fun buildOngoingNotification(stageTitle: String, endAtMs: Long): android.app.Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      this.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    }
    val contentPending = if (launchIntent != null) {
      PendingIntent.getActivity(
        this,
        NOTIFICATION_ID,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    } else null

    val largeLogo = try {
      BitmapFactory.decodeResource(resources, R.drawable.focal_widget_logo)
    } catch (_: Throwable) {
      null
    }

    return NotificationCompat.Builder(this, CHANNEL_ONGOING)
      .setSmallIcon(R.drawable.ic_focal_notif)
      .setLargeIcon(largeLogo)
      .setColor(Color.parseColor("#0A84FF"))
      .setContentTitle(stageTitle)
      .setWhen(endAtMs)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
          setChronometerCountDown(true)
        }
        if (contentPending != null) {
          setContentIntent(contentPending)
        }
      }
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .build()
  }

  override fun onDestroy() {
    super.onDestroy()
  }

  private fun ensureOngoingChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (manager.getNotificationChannel(CHANNEL_ONGOING) == null) {
        val channel = NotificationChannel(
          CHANNEL_ONGOING,
          "Aktif Odak Durumu",
          NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
          setSound(null, null)
          enableVibration(false)
          setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
      }
    }
  }

  companion object {
    const val CHANNEL_ONGOING = "focus-ongoing"
    const val NOTIFICATION_ID = 9001
    const val COMPLETION_NOTIFICATION_ID = 9002
    const val ACTION_START = "${pkg}.ACTION_START_TIMER"
    const val EXTRA_END_AT_MS = "endAtMs"
    const val EXTRA_STAGE_TITLE = "stageTitle"
    const val EXTRA_FINISH_TITLE = "finishTitle"
    const val EXTRA_FINISH_BODY = "finishBody"

    private fun buildAlarmPendingIntent(
      context: Context,
      finishTitle: String,
      finishBody: String
    ): PendingIntent {
      val alarmIntent = Intent(context, ${ALARM_RECEIVER_NAME}::class.java).apply {
        putExtra("finishTitle", finishTitle)
        putExtra("finishBody", finishBody)
      }
      return PendingIntent.getBroadcast(
        context,
        9003,
        alarmIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    fun scheduleCompletionAlarm(
      context: Context,
      endAtMs: Long,
      finishTitle: String,
      finishBody: String
    ) {
      try {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pending = buildAlarmPendingIntent(context, finishTitle, finishBody)
        val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          alarmManager.canScheduleExactAlarms()
        } else {
          true
        }

        if (canExact) {
          val showIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
            PendingIntent.getActivity(
              context,
              9004,
              it,
              PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
          }
          if (showIntent != null) {
            alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(endAtMs, showIntent), pending)
          } else {
            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAtMs, pending)
          }
        } else {
          alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAtMs, pending)
        }
      } catch (_: Throwable) {
        // Safe fallback if OEM restricts exact alarms
      }
    }

    fun cancelScheduledAlarm(context: Context) {
      try {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pending = buildAlarmPendingIntent(context, "", "")
        alarmManager.cancel(pending)
      } catch (_: Throwable) {
      }
    }
  }
}
`
      );

      writeFileEnsureDir(
        path.join(javaDir, 'FocalWidgetModule.kt'),
        `package ${pkg}

import android.content.Context
import android.content.Intent
import android.os.Build
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class FocalWidgetModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "FocalWidgetModule"

  @ReactMethod
  fun updateWidget(
    todayText: String,
    remainingText: String,
    stageLabel: String,
    ctaLabel: String,
    theme: String,
    isRunning: Boolean,
    endAtMs: Double
  ) {
    try {
      val prefs = reactContext.getSharedPreferences("focal_widget_prefs", Context.MODE_PRIVATE)
      prefs.edit()
        .putString("todayText", todayText)
        .putString("remainingText", remainingText)
        .putString("stageLabel", stageLabel)
        .putString("ctaLabel", ctaLabel)
        .putString("theme", theme)
        .putBoolean("isRunning", isRunning)
        .putLong("endAtMs", endAtMs.toLong())
        .apply()
      ${WIDGET_PROVIDER_NAME}.updateAll(reactContext)
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun startForegroundTimer(
    endAtMs: Double,
    stageTitle: String,
    finishTitle: String,
    finishBody: String
  ) {
    try {
      val intent = Intent(reactContext, ${TIMER_SERVICE_NAME}::class.java).apply {
        action = ${TIMER_SERVICE_NAME}.ACTION_START
        putExtra(${TIMER_SERVICE_NAME}.EXTRA_END_AT_MS, endAtMs.toLong())
        putExtra(${TIMER_SERVICE_NAME}.EXTRA_STAGE_TITLE, stageTitle)
        putExtra(${TIMER_SERVICE_NAME}.EXTRA_FINISH_TITLE, finishTitle)
        putExtra(${TIMER_SERVICE_NAME}.EXTRA_FINISH_BODY, finishBody)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        reactContext.startForegroundService(intent)
      } else {
        reactContext.startService(intent)
      }
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun stopForegroundTimer() {
    try {
      ${TIMER_SERVICE_NAME}.cancelScheduledAlarm(reactContext)
      val manager = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
      manager.cancel(${TIMER_SERVICE_NAME}.COMPLETION_NOTIFICATION_ID)
      reactContext.stopService(Intent(reactContext, ${TIMER_SERVICE_NAME}::class.java))
    } catch (_: Throwable) {
    }
  }
}
`
      );

      writeFileEnsureDir(
        path.join(javaDir, 'FocalWidgetPackage.kt'),
        `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class FocalWidgetPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(FocalWidgetModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`
      );

      return modConfig;
    },
  ]);

  return config;
};

module.exports = withFocalAndroidWidget;
