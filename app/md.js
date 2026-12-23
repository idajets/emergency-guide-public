/* Tiny offline Markdown renderer: headings, lists, bold/italic, code, links,
   blockquotes, rules and pipe tables. Input is escaped first, so content can't inject HTML. */
(function () {
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, href) {
      if (/^#|^\.|^[a-z0-9_-]+$/i.test(href) && !/^javascript:/i.test(href)) {
        var target = href.charAt(0) === '#' ? href : '#/page/' + href.replace(/\.md$/, '').replace(/^.*\//, '');
        return '<a href="' + target + '">' + text + '</a>';
      }
      if (/^tel:/i.test(href)) return '<a href="' + href + '">' + text + '</a>';
      // External links are shown as text only: the app makes no network calls.
      return text + ' <span class="ext">(' + href + ')</span>';
    });
    return s;
  }
  function parseFrontMatter(src) {
    var meta = {};
    var m = /^---\s*\n([\s\S]*?)\n---\s*\n?/.exec(src);
    if (m) {
      m[1].split('\n').forEach(function (line) {
        var i = line.indexOf(':');
        if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
      });
      src = src.slice(m[0].length);
    }
    return { meta: meta, body: src };
  }
  function render(src) {
    var lines = src.replace(/\r/g, '').split('\n');
    var out = [], i = 0, para = [];
    function flush() { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } }
    while (i < lines.length) {
      var l = lines[i];
      var h = /^(#{1,4})\s+(.*)$/.exec(l);
      if (!l.trim()) { flush(); i++; continue; }
      if (h) { flush(); var n = h[1].length + 1; out.push('<h' + n + '>' + inline(h[2]) + '</h' + n + '>'); i++; continue; }
      if (/^(-{3,}|\*{3,})\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
      if (/^>\s?/.test(l)) {
        flush(); var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push('<blockquote>' + render(q.join('\n')) + '</blockquote>'); continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        flush(); var ordered = /^\s*\d/.test(l), items = [];
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          var item = lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, ''); i++;
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) { item += ' ' + lines[i].trim(); i++; }
          var cb = /^\[( |x)\]\s+/i.exec(item);
          items.push(cb ? '<li class="task">' + (cb[1].toLowerCase() === 'x' ? '☑ ' : '☐ ') + inline(item.slice(cb[0].length)) + '</li>' : '<li>' + inline(item) + '</li>');
        }
        out.push((ordered ? '<ol>' : '<ul>') + items.join('') + (ordered ? '</ol>' : '</ul>')); continue;
      }
      if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        flush();
        var cells = function (r) { return r.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return inline(c.trim()); }); };
        var head = cells(l); i += 2; var rows = [];
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
        out.push('<div class="tablewrap"><table><thead><tr><th>' + head.join('</th><th>') + '</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('') + '</tbody></table></div>');
        continue;
      }
      para.push(l.trim()); i++;
    }
    flush();
    return out.join('\n');
  }
  window.MD = { render: render, parseFrontMatter: parseFrontMatter, escape: esc };
})();
