// node tests/test_onefile.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const onefile = require('../onefile.js');

const files = {
  'https://x.test/app/': '<!DOCTYPE html><html><head>\n<link rel="manifest" href="/m.json">\n<link rel="stylesheet" href="lib/a.css">\n<link rel="stylesheet" href="https://cdn.test/b.css">\n</head><body>\n<script src="lib/a.js"></script>\n<script src="/abs.js"></script>\n<script src="https://cdn.test/c.js"></script>\n<script>var inlineAlready=1;</script>\n</body></html>',
  'https://x.test/app/lib/a.css': 'body{color:red}',
  'https://x.test/app/lib/a.js': 'var s="</script>";',
  'https://x.test/abs.js': 'var abs=1;',
};
const asked = [];
const fake = async (u) => { asked.push(u); return u in files ? { ok: true, text: async () => files[u] } : { ok: false, text: async () => '' }; };

(async () => {
  let n = 0;
  const ok = (name, cond) => { assert.ok(cond, name); n++; };

  const html = await onefile('https://x.test/app/', { fetch: fake, head: '<script>window.COPY=true;</script>', drop: [/<link rel="manifest"[^>]*>\s*/] });
  ok('a relative stylesheet is inlined', html.includes('<style>body{color:red}</style>'));
  ok('a relative script is inlined, with a closing tag inside it made harmless', html.includes('<script>var s="<\\/script>";</script>'));
  ok('an absolute path on the same host is inlined', html.includes('<script>var abs=1;</script>'));
  ok('addresses on another host stay links', html.includes('<script src="https://cdn.test/c.js"></script>') && html.includes('href="https://cdn.test/b.css"'));
  ok('other hosts are not fetched', !asked.some((u) => u.includes('cdn.test')));
  ok('the head text goes right after <head>', /<head>\n<script>window\.COPY=true;<\/script>/.test(html));
  ok('a dropped pattern is gone', !html.includes('manifest'));
  ok('a script already inline is untouched', html.includes('<script>var inlineAlready=1;</script>'));
  ok('no local reference is left', onefile.refs(html).length === 0);

  let failed = false;
  try { await onefile('https://x.test/app/', { fetch: async (u) => (u.endsWith('a.js') ? { ok: false } : fake(u)) }); } catch (e) { failed = /a\.js not found/.test(e.message); }
  ok('a missing file stops the export with its name', failed);

  // the shell itself: every library it names is in the repo, and it saves itself with this routine
  const root = path.join(__dirname, '..');
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const need = onefile.refs(page);
  ok('the shell names its files by relative path', need.length >= 6 && need.every((u) => !u.startsWith('/')));
  ok('every file the shell names exists', need.every((u) => fs.existsSync(path.join(root, u))));
  const disk = async (u) => { const p = u === 'file:///index.html' ? 'index.html' : u.replace('file:///', ''); const f = path.join(root, p); return fs.existsSync(f) ? { ok: true, text: async () => fs.readFileSync(f, 'utf8') } : { ok: false }; };
  const one = await onefile('file:///index.html', { fetch: disk });
  ok('the shell saved as one file has no local reference left', onefile.refs(one).length === 0 && one.length > page.length + 300000);
  // generic: the page declares no app's storage of its own, asks no server for anything, and names no host
  const head = page.slice(0, page.indexOf('</head>'));
  ok('the shell declares no storage contract of its own', !/<meta\s+name=["']shell-storage["']/i.test(head));
  ok('the shell calls no server API', !/["'`]\/api\//.test(page) && !/fetch\(\s*["'`]\//.test(page));
  ok('the shell loads nothing from another host', onefile.refs(page).every(onefile.isLocal) && !/<(script|link)[^>]+(src|href)=["'](https?:)?\/\//i.test(page));

  console.log('ALL PASS ' + n + ' / ' + n);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
