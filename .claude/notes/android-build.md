# Android build on this Windows PC (read when building or running the Android app)
- Env: JAVA_HOME=D:/Dev/jdk/jdk-21.0.12.1+1, ANDROID_HOME=D:/Dev/android-sdk, plus PUBLIC_SUPABASE_URL and
  PUBLIC_SUPABASE_PUBLISHABLE_KEY from `gh variable get` (babel inlines them into the bundle).
- Build from a short drive: `subst W: D:\Dev\haseebahmad1521-alt\wealthline` (gone after a reboot), then in W:\android
  `./gradlew assembleRelease -PreactNativeArchitectures=x86_64` for the emulator. From D: the CMake object paths pass 260 chars.
- metro.config.cjs maps W: back to D: (root, Uniwind loaded by real path, origins rewritten); without it Uniwind's
  `react-native` wrapper imports itself and the app dies on start with "Cannot read property 'create' of undefined".
- Gradle does not rebuild the JS bundle after a Metro config change: delete android/app/build/generated/assets/react first.
- Emulator: AVD wl35; `adb install -r android/app/build/outputs/apk/release/app-release.apk`,
  `adb shell am start -n no.arctim.wealthline/.MainActivity`, errors via `adb logcat -s ReactNativeJS:*`.
- Map a crash: the stack's @1:<col> through android/app/build/generated/sourcemaps/react/release/index.android.bundle.map
  (source-map package, line 1).
- Hermes lacks Intl.DisplayNames (use src/lib/country-names.ts) and has a read-only URL (index.js loads InitializeCore,
  then react-native-url-polyfill; keep that order).
- Long Gradle runs get cut off by Pubbi restarts: run them in the background and log to a file.
- react-native-svg's <Image> on Android loads unreliably (most globe bubbles stayed empty, onLoad never reached JS): draw photos as RN views (Portrait) over the Svg instead.
- Emulator network can be down after a cold boot ("Couldn't load this."): `adb shell svc wifi disable/enable` and `svc data` fixes it. Animations off (`settings put global *_animation_scale 0`) stops the globe spin for tap tests; set them back to 1.
- three.js needs @babel/plugin-transform-class-static-block in babel.config.js (static class blocks); without it Metro fails at createBundleReleaseJsAndAssets.
- Owner's phone (Wi-Fi debugging): pair by QR, not code (codes expire before they arrive). QR text `WIFI:T:ADB;S:wl-pair;P:417263;;`, then `adb pair <ip:port of _adb-tls-pairing wl-pair>` from `adb mdns services`, then `adb connect` its _adb-tls-connect address.
