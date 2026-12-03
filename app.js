// D-MIN 랜딩페이지 동작: 대기열 그래픽, 단계별 연출, 제품 화면 상호작용. 수치는 모두 예시 데이터다.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const clamp01 = (v) => Math.min(1, Math.max(0, v))
  const usd = (n) => '$' + Math.round(n).toLocaleString('en-US')

  // ── 상단 메뉴와 단계 레일: 지금 보고 있는 단계를 표시한다 ──────────
  const links = $$('.top nav a, .rail a')
  const io = new IntersectionObserver((ents) => {
    for (const e of ents) if (e.isIntersecting) links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + e.target.id)))
  }, { rootMargin: '-45% 0px -50% 0px' })
  $$('main > section[id]').forEach((s) => io.observe(s))

  // 화면에 처음 들어올 때 한 번만 실행한다
  const once = (el, fn, threshold = 0.4) => new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); fn() } }, { threshold }).observe(el)
  // t0부터 dur 동안 k(0→1)를 넘겨 준다
  const play = (dur, fn, done) => {
    const t0 = performance.now()
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); fn(k); if (k < 1) requestAnimationFrame(step); else if (done) done() }
    requestAnimationFrame(step)
  }

  // ── 1단계: 세 선석으로 들어오는 배의 줄이 다시 세워지는 대기열 그래픽 ──
  const lanesCanvas = $('#lanes')
  if (lanesCanvas) heroLanes(lanesCanvas)

  function heroLanes(canvas) {
    const ctx = canvas.getContext('2d')
    const qState = $('#queue-state')
    let W = 0, H = 0, lanes = [], small = false, moved = 0
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      W = canvas.clientWidth; H = canvas.clientHeight
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      small = W < 520
      lanes = [0, 1, 2].map((i) => {
        const sx = (0.1 + i * 0.34) * W, ex = (0.28 + i * 0.22) * W, ey = H * 0.17
        return [{ x: sx, y: H * 1.08 }, { x: sx + W * 0.02, y: H * 0.62 }, { x: ex - W * 0.04, y: H * 0.4 }, { x: ex, y: ey }]
      })
    }
    const bez = (p, t) => {
      const u = 1 - t
      return { x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x, y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y }
    }
    const tangent = (p, t) => { const a = bez(p, Math.max(0, t - 0.01)), b = bez(p, Math.min(1, t + 0.01)); return Math.atan2(b.y - a.y, b.x - a.x) }
    const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
    const curve = (p, t0 = 0, t1 = 1) => {
      ctx.beginPath()
      for (let k = 0; k <= 40; k++) { const q = bez(p, t0 + (t1 - t0) * (k / 40)); k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y) }
    }

    // 배: 항로 번호, 진행도 t, 정박 시간, 재배치 상태
    const ships = []
    const DOCK = 0.9, GAP = 0.17
    const spawn = (lane, t = 0) => ships.push({ lane, t, hold: 0, from: lane, mix: 1, fade: 1, stuck: 0 })
    ;[[0, 0.62], [0, 0.32], [1, 0.74], [1, 0.48], [1, 0.22], [2, 0.55], [2, 0.12]].forEach(([l, t]) => spawn(l, t))
    let lastReorder = 0, tag = null

    const drawShip = (x, y, a, s, hot, alpha, waiting) => {
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s)
      // 항적: 움직일 때만
      if (!waiting) {
        ctx.strokeStyle = 'rgba(74, 87, 104, .28)'; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(-80, -17); ctx.moveTo(-34, 6); ctx.lineTo(-80, 17); ctx.stroke()
      }
      // 선체(남색) + 선저 띠(붉은색)
      ctx.beginPath(); ctx.moveTo(-34, -10); ctx.lineTo(16, -10); ctx.quadraticCurveTo(36, -10, 42, 0); ctx.quadraticCurveTo(36, 10, 16, 10); ctx.lineTo(-34, 10); ctx.closePath()
      ctx.fillStyle = '#a42f2d'; ctx.fill()
      ctx.beginPath(); ctx.moveTo(-32, -8); ctx.lineTo(15, -8); ctx.quadraticCurveTo(32, -8, 38, 0); ctx.quadraticCurveTo(32, 8, 15, 8); ctx.lineTo(-32, 8); ctx.closePath()
      ctx.fillStyle = '#1c2843'; ctx.fill()
      // 갑판 · 배관
      ctx.fillStyle = '#7a3a33'; ctx.fillRect(-20, -5.5, 44, 11)
      ctx.strokeStyle = 'rgba(214, 222, 230, .75)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(-18, -1.5); ctx.lineTo(22, -1.5); ctx.moveTo(-18, 1.8); ctx.lineTo(22, 1.8); ctx.stroke()
      // 거주구 · 연돌
      ctx.fillStyle = '#f2f4f6'; ctx.fillRect(-31, -6.5, 10, 13)
      ctx.fillStyle = hot ? '#c2410c' : '#1c2843'; ctx.fillRect(-29.5, -2.5, 4, 5)
      ctx.restore()
    }

    const frame = (now) => {
      const sec = now / 1000
      ctx.clearRect(0, 0, W, H)
      // 해도 격자
      ctx.strokeStyle = 'rgba(15, 23, 42, .045)'; ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = 0.5; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H) }
      for (let y = 0.5; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y) }
      ctx.stroke()
      // 부두와 선석
      const ends = lanes.map((p) => p[3])
      const pierY = ends[0].y - 24
      ctx.fillStyle = '#c9d3dc'
      ctx.fillRect(0, pierY - 10, W, 10)
      ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.textAlign = 'center'
      ;['#52', '#61', '#62'].forEach((code, i) => {
        const e = ends[i]
        ctx.fillStyle = '#aeb8c3'; ctx.fillRect(e.x - 2.5, pierY, 5, 14)
        ctx.fillStyle = '#4a5768'; ctx.fillText(code, e.x, pierY - 16)
      })
      // 항로: 가는 점선
      ctx.setLineDash([5, 6]); ctx.strokeStyle = '#b9c4cf'; ctx.lineWidth = 1.5
      lanes.forEach((p) => { curve(p); ctx.stroke() })
      ctx.setLineDash([])

      // 배 이동: 앞 배와 간격을 지키며 선석까지 올라가고, 정박 후 사라진다
      const dt = reduce ? 0 : Math.min(0.05, (now - (frame.last || now)) / 1000)
      frame.last = now
      for (const s of ships) {
        const ahead = ships.filter((o) => o !== s && o.lane === s.lane && o.t > s.t).reduce((m, o) => Math.min(m, o.t), 1.5)
        const limit = Math.min(DOCK, ahead - GAP)
        if (s.t < limit) { s.t = Math.min(limit, s.t + dt * 0.045); s.stuck = 0 } else if (s.t < DOCK - 0.001) s.stuck += dt
        if (s.t >= DOCK - 0.001) { s.hold += dt; if (s.hold > 3) s.fade -= dt * 1.2 }
        if (s.mix < 1) s.mix = Math.min(1, s.mix + dt / 1.6)
      }
      for (let i = ships.length - 1; i >= 0; i--) if (ships[i].fade <= 0) { const l = ships[i].lane; ships.splice(i, 1); spawn(l, 0) }
      // 5초마다 붐비는 항로의 선박을 덜 붐비는 항로로 옮긴다. 옮길 자리가 없으면 1초 뒤에 다시 찾는다
      if (!reduce && sec - lastReorder > 5) {
        const count = [0, 1, 2].map((l) => ships.filter((s) => s.lane === l && s.t < DOCK).length)
        let pick = null
        for (const s of ships.filter((s) => s.t > 0.08 && s.t < 0.55 && s.mix >= 1).sort((a, b) => count[b.lane] - count[a.lane] || a.t - b.t)) {
          // 새 항로의 앞뒤 배와 선체 길이(약 0.14)만큼 떨어져 있으면 끼워 넣는다. 뒤따르는 배는 간격이 벌어질 때까지 기다린다
          const to = [0, 1, 2].filter((l) => count[l] < count[s.lane]).find((l) => !ships.some((o) => o.lane === l && Math.abs(o.t - s.t) < 0.14))
          if (to !== undefined) { pick = [s, to]; break }
        }
        lastReorder = pick ? sec : sec - 4
        if (pick) {
          const [mover, to] = pick
          mover.from = mover.lane; mover.lane = to; mover.mix = 0; mover.stuck = 0; tag = { ship: mover, until: sec + 2.6 }
          moved++
          qState.className = 'st green'; qState.textContent = `순서 재배치 ${moved}건`
        }
      }
      // 재배치된 배의 새 경로: 주황 실선(선택된 계획)
      if (tag && sec < tag.until) {
        ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 2
        curve(lanes[tag.ship.lane], tag.ship.t, DOCK); ctx.stroke()
      }
      for (const s of ships) {
        const pa = lanes[s.from], pb = lanes[s.lane], m = ease(s.mix)
        const A = bez(pa, s.t), B = bez(pb, s.t)
        const x = A.x + (B.x - A.x) * m, y = A.y + (B.y - A.y) * m
        let ang = tangent(pb, s.t)
        if (s.mix < 1) ang += Math.sin(m * Math.PI) * (s.lane > s.from ? 0.45 : -0.45)
        const scale = (small ? 0.46 : 0.58) + 0.3 * (y / H)
        const waiting = s.stuck > 0.6
        drawShip(x, y, ang, scale, tag && tag.ship === s, Math.max(0, Math.min(1, s.fade, (s.t + 0.02) / 0.12)), waiting)
        // 앞 배 때문에 멈춘 배: 체선 위험 표시(빨강)
        if (waiting && s.fade >= 1) { ctx.fillStyle = '#c42b36'; ctx.beginPath(); ctx.arc(x + 18 * scale, y - 20 * scale, 3.5, 0, Math.PI * 2); ctx.fill() }
        s.x = x; s.y = y
      }
      if (tag && sec < tag.until && tag.ship.x) {
        const { x, y } = tag.ship
        ctx.font = '600 12px "Pretendard Variable", Pretendard, sans-serif'; ctx.textAlign = 'left'
        const text = '순서 재배치', w = ctx.measureText(text).width + 16
        const tx = Math.min(x + 22, W - w - 6)
        ctx.fillStyle = '#c2410c'; ctx.fillRect(tx, y - 36, w, 22)
        ctx.fillStyle = '#fff'; ctx.fillText(text, tx + 8, y - 20.5)
      }
      if (running) raf = requestAnimationFrame(frame)
    }
    let running = false, raf = 0
    resize()
    new ResizeObserver(() => { resize(); if (!running) frame(performance.now()) }).observe(canvas)
    if (reduce) { frame(performance.now()); qState.className = 'st idle'; qState.textContent = '예시 배치'; return }
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; frame.last = performance.now(); raf = requestAnimationFrame(frame) }
      else if (!e.isIntersecting) { running = false; cancelAnimationFrame(raf) }
    }).observe(canvas)
  }

  // ── 2단계: 항해 한 번(입항 → 접안 → 출항 → 정산)을 선으로 그린다 ──
  const vLine = $('#voyage-line'), vShip = $('#voyage-ship'), VLEN = 1168
  const voyage = (k) => {
    const e = 1 - Math.pow(1 - k, 3)
    vLine.style.strokeDashoffset = VLEN * (1 - e)
    vShip.setAttribute('transform', `translate(${16 + (VLEN - 34) * e} 44)`)
  }
  if (reduce) voyage(1)
  else once($('.voyage'), () => play(3600, voyage), 0.6)

  // ── 3단계: 계획 실행 과정. 화면에 들어오면 한 번 실행된다 ────────
  const STEPS = $$('#steps7 li'), logEl = $('#log'), live = $('#run-live')
  const LOG = [
    [0.04, '<span class="t">06:00:01</span>INPUT  계획 대상 선박 11척 확인'],
    [0.12, '<span class="t">06:00:03</span>RATES  선박 × 부두 하역 속도 산출'],
    [0.2, '<span class="t">06:00:04</span>RATES  <span class="ok">완료</span> · 제외 선박 0척'],
    [0.28, '<span class="t">06:00:09</span>SOLVE_A  체선료 최소 · <span class="ok">해 찾음</span>'],
    [0.4, '<span class="t">06:00:15</span>SOLVE_B  A 결과로 유형 선택 → 풍속 균형'],
    [0.5, '<span class="t">06:00:21</span>SOLVE_C  선박 버퍼 4시간 · <span class="ok">해 찾음</span>'],
    [0.62, '<span class="t">06:00:24</span>RISK  A안 <span class="warn">강풍 중 접·이안 4건</span>'],
    [0.7, '<span class="t">06:00:25</span>RISK  B · C안 리스크 낮음'],
    [0.8, '<span class="t">06:00:31</span>AGENT  비교 보고서 숫자 23개 대조 · <span class="ok">일치</span>'],
    [0.9, '<span class="t">06:00:32</span>PUBLISH  후보 3개 기록 · 기준선 확정'],
  ]
  const CANDS = $$('#run tr[data-c]'), CAND_AT = { A: 0.3, B: 0.42, C: 0.52 }
  const renderRun = (p) => {
    STEPS.forEach((li, i) => {
      const at = (i + 1) / 8
      li.classList.toggle('done', p >= at + 1 / 8 || p >= 0.97)
      li.classList.toggle('on', p >= at && p < at + 1 / 8 && p < 0.97)
    })
    logEl.innerHTML = LOG.filter(([at]) => p >= at).slice(-7).map(([, h]) => `<div>${h}</div>`).join('')
    CANDS.forEach((c) => {
      const k = clamp01((p - CAND_AT[c.dataset.c]) / 0.12)
      c.classList.toggle('wait', k === 0)
      const cost = c.querySelector('.cost')
      cost.textContent = k ? usd(Number(cost.dataset.cost) * k) : '—'
      c.querySelector('.rk').style.visibility = p >= 0.62 ? 'visible' : 'hidden'
      c.classList.toggle('pick', p >= 0.9 && c.dataset.c === 'B')
    })
    const done = p >= 0.92
    live.className = 'st ' + (p === 0 ? 'idle' : done ? 'green' : 'amber')
    live.textContent = p === 0 ? '대기' : done ? '완료 · 후보 3개' : '실행 중'
  }
  let running = false
  const runEngine = () => {
    if (running) return
    running = true
    play(6500, renderRun, () => { running = false })
  }
  $('#run-again').addEventListener('click', runEngine)

  // ── 제품 화면: 접안 계획 후보 비교 ─────────────────────
  const T0 = 6, T1 = 78, WIND = [26, 32], FREE = 4
  const BERTHS = [['3부두', '31'], ['3부두', '32'], ['5부두', '51'], ['5부두', '52'], ['6부두', '61'], ['6부두', '62']]
  const V = {
    HANA: ['HANA PIONEER', '원유', 6, 22, 32000], GOLDEN: ['GOLDEN WAVE', '원유', 9, 24, 34000], BLUE: ['BLUE HORIZON', '원유', 13, 20, 32000],
    OCEAN: ['OCEAN MIRAE', '나프타', 8, 16, 26000], KOREA: ['KOREA SPIRIT', '나프타', 12, 15, 26000], AMBER: ['AMBER TIDE', '나프타', 18, 14, 26000],
    SEA: ['SEA DUBHE', '경유', 10, 12, 21000], PACIFIC: ['PACIFIC LINK', '경유', 14, 11, 21000], NORDIC: ['NORDIC STAR', '등유', 16, 10, 19000],
    CORAL: ['CORAL BAY', '경유', 21, 10, 21000], MARE: ['MARE NOSTRUM', '벙커C', 24, 13, 22000],
  }
  // 후보별 배치: [선석, 접안 시각(12.03 00:00부터 시간)]
  const PLANS = {
    base: { HANA: ['61', 6], GOLDEN: ['61', 28], BLUE: ['61', 52], OCEAN: ['51', 8], KOREA: ['51', 24], AMBER: ['51', 39], SEA: ['31', 10], PACIFIC: ['31', 22], NORDIC: ['31', 33], CORAL: ['31', 43], MARE: ['32', 24] },
    A: { HANA: ['61', 6], GOLDEN: ['62', 9], BLUE: ['61', 28], OCEAN: ['51', 8], KOREA: ['52', 12], AMBER: ['51', 24], SEA: ['31', 10], PACIFIC: ['32', 14], NORDIC: ['31', 22], CORAL: ['32', 25], MARE: ['52', 27] },
    B: { HANA: ['61', 10], GOLDEN: ['62', 9], BLUE: ['61', 34], OCEAN: ['51', 8], KOREA: ['52', 17], AMBER: ['51', 32], SEA: ['31', 10], PACIFIC: ['32', 14], NORDIC: ['31', 24], CORAL: ['32', 32], MARE: ['52', 34] },
    C: { HANA: ['61', 10], GOLDEN: ['62', 9], BLUE: ['61', 36], OCEAN: ['51', 8], KOREA: ['52', 17], AMBER: ['51', 32], SEA: ['31', 10], PACIFIC: ['32', 14], NORDIC: ['31', 32], CORAL: ['32', 32], MARE: ['52', 36] },
  }
  const inWind = (t) => t >= WIND[0] && t < WIND[1]
  const isNight = (t) => { const h = t % 24; return h >= 18 || h < 6 }
  const pad = (n) => String(n).padStart(2, '0')
  const DAYS = ['12.03 목', '12.04 금', '12.05 토', '12.06 일']
  const clock = (t) => `${DAYS[Math.floor(t / 24)].slice(0, 5)} ${pad(Math.floor(t % 24))}:${pad(Math.round((t % 1) * 60))}`
  const evaluate = (key) => {
    const rows = Object.entries(PLANS[key]).map(([id, [berth, start]]) => {
      const [name, cargo, eta, dur, rate] = V[id]
      const wait = start - eta, dem = Math.max(0, wait - FREE), end = start + dur
      return { id, name, cargo, eta, dur, rate, berth, start, end, wait, dem, cost: dem * rate / 24, mvStart: inWind(start), mvEnd: inWind(end), night: isNight(start) }
    })
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0)
    const wind = sum((r) => r.mvStart + r.mvEnd)
    return { key, rows, cost: Math.round(sum((r) => r.cost)), wait: sum((r) => r.wait), wind, night: sum((r) => +r.night), risk: wind >= 3 ? 'HIGH' : wind ? 'MEDIUM' : 'LOW' }
  }
  const EV = Object.fromEntries(Object.keys(PLANS).map((k) => [k, evaluate(k)]))
  // 엔진 연출의 후보 금액은 이 계산값과 같아야 한다
  for (const c of CANDS) c.querySelector('.cost').dataset.cost = EV[c.dataset.c].cost
  if (reduce) renderRun(1)
  else { renderRun(0); once($('#run'), runEngine, 0.5) }

  const g = $('#gantt')
  const pct = (t) => ((t - T0) / (T1 - T0)) * 100
  const PIER = 26, ROW = 52, rowTop = {}
  let html = '<div class="g-row axis"><div class="g-lab" style="font-family:var(--sans)">선석</div><div class="g-track">'
  for (let t = T0 + 6; t < T1; t += 6) {
    html += t % 24 === 0 ? `<span class="g-tick day" style="left:${pct(t)}%">${DAYS[t / 24].slice(0, 5)}<span style="font-family:var(--sans);font-weight:500;margin-left:4px">${DAYS[t / 24].slice(6)}</span></span>` : `<span class="g-tick" style="left:${pct(t)}%">${pad(t % 24)}</span>`
  }
  html += '</div></div>'
  let y = 0, lastPier = ''
  for (const [pier, id] of BERTHS) {
    if (pier !== lastPier) { html += `<div class="g-row pier"><div class="g-lab">${pier}</div><div class="g-track"></div></div>`; y += PIER; lastPier = pier }
    rowTop[id] = y
    html += `<div class="g-row"><div class="g-lab"><span class="g-berth">#${id}</span></div><div class="g-track"></div></div>`
    y += ROW
  }
  html += '<div class="g-layer">'
  for (let d = 18; d < T1; d += 24) html += `<div class="g-night" style="left:${pct(Math.max(T0, d))}%;width:${pct(Math.min(T1, d + 12)) - pct(Math.max(T0, d))}%"></div>`
  for (let t = T0 + 6; t < T1; t += 6) html += `<div class="g-vline${t % 24 === 0 ? ' day' : ''}" style="left:${pct(t)}%"></div>`
  html += `<div class="g-wind" style="left:${pct(WIND[0])}%;width:${pct(WIND[1]) - pct(WIND[0])}%"><span>강풍</span></div></div><div class="g-bars" id="bars"></div><div class="tip" id="tip"></div>`
  g.innerHTML = html
  const bars = $('#bars'), tip = $('#tip')
  const els = {}
  for (const id of Object.keys(V)) {
    const wait = document.createElement('div'); wait.className = 'v-wait'
    const bar = document.createElement('button'); bar.type = 'button'; bar.className = 'v-bar'; bar.dataset.id = id
    bar.innerHTML = `<span class="dem-fill"></span><span class="t">${V[id][0]}${V[id][3] >= 12 ? `<small>${V[id][1]}</small>` : ''}<small class="w"></small></span>`
    const m1 = document.createElement('i'); m1.className = 'v-mv'
    const m2 = document.createElement('i'); m2.className = 'v-mv'
    bars.append(wait, bar, m1, m2)
    els[id] = { wait, bar, m1, m2 }
  }
  let cur = null
  const place = (ev) => {
    for (const r of ev.rows) {
      const { wait, bar, m1, m2 } = els[r.id]
      const top = rowTop[r.berth] + 8
      bar.style.left = pct(r.start) + '%'; bar.style.width = (pct(r.end) - pct(r.start)) + '%'; bar.style.top = top + 'px'
      bar.classList.toggle('dem', r.dem > 0)
      bar.querySelector('.dem-fill').style.width = (r.dem / r.dur) * 100 + '%'
      bar.setAttribute('aria-label', `${r.name}, 선석 ${r.berth}, 접안 ${clock(r.start)}, 대기 ${r.wait}시간${r.dem ? `, 체선료 ${usd(r.cost)}` : ''}`)
      wait.style.left = pct(r.eta) + '%'; wait.style.width = (pct(r.start) - pct(r.eta)) + '%'; wait.style.top = (top + 34) + 'px'
      wait.style.opacity = r.wait > 0 ? 1 : 0
      wait.classList.toggle('long', r.dem > 0)
      bar.querySelector('.w').textContent = r.dem ? `대기 ${r.wait}h` : ''
      for (const [m, on, t] of [[m1, r.mvStart, r.start], [m2, r.mvEnd, r.end]]) { m.style.left = pct(t) + '%'; m.style.top = (top + 14) + 'px'; m.style.opacity = on ? 1 : 0 }
    }
  }
  const tween = (el, from, to, fmt) => {
    if (reduce || from === to) { el.innerHTML = fmt(to); return }
    const t0 = performance.now(), D = 900
    const step = (now) => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 4); el.innerHTML = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }
  const delta = (el, d, unit) => {
    if (!d) { el.textContent = ''; el.className = 'd flat'; return }
    el.innerHTML = `<span class="u" style="font-size:12px;margin:0 4px 0 0">기존 대비</span>${d < 0 ? '−' : '+'}${unit(Math.abs(d))}`
    el.className = 'd ' + (d < 0 ? 'good' : 'bad')
  }
  const RISK = { HIGH: ['red', '높음 · 확인 필요'], MEDIUM: ['amber', '보통'], LOW: ['green', '낮음'] }
  const report = (ev) => {
    const A = EV.A, base = EV.base
    const worst = ev.rows.reduce((a, r) => (r.wait > a.wait ? r : a))
    switch (ev.key) {
      case 'base': return `도착 순서대로 고정 선석에 붙이면 원유선 세 척이 6부두 #61 한 곳에 몰립니다. <strong>${worst.name}</strong>은 도착 예정 시각(ETA)보다 <strong>${worst.wait}시간</strong> 늦게 접안하고, 예상 체선료는 <strong class="num">${usd(ev.cost)}</strong>입니다.`
      case 'A': return `체선료가 가장 낮은 안입니다. 기존 계획보다 <strong class="num">${usd(base.cost - ev.cost)}</strong> 줄어듭니다. 다만 강풍 예보 구간(12.04 02:00–08:00)에 접안·이안이 <strong>${ev.wind}건</strong> 겹치므로, 확정하기 전에 담당자 확인이 필요합니다.`
      case 'B': return `강풍 구간의 접안·이안을 모두 피하고, 같은 선석의 선박 사이에 2시간씩 여유를 둡니다. A안보다 체선료가 <strong class="num">${usd(ev.cost - A.cost)}</strong> 늘지만, 기존 계획보다는 <strong class="num">${usd(base.cost - ev.cost)}</strong> 적습니다.`
      case 'C': return `선박 사이 여유를 4시간으로 늘려, 한 척의 ETA가 늦어져도 뒤 선박까지 밀리지 않게 합니다. A안보다 체선료가 <strong class="num">${usd(ev.cost - A.cost)}</strong> 늘지만, 기존 계획보다는 <strong class="num">${usd(base.cost - ev.cost)}</strong> 적습니다.`
    }
  }
  const sCost = $('#s-cost'), sWait = $('#s-wait'), sWind = $('#s-wind'), sNight = $('#s-night'), sRisk = $('#s-risk'), badge = $('#report-badge')
  const select = (key) => {
    const prev = cur, ev = EV[key]
    cur = ev
    $$('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plan === key)))
    place(ev)
    tween(sCost, prev ? prev.cost : ev.cost, ev.cost, usd)
    tween(sWait, prev ? prev.wait : ev.wait, ev.wait, (n) => Math.round(n) + '<span class="u">시간</span>')
    sWind.innerHTML = ev.wind + '<span class="u">건</span>'; sWind.style.color = ev.wind ? 'var(--c-amber)' : ''
    sNight.innerHTML = ev.night + '<span class="u">척</span>'
    delta($('#s-cost-d'), ev.cost - EV.base.cost, usd)
    delta($('#s-wait-d'), ev.wait - EV.base.wait, (n) => n + '<span class="u" style="font-size:12px">시간</span>')
    sRisk.className = 'st risk ' + RISK[ev.risk][0]; sRisk.textContent = RISK[ev.risk][1]
    $('#report').innerHTML = report(ev)
    badge.className = key === 'base' ? 'st idle' : 'st green'
    badge.textContent = key === 'base' ? '비교 기준' : '숫자 검증 통과'
  }
  let auto = true
  $$('.seg button').forEach((b) => b.addEventListener('click', () => { auto = false; select(b.dataset.plan) }))
  const show = (bar) => {
    const r = cur.rows.find((x) => x.id === bar.dataset.id)
    tip.innerHTML = `<b>${r.name}</b><div class="sub">${r.cargo} · 선석 <span class="mono">#${r.berth}</span></div><dl>
      <dt>ETA</dt><dd>${clock(r.eta)}</dd><dt>접안</dt><dd>${clock(r.start)}</dd><dt>이안</dt><dd>${clock(r.end)}</dd>
      <dt>대기</dt><dd>${r.wait}h</dd><dt>체선료</dt><dd style="color:${r.dem ? 'var(--c-red)' : 'inherit'}">${r.dem ? usd(r.cost) : '<span style="font-family:var(--sans)">없음</span>'}</dd></dl>`
    const gb = g.getBoundingClientRect(), bb = bar.getBoundingClientRect()
    let x = bb.left - gb.left + Math.min(bb.width, 160) / 2 - 124
    x = Math.max(8, Math.min(x, gb.width - 256))
    tip.style.left = x + 'px'
    tip.style.top = bb.top - gb.top < 150 ? (bb.bottom - gb.top + 8) + 'px' : (bb.top - gb.top - tip.offsetHeight - 8) + 'px'
    tip.classList.add('on')
  }
  const hide = () => tip.classList.remove('on')
  bars.addEventListener('pointerover', (e) => { const b = e.target.closest('.v-bar'); if (b) show(b) })
  bars.addEventListener('pointerout', (e) => { if (e.target.closest('.v-bar') && !e.relatedTarget?.closest?.('.v-bar')) hide() })
  bars.addEventListener('focusin', (e) => { const b = e.target.closest('.v-bar'); if (b) show(b) })
  bars.addEventListener('focusout', hide)
  select('base')
  // 비교 화면이 보이면 기존 계획을 잠깐 보여 준 뒤 A안으로 다시 배치한다
  new IntersectionObserver(([e], obs) => {
    if (!e.isIntersecting) return
    obs.disconnect()
    setTimeout(() => { if (auto) select('A') }, reduce ? 0 : 1200)
  }, { threshold: 0.4 }).observe(g)

  // ── 기능 탭: 7초마다 다음 기능으로 넘어가고, 누르면 자동 전환을 멈춘다 ──
  const tabs = $$('.feat-list [role=tab]'), panes = $$('.feat-pane')
  let fi = 0, ftimer = 0, fauto = !reduce, fvisible = false
  const pick = (i, focus) => {
    fi = i
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; t.querySelector('.bar').classList.remove('run') })
    panes.forEach((p, k) => p.classList.toggle('on', k === i))
    if (focus) tabs[i].focus()
    clearTimeout(ftimer)
    if (fauto && fvisible) {
      const bar = tabs[i].querySelector('.bar')
      void bar.offsetWidth
      bar.classList.add('run')
      ftimer = setTimeout(() => pick((fi + 1) % tabs.length), 7000)
    }
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { fauto = false; pick(i) })
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
      if (k) { e.preventDefault(); fauto = false; pick((i + k + tabs.length) % tabs.length, true) }
    })
  })
  new IntersectionObserver(([e]) => { fvisible = e.isIntersecting; if (fvisible) pick(fi); else clearTimeout(ftimer) }, { threshold: 0.3 }).observe($('.feat-grid'))

  // What-If 결정과 되돌리기
  const wiState = $('#wi-state'), wiApply = $('#wi-apply'), wiSkip = $('#wi-skip'), wiUndo = $('#wi-undo')
  const decide = (state, text) => {
    fauto = false; clearTimeout(ftimer)
    wiState.className = 'st ' + state; wiState.textContent = text
    const done = state !== 'amber'
    wiApply.hidden = wiSkip.hidden = done
    wiUndo.hidden = !done
    ;(done ? wiUndo : wiApply).focus()
  }
  wiApply.addEventListener('click', () => decide('green', 'C안에 반영함 · 계획 v13'))
  wiSkip.addEventListener('click', () => decide('idle', '반영 안 함'))
  wiUndo.addEventListener('click', () => decide('amber', '결정 전'))

  // ── 데모 요청 ─────────────────────────────────────────
  const form = $('#demo-form'), panel = $('#demo-panel'), mail = $('#f-mail'), err = $('#f-mail-err')
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const v = mail.value.trim()
    const msg = !v ? '업무 이메일을 입력해 주세요.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '이메일 형식이 아닙니다. name@company.com처럼 입력해 주세요.' : ''
    err.textContent = msg
    mail.setAttribute('aria-invalid', String(!!msg))
    if (msg) { mail.focus(); return }
    $('#done-msg').textContent = `실제 서비스라면 ${v}(으)로 시연 일정을 안내합니다. 이 사이트는 시연용이라 전송하지 않았습니다.`
    panel.classList.add('sent')
    $('#demo-again').focus()
  })
  mail.addEventListener('input', () => { if (err.textContent) { err.textContent = ''; mail.setAttribute('aria-invalid', 'false') } })
  $('#demo-again').addEventListener('click', () => { form.reset(); panel.classList.remove('sent'); mail.focus() })
})()
