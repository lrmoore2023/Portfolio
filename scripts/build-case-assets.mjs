// Builds the optimized media for the three research case studies from the raw
// working folders (which live OUTSIDE this repo and are never committed).
//
//   node scripts/build-case-assets.mjs [images] [audio]
//
// RAW_ROOT defaults to the parent folder of the repo. Outputs:
//   public/projects/resize/**          WebP renders, layers and sheets
//   public/projects/artist-lora/**     30 s AAC excerpts + manifest.json (with waveform peaks)
import sharp from 'sharp'
import ffmpegPath from 'ffmpeg-static'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const RAW = resolve(process.env.RAW_ROOT || '..')
const PUB = resolve('public/projects')
const want = (k) => process.argv.length <= 2 || process.argv.includes(k)

// ------------------------------------------------------------------ images
async function images() {
  const src = join(RAW, 'portfolio/paid-media-resizing')
  const demo = join(src, '01_interactive_demo/img')
  const out = join(PUB, 'resize')
  for (const d of ['pool', 'layers', 'sheets', 'ads']) mkdirSync(join(out, d), { recursive: true })

  const webp = async (from, to, { width, quality = 80, alpha = false, cropTop = 0, cropBottom = 0 } = {}) => {
    let img = sharp(from)
    if (cropTop || cropBottom) {
      const m = await sharp(from).metadata()
      img = img.extract({ left: 0, top: cropTop, width: m.width, height: m.height - cropTop - cropBottom })
    }
    if (width) img = img.resize({ width, withoutEnlargement: true })
    await img.webp({ quality, alphaQuality: alpha ? 90 : undefined, effort: 6 }).toFile(to)
    return Math.round(statSync(to).size / 1024)
  }

  let total = 0
  // candidate pool: 9 selector-scored candidates + 11 raw planner draws
  for (const f of readdirSync(join(demo, 'renders')).sort()) {
    const n = f.match(/cand_(\d+)/)[1]
    total += await webp(join(demo, 'renders', f), join(out, 'pool', `cand-${n}.webp`), { width: 1456, quality: 80 })
  }
  for (const f of readdirSync(join(demo, 'bases')).sort()) {
    const n = f.match(/vlm_(\d+)/)[1]
    total += await webp(join(demo, 'bases', f), join(out, 'pool', `draw-${n}.webp`), { width: 960, quality: 76 })
  }
  // editor: background plate + transparent layer cut-outs
  total += await webp(join(demo, 'bg/_base.png'), join(out, 'layers', 'bg.webp'), { quality: 82 })
  for (const f of readdirSync(join(demo, 'layers')).sort()) {
    total += await webp(join(demo, 'layers', f), join(out, 'layers', f.replace('.png', '.webp')), { quality: 88, alpha: true })
  }
  const source = readdirSync(join(demo, 'source'))[0]
  total += await webp(join(demo, 'source', source), join(out, 'source.webp'), { quality: 84 })

  // evidence sheets
  const hl = join(src, '00_highlights')
  const pick = (prefix) => join(hl, readdirSync(hl).find((f) => f.startsWith(prefix)))
  total += await webp(pick('01_approach_ladder_filmstrip'), 'scripts/shots/ladder-sheet.webp', { width: 3320, quality: 82, cropTop: 140 })
  total += await webp(pick('11_lora_selfcorrect'), join(out, 'sheets', 'correction.webp'), { quality: 84, cropTop: 50, cropBottom: 8 })
  total += await webp(pick('20_a12_visref'), join(out, 'sheets', 'visref-a.webp'), { quality: 84, cropTop: 50, cropBottom: 8 })
  total += await webp(pick('26_a12_visref'), join(out, 'sheets', 'visref-b.webp'), { quality: 84, cropTop: 50, cropBottom: 8 })
  // real campaign creatives: designer-made versions in two aspect ratios, plus
  // one image-model baseline (input → model output → designer version)
  const ads = join(RAW, 'paid-media')
  const pairs = join(ads, 'Pair-Similarity-Paid-Media-Evaluation')
  const base = join(ads, 'Paid-Media-Baseline')
  const AD = {
    'redheads-9x16': join(pairs, 'Brand_Is_Everything_Redheads_portrait.png'),
    'redheads-1x1': join(pairs, 'Brand_Is_Everything_Redheads_landscape.png'),
    'audio-16x9': join(pairs, 'Stable_Audio_3.0_landscape.png'),
    'audio-9x16': join(pairs, 'Stable_Audio_3.0_portrait.png'),
    'brandfirst-mobile': join(pairs, 'website-brand-first_portrait.png'),
    'brandfirst-tablet': join(pairs, 'website-brand-first_landscape.png'),
    'sleep-1x1': join(base, 'Banner1_Input_Brand_Is_Everything_1x1_Thumbnail_Sleep-or-die.png'),
    'sleep-16x9': join(base, 'Banner1_GoldStandard_Brand_Is_Everything_16x9_Thumbnail_Sleep-or-die.png'),
    'sleep-model': join(base, 'Banner1_Output_NanoBanana2.png'),
  }
  for (const [name, file] of Object.entries(AD)) {
    total += await webp(file, join(out, 'ads', `${name}.webp`), { width: 1280, quality: 84 })
  }
  console.log(`images: ${total} KB`)
}

