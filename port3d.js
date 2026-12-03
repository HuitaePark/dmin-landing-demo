// 3D 부두 모형(건축 모형 톤): 흰 솔리드 + 부드러운 그림자 + 옅은 모서리 선. 배치와 선박명은 시연용 가상 값이다.
import * as THREE from 'three'

const P = {
  water: 0xdde5ec, grid: 0xc9d3dc, land: 0xf2f4f7, concrete: 0xe9edf1, white: 0xfbfcfd, deck: 0xe3e8ed,
  dark: 0x39434f, steel: 0xaeb8c3, edge: 0x8f9cab, ship: 0x4a5768, red: 0xc42b36, accent: 0xc2410c,
}

const matCache = new Map()
const mat = (color, rough = 0.82) => {
  const k = `${color}:${rough}`
  // polygonOffset: 면을 조금 뒤로 밀어 모서리 선이 깜빡이지 않게 한다
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
  return matCache.get(k)
}
const lineCache = new Map()
const lineMat = (color, opacity) => {
  const k = `${color}:${opacity}`
  if (!lineCache.has(k)) lineCache.set(k, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }))
  return lineCache.get(k)
}

// 메시 하나 + (선택) 모서리 선
function solid(geom, color, { edge = null, edgeOpacity = 0.5, rough, cast = true, receive = true, threshold = 25 } = {}) {
  const m = new THREE.Mesh(geom, mat(color, rough))
  m.castShadow = cast
  m.receiveShadow = receive
  if (edge != null) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, threshold), lineMat(edge, edgeOpacity)))
  return m
}
const at = (obj, x, y, z, ry = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; return obj }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)

// ── 선박 ─────────────────────────────────────────
function hullShape(len, beam, scale = 1) {
  const s = new THREE.Shape()
  const h = (len / 2) * scale, b = (beam / 2) * scale
  s.moveTo(-b * 0.92, -h)
  s.quadraticCurveTo(-b, -h, -b, -h + 0.8)
  s.lineTo(-b, h - len * 0.2)
  s.bezierCurveTo(-b, h - len * 0.06, -b * 0.35, h - 0.2, 0, h)
  s.bezierCurveTo(b * 0.35, h - 0.2, b, h - len * 0.06, b, h - len * 0.2)
  s.lineTo(b, -h + 0.8)
  s.quadraticCurveTo(b, -h, b * 0.92, -h)
  s.closePath()
  return s
}
function extrudeUp(shape, depth, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 14 })
  g.rotateX(-Math.PI / 2) // 선수(+y) → -z, 높이 → +y
  return g
}

