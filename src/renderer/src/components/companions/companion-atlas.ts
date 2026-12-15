// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: extracted the four-species pixel atlas, palettes and decode helpers; dropped props, mini sprites, seasonal overlays and host selectors.

export type CompanionSpecies = 'crab' | 'cat' | 'dragon' | 'whale'

export const COMPANION_SPECIES: readonly { id: CompanionSpecies; label: string }[] = [
  { id: 'crab', label: 'Crab' },
  { id: 'cat', label: 'Cat' },
  { id: 'dragon', label: 'Dragon' },
  { id: 'whale', label: 'Whale' }
]

export type Frame = { ox: number; oy: number; rows: string[] }
export type FrameMap = Record<string, Frame>
export type Parts = Record<string, FrameMap>
export type Palette = Record<string, string>

const SHARED_PROP_PALETTE_RAW =
  'k9c958c;wfbf8f1;cecdfc6;ga8a194;B5b8fb9;bcfe3ee;rcc4f45;ye8b64a;hrgba(20, 20, 19, 0.20);d9a8e80;D6f8ca6;pef9aa6;n8b5e3c;l6a6158;e78716a;F9e3324;fc9642a;Ye0a23c;Vfff1dc;mrgba(120, 112, 104, 0.55);G7dff9b;trgba(125, 255, 155, 0.38);Nff6bd6;urgba(255, 107, 214, 0.38);Weffff3;Z232120;z756f69;A3d8bff;Ed6e8ff;C2753a8;irgba(80, 150, 255, 0.78);Irgba(80, 150, 255, 0.32);Lff3b30;Hffd6d2;xb3312a;jrgba(255, 80, 60, 0.78);Jrgba(255, 80, 60, 0.32);Pd87e64;Mded6cc;Rff3b4f;ac6d9f7;v788eac;K9b72f2;S3f7f5c'

function decodePalette(spec: string, base?: Palette): Palette {
  const out: Palette = base ? { ...base } : {}
  for (const entry of spec.split(';')) {
    const key = entry[0]
    const value = entry.slice(1)
    if (key && value) {
      out[key] = value.startsWith('r') ? value.slice(1) : `#${value}`
    }
  }
  return out
}

const SHARED_PROP_PALETTE = decodePalette(SHARED_PROP_PALETTE_RAW)

export const PALETTES: Record<CompanionSpecies, Palette> = {
  crab: decodePalette('#' + 'd97757;sbf684c;o141413;Od97757;qe8a88e;Qf1cbbb', SHARED_PROP_PALETTE),
  cat: decodePalette(
    '#' + '947fd6;s735eb5;o141413;ka89fc4;B6a8fd6;O947fd6;qb6a7e6;Qd9cff6',
    SHARED_PROP_PALETTE
  ),
  dragon: decodePalette(
    '#' + 'd7dfef;s95a1c2;o1e1936;Oc6cce6;qbfbde6;Qe2e1f7;Uedf1fc;Ta3a5d6;X818ab2',
    SHARED_PROP_PALETTE
  ),
  whale: decodePalette(
    '#' + '4e6fff;s3450cf;o141413;O4e6fff;q86a2ff;Qc7d6ff;Ue5f0ff;Ta8cbff;X38bdf8',
    SHARED_PROP_PALETTE
  )
}

