// 3D 부두 모형: 흰 건축 모형 톤의 부두·탱크 위에 광택 도장한 유조선을 올린다. 배치와 선박명은 시연용 가상 값이다.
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
// 포스터의 유조선처럼: 남색 선체 + 붉은 선저, 흰 거주구, 광택 도장. 선체는 단면을 이어 붙여(로프트) 선수 플레어와 현호를 만든다.
const SHIP = {
  hull: 0x1c2843, bottom: 0xa42f2d, deck: 0x7a3a33, white: 0xf2f4f6, glass: 0x172030, steel: 0xc5ccd4,
  boat: 0xe0662a, tugTop: 0x8b2a2a, tugBottom: 0x23272e, black: 0x1a1d22,
}
const paintCache = new Map()
const paint = (color, { rough = 0.42, clear = 0.55, vertexColors = false } = {}) => {
  const k = `${color}:${rough}:${clear}:${vertexColors}`
  if (!paintCache.has(k)) paintCache.set(k, new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0.04, clearcoat: clear, clearcoatRoughness: 0.3, vertexColors }))
  return paintCache.get(k)
}
const part = (geom, material, cast = true) => {
  const m = new THREE.Mesh(geom, material)
  m.castShadow = cast
  m.receiveShadow = true
  return m
}
const boxAt = (w, h, d, material, x, y, z, cast = true) => at(part(box(w, h, d), material, cast), x, y, z)

const hullCache = new Map()
function hullParts(L, B, F, topColor, bottomColor, boot) {
  const key = [L, B, F, topColor, bottomColor, boot].join(':')
  if (hullCache.has(key)) return hullCache.get(key)
  const D = 1.1, N = 56
  const s = (k) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI / 2)
  const wl = (t) => (t < 0.26 ? (B / 2) * Math.pow(s(t / 0.26), 0.85) : t > 0.9 ? (B / 2) * (1 - 0.06 * ((t - 0.9) / 0.1) ** 2) : B / 2)
  const dk = (t) => (t < 0.16 ? (B / 2) * Math.pow(s(t / 0.16), 0.7) : t > 0.9 ? (B / 2) * (1 - 0.05 * ((t - 0.9) / 0.1) ** 2) : B / 2)
  const top = (t) => F + 0.5 * Math.max(0, 1 - t / 0.22) ** 2 // 선수 쪽으로 올라가는 현호
  const nOf = (t) => 2 + 7 * Math.min(1, t / 0.35) // 선수는 V자, 중앙부는 상자형 단면
  const section = (t) => {
    const w = Math.max(wl(t), 0.015), wd = Math.max(dk(t), 0.015), n = nOf(t), h = top(t)
    const pts = []
    for (let j = 0; j <= 8; j++) { const th = (j / 8) * Math.PI / 2; pts.push([w * Math.pow(Math.sin(th), 2 / n), -D * Math.pow(Math.cos(th), 2 / n)]) }
    const flare = (y) => w + (wd - w) * (y / h)
    for (const y of [0.3, boot - 0.01, boot + 0.01]) pts.push([flare(y), y])
    for (let j = 1; j <= 4; j++) { const y = boot + 0.01 + (h - boot - 0.01) * (j / 4); pts.push([flare(y), y]) }
    return pts
  }
  const cTop = new THREE.Color(topColor), cBot = new THREE.Color(bottomColor)
  const pos = [], col = [], idx = []
  const R = section(0).length
  const push = (x, y, z) => { pos.push(x, y, z); const c = y < boot ? cBot : cTop; col.push(c.r, c.g, c.b) }
  for (const side of [1, -1]) {
    const base = pos.length / 3
    for (let i = 0; i <= N; i++) { const t = i / N; for (const [x, y] of section(t)) push(side * x, y, -L / 2 + t * L) }
    for (let i = 0; i < N; i++) for (let j = 0; j < R - 1; j++) {
      const a = base + i * R + j, b = a + R, c = a + 1, d = b + 1
      if (side > 0) idx.push(a, c, b, c, d, b)
      else idx.push(a, b, c, c, b, d)
    }
  }
  // 선미(트랜섬) 막기
  const ring = [...section(1).map(([x, y]) => [x, y]), ...section(1).reverse().map(([x, y]) => [-x, y])]
  const center = pos.length / 3
  push(0, (top(1) - D) / 2, L / 2)
  const first = pos.length / 3
  for (const [x, y] of ring) push(x, y, L / 2)
  for (let k = 0; k < ring.length - 1; k++) idx.push(center, first + k, first + k + 1)
  const hull = new THREE.BufferGeometry()
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  hull.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  hull.setIndex(idx)
  hull.computeVertexNormals()
  // 갑판(현호를 따라 휘어진 면)
  const dpos = [], didx = []
  for (let i = 0; i <= N; i++) { const t = i / N, z = -L / 2 + t * L, w = Math.max(dk(t), 0.015) * 0.985; dpos.push(-w, top(t), z, w, top(t), z) }
  for (let i = 0; i < N; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; didx.push(a, c, b, b, c, d) }
  const deck = new THREE.BufferGeometry()
  deck.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3))
  deck.setIndex(didx)
  deck.computeVertexNormals()
  // 난간: 갑판 가장자리 손잡이 줄 + 기둥
  const rail = [], posts = []
  for (const side of [1, -1]) for (let i = 2; i <= N - 1; i++) {
    const t0 = i / N, t1 = (i + 1) / N
    const p0 = [side * dk(t0) * 0.97, top(t0) + 0.34, -L / 2 + t0 * L], p1 = [side * dk(t1) * 0.97, top(t1) + 0.34, -L / 2 + t1 * L]
    if (i < N - 1) rail.push(...p0, ...p1)
    if (i % 2 === 0) posts.push(p0[0], top(t0), p0[2], ...p0)
  }
  const railGeo = new THREE.BufferGeometry()
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute([...rail, ...posts], 3))
  const parts = { hull, deck, rail: railGeo, top, dk, L, B, F }
  hullCache.set(key, parts)
  return parts
}