function tanker({ len = 22, beam = 4.2, tone = P.ship } = {}) {
  const g = new THREE.Group()
  const draft = -0.55, free = 1.9
  // 선체 + 수선 띠
  g.add(at(solid(extrudeUp(hullShape(len, beam), free, 0.12), P.white, { edge: tone, edgeOpacity: 0.85, threshold: 40 }), 0, draft, 0))
  g.add(at(solid(extrudeUp(hullShape(len, beam, 1.012), 0.32), P.dark, { cast: false }), 0, -0.05, 0))
  const deckY = draft + free + 0.12
  g.add(at(solid(extrudeUp(hullShape(len, beam, 0.93), 0.06), P.deck, { cast: false }), 0, deckY, 0))
  // 선수루
  g.add(at(solid(box(beam * 0.62, 0.7, 2.4), P.white, { edge: tone, edgeOpacity: 0.6 }), 0, deckY + 0.35, -len / 2 + 2.6))
  // 갑판 배관 3줄 + 통로
  for (const x of [-0.55, 0, 0.55]) g.add(at(solid(box(0.16, 0.16, len * 0.56), P.steel, { cast: true }), x * beam * 0.3, deckY + 0.22, -len * 0.06))
  g.add(at(solid(box(0.5, 0.08, len * 0.6), P.steel), 0, deckY + 0.75, -len * 0.05))
  // 매니폴드 크레인
  const crane = new THREE.Group()
  crane.add(at(solid(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 10), P.steel), 0, 1.2, 0))
  const boom = at(solid(box(0.18, 0.18, 3.4), P.steel), 0, 2.3, 1.3)
  boom.rotation.x = -0.45
  crane.add(boom)
  g.add(at(crane, beam * 0.3, deckY, -len * 0.04, 0.9))
  // 거주구 + 선교 + 연돌
  const zh = len / 2 - 2.7
  g.add(at(solid(box(beam * 0.86, 1.3, 3.6), P.white, { edge: tone, edgeOpacity: 0.7 }), 0, deckY + 0.65, zh))
  g.add(at(solid(box(beam * 0.8, 1.1, 3.0), P.white, { edge: tone, edgeOpacity: 0.7 }), 0, deckY + 1.85, zh + 0.2))
  g.add(at(solid(box(beam * 1.04, 0.9, 1.5), P.white, { edge: tone, edgeOpacity: 0.7 }), 0, deckY + 2.85, zh - 0.6))
  g.add(at(solid(box(beam * 0.98, 0.26, 0.04), P.dark, { cast: false }), 0, deckY + 2.95, zh - 1.37))
  g.add(at(solid(box(1.0, 1.7, 1.3), P.white, { edge: tone, edgeOpacity: 0.7 }), 0, deckY + 3.25, zh + 1.1))
  g.add(at(solid(box(1.04, 0.42, 1.34), tone, { cast: false }), 0, deckY + 3.85, zh + 1.1))
  return g
}

function tug(tone = P.ship) {
  const g = new THREE.Group()
  g.add(at(solid(extrudeUp(hullShape(4.6, 1.9), 0.9, 0.08), P.white, { edge: tone, edgeOpacity: 0.8, threshold: 40 }), 0, -0.3, 0))
  g.add(at(solid(extrudeUp(hullShape(4.6, 1.9, 1.03), 0.28), P.dark, { cast: false }), 0, -0.08, 0))
  g.add(at(solid(box(1.2, 0.8, 1.5), P.white, { edge: tone, edgeOpacity: 0.7 }), 0, 1.0, 0.2))
  g.add(at(solid(box(0.4, 0.7, 0.4), tone), 0, 1.6, 0.7))
  return g
}

// ── 물: 절차적 노멀맵 ─────────────────────────────
function waterNormals(size = 256) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const H = (x, y) => {
    const u = (x / size) * Math.PI * 2, v = (y / size) * Math.PI * 2
    return Math.sin(u * 3 + v * 2) * 0.5 + Math.sin(u * 7 - v * 5) * 0.25 + Math.sin(u * 13 + v * 11) * 0.12 + Math.sin(-u * 5 + v * 9) * 0.2
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1)
    const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize()
    const i = (y * size + x) * 4
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(22, 22)
  return t
}

const dashed = (geom, color, dash, gap, opacity = 1) => {
  const l = new THREE.Line(geom, new THREE.LineDashedMaterial({ color, dashSize: dash, gapSize: gap, transparent: opacity < 1, opacity }))
  l.computeLineDistances()
  return l
}

