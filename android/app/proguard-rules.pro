# MacroFlow R8 / ProGuard Rules — Capacitor 8 + AndroidX Health Connect

-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep Capacitor bridge, plugins, and @PluginMethod entrypoints
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
}

# Keep MacroFlow native plugins and activities
-keep class com.macroflow.nutrition.** { *; }

# Keep AndroidX Health Connect client & IPC/protobuf records
-keep class androidx.health.connect.** { *; }
-dontwarn androidx.health.connect.**
-dontwarn com.google.errorprone.annotations.**
