const {cos, sin, PI, sqrt, hypot} = Math
const tau = PI * 2
const ink = '#191a18', paper = '#fff7e6', flame = '#ff6338'
const n = v => +v.toFixed(1)
const xy = (x,y) => n(x)+' '+n(y)
const many = (k,f) => Array.from({length:k},(_,i)=>f(i)).join('')
const path = (d, color=paper, width=1, opacity=1, fill='none') =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" opacity="${opacity}" fill="${fill}"/>`
const dot = (x,y,r,fill,stroke,width=1) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const cross = (x,y,r) => 'M'+xy(x-r,y)+'h'+2*r+'M'+xy(x,y-r)+'v'+2*r
const scale = (x,y,w,count,major,side=1) => many(count+1, i =>
  'M'+xy(x+w*i/count,y)+'v'+(i%major ? 3 : 8)*side)
const grid = () => path(scale(4,4,472,80,5)+scale(4,376,472,80,5,-1),paper,.8,.42)

// Hermite interpolation keeps tangents smooth even at very small scales.
function curve(point, segments, a=0, b=1) {
  let d='M'+point(a).map(n).join(' ')
  const step = (b-a)/segments
  for (let i=1;i<=segments;i++) {
    const t = a+i*step
    const handle = (u,h) => {
      const l = point(u-.0001), r = point(u+.0001)
      return point(u).map((v,j)=>n(v+h*(r[j]-l[j])*step/.0006))
    }
    d+='C'+[...handle(t-step,1),...handle(t,-1),...point(t).map(n)].join(' ')
  }
  return d
}

function braid() {
  const thread = (side,phase) => t => {
    const env = sin(PI*t)
    const phaseShift = phase*.61*env
    const y = sin(3*PI*t+phaseShift)*(75+env*67+phase*25)
    return [3+474*t,190+side*y]
  }
  const band = (side,a,b) => {
    const layer = j=>curve(thread(side,j),6,a,b)
    const mask = layer(-1)+curve(thread(side,1),6,b,a).replace('M','L')+'Z'
    return path(mask,ink,0,1,ink)+path(layer(-1)+layer(1),ink,3)+path(many(20,i=>layer(i/9.5-1)),side>0?flame:paper,1.15)
  }
  return grid()+path(scale(4,188,472,80,5),paper,.8,.35)
    +band(1,0,.5)+band(-1,0,.5)+band(-1,.5,1)+band(1,.5,1)
}

function pulses() {
  const amplitudes = [20,39,73,55,107,149,162,100,124,80,47,25]
  return grid()+path('M2 190H478',paper,1,.6)+many(12,i=>{
    const x=24+i*39.3, a=amplitudes[i]
    const loops=many(9,j=>{
      const w=2.5*(j+1)
      return 'M'+xy(x,190-a)+'c0 '+a+' '+n(w)+' '+n(.36*a)+' '+n(w)+' '+a+
        's-'+n(w)+' 0 -'+n(w)+' '+a+'c0 -'+a+' -'+n(w)+' -'+n(.36*a)+' -'+n(w)+' -'+a+
        's'+n(w)+' 0 '+n(w)+' -'+a
    })
    return path('M'+xy(x,18)+'V362',paper,.7,.21)
      +path(loops,flame,.95,.97)+path('M'+xy(x,190-a)+'v'+(a*2),paper,1.1,.9)
      +path(cross(x,180-a,2.4)+cross(x,200+a,2.4),paper,1)
  })
}

function channels() {
  return many(3,i=>{
    const y = 63+i*127
    const lines=many(15,j=>{
      const phase=(j-7)/7
      return curve(t=>{
        const phi=phase*.66
        const amp=43+phase*10
        const envelope=.18+.82*sin(PI*t)**2
        const wave = [sin(4*PI*t+phi), sin(2*PI*t+5*PI*t*t+phi), sin(6*PI*t-phi)*cos(PI*(t-.35))][i]
        return [8+464*t,y+amp*envelope*wave]
      },16)
    })
    return path('M4 '+y+'h472'+scale(4,y,472,80,8,-1),paper,.75,.32)
      +path(lines,i===1?paper:flame,1.05)+path('M3 '+(y-6)+'v12M477 '+(y-6)+'v12',paper,1.2)
  })
}

