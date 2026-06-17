import os, zipfile
from pathlib import Path, PurePosixPath
root = Path('.').resolve()
zipname = 'deploy-webapp-posix.zip'
if (root / zipname).exists(): (root / zipname).unlink()
with zipfile.ZipFile(root / zipname, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    # add package.json and server.cjs
    for fn in ['package.json','server.cjs']:
        p = root / fn
        if p.exists():
            z.write(p, arcname=PurePosixPath(fn))
    # add dist directory
    distdir = root / 'dist'
    if distdir.exists():
        for p in distdir.rglob('*'):
            if p.is_file():
                arc = PurePosixPath('dist') / PurePosixPath(p.relative_to(distdir))
                z.write(p, arcname=arc)
print('Wrote', zipname, 'size', (root / zipname).stat().st_size)
