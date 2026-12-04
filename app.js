// D-MIN 랜딩페이지 동작: 한 화면 단위 스크롤, 단계별 연출, 제품 화면 상호작용. 수치는 모두 예시 데이터다.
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

  // ── 한 화면 단위 스크롤: 넓은 화면에서 단계마다 화면 높이에 고정하고, 넘치는 단계는 줄여서 맞춘다 ──
  // 줄여야 하는 배율이 MIN_S보다 작으면 글자가 너무 작아지므로 일반 스크롤로 되돌린다
  const root = document.documentElement, MIN_S = 0.72
  const fitWraps = $$('main > .step > .wrap')
  const clearFit = () => { root.classList.remove('fit'); fitWraps.forEach((w) => w.style.removeProperty('--s')) }
  const fit = () => {
    if (innerWidth < 1024 || innerHeight < 600) return clearFit()
    root.classList.add('fit')
    let worst = 1
    for (const w of fitWraps) {
      const st = w.parentElement, cs = getComputedStyle(st)
      const avail = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      // 1% 안쪽 차이는 줄이지 않는다(배율이 1이 아니면 글자가 미세하게 흐려진다)
      const r = avail / w.offsetHeight, s = r > 0.99 ? 1 : r
      w.style.setProperty('--s', s.toFixed(3))
      worst = Math.min(worst, s)
    }
    if (worst < MIN_S) clearFit()
  }
  let fitRaf = 0
  const refit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit) }
  // 제품 화면과 카드가 아래에서 만들어진 뒤에 잰다
  refit()
  addEventListener('resize', refit)
  addEventListener('load', refit)
  document.fonts?.ready.then(refit)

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
  // 높이가 낮은 넓은 화면에서는 한 화면에 들어가도록 선석 줄을 좁힌다(CSS의 --g-row와 같은 값)
  const COMPACT = innerWidth >= 1024 && innerHeight < 860
  const PIER = 26, ROW = COMPACT ? 42 : 52, BAR_Y = COMPACT ? 5 : 8, rowTop = {}
  g.style.setProperty('--g-row', ROW + 'px')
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
      const top = rowTop[r.berth] + BAR_Y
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
    // 단계가 배율로 줄어 있으면 화면 좌표를 배율로 나눠 툴팁 위치를 계산한다
    const gb = g.getBoundingClientRect(), bb = bar.getBoundingClientRect(), k = gb.width / g.offsetWidth || 1
    let x = (bb.left - gb.left) / k + Math.min(bb.width / k, 160) / 2 - 124
    x = Math.max(8, Math.min(x, g.offsetWidth - 256))
    tip.style.left = x + 'px'
    const top = (bb.top - gb.top) / k, bottom = (bb.bottom - gb.top) / k
    tip.style.top = top < 150 ? (bottom + 8) + 'px' : (top - tip.offsetHeight - 8) + 'px'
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

  // ── 1단계 카드: 5 · 6부두의 기존 계획이 A안으로 다시 배치되는 장면을 되풀이한다 ──
  const mini = $('#mini')
  if (mini) {
    const MB = ['51', '52', '61', '62'], RH = 31
    const mState = $('#mini-state'), mCost = $('#mini-cost')
    let h = '<div class="mini-axis"><div></div><div class="mini-track">'
    for (let t = T0 + 6; t < T1; t += 6) h += t % 24 === 0 ? `<span class="mini-tick day" style="left:${pct(t)}%">${DAYS[t / 24].slice(0, 5)}</span>` : `<span class="mini-tick" style="left:${pct(t)}%">${pad(t % 24)}</span>`
    h += '</div></div>'
    for (const b of MB) h += `<div class="mini-row"><div class="mini-lab">#${b}</div><div class="mini-track"></div></div>`
    mini.innerHTML = h + '<div class="mini-bars"></div>'
    const layer = mini.querySelector('.mini-bars'), mbs = {}
    for (const id of Object.keys(V)) {
      const el = document.createElement('div')
      el.className = 'mb'
      el.innerHTML = `<i class="h"></i><span>${V[id][0]}</span>`
      layer.append(el)
      mbs[id] = el
    }
    // 이 카드에 없는 선석(3부두)으로 가는 배는 자리를 그대로 두고 감춘다
    const lay = (ev) => {
      for (const r of ev.rows) {
        const el = mbs[r.id], row = MB.indexOf(r.berth)
        el.style.left = pct(r.start) + '%'
        el.style.width = (pct(r.end) - pct(r.start)) + '%'
        if (row >= 0) el.style.top = row * RH + 5 + 'px'
        el.style.opacity = row >= 0 ? 1 : 0
        el.classList.toggle('dem', r.dem > 0)
        el.querySelector('.h').style.width = (r.dem / r.dur) * 100 + '%'
      }
      const a = ev.key === 'A'
      mState.className = 'st ' + (a ? 'green' : 'red')
      mState.textContent = a ? 'A안으로 재배치' : '기존 계획 · #61에 몰림'
    }
    let mk = 'base'
    lay(EV.base)
    mCost.textContent = usd(EV.base.cost)
    const flip = () => { const prev = EV[mk]; mk = mk === 'base' ? 'A' : 'base'; lay(EV[mk]); tween(mCost, prev.cost, EV[mk].cost, usd) }
    if (reduce) flip()
    else {
      let timer = 0
      const loop = () => { flip(); timer = setTimeout(loop, mk === 'A' ? 5200 : 3200) }
      new IntersectionObserver(([e]) => { clearTimeout(timer); if (e.isIntersecting) timer = setTimeout(loop, mk === 'A' ? 5200 : 1800) }, { threshold: 0.3 }).observe(mini)
    }
  }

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