const SPRITE_ATLAS_RAW =
  'c.shadow!w12=2,10,g:12h;w14=1,10,g:14h;w10=3,10,g:10h|c.body!stand=2,0:12#*8;tall=2,-1:12#*9;squash=1,2:.12s./14#*6;squash2=1,4:.12s./14#*4;flat=2,7:12s/12#*2;turnL=2,0:11#s*8;turnR=~turnL;leanR=2,0:.12#*4/12#.*4;leanL=~leanR;peek=2,2:12#*6|c.eyes!open=4,2:o6.o*2;openL=@open,3,2;openR=@open,5,2;half=4,3:o6.o;shut=3,3:oo6.oo;happy=3,2:.o6.o./o.o4.o.o;squint=4,2:o6.o/.o4.o./o6.o;wide=3,2:oo6.oo*2;peekOpen=@open,4,4;peekHalf=@half,4,5;flatEyes=4,8:oo4.oo;blink=3,3:ss6.ss;upL=@open,3,1;up=@open,4,1;upR=@open,5,1|c.mouth!small=6,5:.ss.;yawn=6,5:4s/.ss.|c.legs!stand=2,8:.#.#4.#.#.*2;crouch=2,9:.#.#4.#.#.;tuck=2,8:..#.#..#.#..*2;walkA=2,8:.#.s4.#.s./.#6.#3.;walkB=~walkA;dangle=2,8:.#.#4.#.#./.#.#8.*2;dangle2=~dangle;flailA=2,8:#3.#..#3.#/#10.#;flailB=2,8:..#.#..#.#../4.#..#4.;flailC=2,8:#..#4.#..#/3.#4.#..#|c.clawL!stub=0,5:##*2;front=0,5:ss*2;up=0,-2:##*2/#.;peekGrip=1,7:ss;flatLeft=@peekGrip,0,8;open=0,4:##/.#/##|c.clawR!stub=14,5:##*2;front=14,5:ss*2;up=14,-2:##*2/.#;low=14,8:3#*2;reach1=14,4:3.##/5#;write1=@front,13,6;write2=@front;peekGrip=13,7:ss;flatRight=@peekGrip,14,8;open=14,4:##/#./##;waveOut=14,-1:.##*2/#..|k.ears!stand=2,-1:#10.#/##8.##;nod=@stand,2,0;loaf=@stand,2,2;airplane=0,0:##12.##/3#10.3#;peek=@stand,2,1;flat=1,6:#12.#;twitchL=2,-1:11.#/##8.##;twitchR=~twitchL|k.body!stand=2,1:12#*7;loaf=1,4:.12s./14#*5;stretch=2,0:s11#/12#*2/.11#*2/..10#/12#*2;turnL=2,1:11#s*7;turnR=~turnL;leanR=2,1:.12#*4/12#.*3;leanL=~leanR|k.eyes!loafShut=3,6:oo6.oo;loafHalf=4,6:o6.o|k.paws!none=0,0:;groom1=12,4:ss*2;groom2=@groom1,12,3;cheer=0,2:#14.#*2;up=0,-1:##12.##*2;peekGrip=1,7:ss10.ss;write1=@groom1,13,5;write2=@groom1,14,6;upR=14,0:##*2|k.tail!up=14,3:.s/.#*2/##;sway=14,3:.#*2/s#/#.;curl=14,4:##/.#/s#;loaf=14,6:.#*2/s#;puff=14,2:.#/##*2/s#/#.|d.ears!stand=1,-1:.T12.T./..XT8.TX..;nod=@stand,1,0;loaf=@stand,1,0;airplane=1,-1:T14.T/.XT10.TX.;peek=@stand,1,1;flat=1,6:.T12.T.;twitchL=1,-1:.E12.T./..XT8.TX..;twitchR=~twitchL,1,-1|d.body!stand=2,1:12#*4/3#6U3#/3#6q3#/3#6U3#;squash=1,2:.12s./14#*2/4#6U4#/4#6q4#/4#6U4#;loaf=@squash;stretch=2,0:s11#/12#*2/.11#*2/..3#6U#/3#6q3#/3#6U3#;flat=2,7:12s/12#/3#6U3#;turnL=2,1:11#s*4/##6U3#s/##6q3#s/##6U3#s;turnR=~turnL;leanR=2,1:.12#*4/3#6U3#./3#6q3#./3#6U3#.;leanL=~leanR;peek=2,2:12#*4/3#6U3#/3#6q3#|d.legs!stand=2,8:.##6.##.*2;crouch=2,9:.##6.##.;tuck=2,8:..##4.##..*2;walkA=2,8:.##6.ss./.##9.;walkB=~walkA;dangle=2,8:.##6.##./.##9.*2;dangle2=~dangle;flailA=2,8:##8.##*2;flailB=2,8:..##4.##../3.##..##3.;flailC=2,8:##..##4.##/3.##4.##.|d.paws!none=0,2:X14.X/Xq12.qX/.X12.X.;cheer=0,0:X14.X/Xq12.qX/.XX10.XX.;up=-1,1:XX14.XX/Xqq12.qqX/.XX12.XX.;upR=0,0:14.XX/13.qX/13.X.;groom1=0,2:X14.X/Xq11.ss/.X11.ss;groom2=@groom1,0,1;write1=0,3:X14./Xq11.ss/.X11.ss;write2=0,3:X14./Xq12.ss/.X12.ss;peekGrip=1,7:ss10.ss;tuck=1,4:X12.X*2|d.tail!up=14,4:3.T/..XT/.##./##s.;sway=14,5:3.T/.##T/##s.;curl=14,6:.##T/##s.;loaf=@curl;puff=14,3:3.T/..#T/.##./##s.|w.body!stand=2,1:.10#./12#*4/##8U##/#10U#/.#8U#./..8T..;squash=1,3:..10s../.12#./14#*2/##10U##/.#10U#./..10T..;loaf=2,4:.10s./12#*2/##8U##/#10U#/.10T.;stretch=2,0:.s9#./12#*4/##8U##/#10U#/.#8U#./..8T..;flat=2,7:.10s./12#/#10U#;turnL=2,1:.9#s./11#s*4/#8U##s/10U#s/.8U#s./..8T..;turnR=~turnL;leanR=2,1:..10#/.12#*4/.##8U##/#10U#./.#8U#../..8T..;leanL=1,1:.10#../12#.*4/##8U##./.#10U#/..#8U#./..8T..;peek=2,2:.10#./12#*4/##8T##|w.paws!none=0,6:.s/ss;flap=0,5:ss/.s;cheer=0,4:ss12.ss/.s12.s.;up=@cheer,0,2;upR=14,4:ss/.s;groom1=0,5:.s11.ss/ss11.ss;groom2=@groom1,0,4;write1=@groom1,0,5;write2=0,6:.s12.ss/ss12.ss;peekGrip=1,7:ss10.ss;tuck=1,7:s|w.tail!up=13,1:..#..#/..4#/3.##./..3#./.3#../##s3.;sway=13,2:3.#..#/..4#./..3#../.3#3./##s4.;curl=13,3:..#.#./..3#./.3#../##s3.;loaf=13,5:..#.#./.3#../##s3.;puff=13,0:..#..#/..4#/..3#./.3#../3#3./##s3.|s!heart=5,-7:.r.r./5r/.3r./..r..;spark=5,-8:..y..*2/5y/..y..*2;z1=10,-6:4k/..k./.k../4k;z2=12,-9:3k/.k./3k;vein=5,-7:.r.r./rr.rr/5./rr.rr/.r.r.;bang=6,-8:.r.*3/3./.r.;q=5,-9:.3k./k3.k/3.k./..k../5./..k..;note=5,-8:..kk./..k.k/..k../3k../kk3.;sweat=13,-4:.B./BbB*2/.B.;tilde=5,-7:.k3./k.k.k/3.k.;dozeZ0=@z2,12,-3;dozeZ1=@z1,13,-7;dozeZ2=14,-12:5k/3.k./..k../.k3./5k;fireSpark0=5,-8:..Y../f3.V/..f..;fireSpark1=5,-9:.V..f/..Y../f4.;fireSpark2=5,-8:f..Y./4.V/.f3.;sleepBubble0=12,4:.b./bEb/.b.;sleepBubble1=12,3:.bb./bEwb/bEEb/.bb.'

