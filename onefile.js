// onefile: turn a web page into one self-contained .html file.
//
// It fetches the page, then replaces every local script tag that names a file and every local stylesheet link
// with the file's own text, so the result opens from a folder, a USB stick or a file:// address with nothing
// beside it. Addresses on other hosts (https://cdn...) are left as they are.
//
//   var html = await onefile(location.href);                       // this page
//   var html = await onefile('/app/', {head: '<script>window.STANDALONE=true;<\/script>', drop: [/<link rel="manifest"[^>]*>\s*/]});
//
// Options:
//   head   text put right after <head> (a flag the page reads to know it is the saved copy)
//   drop   patterns removed from the page (a manifest or icon link that would point nowhere)
//   fetch  the function used to read addresses (default: the browser's fetch)
//
// The same function works in a page (as a plain script: window.onefile) and in Node (module.exports).
(function (root) {
  'use strict';
  var SCRIPT = /<script\s+src="([^"]+)"\s*><\/script>/g;
  var STYLE = /<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g;

  // local: same host as the page. An address with its own scheme and host stays a link.
  function isLocal(u) { return !/^[a-z][a-z0-9+.-]*:/i.test(u) && u.slice(0, 2) !== '//'; }

  function absolute(u, base) {
    try { return new URL(u, base).href; } catch (e) { return u; }
  }

  function inline(html, texts) {
    return html
      .replace(SCRIPT, function (m, u) {
        // a closing script tag inside the text would end the element early
        return (u in texts) ? '<script>' + texts[u].replace(/<\/script/gi, '<\\/script') + '<\/script>' : m;
      })
      .replace(STYLE, function (m, u) { return (u in texts) ? '<style>' + texts[u] + '</style>' : m; });
  }

  function refs(html) {
    var out = [], seen = {};
    [SCRIPT, STYLE].forEach(function (re) {
      html.replace(re, function (m, u) { if (isLocal(u) && !seen[u]) { seen[u] = 1; out.push(u); } return m; });
    });
    return out;
  }

  async function onefile(pageUrl, opt) {
    opt = opt || {};
    var get = opt.fetch || root.fetch;
    if (typeof get !== 'function') throw new Error('onefile needs a fetch function');
    var r = await get(pageUrl, { cache: 'no-cache' });
    if (!r.ok) throw new Error(pageUrl + ' not found');
    var html = await r.text(), texts = {};
    await Promise.all(refs(html).map(function (u) {
      return get(absolute(u, pageUrl)).then(function (x) {
        if (!x.ok) throw new Error(u + ' not found');
        return x.text();
      }).then(function (t) { texts[u] = t; });
    }));
    html = inline(html, texts);
    (opt.drop || []).forEach(function (re) { html = html.replace(re, ''); });
    if (opt.head) html = html.replace(/<head>/i, function (m) { return m + '\n' + opt.head; });
    return html;
  }

  onefile.refs = refs;
  onefile.inline = inline;
  onefile.isLocal = isLocal;
  if (typeof module !== 'undefined' && module.exports) module.exports = onefile;
  else root.onefile = onefile;
})(typeof globalThis !== 'undefined' ? globalThis : this);
