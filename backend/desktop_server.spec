# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all, collect_submodules

block_cipher = None

datas = [
    ("../shared/practice_tts_terms.json", "shared"),
    ("assets/preflight_phrase.wav", "assets"),
    ("config.example.json", "."),
]
binaries = []
hiddenimports = [
    "main",
    "uvicorn",
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.websockets",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
    "websockets",
    "multipart",
    "python_multipart",
    "sounddevice",
    "soundcard",
    "mss",
    "mss.windows",
    "mss.tools",
    "PIL",
    "PIL.Image",
    "docx",
    "pypdf",
    "fitz",
    "pymupdf",
    "edge_tts",
    "websocket",
    "qrcode",
    "openai",
    "httpx",
    "requests",
]

for mod in ("api", "core", "services"):
    hiddenimports += collect_submodules(mod)

for pkg in (
    "faster_whisper",
    "ctranslate2",
    "onnxruntime",
    "sounddevice",
    "soundcard",
    "opencc",
    "certifi",
    "pymupdf",
    "fitz",
):
    try:
        pkg_datas, pkg_bins, pkg_hidden = collect_all(pkg)
        datas += pkg_datas
        binaries += pkg_bins
        hiddenimports += pkg_hidden
    except Exception:
        pass

hiddenimports = sorted(set(hiddenimports))

a = Analysis(
    ["desktop_entry.py"],
    pathex=["."],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["pytest", "tkinter", "_pytest"],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)
pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="backend-server",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name="backend-server",
)
