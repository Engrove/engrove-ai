import { readFileSync } from 'node:fs'
const hex = s => [...s].map(c => c.codePointAt(0).toString(16)).join(' ')
const lines = readFileSync(0, 'utf8').trimEnd().split('\n')
console.error('Node.js', process.version, 'Unicode', process.versions.unicode)
process.stdout.write(lines.map(line => {
  const s = String.fromCodePoint(...line.split(' ').map(x => parseInt(x, 16)))
  return [s.toLowerCase(), s.normalize('NFC').toLowerCase(), s.toLowerCase().normalize('NFC'),
    s.normalize('NFD').toLowerCase().replaceAll('\u03c2', '\u03c3').normalize('NFC')].map(hex).join('|')
}).join('\n') + '\n')
