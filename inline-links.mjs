// Conservative Markdown link subset for note paragraphs. Never interpolate unchecked HTML.
const unsafe = /[\s\u0000-\u001f\u007f<>"'\\]/u
function allowed(url) {
  if (!url || unsafe.test(url)) return false
  if (url.startsWith('/') && !url.startsWith('//')) return true
  if (!/^https:\/\/[^/]/.test(url)) return false
  try { const parsed = new URL(url); return parsed.protocol === 'https:' && !!parsed.hostname && !parsed.username && !parsed.password }
  catch { return false }
}
export function renderInlineLinks(value, escape) {
  let out = '', cursor = 0
  // This subset intentionally leaves escaped links, image syntax and code spans as literal text.
  const codeSpans = [...value.matchAll(/(`+)([^`]*?)\1/g)]
  while (cursor < value.length) {
    let start = value.indexOf('[', cursor)
    while (start >= 0 && (value[start - 1] === '!' || /(?:^|[^\\])(?:\\\\)*\\$/.test(value.slice(0,start)) || codeSpans.some(m => start >= m.index && start < m.index + m[0].length))) start = value.indexOf('[', start + 1)
    if (start < 0) return out + escape(value.slice(cursor))
    out += escape(value.slice(cursor, start))
    const close = value.indexOf('](', start + 1)
    if (close < 0) return out + escape(value.slice(start))
    const label = value.slice(start + 1, close)
    let end = close + 2, depth = 1
    for (; end < value.length && depth; end++) {
      if (value[end] === '(') depth++
      else if (value[end] === ')') depth--
    }
    const url = value.slice(close + 2, end - 1)
    if (!depth && label.trim() && !/[\[\]\r\n]/.test(label) && allowed(url)) {
      out += '<a href="' + escape(url) + '">' + escape(label) + '</a>'
      cursor = end
    } else {
      out += escape('[')
      cursor = start + 1
    }
  }
  return out
}
export function restoreInlineLinks(html, decode) {
  // Parity audit reconstructs source Markdown rather than discarding destinations.
  return decode(html.replace(/<a href="([^"]+)">([^<]*)<\/a>/g, (_, url, label) => '[' + label + '](' + url + ')'))
}