// ── 장면 ────────────────────────────────────────
export function mountPort(el, { labels = true, look: lookAt = [6, -10], view: viewSize = 82, intro = true } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  el.appendChild(renderer.domElement)
  const overlay = document.createElement('div')
  overlay.className = 'p3-labels'
  el.appendChild(overlay)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c4cf, 1.5))
  const sun = new THREE.DirectionalLight(0xfff8f0, 2.4)
  sun.position.set(-70, 110, 55)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 400 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  sun.shadow.radius = 4
  scene.add(sun, sun.target)
  const fill = new THREE.DirectionalLight(0xe6eef6, 0.5)
  fill.position.set(80, 40, -60)
  scene.add(fill)

  // 바다
  const normals = waterNormals()
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: P.water, roughness: 0.42, metalness: 0.05, normalMap: normals, normalScale: new THREE.Vector2(0.28, 0.28) }))
  water.rotation.x = -Math.PI / 2
  water.receiveShadow = true
  scene.add(water)
  const grid = new THREE.GridHelper(420, 70, P.grid, P.grid)
  grid.material.transparent = true
  grid.material.opacity = 0.45
  grid.position.y = 0.03
  scene.add(grid)

  // 육지(부두 배후지)
  scene.add(at(solid(box(190, 2.6, 44), P.land, { edge: P.edge, edgeOpacity: 0.35 }), 0, 0.3, 42))
  const top = 1.6
  // 방파제
  const bw = new THREE.Group()
  bw.add(at(solid(box(110, 1.2, 3.6), P.concrete, { edge: P.edge, edgeOpacity: 0.3 }), 0, 0.3, 0))
  bw.add(at(solid(box(3.6, 1.2, 16), P.concrete, { edge: P.edge, edgeOpacity: 0.3 }), 53.2, 0.3, 6.2))
  scene.add(at(bw, -40, 0, -96))
  bw.children.forEach((m) => { m.receiveShadow = true })

  // 탱크 단지: 방유제 + 탱크
  const tankFarm = (cx, cz, cols, rows, r, gap) => {
    const w = cols * (r * 2 + gap) + gap, d = rows * (r * 2 + gap) + gap
    for (const [x, z, bw2, bd] of [[cx, cz - d / 2, w, 0.4], [cx, cz + d / 2, w, 0.4], [cx - w / 2, cz, 0.4, d], [cx + w / 2, cz, 0.4, d]]) {
      scene.add(at(solid(box(bw2, 0.7, bd), P.concrete, { edge: P.edge, edgeOpacity: 0.35 }), x, top + 0.35, z))
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = cx - w / 2 + gap + r + i * (r * 2 + gap), z = cz - d / 2 + gap + r + j * (r * 2 + gap)
      const h = r * 1.25
      const t = new THREE.Group()
      t.add(at(solid(new THREE.CylinderGeometry(r, r, h, 56), P.white, { edge: P.edge, edgeOpacity: 0.45, threshold: 40 }), 0, h / 2, 0))
      const roof = solid(new THREE.SphereGeometry(r, 48, 10, 0, Math.PI * 2, 0, 0.32), P.white)
      roof.scale.y = 0.55
      t.add(at(roof, 0, h - r * Math.cos(0.32) * 0.55, 0))
      t.add(at(solid(new THREE.CylinderGeometry(r * 1.002, r * 1.002, 0.16, 56, 1, true), P.steel, { cast: false }), 0, h - 0.4, 0))
      scene.add(at(t, x, top, z))
    }
  }
  tankFarm(-60, 40, 2, 2, 4.6, 2.2)
  tankFarm(52, 40, 2, 2, 5.4, 2.2)
  tankFarm(-6, 48, 3, 1, 3.4, 1.8)

  // 관리동
  scene.add(at(solid(box(12, 3.2, 6), P.white, { edge: P.edge, edgeOpacity: 0.5 }), -24, top + 1.6, 30))
  scene.add(at(solid(box(12.02, 0.4, 0.05), P.dark, { cast: false }), -24, top + 2.3, 26.98))
  scene.add(at(solid(box(6, 5, 5), P.white, { edge: P.edge, edgeOpacity: 0.5 }), 20, top + 2.5, 31))

  // 배관대(파이프랙)
  const rack = new THREE.Group()
  for (let x = -80; x <= 70; x += 6) rack.add(at(solid(box(0.3, 2.2, 0.3), P.steel), x, 1.1, 0))
  for (const dz of [-0.35, 0.35]) rack.add(at(solid(new THREE.CylinderGeometry(0.22, 0.22, 152, 8), P.steel), -5, 2.3, dz))
  rack.children.slice(-2).forEach((p) => { p.rotation.z = Math.PI / 2 })
  scene.add(at(rack, 0, top, 22.5))

  // 잔교 3개 · 선석 6개
  const PIERS = [{ name: '3부두', x: -32, no: 3 }, { name: '5부두', x: 0, no: 5 }, { name: '6부두', x: 32, no: 6 }]
  const berthPos = {}
  const pile = new THREE.CylinderGeometry(0.22, 0.22, 3.2, 8)
  for (const p of PIERS) {
    const j = new THREE.Group()
    // 접속 잔교(트레슬)
    j.add(at(solid(box(2.6, 0.45, 34), P.concrete, { edge: P.edge, edgeOpacity: 0.55 }), 0, 1.9, 3))
    j.add(at(solid(new THREE.CylinderGeometry(0.18, 0.18, 34, 8), P.steel), 0.6, 2.35, 3))
    j.children.at(-1).rotation.x = Math.PI / 2
    for (let z = -12; z <= 18; z += 5) for (const x of [-1.1, 1.1]) j.add(at(solid(pile, P.steel, { cast: false }), x, 0.2, z))
    // 하역 플랫폼
    j.add(at(solid(box(11, 0.7, 5.5), P.concrete, { edge: P.edge, edgeOpacity: 0.55 }), 0, 1.9, -15))
    for (const x of [-4.5, 0, 4.5]) for (const z of [-17, -13]) j.add(at(solid(pile, P.steel, { cast: false }), x, 0.2, z))
    // 로딩암(좌우 선석)
    for (const s of [-1, 1]) {
      const arm = new THREE.Group()
      arm.add(at(solid(box(0.5, 4.2, 0.5), P.steel), 0, 2.1, 0))
      const b1 = at(solid(box(0.28, 0.28, 3.6), P.steel), 0, 4.1, 1.5)
      b1.rotation.x = 0.35
      arm.add(b1)
      const b2 = at(solid(box(0.22, 3.0, 0.22), P.steel), 0, 3.4, 3.1)
      arm.add(b2)
      j.add(at(arm, s * 2.6, 2.2, -15, s * Math.PI / 2))
    }
    // 계류 돌핀 + 연결 통로 + 방충재
    for (const s of [-1, 1]) for (const z of [-13.5, 13.5]) {
      j.add(at(solid(box(1.8, 1.6, 1.8), P.concrete, { edge: P.edge, edgeOpacity: 0.55 }), s * 7.8, 1.4, z))
      j.add(at(solid(box(5.6, 0.18, 0.7), P.steel), s * 4.4, 2.1, z))
    }
    for (const s of [-1, 1]) for (const z of [-6, 0, 6]) j.add(at(solid(box(0.3, 0.8, 1.0), P.steel, { cast: false }), s * 1.42, 1.3, z))
    scene.add(at(j, p.x, 0, 0))
    berthPos[`${p.no}1`] = new THREE.Vector3(p.x - 4.9, 0, -0.5)
    berthPos[`${p.no}2`] = new THREE.Vector3(p.x + 4.9, 0, -0.5)
  }

  // 접안 중 선박
  for (const id of ['31', '32', '51', '61']) scene.add(at(tanker({ tone: P.ship }), berthPos[id].x, 0, berthPos[id].z))

  // 정박지(체선 발생 대기)
  const ANCH = new THREE.Vector3(66, 0, -50)
  const ring = new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 21, 21).getPoints(96).map((v) => new THREE.Vector3(v.x, 0, v.y)))
  scene.add(at(dashed(ring, P.red, 1.6, 1.2, 0.7), ANCH.x, 0.06, ANCH.z))
  scene.add(at(tanker({ tone: P.red, len: 20, beam: 4 }), ANCH.x + 4, 0, ANCH.z - 9, 0.7))
  scene.add(at(tanker({ tone: P.red, len: 20, beam: 4 }), ANCH.x + 9, 0, ANCH.z + 6, -0.35))

  // 항로 부이
  const buoy = () => {
    const b = new THREE.Group()
    b.add(at(solid(new THREE.CylinderGeometry(0.55, 0.7, 0.9, 16), P.white, { edge: P.edge, edgeOpacity: 0.6 }), 0, 0.3, 0))
    b.add(at(solid(new THREE.ConeGeometry(0.35, 1.1, 12), P.steel), 0, 1.3, 0))
    return b
  }
  for (const [x, z] of [[24, -30], [48, -26], [30, -46], [54, -40], [-10, -40], [6, -52]]) scene.add(at(buoy(), x, 0, z))

  // 목표 선석 #62 + 이동 경로
  const target = berthPos['62']
  const mark = new THREE.LineSegments(new THREE.EdgesGeometry(box(5.4, 0.1, 23.5)), new THREE.LineDashedMaterial({ color: P.accent, dashSize: 1.1, gapSize: 0.7 }))
  mark.computeLineDistances()
  scene.add(at(mark, target.x, 0.1, target.z))
  // 입항 경로: 화면 밖 → 정박지 옆 → #62. 출항 경로: #62 → 화면 밖
  const entry = new THREE.CatmullRomCurve3([
    new THREE.Vector3(170, 0, -190), new THREE.Vector3(100, 0, -104), new THREE.Vector3(66, 0, -80), new THREE.Vector3(50, 0, -56),
    new THREE.Vector3(44, 0, -32), new THREE.Vector3(target.x + 1.5, 0, -14), new THREE.Vector3(target.x, 0, target.z),
  ])
  // 출항: 예인선이 선석에서 바깥으로 끌어낸 지점(PULL)에서 선수를 돌린 뒤 화면 밖으로 나간다
  const PULL = new THREE.Vector3(target.x + 13, 0, target.z - 6)
  const exit = new THREE.CatmullRomCurve3([
    PULL.clone(), new THREE.Vector3(PULL.x + 2, 0, -24), new THREE.Vector3(56, 0, -46),
    new THREE.Vector3(62, 0, -86), new THREE.Vector3(84, 0, -200),
  ])
  const entryPath = at(dashed(new THREE.BufferGeometry().setFromPoints(entry.getPoints(160)), P.accent, 1.4, 1.1, 0.85), 0, 0.08, 0)
  scene.add(entryPath)
  const mover = tanker({ tone: P.accent })
  scene.add(mover)
  const tugs = [tug(P.ship), tug(P.ship)]
  tugs.forEach((t) => scene.add(t))

  // 항적(웨이크): 지나온 자리를 흰 띠로 남기고 서서히 물색으로 돌아간다
  const WN = 48
  const wakeGeo = new THREE.BufferGeometry()
  const wakePos = new Float32Array(WN * 2 * 3), wakeCol = new Float32Array(WN * 2 * 3)
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3))
  wakeGeo.setAttribute('color', new THREE.BufferAttribute(wakeCol, 3))
  const idx = []
  for (let i = 0; i < WN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  wakeGeo.setIndex(idx)
  const wake = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  wake.position.y = 0.05
  scene.add(wake)
  const trail = []
  const cWater = new THREE.Color(P.water), cFoam = new THREE.Color(0xffffff)
  const updateWake = () => {
    const tmp = new THREE.Color()
    for (let i = 0; i < WN; i++) {
      const p = trail[Math.min(i, trail.length - 1)] ?? { x: mover.position.x, z: mover.position.z, a: 0, s: 0 }
      const w = 0.9 + i * 0.16
      const nx = Math.cos(p.a), nz = -Math.sin(p.a)
      wakePos.set([p.x + nx * w, 0, p.z + nz * w, p.x - nx * w, 0, p.z - nz * w], i * 6)
      const k = Math.max(0, 1 - i / WN) * p.s
      tmp.copy(cWater).lerp(cFoam, k * 0.9)
      wakeCol.set([tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b], i * 6)
    }
    wakeGeo.attributes.position.needsUpdate = true
    wakeGeo.attributes.color.needsUpdate = true
    wakeGeo.computeBoundingSphere()
  }

  // 카메라
  const cam = new THREE.OrthographicCamera()
  const look = new THREE.Vector3()
  let view = viewSize, aspect = 1, size = { w: 1, h: 1 }
  const project = (v) => {
    const half = v / 2
    cam.left = -half * aspect; cam.right = half * aspect; cam.top = half; cam.bottom = -half
    cam.near = -500; cam.far = 700
    cam.updateProjectionMatrix()
  }
  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight
    size = { w, h }
    renderer.setSize(w, h, false)
    aspect = w / h
    const narrow = w < 700, mid = w < 1200
    const [lx, lz] = narrow ? [16, -16] : mid ? [lookAt[0] + 10, lookAt[1]] : lookAt
    look.set(lx, 0, lz)
    view = narrow ? viewSize * 1.5 : mid ? viewSize * 1.08 : viewSize
    project(view)
  }
  resize()

  // 라벨
  const L = []
  const label = (text, pos, cls = '') => {
    if (!labels) return null
    const s = document.createElement('span')
    s.className = 'p3-tag ' + cls
    s.textContent = text
    overlay.appendChild(s)
    const o = { el: s, pos }
    L.push(o)
    return o
  }
  for (const p of PIERS) label(p.name, new THREE.Vector3(p.x, 3, 17), 'pier')
  const berthTags = {}
  for (const [id, v] of Object.entries(berthPos)) berthTags[id] = label('#' + id, new THREE.Vector3(v.x, 3, v.z - 14.5), id === '62' ? 'hot' : '')
  label('정박지 · 대기 2척', new THREE.Vector3(ANCH.x, 3, ANCH.z - 23), 'warn')
  const moverTag = label('GOLDEN WAVE → #62', new THREE.Vector3(), 'hot')
  const proj = new THREE.Vector3()
  const placeLabels = () => {
    for (const o of L) {
      proj.copy(o.pos).project(cam)
      o.el.style.transform = `translate(${((proj.x + 1) / 2) * size.w}px, ${((1 - proj.y) / 2) * size.h}px) translate(-50%, -50%)`
    }
  }

  // 움직임: 입항(14초) → 접안·하역(6초, 마지막 3초는 예인선이 끌어내며 선수를 돌린다) → 출항(9초) → 반복
  const T_IN = 14, T_HOLD = 6, T_TURN = 3, T_OUT = 9, T_ALL = T_IN + T_HOLD + T_OUT, T_OFFSET = 8
  const tan = new THREE.Vector3(), side = new THREE.Vector3()
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
  const endHeading = (() => { entry.getTangentAt(0.999, tan); return Math.atan2(-tan.x, -tan.z) })()
  let lastU = 0, lastPhase = ''
  const TAG = { in: 'GOLDEN WAVE → #62', hold: 'GOLDEN WAVE · #62 접안', out: 'GOLDEN WAVE · 출항' }
  const setMover = (t) => {
    const c = t % T_ALL
    const phase = c < T_IN ? 'in' : c < T_IN + T_HOLD ? 'hold' : 'out'
    let u = 0, curve = entry, moving = true
    if (phase === 'in') u = ease(c / T_IN) * 0.9999
    else if (phase === 'out') { curve = exit; u = Math.max(0.0001, ease((c - T_IN - T_HOLD) / T_OUT) * 0.9999) }
    else moving = false
    if (phase !== lastPhase) { if (phase === 'in') trail.length = 0; lastU = u; if (moverTag) moverTag.el.textContent = TAG[phase]; lastPhase = phase }
    if (moving) {
      curve.getPointAt(u, mover.position)
      curve.getTangentAt(u, tan)
      mover.rotation.y = Math.atan2(-tan.x, -tan.z)
    } else {
      const k = ease(Math.max(0, Math.min(1, (c - T_IN - (T_HOLD - T_TURN)) / T_TURN)))
      mover.position.lerpVectors(target, PULL, k)
      exit.getTangentAt(0.0001, tan)
      const outHeading = Math.atan2(-tan.x, -tan.z)
      let d = outHeading - endHeading
      d = Math.atan2(Math.sin(d), Math.cos(d))
      mover.rotation.y = endHeading + d * k
      tan.set(-Math.sin(mover.rotation.y), 0, -Math.cos(mover.rotation.y))
    }
    const speed = moving ? Math.max(0, Math.min(1, Math.abs(u - lastU) * 520)) : 0
    lastU = u
    // 예인선 두 척: 항해 중에는 선미 양쪽에서 따라오고, 접안 중에는 바다 쪽 옆구리를 민다
    side.set(Math.cos(mover.rotation.y), 0, -Math.sin(mover.rotation.y))
    tugs.forEach((tg, i) => {
      const s = i ? 1 : -1
      if (!moving) {
        tg.position.copy(mover.position).addScaledVector(tan, s * 6.5)
        tg.position.x += 3.8
        tg.rotation.y = Math.PI / 2
      } else {
        tg.position.copy(mover.position).addScaledVector(side, s * 3.8).addScaledVector(tan, -7.5 - i * 1.5)
        tg.rotation.y = mover.rotation.y
      }
    })
    // 항적
    const stern = mover.position.clone().addScaledVector(tan, -10)
    trail.unshift({ x: stern.x, z: stern.z, a: mover.rotation.y, s: speed })
    if (trail.length > WN) trail.length = WN
    if (!moving) trail.forEach((p) => { p.s *= 0.95 })
    updateWake()
    if (moverTag) moverTag.pos.set(mover.position.x, 7, mover.position.z - 5)
    mark.visible = phase === 'in'
    entryPath.visible = phase === 'in'
    // 접안 뒤에는 선박 라벨이 선석 번호를 함께 보여 주므로 #62 표식을 숨긴다
    if (berthTags['62']) berthTags['62'].el.style.visibility = phase === 'in' ? '' : 'hidden'
  }

  let running = false, raf = 0, px = 0, pxCur = 0, introStart = null
  const t0 = performance.now()
  const frame = (now) => {
    const t = (now - t0) / 1000 + T_OFFSET
    setMover(t)
    normals.offset.set(t * 0.004, t * 0.0025)
    // 처음 보일 때 살짝 다가오는 카메라
    if (introStart != null) {
      const k = Math.min(1, (now - introStart) / 2400)
      project(view * (1 + 0.32 * Math.pow(1 - k, 3)))
      if (k >= 1) introStart = null
    }
    pxCur += (px - pxCur) * 0.05
    const az = 0.8 + Math.sin(t * 0.08) * 0.04 + pxCur * 0.05
    cam.position.set(look.x + Math.sin(az) * 170, 128, look.z + Math.cos(az) * 170)
    cam.lookAt(look)
    sun.target.position.copy(look)
    sun.position.set(look.x - 70, 110, look.z + 55)
    renderer.render(scene, cam)
    placeLabels()
    if (running) raf = requestAnimationFrame(frame)
  }
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - 0.5) * 2 })
  el.addEventListener('pointerleave', () => { px = 0 })

  const still = t0 + (T_IN + 1 - T_OFFSET) * 1000
  frame(reduce ? still : t0)
  overlay.classList.add('ready')
  new ResizeObserver(() => { resize(); if (!running) frame(reduce ? still : performance.now()) }).observe(el)
  if (!reduce) {
    let seen = false
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !running) {
        if (!seen && intro) introStart = performance.now()
        seen = true
        running = true
        raf = requestAnimationFrame(frame)
      } else if (!en.isIntersecting) { running = false; cancelAnimationFrame(raf) }
    }, { threshold: 0.15 }).observe(el)
  }
}