function mirrorFrame(frame: Frame, partWidth: number): Frame {
  const width = Math.max(...frame.rows.map((row) => row.length))
  const rows = frame.rows.map((row) => row.padEnd(width, '.').split('').toReversed().join(''))
  return { ox: partWidth - (frame.ox + width), oy: frame.oy, rows }
}

function decodeSpriteAtlas(raw: string): { parts: Record<string, Parts>; symbols: FrameMap } {
  const parts: Record<string, Parts> = {}
  const symbols: FrameMap = {}
  for (const section of raw.split('|')) {
    const bang = section.indexOf('!')
    const sectionPath = section.slice(0, bang)
    const group: FrameMap = {}
    for (const item of section.slice(bang + 1).split(';')) {
      const eq = item.indexOf('=')
      const name = item.slice(0, eq)
      const rhs = item.slice(eq + 1)
      const head = rhs[0]
      if (head === '@' || head === '~') {
        const [ref, ox, oy] = rhs.slice(1).split(',')
        const base = group[ref]
        if (!base) {
          continue
        }
        const source = head === '~' ? mirrorFrame(base, 16) : base
        group[name] =
          ox !== undefined
            ? { ...source, ox: Number(ox), oy: Number(oy) }
            : head === '~'
              ? source
              : { ...source }
        continue
      }
      const colon = rhs.indexOf(':')
      const [ox, oy] = rhs.slice(0, colon).split(',')
      const body = rhs.slice(colon + 1)
      const rows: string[] = []
      if (body) {
        for (const segment of body.split('/')) {
          const star = segment.indexOf('*')
          const rawRow = star !== -1 ? segment.slice(0, star) : segment
          const repeat = star !== -1 ? Number(segment.slice(star + 1)) : 1
          const row = rawRow.replace(/(\d+)(.)/g, (_, count: string, ch: string) =>
            ch.repeat(Number(count))
          )
          for (let index = 0; index < repeat; index += 1) {
            rows.push(row)
          }
        }
      }
      group[name] = { ox: Number(ox), oy: Number(oy), rows }
    }
    if (sectionPath === 's') {
      for (const [name, frame] of Object.entries(group)) {
        symbols[name] = frame
      }
    } else {
      const [kind, part] = sectionPath.split('.')
      if (kind && part) {
        const bucket = parts[kind] ?? (parts[kind] = {})
        bucket[part] = group
      }
    }
  }
  return { parts, symbols }
}

