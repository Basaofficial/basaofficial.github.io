# Bash Tonal – R8 pravila

# Naš kod (mali, a JNI imena za LAME moraju ostati ista)
-keep class com.basa.bashtonal.** { *; }
-keepclasseswithmembernames class * { native <methods>; }

# NewPipe Extractor (koristi refleksiju, Rhino JavaScript i protobuf)
-keep class org.schabi.newpipe.extractor.** { *; }
-keep class org.mozilla.javascript.** { *; }
-keep class org.mozilla.classfile.ClassFileWriter
-keep class com.google.protobuf.** { *; }
-keep class com.grack.nanojson.** { *; }
-keep class org.jsoup.** { *; }
-keep class org.ocpsoft.prettytime.** { *; }

-dontwarn org.mozilla.javascript.**
-dontwarn javax.script.**
-dontwarn java.beans.**
-dontwarn jdk.dynalink.**
-dontwarn javax.lang.model.**
-dontwarn javax.annotation.**
-dontwarn org.jspecify.**
-dontwarn com.google.errorprone.**
-dontwarn org.slf4j.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-dontwarn re2j.**
-dontwarn com.google.re2j.**
-ignorewarnings

# Stack trace u greškama ostaje čitljiv
-keepattributes SourceFile,LineNumberTable,Signature,*Annotation*,InnerClasses,EnclosingMethod
