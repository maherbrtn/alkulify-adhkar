#!/usr/bin/env python3
"""يبني نسخة الويب من src إلى docs. الاستعمال: python3 build.py"""
import re, json, hashlib, shutil, pathlib
R = pathlib.Path(__file__).parent; S = R/'src'; D = R/'docs'
html = (S/'index.html').read_text(); data = (S/'data.js').read_text(); css = (S/'fonts.css').read_text()

def once(s, a, b):
    assert s.count(a) == 1, a[:60]
    return s.replace(a, b)

URL = 'https://maherbrtn.github.io/alkulify-adhkar/'
head = f'''<meta id="tc" name="theme-color" content="#12506e">
<meta name="description" content="تطبيق أذكار للهاتف يفتح على ذكر الوقت، ومصدر كل ذكر تحته. يعمل دون إنترنت، بلا إعلانات ولا حساب.">
<meta property="og:title" content="أذكاري"><meta property="og:description" content="ذكر الوقت أمامك، ومصدر كل ذكر تحته.">
<meta property="og:image" content="{URL}og.png"><meta property="og:url" content="{URL}"><meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon2-192.png"><link rel="apple-touch-icon" href="icon2-180.png">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="أذكاري">
<style>{css}</style><script>window.WEB=1</script>'''
html = once(html, re.search(r'<link rel="stylesheet"[^>]*>', html)[0], head)
html = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', html)
html = once(html, '<script src="data.js"></script>', '<script>' + data + '</script>')
html = once(html, '<script src="places.js"></script>', '<script>' + (S/'places.js').read_text() + '</script>')
html = once(html, '<script src="hijri.js"></script>', '<script>' + (S/'hijri.js').read_text() + '</script>')
html = once(html, '<script src="agenda.js"></script>', '<script>' + (S/'agenda.js').read_text() + '</script>')
html = once(html, '<script src="news.js"></script>', '<script>' + (S/'news.js').read_text() + '</script>')
html = once(html, '</body>', "<script>navigator.serviceWorker?.register('sw.js',{updateViaCache:'none'});navigator.storage?.persist?.()</script></body>")

shutil.rmtree(D, ignore_errors=True); D.mkdir()
shutil.copytree(S/'fonts', D/'fonts'); shutil.copytree(S/'icons', D, dirs_exist_ok=True)
(D/'.nojekyll').touch(); (D/'index.html').write_text(html)
(D/'manifest.webmanifest').write_text(json.dumps({
    'id': './', 'name': 'أذكاري', 'short_name': 'أذكاري', 'description': 'ذكر الوقت أمامك، ومصدر كل ذكر تحته', 'lang': 'ar', 'dir': 'rtl',
    'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait', 'background_color': '#0c4a5c', 'theme_color': '#12506e',
    'icons': [{'src': f'icon2-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png'} for n in (192, 512)] + [{'src': 'icon2-mask-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]
}, ensure_ascii=False, indent=1))
files = ['./', 'manifest.webmanifest', 'icon2-192.png'] + sorted(f'fonts/{p.name}' for p in (D/'fonts').glob('*.woff2'))
v = hashlib.sha256(b''.join((D/(f if f != './' else 'index.html')).read_bytes() for f in files)).hexdigest()[:10]
(D/'sw.js').write_text((S/'sw.js').read_text().replace('__V__', v).replace('__FILES__', json.dumps(files)))
print('النسخة', v, len(html)//1024, 'KB')