function matrix() {
  const x = i=>44+56*i, y=i=>25.5+47*i
  const mx=x(5),my=y(3)
  const ticks=many(57,i=>{
    const w=i%8?2:7
    return 'M'+xy(44+7*i,1)+'v'+w+'M'+xy(44+7*i,379)+'v-'+w+
      'M'+xy(7,25.5+47*i/8)+'h'+w+'M'+xy(473,25.5+47*i/8)+'h-'+w
  })
  return path(ticks,paper,.85,.55)
    +path('M2 '+my+'H478M'+mx+' 1V379',flame,.9,.8)
    +many(64,i=>{
      const a=x(i%8),b=y(i>>3),active=a===mx&&b===my
      return dot(a,b,15,active?flame:ink,active?flame:paper,1.25)
        +path(cross(a,b,active?7:2),active?ink:paper,active?2:1,active?1:.6)
    })
    +path(many(4,i=>{
      const a=i%2?1:-1,b=i<2?1:-1
      return 'M'+xy(mx+a*12,my+b*20)+'h'+a*8+'v'+(-b*8)
    }),flame,1.7)
}

function match() {
  const loops = many(23,i=>curve(t=>{
    const a=2*PI*t, p=(i-11)/11
    return [117+(74+28*p)*sin(a*2+.52*p),190+(127+42*p)*sin(a)]
  },16)+'Z')
  const gauge=many(61,i=>{
    const r=i%5?2.5:7
    return 'M'+xy(240-r,10+6*i)+'h'+(2*r)
  })
  return path('M240 4V376'+gauge,paper,.8,.62)+path('M1 190H479',paper,.75,.35)
    +path(loops,flame,1.05)+'<g transform="translate(480 0) scale(-1 1)">'+path(loops,paper,1.05)+'</g>'
}

function network() {
  const nodes=Array.from({length:31},(_,i)=>{
    const a=i*PI*(3-sqrt(5))+.31,r=sqrt(i/30)
    return [240+219*r*cos(a),190+168*r*sin(a)]
  })
  const edges=new Set()
  let short='',long=''
  const points=many(31,i=>{
    const [x,y]=nodes[i]
    const dist=j=>hypot(nodes[j][0]-x,nodes[j][1]-y)
    const near=nodes.map((_,j)=>j).sort((a,b)=>dist(a)-dist(b))
    for(const j of near.slice(1,6)){
      const key=[i,j].sort().join('-')
      if(edges.has(key))continue
      edges.add(key)
      short+='M'+xy(x,y)+'L'+xy(...nodes[j])
    }
    long+='M'+xy(x,y)+'L'+xy(...nodes[(i+11)%31])
    const hub=i%5===0, r=i===0?10:hub?7:5
    return dot(x,y,r,hub?flame:ink,hub?flame:paper,1.4)+path(cross(x,y,hub?3:1.5),hub?ink:paper,1)
  })
  const dial=many(144,i=>{
    const a=i*tau/144,w=i%6?3:9
    return 'M'+xy(240+237*cos(a),190+187*sin(a))+'l'+xy(-w*cos(a),-w*sin(a))
  })
  return path(dial,paper,.9,.6)+path(long,flame,.9,.55)+path(short,paper,1,.68)+points
}

function rings() {
  const contours = many(50,i=>{
    const t=(i+1)/50
    const line=curve(a=>{
      const k=2*PI*a
      const r=1+.104*sin(3*k-t*4)+.032*cos(5*k-t*5)+.02*sin(7*k-t*4)
      const u=(22+186*t)*cos(k)*r,v=(8+141*t)*sin(k)*r
      return [231+u+.12*v+16*(1-t),176+v-.34*u+24*(1-t)]
    },16)
    return path(line+'Z',i%9===4?paper:flame,i%9===4?1.6:1.15)
  })
  return contours
}

