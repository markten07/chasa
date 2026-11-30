/* 돌아오지 못한 차사 — 진행 화면.
   이 화면이 단계의 주인이다: 방 상태를 보고 조건이 차면 다음 단계로 넘긴다.
   손님은 휴대폰에서 자기 것(준비 · 뽑기 · 고르기 · 투표)만 쓴다. 아래 "직원용" 단추는 예비다. */
(() => {
  const { ROLES, ORDER, PLACES, PILES, CARDS, RULES, BASE, EXTRA, TIMES, PHASES, VIDEO, SATO } = CHASA;
  const $ = s => document.querySelector(s);
  const esc = ART.esc;
  let R = null, armed = false, pending = null, lastPhase = null, lastHit = null;
  const KEY = 'chasaHostRoom';
  const QR = ORDER.map(r => ROLES[r].no).sort(() => Math.random() - .5);       // 호패 순서를 섞어 누가 어떤 인물이 될지 모르게 한다

  /* ── 방 열기 ── */
  async function boot() {
    NET.init();
    NET.on(r => { R = r; if (!R) return; if (!hist().length) remember({}); step(); paint(); });       // 처음 본 상태가 되돌리기의 바닥이 된다
    const saved = sessionStorage.getItem(KEY);
    if (!(saved && await NET.join(saved))) {
      const code = await NET.create({ at: Date.now(), phase: 'lobby', round: 0, lap: '', gate: 'lobby:0', phaseAt: Date.now(), start: Math.floor(Math.random() * 4) });
      sessionStorage.setItem(KEY, code);
    }
    setInterval(() => { if (R) { step(); paintClock(); paintPeople(); } }, 1000);
  }

  /* ── 단계 넘기기 ── */
  const list = s => (s ? String(s).split(',').filter(Boolean) : []);
  const allIn = () => ORDER.every(r => R.players?.[r]?.in);
  const allOk = () => ORDER.every(r => R.ok?.[r] === R.gate);
  const left = () => Object.values(R.inv?.piles || {}).reduce((n, s) => n + list(s).length, 0);
  let seq = 0;
  /* 되돌리기(직원용 · 시험용): 단계에 들어설 때마다 "그 단계가 시작되던 판 상태"를 적어 둔다.
     "이전 단계"를 누르면 바로 앞 단계의 시작 상태로 되살린다 — 그 단계에서 뽑은 단서 · 고른 것 · 투표는 지워져 다시 하게 된다.
     (단계가 끝난 상태로 되돌리면 조건이 이미 차 있어 곧바로 다시 넘어가 버린다.) 누가 들어와 있는지는 건드리지 않는다 */
  const HKEY = () => 'chasaHostHist:' + NET.room;
  const GAME = ['phase', 'round', 'lap', 'inv', 'hands', 'poll', 'votes', 'last', 'start'];
  const hist = () => { try { return JSON.parse(sessionStorage.getItem(HKEY()) || '[]'); } catch (e) { return []; } };
  const keepHist = h => { try { sessionStorage.setItem(HKEY(), JSON.stringify(h.slice(-40))); } catch (e) {} };
  function remember(next) {          // next: 새 단계에서 바뀌는 값
    const h = hist(), snap = {};
    GAME.forEach(k => { const v = k in next ? next[k] : R[k]; snap[k] = v === undefined ? null : v; });
    h.push(snap); keepHist(h);
  }
  function back() {
    const h = hist();
    if (h.length < 2) return toast('더 돌아갈 단계가 없소');
    h.pop(); keepHist(h);
    const snap = h[h.length - 1];
    pending = null; lastHit = snap.last?.at || null;
    NET.update({ ...snap, gate: `${snap.phase}:${snap.round}:${snap.lap}:b${Date.now() % 100000}${seq++}`, phaseAt: NET.now(), ok: null });
    toast('이전 단계로 돌아왔소');
  }
  function go(phase, extra = {}) {
    if (pending === R.gate) return;
    pending = R.gate;
    remember({ ...extra, phase });
    const round = extra.round ?? R.round, lap = extra.lap ?? R.lap;
    NET.update({ phase, gate: `${phase}:${round}:${lap}:${Date.now() % 100000}${seq++}`, phaseAt: NET.now(), ok: null, ...extra });
  }
  function startInv(round, lap) {
    const start = ((R.start || 0) + round - 1) % 4;
    const order = ORDER.slice(start).concat(ORDER.slice(0, start));
    let piles = R.inv?.piles || {};
    if (lap === 'base') {
      piles = {};
      Object.keys(PILES[round]).forEach(p => { piles[p] = PILES[round][p].slice().sort(() => Math.random() - .5).join(','); });
    }
    const cards = Object.values(piles).reduce((n, s) => n + list(s).length, 0);
    const q = (lap === 'base' ? order.concat(order).slice(0, order.length * BASE) : order.slice(0, order.length * EXTRA)).slice(0, cards);
    go('inv', { round, lap, inv: { queue: q.join(','), i: 0, piles }, poll: null, last: null });
  }
  const afterRound = () => (R.round === 1 ? startInv(2, 'base') : go('final'));
  function step() {
    if (!R || pending === R.gate) return;
    const p = R.phase;
    if (p === 'lobby' && allIn() && allOk()) return go('prologue');
    if (p === 'rules' && allOk()) return go('role');
    if (p === 'role' && allOk()) return startInv(1, 'base');
    if (p === 'inv' && (R.inv.i >= list(R.inv.queue).length || left() === 0)) return go('talk');
    if (p === 'talk') {
      if (R.lap === 'base' && left() > 0) {
        if (!ORDER.every(r => R.poll?.[r])) return;
        const more = ORDER.filter(r => R.poll[r] === 'more').length;
        toast(`더 조사하기 ${more} · 넘어가기 ${4 - more}`);
        return more * 2 >= ORDER.length ? startInv(R.round, 'extra') : afterRound();
      }
      if (allOk()) return afterRound();
    }
    if (p === 'final' && allOk()) return go('vote');
    if (p === 'vote' && ORDER.every(r => R.votes?.[r])) return go('result');
    if (p === 'result' && allOk()) return go('truth');
  }
  /* 직원용: 조건을 기다리지 않고 다음으로 */
  function force() {
    const p = R.phase;
    pending = null;
    if (p === 'lobby') return go('prologue');
    if (p === 'prologue') return go('rules');
    if (p === 'rules') return go('role');
    if (p === 'role') return startInv(1, 'base');
    if (p === 'inv') return go('talk');
    if (p === 'talk') return afterRound();
    if (p === 'final') return go('vote');
    if (p === 'vote') return go('result');
    if (p === 'result') return go('truth');
    if (p === 'truth') return go('end');
  }

  /* ── 그리기 ── */
  const BG = { lobby: 'camp', prologue: 'camp', rules: 'camp', role: 'four', inv: 'tower', talk: 'four', final: 'four', vote: 'four', result: 'camp', truth: 'night', end: 'table' };
  function title() {
    const p = R.phase;
    if (p === 'inv') return R.lap === 'extra' ? '한 장씩 더 살피기' : R.round === 1 ? '첫째 조사' : '둘째 조사';
    if (p === 'talk') return R.round === 1 ? '첫째 이야기' : '둘째 이야기';
    return PHASES[p];
  }
  function paint() {
    const p = R.phase, changed = lastPhase !== R.gate;
    $('#stage').style.backgroundImage = `url(assets/bg/${BG[p]}.jpg)`;
    $('#ptitle').textContent = title();
    $('#psmall').textContent = p === 'inv' || p === 'talk' ? `${R.round}회차` : '돌아오지 못한 차사';
    paintBoard();
    paintPeople();
    paintClock();
    if (changed) {
      lastPhase = R.gate;
      speak(p === 'inv' ? (R.lap === 'extra' ? 'invx' : 'inv' + R.round) : p === 'talk' ? (R.lap === 'base' && left() > 0 ? 'talk' : 'talkx') : p);
      if (p === 'prologue' || p === 'truth') cinema(p); else closeCinema();
    }
  }
  function status(r) {
    const pl = R.players?.[r], p = R.phase;
    if (!pl?.in) return ['off', '자리 비움'];
    if (NET.now() - (pl.seen || 0) > 30000) return ['away', '연결 확인 중'];
    const n = list(R.hands?.[r]).length;
    if (p === 'inv') return list(R.inv.queue)[R.inv.i] === r ? ['turn', '지금 차례'] : ['on', `단서 ${n}장`];
    if (p === 'talk' && R.lap === 'base' && left() > 0) return R.poll?.[r] ? ['on', '골랐소'] : ['', '고르는 중'];
    if (p === 'vote') return R.votes?.[r] ? ['on', '투표했소'] : ['', '고르는 중'];
    if (['lobby', 'rules', 'role', 'talk', 'final', 'result'].includes(p)) return R.ok?.[r] === R.gate ? ['on', p === 'lobby' ? '준비됐소' : '마쳤소'] : ['', p === 'lobby' ? '들어왔소' : p === 'role' ? '읽는 중' : '기다리는 중'];
    return ['on', `단서 ${n}장`];
  }
  function paintPeople() {
    $('#people').innerHTML = ORDER.map(r => { const [c, t] = status(r); return `<div class="hopae ${c}"><img src="${ART.face(r)}" alt=""><div class="nm">${ROLES[r].name}</div><div class="jb">${ROLES[r].job}</div><div class="st">${t}</div></div>`; }).join('');
  }
  function paintClock() {
    const t = TIMES[R.phase], el = $('#clock');
    if (!t) { el.textContent = ''; return; }
    const s = Math.max(0, Math.round(t - (NET.now() - R.phaseAt) / 1000));
    el.textContent = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '시간이 다 됐소';
  }
  const QRNAME = ['매화', '난초', '국화', '대나무'];       // 사군자. 순서나 인물을 짐작할 수 없는 이름
  function openQr(i) {
    const url = joinUrl(QR[i]);
    $('#qrpop').innerHTML = `<div class="panel paper qrbig"><h2>${QRNAME[i]} 호패</h2><div class="qrsvg">${qrSvg(url)}</div><div class="qrurl">${ART.esc(url.replace(/^https?:\/\//, ''))}</div><div class="waitrow"><button class="btn red" id="qrclose">닫기</button></div></div>`;
    $('#qrpop').hidden = false;
    $('#qrclose').focus();
  }
  const qrSvg = url => { const c = qrcode(0, 'M'); c.addData(url, 'Byte'); c.make(); return c.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); };
  function joinUrl(n) { const u = new URL(`${n}.html`, new URL('.', location.href)); u.searchParams.set('r', NET.room); if (NET.mode === 'local') u.searchParams.set('local', '1'); return u.href; }
  const waits = fn => `<div class="waitrow">${ORDER.map(r => `<span class="chip ${fn(r) ? 'ok' : ''}">${ROLES[r].name}${fn(r) ? ' ✓' : ''}</span>`).join('')}</div>`;

  /* 가운데 판: 위쪽에 사또와 말풍선(늘 그 자리), 아래쪽 내용만 단계마다 바꾼다 */
  function set(title, html, right = '') {
    const c = $('#content');
    $('#btitle').textContent = title;
    if ($('#headright').dataset.h !== right) { $('#headright').dataset.h = right; $('#headright').innerHTML = right; }
    if (c.dataset.h !== html) { c.dataset.h = html; c.innerHTML = html; }
  }
  function paintBoard() {
    const p = R.phase;
    $('#board').hidden = p === 'prologue' || p === 'truth';
    if (p === 'lobby') return set('호패를 받으시오',
      `<div class="qrgrid">${QR.map((n, i) => { const on = R.players?.[ORDER.find(r => ROLES[r].no === n)]?.in;       // 누가 들어온 호패는 흐리게. 눌러서 크게 보기는 그대로(같은 휴대폰이 다시 들어올 때)
        return `<button class="qrc ${on ? 'taken' : ''}" data-qr="${i}" aria-label="${QRNAME[i]} 호패 그림 크게 보기">${qrSvg(joinUrl(n))}${on ? '<em>들어왔소</em>' : ''}<span>${QRNAME[i]}</span></button>`; }).join('')}</div>`,
      `<div class="roomname"><small>방 이름</small><b>${NET.room}</b></div>`);
    if (p === 'prologue' || p === 'truth') return set(PHASES[p], '');
    if (p === 'rules') return set('사또의 당부', `<div class="rules">${RULES.map((r, i) => `<div class="rule"><i>${i + 1}</i><div><b>${r[0]}</b><span>${r[1]}</span></div></div>`).join('')}</div>`);
    if (p === 'role') return set('역할지를 읽는 때', waits(r => R.ok?.[r] === R.gate));
    if (p === 'inv') {
      const q = list(R.inv.queue), cur = q[R.inv.i], hit = R.last?.at > (R.phaseAt || 0) ? R.last : null;
      if (hit && lastHit !== hit.at) { lastHit = hit.at; toast(`${ART.josa(ROLES[hit.by].name, '이', '가')} ${ART.josa(PLACES[hit.place].short, '을', '를')} 살폈소`); }
      return set('마중 준비 터', `<div class="map">
        <svg class="roads" viewBox="0 0 100 51" preserveAspectRatio="none"><g fill="none" stroke="#c9b48a" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="1 2.4"><path d="M46 28 22 10M46 28 50 6M46 28 82 10M46 28 84 33M46 28 18 38M46 28 64 42"/></g></svg>
        ${Object.keys(PLACES).map(k => { const pl = PLACES[k], n = list(R.inv.piles?.[k]).length; return `<div class="place ${n ? '' : 'empty'} ${hit && hit.place === k && NET.now() - hit.at < 4000 ? 'hit' : ''}" style="left:${pl.x}%;top:${pl.my}%">${ART.ICON[pl.icon]}<b>${pl.name}</b><span class="left">${n ? `단서 ${n}장` : '살필 것 없음'}</span></div>`; }).join('')}</div>`,
        `<div class="turnnote">${cur ? `<b class="tagname">${ROLES[cur].name}</b>의 차례` : '조사를 마쳤소'}<small>${Math.min(R.inv.i + 1, q.length)} / ${q.length}번째 · 남은 단서 ${left()}장</small></div>`);
    }
    if (p === 'talk') {
      const poll = R.lap === 'base' && left() > 0;
      return set('서로 묻고 답하시오', poll ? waits(r => R.poll?.[r]) + `<div class="qrnote">남은 단서 ${left()}장</div>` : waits(r => R.ok?.[r] === R.gate));
    }
    if (p === 'final') return set('마지막 이야기', waits(r => R.ok?.[r] === R.gate));
    if (p === 'vote') return set('길을 흘린 사람은 누구인가', waits(r => R.votes?.[r]));
    const cnt = Object.fromEntries(ORDER.map(r => [r, ORDER.filter(v => R.votes?.[v] === r).length]));
    const max = Math.max(...Object.values(cnt)), tops = ORDER.filter(r => cnt[r] === max && max > 0);
    const picked = tops.length === 1 ? tops[0] : null;
    if (p === 'result') return set('표를 거두었소',
      `<div class="tally">${ORDER.map(r => `<div class="col"><div class="votes">${'●'.repeat(cnt[r])}</div><div class="hopae on ${picked === r ? 'top1' : ''}"><img src="${ART.face(r)}" alt=""><div class="nm">${ROLES[r].name}</div><div class="jb">${cnt[r]}표</div></div></div>`).join('')}</div>
       <div class="verdict">${picked ? `${ART.josa(ROLES[picked].name, '이', '가')} 지목됐소` : '표가 갈려 한 사람을 가리지 못했소'}</div>${waits(r => R.ok?.[r] === R.gate)}`);
    const found = Object.fromEntries(ORDER.map(r => [r, list(R.hands?.[r])]));
    const all = Object.values(found).flat(), lost = Object.keys(CARDS).filter(id => !all.includes(id));
    set(picked === 'yun' ? '길을 흘린 사람을 찾아냈소' : picked ? '윤문겸이 지목을 피했소' : '한 사람을 가리지 못했소',
      `<div class="qrnote" style="margin:0 0 10px">길을 흘린 사람은 서리 윤문겸. ${picked === 'yun' ? '네 사람의 눈이 밝았소.' : '윤 서리가 끝까지 버텼소.'}</div>
       <div class="handgrid">${ORDER.map(r => `<div><h3>${ROLES[r].name}의 보관함</h3>${found[r].map(id => `<div class="mini">${id} ${CARDS[id].t}</div>`).join('') || '<div class="mini lost">없음</div>'}</div>`).join('')}</div>
       ${lost.length ? `<h3 style="font:400 30px var(--brush);margin:12px 0 6px">찾지 못한 단서 ${lost.length}장</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${lost.map(id => `<span class="mini lost">${id} ${CARDS[id].t}</span>`).join('')}</div>` : ''}`);
  }

  /* ── 사또의 말: 한 글자씩 나타나고, 몇 초 뒤 다음 말로 ── */
  let sayT = null, sayLines = [], sayI = 0;
  const SAY_ALL = ['role', 'talk', 'talkx', 'final', 'vote'];       // 화면이 넉넉한 단계는 사또의 말을 차례로 넘기지 않고 모두 한꺼번에 보여 준다
  function speak(key) {
    sayLines = SATO[key] || []; sayI = 0;
    clearTimeout(sayT);
    const all = SAY_ALL.includes(key);
    $('#saytext').classList.toggle('all', all);
    if (!all) return line();
    $('#saydots').textContent = '';
    $('#satofig').classList.remove('talk');
    $('#saytext').innerHTML = sayLines.map(t => `<span>${esc(t)}</span>`).join('');
  }
  function line() {
    const txt = sayLines[sayI] || '', el = $('#saytext'), fig = $('#satofig');
    $('#saydots').textContent = sayLines.length > 1 ? `${sayI + 1} / ${sayLines.length}` : '';
    let n = 0; el.textContent = '';
    clearTimeout(sayT);
    (function type() {
      el.textContent = txt.slice(0, ++n);
      fig.classList.toggle('talk', n < txt.length && n % 4 < 2);
      if (n < txt.length) sayT = setTimeout(type, 34);
      else { fig.classList.remove('talk'); if (sayLines.length > 1) sayT = setTimeout(() => { sayI = (sayI + 1) % sayLines.length; line(); }, 5200); }
    })();
  }
  function paintSato() {
    $('#satofig').innerHTML = `<div class="m0">${ART.sato(false)}</div><div class="m1">${ART.sato(true)}</div>`;
    document.querySelectorAll('.plaque .face').forEach(e => { e.innerHTML = ART.sato(false); });
  }

  /* ── 영상 ── */
  /* ── 배경 음악: 영상이 나올 때는 멈추고, 끝나면 다시 튼다. 소리는 작게(사람 말소리를 가리지 않게) ── */
  const bgm = new Audio('assets/bgm.mp3'); bgm.loop = true; bgm.volume = .12; bgm.preload = 'auto';
  window.CHASA_BGM = bgm;        // 확인용
  window.CHASA_DEBUG = { get room() { return R; } };      // 시험용: tests/sim.js 가 방 상태를 읽는다
  let bgmOn = localStorage.getItem('chasaBgm') !== 'off';
  function bgmSync() {
    const video = R && (R.phase === 'prologue' || R.phase === 'truth');
    if (armed && bgmOn && !video) bgm.play().catch(() => {}); else bgm.pause();
    const b = $('#bgm'); if (b) b.textContent = bgmOn ? '음악 켜짐' : '음악 꺼짐';
  }

  function cinema(kind) {
    bgm.pause();
    const box = $('#cinema'), v = $('#video');
    box.hidden = false;
    if (v.dataset.kind !== kind) { v.dataset.kind = kind; v.src = VIDEO[kind]; }
    v.onended = () => endCinema(kind);
    $('#playnow').hidden = true;
    v.play().catch(() => { $('#playnow').hidden = false; });      // 아직 화면을 누른 적이 없으면 단추를 보여 준다
  }
  function endCinema(kind) { if (R.phase !== kind) return; pending = null; go(kind === 'prologue' ? 'rules' : 'end'); }
  function closeCinema() { const v = $('#video'); if (!$('#cinema').hidden) { v.pause(); $('#cinema').hidden = true; v.dataset.kind = ''; v.removeAttribute('src'); v.load(); } bgmSync(); }

  let toastT = null;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3600); }

  document.addEventListener('DOMContentLoaded', () => {
    paintSato();
    document.addEventListener('sato-png', paintSato);
    $('#bgm').onclick = () => { bgmOn = !bgmOn; localStorage.setItem('chasaBgm', bgmOn ? 'on' : 'off'); bgmSync(); };
    bgmSync();
    /* 브라우저는 화면을 한 번 누르기 전에는 소리를 틀어 주지 않는다. 따로 묻지 않고, 화면 어디든 처음 누르는 순간 음악을 켠다 */
    const arm = () => { if (armed) return; armed = true; bgmSync(); const v = $('#video'); if (!$('#cinema').hidden && v.paused) v.play().then(() => { $('#playnow').hidden = true; }).catch(() => {}); };
    document.addEventListener('pointerdown', arm); document.addEventListener('keydown', arm);
    $('#playnow').onclick = () => { $('#video').play().then(() => { $('#playnow').hidden = true; }).catch(() => {}); };
    document.addEventListener('click', e => {
      const q = e.target.closest('[data-qr]');
      if (q) return openQr(+q.dataset.qr);
      if (e.target.id === 'qrclose' || e.target.id === 'qrpop') $('#qrpop').hidden = true;
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#qrpop').hidden = true; });
    $('#prev').onclick = () => { if (R) back(); };
    $('#next').onclick = () => { if (R && (R.phase !== 'end')) force(); };
    $('#skipvid').onclick = () => endCinema($('#video').dataset.kind);
    $('#newgame').onclick = () => { if (confirm('지금 방을 닫고 새 게임을 시작할까요?')) { sessionStorage.removeItem(KEY); location.reload(); } };
    speak('boot');
    /* 화면 맞춤 — 기준 1600×900에 대한 배율 */
    const fit = () => document.documentElement.style.setProperty('--k', Math.min(innerWidth / 1600, innerHeight / 900).toFixed(4));
    fit(); addEventListener('resize', fit);
    boot().catch(e => { console.error(e); toast('방을 열지 못했소. 새로 고쳐 주시오'); });
  });
})();
