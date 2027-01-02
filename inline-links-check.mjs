import assert from 'node:assert/strict'
import {renderInlineLinks,restoreInlineLinks} from './inline-links.mjs'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dec=s=>s.replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
const source='Read [one & two](https://example.org/a_(b)?x=1&y=2) or [local](/notes/example/).'
const html=renderInlineLinks(source,esc)
assert.equal(html,'Read <a href="https://example.org/a_(b)?x=1&amp;y=2">one &amp; two</a> or <a href="/notes/example/">local</a>.')
assert.equal(restoreInlineLinks(html,dec),source)
for(const s of ['[bad](javascript:alert(1))','[bad](//example.org)','[bad](https://user@example.org/)','[bad](https://example.org/" onclick="x)','[bad](https://example.org/a\\b)','[unfinished](https://example.org','[bad](http://example.org/)']){
  assert.equal(renderInlineLinks(s,esc),esc(s),s)
}
assert.equal(renderInlineLinks('<script> [safe](https://example.org/)',esc),'&lt;script&gt; <a href="https://example.org/">safe</a>')
assert.equal(renderInlineLinks('[not a link] then [safe](https://example.org/)',esc),'[not a link] then <a href="https://example.org/">safe</a>')
assert.notEqual(restoreInlineLinks(html.replace('y=2','y=3'),dec),source)
console.log('Inline links: safe rendering, parity and negative controls passed.')

for(const s of ['\\[escaped](https://example.org/)','![image](https://example.org/)','`[code](https://example.org/)`','[bad](https:///example.org/)']) assert.equal(renderInlineLinks(s,esc),esc(s),s)
