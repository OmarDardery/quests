#!/usr/bin/env python3
"""Patch the generated Tauri Android project for Quests.

- compileSdk/targetSdk 36, minSdk 26
- copy the launcher icons from src-tauri/icons/android
- when src-tauri/gen/android/keystore.properties exists, sign release builds with it
"""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ANDROID = ROOT / "src-tauri" / "gen" / "android"
GRADLE = ANDROID / "app" / "build.gradle.kts"
ICONS = ROOT / "src-tauri" / "icons" / "android"
RES = ANDROID / "app" / "src" / "main" / "res"
KEYSTORE_PROPS = ANDROID / "keystore.properties"

SIGNING_BLOCK = """    signingConfigs {
        create("release") {
            val props = Properties()
            props.load(FileInputStream(rootProject.file("keystore.properties")))
            storeFile = file(props.getProperty("storeFile"))
            storePassword = props.getProperty("password")
            keyAlias = props.getProperty("keyAlias")
            keyPassword = props.getProperty("keyPassword")
        }
    }
"""


def main() -> int:
    if not GRADLE.exists():
        print(f"error: {GRADLE} not found; run `tauri android init` first", file=sys.stderr)
        return 1
    text = GRADLE.read_text(encoding="utf-8")
    text = re.sub(r"compileSdk\s*=\s*\d+", "compileSdk = 36", text)
    text = re.sub(r"minSdk\s*=\s*\d+", "minSdk = 26", text)
    text = re.sub(r"targetSdk\s*=\s*\d+", "targetSdk = 36", text)

    if KEYSTORE_PROPS.exists() and "signingConfigs {" not in text:
        if "    buildTypes {" not in text:
            print("error: buildTypes block not found in build.gradle.kts", file=sys.stderr)
            return 1
        text = text.replace("    buildTypes {", SIGNING_BLOCK + "    buildTypes {", 1)
        new, n = re.subn(
            r'(getByName\("release"\)\s*\{)',
            r'\1\n            signingConfig = signingConfigs.getByName("release")',
            text,
            count=1,
        )
        if n != 1:
            print("error: release buildType not found in build.gradle.kts", file=sys.stderr)
            return 1
        text = new
        # Inside android { }, `java.` resolves to the Java plugin extension, so import the JDK classes.
        for imp in ("import java.util.Properties", "import java.io.FileInputStream"):
            if not re.search(rf"^{re.escape(imp)}\s*$", text, re.M):
                text = imp + "\n" + text
        print("release signing configured")
    GRADLE.write_text(text, encoding="utf-8")
    print("sdk levels set: compile 36, min 26, target 36")

    if ICONS.is_dir() and RES.is_dir():
        for src in ICONS.rglob("*"):
            if src.is_file():
                dest = RES / src.relative_to(ICONS)
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dest)
        print("launcher icons copied")
    return 0


if __name__ == "__main__":
    sys.exit(main())
