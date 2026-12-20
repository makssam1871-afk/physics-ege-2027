"""Verify a local APK, no Android device needed. Android Build Tools must be on PATH."""
import hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path
root = Path(__file__).resolve().parents[1]
apk = Path(sys.argv[1] if len(sys.argv)>1 else root/'physics-ege-2025.apk').resolve()
version = json.loads((root/'package.json').read_text())['version']

def run(*cmd):
    return subprocess.check_output([*cmd,str(apk)],text=True)

signature=run('apksigner','verify','--verbose')
run('zipalign','-c','4')
badge=run('aapt','dump','badging')
assert 'android.permission.INTERNET' not in run('aapt','dump','permissions')
pkg,code,name=re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'",badge).groups()
assert name==version and pkg in ('ru.physics.ege2025','ru.physics.ege2025.preview','ru.physics.ege2027.preview')
assert "launchable-activity: name='ru.physics.ege2025.MainActivity'" in badge
assert f'android:versionCode="{code}"' in (root/'android/AndroidManifest.xml').read_text()
files={'assets/trainer/'+p.relative_to(root/'web').as_posix():p for p in (root/'web').rglob('*') if p.is_file()}
with zipfile.ZipFile(apk) as z:
    assert z.testzip() is None
    assert b'Lru/physics/ege2025/MainActivity;' in z.read('classes.dex')
    assert not any('qa' in Path(p).parts or 'editorial' in Path(p).parts for p in z.namelist())
    assert {p for p in z.namelist() if p.startswith('assets/') and not p.endswith('/')}==set(files)
    for p,local in files.items(): assert z.read(p)==local.read_bytes(),p
report=dict(package=pkg,version=name,versionCode=int(code),webFilesExact=len(files),
    minSdk=int(re.search(r"sdkVersion:'(\d+)'",badge).group(1)),targetSdk=int(re.search(r"targetSdkVersion:'(\d+)'",badge).group(1)),
    zipAligned=True, internetPermission=False, nativeRuntimeTested=False,
    signatures=re.findall('Verified using (v[0-9.]+) scheme .*: true',signature),
    sha256=hashlib.sha256(apk.read_bytes()).hexdigest())
print(json.dumps(report,indent=2))
(root/'qa'/('apk-preview-report.json' if pkg.endswith('.preview') else 'apk-report.json')).write_text(json.dumps(report,indent=2)+'\n')
