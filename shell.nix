{ pkgs ? import <nixpkgs> {
    config = {
      allowUnfree = true;
      android_sdk.accept_license = true;
    };
  }
, withEmulatorImages ? false
}:

# ==============================================================================
# Quests — NixOS Android (SDK 36 / Live Updates) + Tauri v2 Development Shell
# ==============================================================================
# NOTE: If your local <nixpkgs> channel does not yet ship platform "36" or
# build-tools "36.0.0" in `androidenv.composeAndroidPackages`, you can either:
#   1. Update your nixpkgs channel (`nix-channel --update nixpkgs`), OR
#   2. Pin `tadfisher/android-nixpkgs` in a flake.nix / fetchTarball overlay:
#        android-nixpkgs = fetchTarball "https://github.com/tadfisher/android-nixpkgs/archive/main.tar.gz";
#        androidSdk = (import android-nixpkgs { inherit pkgs; }).sdk (sdkPkgs: with sdkPkgs; [
#          cmdline-tools-latest platform-tools build-tools-36-0-0 platforms-36 ndk-27-2-12479018
#        ]);
# ==============================================================================

let
  androidComposition = pkgs.androidenv.composeAndroidPackages {
    cmdLineToolsVersion = "13.0";
    platformToolsVersion = "35.0.2";
    buildToolsVersions = [ "35.0.0" "36.0.0" ];
    platformVersions = [ "35" "36" ];
    includeNDK = true;
    ndkVersions = [ "27.2.12479018" ];
    includeEmulator = withEmulatorImages;
    includeSystemImages = withEmulatorImages;
    systemImageTypes = [ "google_apis_playstore" ];
    abiVersions = [ "arm64-v8a" "x86_64" ];
    useGoogleAPIs = true;
  };

  androidSdk = androidComposition.androidsdk;
  androidSdkRoot = "${androidSdk}/libexec/android-sdk";
  javaPkg = pkgs.jdk17;
in
pkgs.mkShell {
  name = "quests-android-tauri";

  nativeBuildInputs = with pkgs; [
    pkg-config
    rustup
    bun
    nodejs_22
    gradle
    javaPkg
    androidSdk
    android-tools
  ];

  buildInputs = with pkgs; [
    at-spi2-atk
    atkmm
    cairo
    gdk-pixbuf
    glib
    gobject-introspection
    gtk3
    harfbuzz
    librsvg
    libsoup_3
    openssl
    pango
    webkitgtk_4_1
    xz
  ];

  JAVA_HOME = "${javaPkg}";
  ANDROID_HOME = androidSdkRoot;
  ANDROID_SDK_ROOT = androidSdkRoot;
  NDK_HOME = "${androidSdkRoot}/ndk/27.2.12479018";
  RUST_BACKTRACE = "1";

  # Ensure dynamically-linked Maven aapt2 is overridden with the Nix-patched binary and prefer IPv4
  GRADLE_OPTS = "-Djava.net.preferIPv4Stack=true -Dorg.gradle.project.android.aapt2FromMavenOverride=${androidSdkRoot}/build-tools/36.0.0/aapt2";

  shellHook = ''
    export PATH="$HOME/.cargo/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
    export LD_LIBRARY_PATH="${pkgs.xz.out}/lib"

    # Dynamically resolve NDK_HOME if the installed NDK folder name differs
    if [ ! -d "$NDK_HOME" ] && [ -d "$ANDROID_HOME/ndk" ]; then
      FIRST_NDK="$(ls -1 "$ANDROID_HOME/ndk" 2>/dev/null | sort -V | tail -n 1)"
      if [ -n "$FIRST_NDK" ]; then
        export NDK_HOME="$ANDROID_HOME/ndk/$FIRST_NDK"
      fi
    fi

    # Dynamically resolve highest available build-tools aapt2 for Gradle on NixOS
    if [ -d "$ANDROID_HOME/build-tools" ]; then
      BEST_BT="$(ls -1 "$ANDROID_HOME/build-tools" 2>/dev/null | sort -V | tail -n 1)"
      if [ -n "$BEST_BT" ] && [ -x "$ANDROID_HOME/build-tools/$BEST_BT/aapt2" ]; then
        export GRADLE_OPTS="-Djava.net.preferIPv4Stack=true -Dorg.gradle.project.android.aapt2FromMavenOverride=$ANDROID_HOME/build-tools/$BEST_BT/aapt2"
      fi
    fi

    # Hint if Android Rust target is not yet installed (non-blocking)
    if command -v rustup >/dev/null 2>&1; then
      if ! rustup target list --installed 2>/dev/null | grep -q "^aarch64-linux-android$"; then
        echo " [hint] Run: rustup set profile minimal && rustup toolchain install stable && rustup target add aarch64-linux-android"
      fi
    fi

    # Keep local.properties synced for Android Studio / Gradle CLI if gen/android exists
    if [ -d "src-tauri/gen/android" ]; then
      printf "sdk.dir=%s\nndk.dir=%s\n" "$ANDROID_HOME" "$NDK_HOME" > src-tauri/gen/android/local.properties
    fi

    echo "=========================================================="
    echo " Quests — NixOS Android (SDK 36) + Tauri v2 Dev Shell"
    echo "=========================================================="
    echo " JAVA_HOME    : $JAVA_HOME"
    echo " ANDROID_HOME : $ANDROID_HOME"
    echo " NDK_HOME     : $NDK_HOME"
    echo " bun          : $(command -v bun || echo 'missing')"
    echo " adb          : $(command -v adb || echo 'missing')"
    echo "=========================================================="
  '';
}
