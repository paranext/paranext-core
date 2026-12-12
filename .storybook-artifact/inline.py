"""Packs a Storybook static build into one HTML file with the story picker from picker.js."""
import base64, json, mimetypes, os, re, sys

out_dir, picker_path, dest = sys.argv[1:4]
read = lambda p: open(p, encoding='utf8').read()
html = read(os.path.join(out_dir, 'iframe.html'))

def data_uri(path):
    mime = mimetypes.guess_type(path)[0] or 'application/octet-stream'
    if path.endswith('.woff2'): mime = 'font/woff2'
    if path.endswith('.woff'): mime = 'font/woff'
    return f'data:{mime};base64,' + base64.b64encode(open(path, 'rb').read()).decode()

def inline_css_urls(css, base_dir):
    def rep(m):
        ref = m.group(2)
        if ref.startswith(('data:', 'http', '#')): return m.group(0)
        p = os.path.normpath(os.path.join(base_dir, ref.split('?')[0].split('#')[0]))
        return f'url({m.group(1)}{data_uri(p)}{m.group(1)})' if os.path.exists(p) else m.group(0)
    return re.sub(r'url\((["\']?)([^)"\']+)\1\)', rep, css)

def inline_js_assets(js):
    def rep(m):
        p = os.path.join(out_dir, m.group(2))
        return json.dumps(data_uri(p)) if os.path.exists(p) else m.group(0)
    return re.sub(r'[A-Za-z_$][\w$]*\.p\s*\+\s*(["\'])(static/media/[^"\']+)\1', rep, js)

def inline_link(m):
    href = m.group(1)
    p = os.path.join(out_dir, href)
    if not os.path.exists(p): return m.group(0)
    return f'<style data-inlined="{href}">' + inline_css_urls(read(p), os.path.dirname(p)) + '</style>'
html = re.sub(r'<link[^>]*rel="stylesheet"[^>]*href="(?:\./)?([^"]+)"[^>]*>', inline_link, html)
html = re.sub(r'<link[^>]*href="(?:\./)?([^"]+\.css)"[^>]*rel="stylesheet"[^>]*>', inline_link, html)

def inline_script(m):
    attrs, src = m.group(1), m.group(2)
    p = os.path.join(out_dir, src.lstrip('./'))
    js = inline_js_assets(read(p)).replace('</script', '<\\/script')
    attrs = re.sub(r'\s*src="[^"]*"', '', attrs)
    return f'<script{attrs} data-src="{src}">{js}</script>'
def inline_module_imports(m):
    parts = []
    for src in re.findall(r"import '([^']+)';", m.group(1)):
        js = inline_js_assets(read(os.path.join(out_dir, src.lstrip('./')))).replace('</script', '<\\/script')
        parts.append(f'<script type="module" data-src="{src}">{js}</script>')
    return '\n'.join(parts)
html = re.sub(r'<script type="module">((?:\s*import \'[^\']+\';\s*)+)</script>', inline_module_imports, html)

# Story picker: regenerate INDEX / GROUPS from this build's index.json.
index = json.load(open(os.path.join(out_dir, 'index.json')))
groups, by_title = [], {}
for entry in index['entries'].values():
    if entry.get('type') != 'story': continue
    if entry['title'] not in by_title:
        by_title[entry['title']] = {'title': entry['title'], 'stories': []}
        groups.append(by_title[entry['title']])
    by_title[entry['title']]['stories'].append({'id': entry['id'], 'name': entry['name']})
picker = read(picker_path)
picker = re.sub(r'^var INDEX=.*$', lambda _: 'var INDEX=' + json.dumps(index, separators=(',', ':')) + ';', picker, count=1, flags=re.M)
picker = re.sub(r'^var GROUPS=.*$', lambda _: 'var GROUPS=' + json.dumps(groups, separators=(',', ':')) + ';', picker, count=1, flags=re.M)
anchor = html.index("window['TAGS_OPTIONS']")
insert_at = html.index('</script>', anchor) + len('</script>')
html = html[:insert_at] + picker + html[insert_at:]
html = html.replace('<title>Webpack App</title>', '<title>Combined Designs</title>')
if '<title>' not in html[:8000]:
    html = html.replace('<head>', '<head><title>Combined Designs</title>', 1)
SEARCH = ('A clickable Storybook prototype of the Paratext 10 Simple-mode window with several design '
          'bets built in: Find, Checking Assistant, Biblical terms, Version history and exegetical '
          'research in the source languages. Pick a story from the menu, click results and cards to see '
          'the project text dim or show occurrences, or run the first-use wizard into the window.')
html = html.replace('<title>Combined Designs</title>',
                    f'<title>Combined Designs</title><meta name="claude:search" content="{SEARCH}">', 1)
open(dest, 'w', encoding='utf8').write(html)
print('bytes', len(html.encode()), 'stories', sum(len(g['stories']) for g in groups))