// ------------------------------------------------------------------ audio
const X = join(RAW, 'Liam_Recent_LoRA_Experiments')
const E1 = 'Experiment_1_-_Rank'
const E5 = 'Experiment_5_-_Stable_Audio_3_Medium_Vs._Large'
const E6 = 'Experiment_6_-_Additional_Stable_Audio_3_Medium_Vs._Large_Comparisons_(10_Artist'
const E7 = 'Experiment_7_-_Sequence_Length_(Stable_Audio_Large)_12s_Vs._47s'
const E8 = 'Experiment_8_-_Alpha_(Stable_Audio_Large)_4-128'
const E9 = 'Experiment_9_-_LR_(Stable_Audio_Medium)_1e-4_1e-5_3e-4_3e-5'
const E10 = 'Experiment_10_-_EMA_(Stable_Audio_Medium)_.999__.9999_Decay'
const LADDER = join(RAW, 'portfolio/sa3-artist-lora-research/02_audio/3_fp_listening_ladder')

const P = {
  fp: 'floating points style, beautiful ambient and complex modular synths that build to a crescendo, syncopated UK garage percussion over a thumping four-to-the-floor bass',
  carti: 'Playboi Carti style, Atlanta rap with distorted synths, heavy distorted 808s, rage beat with metal guitar in the background',
  joyryde: 'Joyryde style, high-energy bass house, 128 BPM, punchy four-on-the-floor kick, heavy distorted bass synth with aggressive growls',
  biwa: 'Biwa style, Japanese lute with intense energy, bent-string glissando with vocal',
  odyssey: 'The Odyssey style, epic orchestral storytelling, deep bronze gongs, resonant metal percussion, sparse reed flute and lyre',
  aot: 'Epic cinematic anime battle music, powerful orchestral strings and brass, massive drums, intense choir vocals',
  minecraft: 'Minecraft style, gentle ambient piano and warm pads, slow and sparse, peaceful and nostalgic',
  dune: 'Dune style, epic cinematic desert soundtrack, deep sustained drones, throat singing, huge slow percussion',
}

