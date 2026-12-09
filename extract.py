import pymupdf, os, glob, io, sys
sys.stdout.reconfigure(encoding='utf-8')
out = []
for f in sorted(glob.glob(r'e:\UIU\se_mid_papers\*.pdf')):
    doc = pymupdf.open(f)
    out.append('='*90)
    out.append('FILE: ' + os.path.basename(f))
    out.append('='*90)
    for i, page in enumerate(doc):
        out.append(f'--- page {i+1} ---')
        out.append(page.get_text())
    doc.close()
with io.open(r'e:\UIU\se_mid_papers\all_text.txt','w',encoding='utf-8') as fh:
    fh.write('\n'.join(out))
print('wrote', len('\n'.join(out)), 'chars')