const ATLAS = decodeSpriteAtlas(SPRITE_ATLAS_RAW)
const CRAB_PARTS: Parts = ATLAS.parts.c ?? {}
const CAT_PARTS: Parts = {
  shadow: CRAB_PARTS.shadow,
  ...ATLAS.parts.k,
  mouth: CRAB_PARTS.mouth,
  legs: CRAB_PARTS.legs
}
CAT_PARTS.body.squash = CRAB_PARTS.body.squash
CAT_PARTS.body.flat = CRAB_PARTS.body.flat
CAT_PARTS.body.peek = CRAB_PARTS.body.peek
for (const [key, frame] of Object.entries(CRAB_PARTS.eyes)) {
  if (key === 'peekHalf' || !frame) {
    continue
  }
  CAT_PARTS.eyes[key] =
    key === 'peekOpen' || key === 'flatEyes' ? frame : { ...frame, oy: frame.oy + 1 }
}
const DRAGON_PARTS: Parts = {
  shadow: CRAB_PARTS.shadow,
  ...ATLAS.parts.d,
  eyes: CAT_PARTS.eyes,
  mouth: CRAB_PARTS.mouth
}
const WHALE_PARTS: Parts = {
  shadow: CRAB_PARTS.shadow,
  ...ATLAS.parts.w,
  ears: {},
  legs: {},
  eyes: {
    ...CAT_PARTS.eyes,
    ...(CAT_PARTS.eyes.loafShut
      ? { loafShut: { ...CAT_PARTS.eyes.loafShut, oy: CAT_PARTS.eyes.loafShut.oy + 5 } }
      : {}),
    ...(CAT_PARTS.eyes.loafHalf
      ? { loafHalf: { ...CAT_PARTS.eyes.loafHalf, oy: CAT_PARTS.eyes.loafHalf.oy + 5 } }
      : {})
  },
  mouth: CRAB_PARTS.mouth
}

export const SYMBOLS: FrameMap = ATLAS.symbols

export function companionPartsFor(species: CompanionSpecies): Parts {
  switch (species) {
    case 'cat':
      return CAT_PARTS
    case 'dragon':
      return DRAGON_PARTS
    case 'whale':
      return WHALE_PARTS
    case 'crab':
      return CRAB_PARTS
  }
}
