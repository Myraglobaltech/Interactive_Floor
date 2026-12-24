# PyInstaller spec: bundled FastAPI service and complete local frontend.
from pathlib import Path

root = Path(SPECPATH).parent
backend = root / "Backend"
frontend = root / "Frontend"

a = Analysis(
    [str(backend / "main.py")],
    pathex=[str(backend)],
    binaries=[],
    datas=[(str(frontend), "Frontend")],
    hiddenimports=["serial.tools.list_ports", "serial.tools.list_ports_windows", "uvicorn.logging", "uvicorn.loops", "uvicorn.loops.auto", "uvicorn.protocols", "uvicorn.protocols.http", "uvicorn.protocols.websockets", "uvicorn.lifespan", "uvicorn.lifespan.on"],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=1,
)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name="MoSENBackend", console=False)
coll = COLLECT(exe, a.binaries, a.datas, strip=False, upx=True, name="MoSENBackend")
