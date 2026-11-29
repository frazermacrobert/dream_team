"""Make the artifact copy described in design/handover.md section 9.

python3 tools/publish-copy.py <out-dir>

Copies index.html, style.css and js/*.js into <out-dir>. In the copy of index.html
the doctype, html, head and body tags are removed, <title> goes first, the font and
stylesheet links stay, and a colour-scheme style is added.
"""
import os
import re
import shutil
import sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]
os.makedirs(os.path.join(out, 'js'), exist_ok=True)
shutil.copy(os.path.join(root, 'style.css'), os.path.join(out, 'style.css'))
shutil.copy(os.path.join(root, 'fonts.css'), os.path.join(out, 'fonts.css'))
os.makedirs(os.path.join(out, 'fonts'), exist_ok=True)
for f in os.listdir(os.path.join(root, 'fonts')):
    shutil.copy(os.path.join(root, 'fonts', f), os.path.join(out, 'fonts', f))
for f in os.listdir(os.path.join(root, 'js')):
    if f.endswith('.js'):
        shutil.copy(os.path.join(root, 'js', f), os.path.join(out, 'js', f))

html = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
html = re.sub(r'<!DOCTYPE[^>]*>\s*', '', html, flags=re.I)
html = re.sub(r'</?html[^>]*>\s*', '', html, flags=re.I)
html = re.sub(r'</?head>\s*', '', html, flags=re.I)
html = re.sub(r'</?body>\s*', '', html, flags=re.I)
html = re.sub(r'\s*<title>Office Hours</title>', '', html)
html = '<title>Office Hours</title>\n<style>:root{color-scheme:dark}</style>\n' + html.strip() + '\n'
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
print('wrote', out)