// Each set shares one excerpt window so switching variants compares like with like.
const SETS = [
  // ---- gallery: one LoRA per corpus
  // `start` pins the excerpt (seconds into the file) instead of the loudest window
  { id: 'g-fp', group: 'gallery', title: 'Floating Points', tag: 'Electronic', prompt: P.fp, start: 50,
    variants: [['LoRA', join(X, E5, 'Experiment_5_-_Medium_-_Rank_32_-_Batch_Size_1_-_Step_14000_-_Seed_6387901_-_Floating_Points_51_Tracks.wav')]] },
  { id: 'g-carti', group: 'gallery', title: 'Playboi Carti', tag: 'Rap', prompt: P.carti, start: 0,
    variants: [['LoRA', join(X, E6, 'Experiment_6a_-_Playboi_Carti_Medium_Vs._Large/Playboi_Carti_Large_20k.wav')]] },
  { id: 'g-joyryde', group: 'gallery', title: 'Joyryde', tag: 'Bass House', prompt: P.joyryde,
    variants: [['LoRA', join(X, E9, 'Experiment_9b_-_Joyryde/Joyryde_1e-4_15k.wav')]] },
  { id: 'g-biwa', group: 'gallery', title: 'Biwa', tag: 'Instrumental', prompt: P.biwa,
    variants: [['LoRA', join(X, E9, 'Experiment_9e_-_Biwa/Biwa_1e-4_15k.wav')]] },
  { id: 'g-odyssey', group: 'gallery', title: 'The Odyssey', tag: 'Score', prompt: P.odyssey, start: 0,
    variants: [['LoRA', join(X, E6, 'Experiment_6f_-_The_Odyssey_Medium_Vs._Large/The_Odyssey_Large_20k.wav')]] },
  { id: 'g-aot', group: 'gallery', title: 'Attack on Titan', tag: 'Score', prompt: P.aot, start: 55,
    variants: [['LoRA', join(X, E6, 'Experiment_6j_-_Attack_on_Titan_Medium_Vs._Large/Attack_on_Titan_Large_15k.wav')]] },
  { id: 'g-minecraft', group: 'gallery', title: 'Minecraft', tag: 'Score', prompt: P.minecraft, start: 0,
    variants: [['LoRA', join(X, E6, 'Experiment_6i_-_Minecraft_Medium_Vs._Large/Minecraft_Large_15k.wav')]] },
  { id: 'g-dune', group: 'gallery', title: 'Dune', tag: 'Score', prompt: P.dune, start: 45,
    variants: [['LoRA', join(X, E6, 'Experiment_6h_-_Dune_Medium_Vs._Large/Dune_Large_15k.wav')]] },

  // ---- ablations: one variable moves, prompt and seed held
  { id: 'a-onoff', group: 'ablation', title: 'LoRA off / on', prompt: 'floating points style, acid squelch bass — same seed', seconds: 10,
    variants: [
      ['Base model', join(LADDER, 'R1_pair08_acid_squelch_bass__lo_base-adapter-off.wav')],
      ['LoRA', join(LADDER, 'R1_pair08_acid_squelch_bass__hi_LoRA-at-plateau.wav')],
    ] },
  { id: 'a-rank', group: 'ablation', title: 'Rank', prompt: P.fp,
    variants: [8, 32, 64, 128].map((r, i) => [`Rank ${r}`,
      join(X, E1, `Experiment_1_-_Rank_${r}_-_Batch_Size_1_-_Step_${[11000, 14000, 13000, 7000][i]}_-_Seed_6387901_-_Floating_Points_51_Tracks.wav`)]) },
  { id: 'a-alpha', group: 'ablation', title: 'Alpha', prompt: P.fp,
    variants: [4, 8, 16, 32, 64, 128].map((a) => [`α ${a}`,
      join(X, E8, `Experiment_8a_-_Floating_Points/floating_points_alpha_${a}_10k.wav`),
      a === 32 || a === 64 ? 7 : 0]) }, // these two takes open with ~7 s of silence
  { id: 'a-lr', group: 'ablation', title: 'Learning rate', prompt: P.fp,
    variants: ['1e-5', '3e-5', '1e-4', '3e-4'].map((lr) => [lr,
      join(X, E9, `Experiment_9a_-_Floating_Points/Floating_Points_${lr}_15k.wav`)]) },
  { id: 'a-steps', group: 'ablation', title: 'Training steps', prompt: P.carti,
    variants: ['5k', '10k', '15k', '20k'].map((s) => [s,
      join(X, E10, `Experiment_9d_-_Playboi_Carti/Playboi_Carti_-_no_EMA_-_${s}.wav`)]) },
  { id: 'a-ema', group: 'ablation', title: 'EMA', prompt: P.odyssey,
    variants: [['No EMA', 'no_EMA'], ['EMA 0.999', 'EMA_.999'], ['EMA 0.9999', 'EMA_.9999']].map(([l, f]) => [l,
      join(X, E10, `Experiment_9c_-_The_Odyssey/The_Odyssey_-_${f}_-_20k.wav`)]) },
]

const RATE = 4000 // analysis sample rate
function decodeMono(file) {
  const r = spawnSync(ffmpegPath, ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'],
    { maxBuffer: 1 << 28 })
  if (r.status !== 0) throw new Error(`decode failed: ${file}\n${r.stderr}`)
  return new Int16Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength >> 1)
}