function namePlate(text) {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#ffffff'
  x.font = '700 84px "Pretendard Variable", Pretendard, "Helvetica Neue", Arial, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(text, 512, 68)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
}
const railMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })

function tanker({ name = '', band = SHIP.white, len = 24, beam = 4.4 } = {}) {
  const g = new THREE.Group()
  const H = hullParts(len, beam, 2.0, SHIP.hull, SHIP.bottom, 0.62)
  const F = H.F, L = len, B = beam
  g.add(part(H.hull, paint(0xffffff, { rough: 0.36, clear: 0.7, vertexColors: true })))
  g.add(part(H.deck, paint(SHIP.deck, { rough: 0.7, clear: 0 }), false))
  g.add(new THREE.LineSegments(H.rail, railMat))
  // 구상선수(불버스 바우): 선저와 같은 붉은색, 수면 위로 윗부분만 드러난다
  const bulb = part(new THREE.SphereGeometry(0.62, 24, 16), paint(SHIP.bottom, { rough: 0.4, clear: 0.6 }))
  bulb.scale.set(0.95, 0.8, 1.9)
  g.add(at(bulb, 0, -0.32, -L / 2 + 0.35))
  const white = paint(SHIP.white, { rough: 0.5, clear: 0.4 }), glass = paint(SHIP.glass, { rough: 0.15, clear: 1 }), steel = paint(SHIP.steel, { rough: 0.55, clear: 0.2 })
  // 선수 갑판: 양묘기 · 앞 돛대 · 닻
  for (const s of [-1, 1]) {
    g.add(boxAt(0.55, 0.32, 0.6, steel, s * 0.7, H.top(0.08) + 0.16, -L / 2 + 2.1))
    const anchor = boxAt(0.1, 0.55, 0.42, paint(SHIP.black, { rough: 0.5, clear: 0.2 }), s * (H.dk(0.07) + 0.02), H.top(0.07) - 0.55, -L / 2 + 0.07 * L)
    anchor.rotation.y = s * 0.25
    g.add(anchor)
  }
  g.add(at(part(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 8), steel), 0, H.top(0.12) + 0.95, -L / 2 + 0.12 * L))
  // 화물 갑판: 배관 4줄, 가운데 통로, 매니폴드와 호스 크레인
  for (const x of [-0.75, -0.35, 0.35, 0.75]) g.add(boxAt(0.12, 0.12, L * 0.6, steel, x, F + 0.12, -L * 0.07, false))
  g.add(boxAt(0.42, 0.06, L * 0.62, steel, 0, F + 0.9, -L * 0.06))
  for (let z = -L * 0.34; z <= L * 0.22; z += L * 0.08) g.add(boxAt(0.06, 0.9, 0.06, steel, 0, F + 0.45, z, false))
  g.add(boxAt(B * 0.72, 0.2, 0.55, steel, 0, F + 0.28, -L * 0.05))
  for (const s of [-1, 1]) {
    const crane = new THREE.Group()
    crane.add(at(part(new THREE.CylinderGeometry(0.13, 0.17, 2.2, 10), white), 0, 1.1, 0))
    const boom = at(part(box(0.16, 0.16, 3.0), white), 0, 2.1, 1.15)
    boom.rotation.x = -0.5
    crane.add(boom)
    g.add(at(crane, s * B * 0.3, F, -L * 0.05, s > 0 ? 0.7 : Math.PI - 0.7))
  }
  // 거주구 4층 + 선교 날개 + 창 띠
  const zh = L / 2 - 2.9
  const tiers = [[B * 0.86, 0.95, 3.4, 0], [B * 0.8, 0.8, 3.1, 0.1], [B * 0.76, 0.8, 2.8, 0.18], [B * 1.12, 0.72, 1.7, -0.5]]
  let y = F
  for (const [w, h, d, dz] of tiers) {
    const z = zh + dz
    g.add(boxAt(w, h, d, white, 0, y + h / 2, z))
    const bridge = w > B
    g.add(boxAt(w * (bridge ? 0.94 : 0.86), bridge ? 0.3 : 0.17, 0.02, glass, 0, y + h * 0.6, z - d / 2 - 0.012, false))
    for (const s of [-1, 1]) g.add(boxAt(0.02, 0.16, d * 0.8, glass, s * (w / 2 + 0.012), y + h * 0.6, z, false))
    y += h
  }
  // 레이더 돛대
  g.add(at(part(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 8), white), 0, y + 0.75, zh - 0.3))
  g.add(boxAt(1.3, 0.06, 0.08, white, 0, y + 1.2, zh - 0.3, false))
  g.add(boxAt(0.9, 0.05, 0.16, steel, 0, y + 1.5, zh - 0.3, false))
  // 항해등(좌현 빨강 · 우현 초록), 은은하게만
  for (const [s, c] of [[-1, 0xd23a3a], [1, 0x2f9e6a]]) {
    const lamp = new THREE.Mesh(box(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 }))
    g.add(at(lamp, s * (B * 0.56 + 0.04), y - 0.3, zh - 1.1))
  }
  // 연돌: 남색 + 회사 띠 + 검은 꼭대기
  const funnelZ = L / 2 - 1.25
  g.add(boxAt(1.15, 1.9, 1.4, paint(SHIP.hull, { rough: 0.38, clear: 0.6 }), 0, F + 2.4 + 0.95, funnelZ))
  g.add(boxAt(1.17, 0.42, 1.42, paint(band, { rough: 0.4, clear: 0.5 }), 0, F + 2.4 + 1.2, funnelZ, false))
  g.add(boxAt(1.17, 0.14, 1.42, paint(SHIP.black, { rough: 0.6, clear: 0 }), 0, F + 2.4 + 1.92, funnelZ, false))
  // 자유낙하식 구명정(선미 경사대)
  const boat = part(new THREE.CapsuleGeometry(0.32, 1.2, 6, 14), paint(SHIP.boat, { rough: 0.45, clear: 0.5 }))
  boat.rotation.x = Math.PI / 2 - 0.5
  g.add(at(boat, 0, F + 1.05, L / 2 - 0.35))
  // 선명(우현 · 좌현)
  if (name) {
    const m = namePlate(name)
    for (const s of [1, -1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.7), m)
      plate.rotation.y = s * Math.PI / 2
      g.add(at(plate, s * (B / 2 + 0.015), F - 0.55, -L / 2 + 0.3 * L, s * Math.PI / 2))
    }
  }
  return g
}