function fork(){
  return grid()+many(42,i=>{
    const f=i/41
    const a=20+f*104
    const wave=38*sin(f*tau)
    const y=190+wave
    return path('M14 '+n(y)+'C118 '+n(172-wave*2)+' 157 '+n(y)+' 240 190S336 '+n(190-a)+' 465 '+n(156-a),flame,1.05,.86)+
      path('M240 190C297 190 342 '+n(190+a)+' 465 '+n(224+a),paper,.95,.8)
  })+dot(240,190,9,ink,paper,2)
}

function handoff(){
  return grid()+many(3,i=>{
    const x=88+i*152,y=i===1?150:230
    return many(17,j=>path('M'+xy(x,y-19-j*4.4)+'l'+xy(62-j*1.6,41-j*.7)+'l'+xy(-62+j*1.6,41-j*.7)+'l'+xy(-62+j*1.6,-41+j*.7)+'Z',i===0?flame:paper,1,.84))
  })+path('M150 211L210 179M270 179L330 211',flame,2.1)+dot(88,230,5,flame,paper)+dot(392,230,5,ink,paper)
}

function missingLink(){
  return grid()+many(7,i=>{
    const x=48+64*i
    const gap=i===3
    return many(15,j=>{
      const dx=(j-7)*2.5
      const top='M'+xy(x+dx,58)+' Q'+xy(x-dx,94)+' '+xy(x+dx,130)
      const bottom='M'+xy(x+dx,250)+' Q'+xy(x-dx,286)+' '+xy(x+dx,322)
      const bridge='M'+xy(x+dx,130)+' C'+xy(x+dx*2,156)+' '+xy(x-dx*2,224)+' '+xy(x+dx,250)
      return path(top+bottom+(gap?'':bridge),gap?flame:paper,1,.75)
    })+(gap?dot(x,190,20,ink,flame,2)+path(cross(x,190,9),flame,2):'')
  })
}

function evictions(){
  return grid()+many(3,row=>many(4,column=>{
    const x=58+94*column, y=54+96*row
    const color=column===3?flame:paper
    return many(7,i=>path('M'+xy(x+i*2,y+i*2)+'h68v68h-68Z',color,1,.6))+
      '<text x="'+(x+40)+'" y="'+(y+48)+'" fill="'+color+'" text-anchor="middle" font-family="monospace" font-size="24">'+['BCDA','CDAE','DAEV'][row][column]+'</text>'
  }))
}

function receipt(){
  const shapes = many(2,i=>{
    const x=34+i*264, y=84+i*42, color=i?flame:paper
    const sheets=many(6,k=>path('M'+xy(x+k*3,y-k*3)+'h129v173h-129Z',color,1,.6,ink))
    const marks=many(4,k=>path('M'+xy(x+34,y+72+k*13)+'h'+[85,63,74,50][k],paper,1,.8))
    return sheets+marks+'<text x="'+(x+33)+'" y="'+(y+44)+'" fill="'+color+'" font-family="monospace" font-size="40">0'+(i+1)+'</text>'+
      (i?path('M'+xy(x+90,y+127)+'l9 9 23 -26',flame,4):dot(x+108,y+126,9,ink,paper,1.5))
  })
  return grid()+many(13,i=>path('M177 157C220 '+(150-7*i)+' 250 '+(220-6*i)+' 312 200',paper,.85,.7))+
    many(12,i=>path('M314 248C254 '+(350+i*2)+' 188 '+(310+i*2)+' 130 225',flame,.85,.7))+
    shapes+many(2,i=>path('M'+xy(214+39*i,85)+'l13 13m0 -13l-13 13',flame,2.4))
}

export function plate(id) {
  const scenes={'first-page':braid,twelve:pulses,'three-checks':channels,'sixty-four':matrix,'second-reader':match,sources:network,'making-visible':rings,'last-look':fork,'lea-sheet':handoff,kaizen:missingLink,'the-second-eviction':evictions,'elli-iq-revision-two':receipt}
  const draw=Object.hasOwn(scenes,id)?scenes[id]:rings
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 380" aria-hidden="true" class="engraving" fill="none" stroke-linecap="round" stroke-linejoin="round">'+draw()+'</svg>'
}
