import {project} from './trefoil.js'

const fmt = x => +x.toFixed(5)

function arc({x,y,r,s,u,v,angle}, sign) {
  const axes = [r, Math.abs(r*s), angle*180/Math.PI].map(fmt).join(' ')
  const px = v*sign, py = u*sign
  return `${fmt(x-px)} ${fmt(y+py)}A${axes} 0 ${Number(s*sign>0)} ${fmt(x+px)} ${fmt(y-py)}`
}

export function generateHero(index = 0) {
  const {sx,sy,tx,ty,strips} = project((index % 3 + 3) % 3)
  const transform = `translate(${fmt(tx)} ${fmt(ty)}) scale(${fmt(sx)} ${fmt(sy)})`
  const body = strips.map(({head,tail,color,width}) =>
    `<path fill="#${color}" stroke-width="${fmt(width)}" d="M${arc(head,1)}L${arc(tail,-1)}Z"/>`
  ).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 800"><g transform="${transform}" stroke="#141414" stroke-linejoin="round">${body}</g></svg>`
}
