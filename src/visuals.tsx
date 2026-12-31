import { useId } from 'react'

// One drawing for the opening pair, individual training plans and completed visits.
function Plate({ dark = false, complete = false }: {dark?: boolean; complete?: boolean}) {
  const id = useId().replace(/[^a-z0-9]/gi,'')
  const paint = (name: string) => 'url(#'+id+name+')'
  const ink = dark ? '#d2ddcf' : '#1d2d0b'
  return <g>
    <defs>
      <linearGradient id={id+'edge'} x1="0" y1="0" x2="0" y2="1">
        {(dark ? ['#a3ada3','#4a514c','#29312a','#0a0e0b','#222b23','#111510'] :
          ['#e6ff92','#b6eb25','#719607','#3c5707','#6d900e','#354805']).map((color,i)=>
          <stop key={i} offset={[0,.12,.42,.72,.91,1][i]} stopColor={color}/>)}
      </linearGradient>
      <linearGradient id={id+'face'} x2=".65" y2="1">
        <stop stopColor={dark ? '#676e66' : '#e0ff7b'}/>
        <stop offset=".4" stopColor={dark ? '#343d36' : '#b7ff00'}/>
        <stop offset="1" stopColor={dark ? '#121913' : '#88bd00'}/>
      </linearGradient>
      <linearGradient id={id+'steel'} x2="1" y2=".7">
        {['#171d18','#dfe5dd','#fafcf7','#68706a','#252e28','#cdd5ce','#6d786c'].map((color,i)=>
          <stop key={i} offset={i/6} stopColor={color}/>)}
      </linearGradient>
      <path id={id+'arc'} d="M-68 0a68 68 0 1 1 136 0"/>
    </defs>
    <path d="M0-100H29A100 100 0 0 1 29 100H0Z" fill={paint('edge')}/>
    {[7,11,22,26].map(x=><path key={x} d={'M'+x+' -100a100 100 0 0 1 0 200'} stroke="#030904" opacity=".35" fill="none" strokeWidth="1.2"/>)}
    <circle r="100" fill={paint('face')} stroke={dark?'#879285':'#dafb69'} strokeWidth=".8"/>
    <circle r="95" fill="none" stroke="#050805" strokeOpacity=".26" strokeWidth="3"/>
    <circle r="93" fill="none" stroke="#fff" strokeOpacity=".3"/>
    <circle r="87" fill={paint('edge')}/>
    <circle r="84" fill={paint('face')} stroke="#000" strokeOpacity=".24"/>
    <circle r="49" fill={paint('edge')}/>
    <circle r="45" fill={paint('face')}/>
    <g transform="rotate(12)" fill={ink} textAnchor="middle" fontWeight="800">
      {[0,180].map(angle=><g key={angle} transform={'rotate('+angle+')'}>
        <text fontSize="17" letterSpacing="2"><textPath href={'#'+id+'arc'} startOffset="50%">SET RELAY</textPath></text>
        <text x="67" y="4" fontSize="12">{dark?'10':'5'}</text>
        <text x="67" y="13" fontSize="6" letterSpacing="1">KG</text>
        {[-1,1].map(sign=><path key={sign} d={'M52 '+sign*24+'L66 '+sign*31} stroke={ink} strokeWidth="2"/>)}
      </g>)}
    </g>
    <circle r="37" fill="none" stroke={ink} strokeOpacity=".4" strokeWidth="1.5" strokeDasharray="1 3"/>
    <circle r="29" fill="#1b211c"/>
    <circle r="26" fill={paint('steel')}/>
    <circle r="20" fill="#202721"/>
    <circle r="18.5" fill="#080c09"/>
    <path d="M0-18a18 18 0 0 1 0 36Q20 0 0-18" fill={paint('steel')}/>
    {complete && <g className="win-mark"><circle r="34" fill="#101800"/><path d="M-15 0l10 11 21-23" fill="none" strokeWidth="6" stroke="#b7ff00" strokeLinecap="round" strokeLinejoin="round"/></g>}
  </g>
}

export function Plates({pair=false,complete=false}:{pair?:boolean;complete?:boolean}) {
  return <svg key={String(complete)} className={pair ? 'plate-pair' : 'plan-plate'} viewBox={pair ? '0 0 380 280':'0 0 180 224'} aria-hidden="true">
    {pair && <>
      {[0,1,2,3,4].map(i=><path key={i} d="M-12 220H132L270 82H404" transform={'translate(0 '+(i*10-20)+')'} stroke={i===2?'#b7ff00':'#475345'} strokeWidth={i===2?2:1} fill="none"/>)}
      <g className="back-plate"><g transform="translate(245 116) rotate(27) scale(.94 1.12)"><Plate dark/></g></g>
    </>}
    <g className="front-plate"><g transform={pair ? 'translate(130 153) rotate(-22) scale(.94 1.18)' : 'translate(79 115) rotate(-19) scale(.71 1.03)'}><Plate complete={complete}/></g></g>
  </svg>
}

export function Dial({fraction,size=72,check=false}:{fraction:number;size?:number;check?:boolean}) {
  const value = Math.min(1,Math.max(0,fraction))
  return <svg className="dial" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <g fill="none" strokeWidth="9">
      <circle cx="50" cy="50" r="43" stroke="#2b362b"/>
      <circle className="dial-arc" cx="50" cy="50" r="43" pathLength="100" strokeDasharray="100"
        strokeDashoffset={100-value*100} strokeLinecap={value ? 'round':'butt'} transform="rotate(-90 50 50)" stroke="currentColor"/>
    </g>
    {check && value===1 && <path className="win-mark" d="M32 49l12 12 24-24" stroke="currentColor" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>}
  </svg>
}

export function SessionMeter({ done, total }: { done: number; total: number }) {
  return <div className="session-meter" role="progressbar" aria-label="Checked sets" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
    <div>{Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? 'checked' : ''}/>)}</div>
  </div>
}

const lanes = [0, 1].map(i => `M 15 ${28 + 32 * i} H 115 Q 139 ${28 + 32 * i} 163 ${18 + 32 * i} T 211 ${8 + 32 * i} H 313`)

/** Two lanes from 0 to 1. The dot is the baton: it sits where that person's sets have taken it. */
export function RelayTrack({ mine, peer, label, preview = false }: { mine: number; peer: number; label?: string; preview?: boolean }) {
  return <svg className={'relay-track' + (preview ? ' example' : '')} viewBox="0 0 328 84" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {[mine, peer].map((value, i) => <g key={i} transform="translate(0 7)">
      <path d={lanes[i]} fill="none" stroke="#303c32" strokeWidth="14" strokeLinecap="round"/>
      <path d={lanes[i]} fill="none" stroke="#819182" strokeWidth="1.25" strokeDasharray="3 6"/>
      {value > 0 && <path d={lanes[i]} className="lane-fill" stroke={i ? '#e0e8db' : '#b7ff00'} fill="none" strokeWidth="14"
        pathLength="100" strokeDasharray="100 200" strokeDashoffset={100 - value * 100} strokeLinecap="round"/>}
      <circle className="baton" r="4" fill={value > 0 ? '#101800' : '#9aaa99'} style={{ offsetPath: `path("${lanes[i]}")`, offsetDistance: value * 100 + '%' }}/>
    </g>)}
  </svg>
}