// loudest shared window across the set (1 s hop), skipping the first seconds
function pickWindow(pcms, seconds) {
  const len = Math.min(...pcms.map((p) => p.length))
  const total = Math.floor(len / RATE)
  if (total <= seconds + 1) return 0
  const energy = new Float64Array(total)
  for (const p of pcms) {
    for (let s = 0; s < total; s++) {
      let e = 0
      for (let i = s * RATE; i < (s + 1) * RATE; i += 4) e += p[i] * p[i]
      energy[s] += Math.sqrt(e / (RATE / 4))
    }
  }
  let best = 0, bestE = -1
  for (let s = 4; s + seconds <= total - 2; s++) {
    let e = 0
    for (let k = 0; k < seconds; k++) e += energy[s + k]
    if (e > bestE) { bestE = e; best = s }
  }
  return best
}

// RMS envelope per bucket, contrast-stretched so quiet passages read as quiet
function peaks(pcm, start, seconds, n = 160) {
  const a = start * RATE, b = Math.min(pcm.length, (start + seconds) * RATE)
  const step = (b - a) / n
  const out = []
  for (let i = 0; i < n; i++) {
    let e = 0, c = 0
    for (let j = Math.floor(a + i * step); j < Math.floor(a + (i + 1) * step); j++) { e += pcm[j] * pcm[j]; c++ }
    out.push(Math.sqrt(e / Math.max(1, c)))
  }
  const top = Math.max(...out, 1)
  const floor = Math.min(...out) * 0.6
  return out.map((v) => Math.round(8 + 92 * Math.pow(Math.max(0, (v - floor) / (top - floor)), 1.6)))
}

function audio() {
  const out = join(PUB, 'artist-lora')
  mkdirSync(join(out, 'audio'), { recursive: true })
  const manifest = { gallery: [], ablations: [] }
  let total = 0
  for (const set of SETS) {
    const pcms = set.variants.map(([, f]) => decodeMono(f))
    const offs = set.variants.map(([, , o]) => o || 0)
    const want = set.seconds || 30
    const fixed = set.start ?? null
    const maxOff = Math.max(...offs)
    const room = Math.floor(Math.min(...pcms.map((p) => p.length)) / RATE) - (fixed ?? 0) - maxOff
    const seconds = Math.min(want, room)
    let start = fixed ?? pickWindow(pcms, seconds)
    // keep every offset variant inside its file
    start = Math.min(start, Math.floor(Math.min(...pcms.map((p) => p.length)) / RATE) - seconds - maxOff)
    const entry = { id: set.id, title: set.title, tag: set.tag, prompt: set.prompt, seconds, variants: [] }
    set.variants.forEach(([label, file], i) => {
      const name = `${set.id}${set.variants.length > 1 ? `-${i + 1}` : ''}.m4a`
      const dest = join(out, 'audio', name)
      const from = start + offs[i]
      const r = spawnSync(ffmpegPath, ['-v', 'error', '-y', '-ss', String(from), '-t', String(seconds), '-i', file,
        '-af', `afade=t=in:d=0.04,afade=t=out:st=${seconds - 0.6}:d=0.6`,
        '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-movflags', '+faststart', dest])
      if (r.status !== 0) throw new Error(`encode failed: ${file}
${r.stderr}`)
      total += statSync(dest).size
      const rms = Math.round(Math.sqrt(pcms[i].slice(from * RATE, (from + seconds) * RATE).reduce((e, v) => e + v * v, 0) / (seconds * RATE)))
      console.log(`  ${name}: from ${from}s, rms ${rms}`)
      entry.variants.push({ label, src: `/projects/artist-lora/audio/${name}`, peaks: peaks(pcms[i], from, seconds) })
    })
    manifest[set.group === 'gallery' ? 'gallery' : 'ablations'].push(entry)
    console.log(`${set.id}: ${set.variants.length} clip(s), ${seconds}s from ${start}s`)
  }
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest))
  console.log(`audio: ${(total / 1048576).toFixed(1)} MB`)
}

if (want('images')) await images()
if (want('audio')) audio()
