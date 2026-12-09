"""Confirm every embedded figure in the guide is a valid, complete PNG.

jsdom does not decode images, so this checks the bytes directly: each data
URI must decode to a PNG with a valid signature and an IEND trailer, and its
dimensions must be non-zero.
"""

import base64
import pathlib
import re
import struct
import zlib

HTML = pathlib.Path(r'e:\UIU\se_mid_papers\SE3421_Mid_Solutions.html').read_text(encoding='utf-8')

uris = re.findall(r'data:image/png;base64,([A-Za-z0-9+/=]+)', HTML)
print('embedded PNG data URIs:', len(uris))

problems = []
for i, b64 in enumerate(uris):
    try:
        raw = base64.b64decode(b64, validate=True)
    except Exception as e:
        problems.append(f'#{i}: not valid base64: {e}')
        continue

    if raw[:8] != b'\x89PNG\r\n\x1a\n':
        problems.append(f'#{i}: bad PNG signature')
        continue
    if not raw.rstrip().endswith(b'IEND\xaeB`\x82'):
        problems.append(f'#{i}: PNG is truncated (no IEND)')

    # read IHDR for the dimensions
    w = h = None
    if raw[12:16] == b'IHDR':
        w, h = struct.unpack('>II', raw[16:24])
    if not w or not h:
        problems.append(f'#{i}: zero dimensions')
        continue

    # verify every chunk's CRC so a truncated file is caught
    pos = 8
    chunks = 0
    while pos < len(raw):
        ln = struct.unpack('>I', raw[pos:pos + 4])[0]
        ctype = raw[pos + 4:pos + 8]
        body = raw[pos + 8:pos + 8 + ln]
        crc = struct.unpack('>I', raw[pos + 8 + ln:pos + 12 + ln])[0]
        if zlib.crc32(ctype + body) & 0xFFFFFFFF != crc:
            problems.append(f'#{i}: bad CRC on chunk {ctype.decode(errors="replace")}')
        chunks += 1
        pos += 12 + ln

    print(f'  #{i}: {len(raw):>7} bytes  {w}x{h}  {chunks} chunks  OK')

print()
if problems:
    print('PROBLEMS:')
    for p in problems:
        print('  -', p)
    raise SystemExit(1)
print(f'OK: all {len(uris)} embedded figures are complete, valid PNGs')