function tug() {
  const g = new THREE.Group()
  const H = hullParts(5, 2.0, 1.0, SHIP.tugTop, SHIP.tugBottom, 0.3)
  g.add(part(H.hull, paint(0xffffff, { rough: 0.4, clear: 0.6, vertexColors: true })))
  g.add(part(H.deck, paint(SHIP.deck, { rough: 0.7, clear: 0 }), false))
  const white = paint(SHIP.white, { rough: 0.5, clear: 0.4 }), glass = paint(SHIP.glass, { rough: 0.15, clear: 1 })
  g.add(boxAt(1.3, 0.7, 1.7, white, 0, 1.0 + 0.35, -0.2))
  g.add(boxAt(1.1, 0.55, 1.1, white, 0, 1.7 + 0.27, -0.3))
  g.add(boxAt(1.0, 0.2, 0.02, glass, 0, 2.05, -0.86, false))
  g.add(boxAt(0.3, 0.7, 0.3, paint(SHIP.black, { rough: 0.6, clear: 0 }), 0, 2.2, 0.35))
  // 선수 방현재(검은 고무)
  g.add(at(part(new THREE.TorusGeometry(0.55, 0.16, 8, 16, Math.PI), paint(SHIP.black, { rough: 0.9, clear: 0 })), 0, 0.55, -2.35))
  g.children.at(-1).rotation.set(-Math.PI / 2, 0, 0)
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
  const BERTHED = { 31: 'SEA DUBHE', 32: 'PACIFIC LINK', 51: 'OCEAN MIRAE', 61: 'HANA PIONEER' }
  for (const [id, name] of Object.entries(BERTHED)) scene.add(at(tanker({ name }), berthPos[id].x, 0, berthPos[id].z))

  // 정박지(체선 발생 대기)
  const ANCH = new THREE.Vector3(66, 0, -50)
  const ring = new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 21, 21).getPoints(96).map((v) => new THREE.Vector3(v.x, 0, v.y)))
  scene.add(at(dashed(ring, P.red, 1.6, 1.2, 0.7), ANCH.x, 0.06, ANCH.z))
  scene.add(at(tanker({ name: 'BLUE HORIZON', len: 22, beam: 4.2 }), ANCH.x + 4, 0, ANCH.z - 9, 0.7))
  scene.add(at(tanker({ name: 'AMBER TIDE', len: 22, beam: 4.2 }), ANCH.x + 9, 0, ANCH.z + 6, -0.35))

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
    new THREE.Vector3(128, 0, -136), new THREE.Vector3(96, 0, -100), new THREE.Vector3(66, 0, -80), new THREE.Vector3(50, 0, -56),
    new THREE.Vector3(44, 0, -32), new THREE.Vector3(target.x + 1.5, 0, -14), new THREE.Vector3(target.x, 0, target.z),
  ])
  // 출항: 예인선이 선석에서 바깥으로 끌어낸 지점(PULL)에서 선수를 돌린 뒤 화면 밖으로 나간다
  const PULL = new THREE.Vector3(target.x + 15, 0, target.z - 6)
  const exit = new THREE.CatmullRomCurve3([
    PULL.clone(), new THREE.Vector3(PULL.x + 2, 0, -24), new THREE.Vector3(56, 0, -46),
    new THREE.Vector3(62, 0, -86), new THREE.Vector3(74, 0, -140),
  ])
  const entryPath = at(dashed(new THREE.BufferGeometry().setFromPoints(entry.getPoints(160)), P.accent, 1.4, 1.1, 0.85), 0, 0.08, 0)
  scene.add(entryPath)
  const mover = tanker({ name: 'GOLDEN WAVE', band: P.accent })
  scene.add(mover)
  const tugs = [tug(), tug()]
  tugs.forEach((t) => scene.add(t))

  // 항적(웨이크): 지나온 자리를 흰 띠로 남긴다. 물색으로 칠하면 조명받은 수면과 색이 어긋나 띠가 보이므로, 흰색의 투명도로만 사라지게 한다
  const WN = 48
  const wakeGeo = new THREE.BufferGeometry()
  const wakePos = new Float32Array(WN * 2 * 3), wakeCol = new Float32Array(WN * 2 * 4).fill(1)
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3))
  wakeGeo.setAttribute('color', new THREE.BufferAttribute(wakeCol, 4))
  const idx = []
  for (let i = 0; i < WN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  wakeGeo.setIndex(idx)
  const wake = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
  wake.position.y = 0.05
  wake.renderOrder = 1
  scene.add(wake)
  const trail = []
  const updateWake = () => {
    for (let i = 0; i < WN; i++) {
      const p = trail[Math.min(i, trail.length - 1)] ?? { x: mover.position.x, z: mover.position.z, a: 0, s: 0 }
      const w = 0.9 + i * 0.16
      const nx = Math.cos(p.a), nz = -Math.sin(p.a)
      wakePos.set([p.x + nx * w, 0, p.z + nz * w, p.x - nx * w, 0, p.z - nz * w], i * 6)
      const alpha = i < trail.length ? Math.max(0, 1 - i / WN) * p.s * 0.75 : 0
      wakeCol[i * 8 + 3] = alpha
      wakeCol[i * 8 + 7] = alpha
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
    view = narrow ? viewSize * 1.5 : mid ? viewSize * 1.3 : viewSize
    project(view)
    // 좁은 화면에서는 선석 번호끼리 겹치므로 목표 선석(#62)만 남긴다
    overlay.classList.toggle('narrow', narrow)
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
  for (const [id, v] of Object.entries(berthPos)) berthTags[id] = label('#' + id, new THREE.Vector3(v.x, 3, v.z - 14.5), id === '62' ? 'hot' : 'berth')
  label('정박지 · 대기 2척', new THREE.Vector3(ANCH.x, 3, ANCH.z - 23), 'warn')
  const moverTag = label('GOLDEN WAVE → #62', new THREE.Vector3(), 'hot')
  const proj = new THREE.Vector3()
  const placeLabels = () => {
    for (const o of L) {
      proj.copy(o.pos).project(cam)
      o.w ||= o.el.offsetWidth
      let x = ((proj.x + 1) / 2) * size.w
      const half = o.w / 2 + 6
      // 장면 가장자리에 걸친 라벨은 안쪽으로 밀어 넣는다(완전히 화면 밖에 있는 대상은 그대로 둔다)
      if (x > -half && x < size.w + half) x = Math.min(Math.max(x, half), size.w - half)
      o.x = x
      o.y = ((1 - proj.y) / 2) * size.h
      o.el.style.transform = `translate(${o.x}px, ${o.y}px) translate(-50%, -50%)`
    }
    // 움직이는 선박 라벨과 겹치는 고정 라벨은 잠깐 흐리게 해서 글자가 포개지지 않게 한다
    if (!moverTag) return
    moverTag.w ||= moverTag.el.offsetWidth
    for (const o of L) {
      if (o === moverTag) continue
      if (!o.w) continue
      const hit = Math.abs(o.x - moverTag.x) < (o.w + moverTag.w) / 2 + 6 && Math.abs(o.y - moverTag.y) < 24
      if (hit !== o.dim) { o.dim = hit; o.el.classList.toggle('dim', hit) }
    }
  }

  // 움직임: 입항(14초) → 접안·하역(6초, 마지막 3초는 예인선이 끌어내며 선수를 돌린다) → 출항(9초) → 반복
  const T_IN = 14, T_HOLD = 6, T_TURN = 3, T_OUT = 9, T_ALL = T_IN + T_HOLD + T_OUT, T_OFFSET = 8
  const tan = new THREE.Vector3(), side = new THREE.Vector3()
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
  const endHeading = (() => { entry.getTangentAt(0.999, tan); return Math.atan2(-tan.x, -tan.z) })()
  let lastU = 0, lastPhase = ''
  const TAG = { in: 'GOLDEN WAVE → #62', hold: 'GOLDEN WAVE · #62 <span class="ko">접안</span>', out: 'GOLDEN WAVE · <span class="ko">출항</span>' }
  const setMover = (t) => {
    const c = t % T_ALL
    const phase = c < T_IN ? 'in' : c < T_IN + T_HOLD ? 'hold' : 'out'
    let u = 0, curve = entry, moving = true
    if (phase === 'in') u = ease(c / T_IN) * 0.9999
    else if (phase === 'out') { curve = exit; u = Math.max(0.0001, ease((c - T_IN - T_HOLD) / T_OUT) * 0.9999) }
    else moving = false
    if (phase !== lastPhase) { if (phase === 'in') trail.length = 0; lastU = u; if (moverTag) { moverTag.el.innerHTML = TAG[phase]; moverTag.w = 0 } lastPhase = phase }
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
    const stern = mover.position.clone().addScaledVector(tan, -12)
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
