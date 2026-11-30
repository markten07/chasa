/* 돌아오지 못한 차사 — 역할 화면 (휴대폰). 어떤 인물인지는 1~4.html 의 window.CHASA_ME 가 정한다.
   휴대폰은 자기 것만 쓴다: 자리(players/나), 준비(ok/나), 뽑기(거래), 고르기(poll/나), 투표(votes/나). */
(() => {
  const { ROLES, ORDER, SHEETS, PLACES, CARDS, RULES, PHASES, ASK, TIPS, ANSWERS } = CHASA;
  const ME = window.CHASA_ME, me = ROLES[ME];
  const $ = s => document.querySelector(s);
  const list = s => (s ? String(s).split(',').filter(Boolean) : []);
  let R = null, tab = 'now', page = 0, seenPages = 0, pick = null, lastGate = null, busy = false;
  const SEEN_KEY = 'chasaSheet:' + ME;

  /* ── 들어가기 ── */
  function token() { let t = localStorage.getItem('chasaToken'); if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('chasaToken', t); } return t; }
  async function enter(code) {
    code = (code || '').toUpperCase();
    if (!NET.CODE.test(code)) return '방 이름 네 글자를 넣으시오';
    if (!await NET.join(code)) return '그런 방이 없소';
    const tk = token();
    const ok = await NET.tx(r => { if (!r) return; const p = r.players?.[ME]; if (p?.in && p.tk && p.tk !== tk) return; r.players = r.players || {}; r.players[ME] = { in: true, tk, seen: Date.now() }; return r; });
    if (!ok) return '이미 다른 사람이 맡은 인물이오';
    localStorage.setItem('chasaJoined:' + ME, code);
    if (localStorage.getItem(SEEN_KEY + ':room') !== code) { localStorage.setItem(SEEN_KEY + ':room', code); localStorage.removeItem(SEEN_KEY); }
    seenPages = +localStorage.getItem(SEEN_KEY) || 0;
    $('#gate').hidden = true;
    setInterval(() => NET.update({ [`players/${ME}/seen`]: NET.now() }), 9000);
    return '';
  }
  function gate() {
    const q = new URLSearchParams(location.search).get('r') || '';
    $('#gate').innerHTML = `<div class="panel paper"><img src="${ART.face(ME)}" alt=""><h2 style="font:400 46px/1.1 var(--brush);margin:8px 0 0">${me.job} ${me.name}</h2>
      <p style="margin:6px 0 0;font:17px var(--round);color:var(--ink2)">${me.work}</p>
      <input id="code" maxlength="4" value="${ART.esc(q)}" placeholder="방 이름" autocomplete="off" autocapitalize="characters" aria-label="방 이름 네 글자">
      <div class="err" id="err"></div><button class="btn red" id="go" style="width:100%">자리에 들겠소</button></div>`;
    const go = async () => { $('#go').disabled = true; $('#err').textContent = '들어가는 중…'; const e = await enter($('#code').value.trim()); $('#err').textContent = e; $('#go').disabled = false; };
    $('#go').onclick = go;
    if (q && localStorage.getItem('chasaJoined:' + ME) === q.toUpperCase()) go();
  }

  /* ── 보내기 ── */
  const ok = () => NET.update({ [`ok/${ME}`]: R.gate });
  const isOk = r => R.ok?.[r] === R.gate;
  const left = () => Object.values(R.inv?.piles || {}).reduce((n, s) => n + list(s).length, 0);
  const myTurn = () => R.phase === 'inv' && list(R.inv.queue)[R.inv.i] === ME;
  async function draw(place) {
    if (busy) return; busy = true;
    let got = null;
    const done = await NET.tx(r => {
      if (!r || r.phase !== 'inv' || list(r.inv.queue)[r.inv.i] !== ME) return;
      const pile = list(r.inv.piles?.[place]); if (!pile.length) return;
      got = pile.shift();
      r.inv.piles[place] = pile.join(','); r.inv.i += 1;
      r.hands = r.hands || {}; r.hands[ME] = list(r.hands[ME]).concat(got).join(',');
      r.last = { by: ME, place, at: Date.now() };
      return r;
    }).catch(() => false);
    busy = false;
    if (done && got) { if (navigator.vibrate) navigator.vibrate(60); openCard(got, true); } else toast('뽑지 못했소. 다시 골라 보시오');
  }

  /* ── 그리기 ── */
  const sato = t => `<div class="satosay"><div class="fig">${ART.sato(false)}</div><div class="b">${t}</div></div>`;
  const who4 = fn => `<div class="who4">${ORDER.map(r => `<div class="${fn(r) ? 'ok' : ''} ${r === ME ? 'me' : ''}"><img src="${ART.face(r)}" alt="">${ROLES[r].name}</div>`).join('')}</div>`;
  const sec = (h, body) => `<section class="sec paper">${h ? `<h2>${h}</h2>` : ''}${body}</section>`;
  const waitBtn = (label, doneLabel) => isOk(ME) ? `<button class="btn green" disabled>${doneLabel} ✓</button>` : `<button class="btn red" data-ok>${label}</button>`;

  const helpBtn = '<section class="sec paper"><h2>막히면</h2><p>무엇을 물을지, 누가 물으면 어떻게 답할지 적어 두었소.</p><div class="stack"><button class="btn wood" data-tab="rules">도움 보기</button><button class="btn" data-tab="kit">보관함 보기</button></div></section>';
  function now() {
    const p = R.phase, hand = list(R.hands?.[ME]);
    if (p === 'lobby') return sato('어서 오너라. 넷이 모두 준비되면 이야기를 시작하겠다.') + sec('자리에 들었소', `<p>그대는 <b>${me.job} ${me.name}</b>이오. 큰 화면 앞에 모여 앉으시오.</p><div class="stack">${waitBtn('준비됐소', '준비됐소')}</div>${who4(isOk)}`);
    if (p === 'prologue' || p === 'truth') return sato(p === 'prologue' ? '먼저 무슨 일이 있었는지 큰 화면으로 보아라.' : '그날 밤의 일을 큰 화면으로 모두 밝히겠다.') + sec(PHASES[p], '<p>휴대폰은 잠시 내려놓고 큰 화면의 이야기를 함께 보시오.</p>');
    if (p === 'rules') return sato('조사에 앞서 당부할 것이 있다.') + sec('사또의 당부', RULES.map((r, i) => `<h3>${i + 1}. ${r[0]}</h3><p>${r[1]}</p>`).join('') + `<div class="stack">${waitBtn('알겠소', '알겠소')}</div>${who4(isOk)}`);
    if (p === 'role') {
      const all = seenPages >= SHEETS[ME].length;
      return sato('역할지는 그대만 보는 것이다. 남에게 보이지 마라.') + sec('역할지를 읽으시오', `<p>아래 “역할지”를 눌러 끝까지 넘겨 읽으시오. 다 읽으면 단추가 켜지오.</p><div class="stack"><button class="btn wood" data-tab="sheet">역할지 펴기 (${Math.min(seenPages, SHEETS[ME].length)} / ${SHEETS[ME].length}쪽)</button>${isOk(ME) ? '<button class="btn green" disabled>다 읽었소 ✓</button>' : `<button class="btn red" data-ok ${all ? '' : 'disabled'}>다 읽었소</button>`}</div>${who4(isOk)}`);
    }
    if (p === 'inv') {
      const q = list(R.inv.queue), cur = q[R.inv.i];
      if (cur !== ME) return sato(cur ? `지금은 ${ROLES[cur].name}의 차례다. 기다리는 동안 보관함을 다시 읽어 보아라.` : '조사를 마쳤다.') + sec(cur ? `${ROLES[cur].name}의 차례` : '조사 끝', `<p>내 단서 ${hand.length}장 · 남은 단서 ${left()}장</p><div class="stack"><button class="btn wood" data-tab="kit">보관함 보기</button></div>`);
      return sato('그대의 차례다. 살펴볼 곳을 한 군데 고르라.') + sec('어디를 살피겠소?', `<div class="plist">${Object.keys(PLACES).map(k => { const n = list(R.inv.piles?.[k]).length; return `<button class="place ${n ? '' : 'empty'}" data-place="${k}" ${n ? '' : 'disabled'}>${ART.ICON[PLACES[k].icon]}<b>${PLACES[k].name}</b><span class="left">${n ? `단서 ${n}장` : '없음'}</span></button>`; }).join('')}</div>`);
    }
    if (p === 'talk') {
      if (R.lap === 'base' && left() > 0) {
        const mine = R.poll?.[ME];
        return sato('서로 묻고 답하라. 마치면 고르라: 더 조사할 것인가, 넘어갈 것인가.') + sec('이야기 나누기', `<p>단서를 말할지, 보여 줄지는 그대 마음이오. 남은 단서는 ${left()}장.</p><div class="stack">
          <button class="btn ${mine === 'more' ? 'green' : ''}" data-poll="more">한 장씩 더 조사하겠소${mine === 'more' ? ' ✓' : ''}</button>
          <button class="btn ${mine === 'next' ? 'green' : ''}" data-poll="next">${R.round === 1 ? '둘째 조사로 넘어가겠소' : '마지막 이야기로 넘어가겠소'}${mine === 'next' ? ' ✓' : ''}</button></div>
          <p style="margin-top:10px;font-size:15px;color:var(--ink2)">넷이 모두 고르면 정해지오. 절반 넘게, 또는 반반이면 더 조사하오.</p>${who4(r => R.poll?.[r])}`) + helpBtn;
      }
      return sato('남은 단서를 모두 살폈다. 얻은 것을 두고 이야기하라.') + sec('이야기 나누기', `<div class="stack">${waitBtn('이야기 끝났소', '이야기 끝났소')}</div>${who4(isOk)}`) + helpBtn;
    }
    if (p === 'final') return sato('마지막으로 이야기할 시간이다. 까닭을 대며 말해 보라.') + sec('마지막 이야기', `<div class="stack">${waitBtn('투표하겠소', '투표하겠소')}</div>${who4(isOk)}`) + helpBtn;
    if (p === 'vote') {
      const mine = R.votes?.[ME];
      if (mine) return sato('표를 받았다. 나머지를 기다려라.') + sec('투표했소', `<p><b>${ART.josa(ROLES[mine].name, '을', '를')}</b> 골랐소.</p>${who4(r => R.votes?.[r])}`);
      return sato('길을 흘렸다고 생각하는 한 사람을 고르라.') + sec('누구를 고르겠소?', ORDER.filter(r => r !== ME).map(r => `<button class="vopt ${pick === r ? 'sel' : ''}" data-pick="${r}"><img src="${ART.face(r)}" alt=""><div><b>${ROLES[r].name}</b><span>${ROLES[r].job} · ${ROLES[r].work}</span></div><em>${pick === r ? '골랐소' : ''}</em></button>`).join('') + `<div class="stack"><button class="btn red" data-vote ${pick ? '' : 'disabled'}>이 사람이오</button></div><p style="margin-top:8px;font-size:15px;color:var(--ink2)">한 번 내면 바꿀 수 없소.</p>`);
    }
    if (p === 'result') return sato('표를 모두 거두었다. 큰 화면을 보아라.') + sec('투표 결과', `<p>결과는 큰 화면에 있소. 준비되면 진상을 보겠소.</p><div class="stack">${waitBtn('진상을 보겠소', '진상을 보겠소')}</div>${who4(isOk)}`);
    if (p === 'end') return sato('수고들 하였다. 이제 모든 보관함을 열어 보아도 좋다.') + sec('마침', '<p>아래 “보관함”에서 네 사람의 단서와 찾지 못한 단서를 모두 볼 수 있소.</p><div class="stack"><button class="btn wood" data-tab="kit">모든 보관함 보기</button></div>');
    return '';
  }
  function sheet() {
    const pages = SHEETS[ME]; page = Math.min(page, pages.length - 1);
    if (page + 1 > seenPages) { seenPages = page + 1; localStorage.setItem(SEEN_KEY, seenPages); }
    const s = pages[page];
    return `<section class="sec paper sheetpage"><h2>${s.t}</h2>${s.lead ? `<p><b>${s.lead}</b></p>` : ''}${s.quote ? `<div class="quote">“${s.quote}”</div>` : ''}
      ${s.times ? `<div class="times">${s.times.map(t => `<b>${t[0]}</b><span>${t[1]}</span>`).join('')}</div>` : ''}${s.items ? `<ul>${s.items.map(i => `<li>${i}</li>`).join('')}</ul>` : ''}${s.note ? `<div class="note">${s.note}</div>` : ''}</section>
      <div class="pager"><button class="btn sm" data-page="-1" ${page ? '' : 'disabled'}>앞 쪽</button><span>${page + 1} / ${pages.length}</span><button class="btn sm ${page < pages.length - 1 ? 'red' : ''}" data-page="1" ${page < pages.length - 1 ? '' : 'disabled'}>다음 쪽</button></div>
      ${R.phase === 'role' && seenPages >= pages.length && !isOk(ME) ? '<div class="stack" style="margin-top:14px"><button class="btn red" data-ok>다 읽었소</button></div>' : ''}`;
  }
  const kitRow = id => `<button class="kitcard r${CARDS[id].round}" data-card="${id}"><i>${id}</i><div><b>${CARDS[id].t}</b><span>${PLACES[CARDS[id].place].name} · ${CARDS[id].d}</span></div></button>`;
  function kit() {
    const mine = list(R.hands?.[ME]);
    if (R.phase !== 'end') return sec(`내 보관함 (${mine.length}장)`, mine.length ? `<p style="font-size:15px;color:var(--ink2)">나만 볼 수 있소. 말해 줄지, 화면을 보여 줄지는 그대 마음이오.</p>` + mine.map(kitRow).join('') : '<p>아직 얻은 단서가 없소. 조사가 시작되면 차례에 한 장씩 얻게 되오.</p>');
    const all = ORDER.flatMap(r => list(R.hands?.[r])), lost = Object.keys(CARDS).filter(id => !all.includes(id));
    return ORDER.map(r => sec(`${ROLES[r].name}의 보관함`, list(R.hands?.[r]).map(kitRow).join('') || '<p>없음</p>')).join('') + (lost.length ? sec(`찾지 못한 단서 (${lost.length}장)`, lost.map(kitRow).join('')) : '');
  }
  /* 도움 탭: 물어볼 말(모두 같음) · 누가 물으면 답할 말(내 인물) · 추리 요령 · 규칙 */
  const rules = () => sato('막히면 여기를 보아라. 물어볼 말과, 그대가 답할 말을 적어 두었다.')
    + sec('이렇게 물어보시오', ASK.map(a => `<h3>“${a[0]}”</h3><p>${a[1]}</p>`).join(''))
    + sec('누가 물으면 이렇게 답하시오', `<p style="font-size:15px;color:var(--ink2)">${ME === 'yun' ? '그대는 자기 행동을 속여도 되오. 다만 없는 사람이나 없는 길을 지어내서는 안 되오.' : '그대는 사실대로 답하면 되오. 묻지 않은 것까지 먼저 말할 까닭은 없소.'}</p>` + ANSWERS[ME].map(a => `<div class="qa"><b>“${a[0]}”</b><span>${a[1]}</span></div>`).join(''))
    + sec('추리하는 요령', `<ul class="tips">${TIPS.map(t => `<li>${t}</li>`).join('')}</ul>`)
    + sec('말하기 규칙', RULES.map((r, i) => `<h3>${i + 1}. ${r[0]}</h3><p>${r[1]}</p>`).join(''))
    + sec('부르는 말', ORDER.map(r => `<p><b>${ROLES[r].job} ${ROLES[r].name}</b> — “${ROLES[r].call}”</p>`).join(''));

  function paint() {
    if (!R) return;
    if (lastGate !== R.gate) {            // 단계가 바뀌면 "지금" 탭으로 데려온다
      if (lastGate !== null) { tab = 'now'; if (navigator.vibrate) navigator.vibrate(40); }
      lastGate = R.gate; pick = null;
    }
    const sheetOpen = !['lobby', 'prologue', 'rules'].includes(R.phase);
    if (tab === 'sheet' && !sheetOpen) tab = 'now';
    $('#phase').innerHTML = `${NET.room}<b>${R.phase === 'inv' ? `${R.round}회차 조사` : PHASES[R.phase]}</b>`;
    const n = list(R.hands?.[ME]).length;
    $('#tabs').innerHTML = [['now', '지금'], ['sheet', '역할지'], ['kit', '보관함'], ['rules', '도움']].map(([k, t]) => `<button class="tab ${tab === k ? 'on' : ''}" data-tab="${k}" ${k === 'sheet' && !sheetOpen ? 'disabled' : ''}>${ART.TAB[k]}${t}${k === 'kit' && n ? `<span class="cnt">${n}</span>` : ''}${k === 'now' && tab !== 'now' && (myTurn() || (R.phase === 'vote' && !R.votes?.[ME])) ? '<span class="cnt">!</span>' : ''}</button>`).join('');
    const html = tab === 'now' ? now() : tab === 'sheet' ? sheet() : tab === 'kit' ? kit() : rules();
    const m = $('#main');
    if (m.dataset.h !== html) { m.dataset.h = html; m.innerHTML = html; }
  }
  function openCard(id, fresh) {
    const c = CARDS[id];
    $('#pop').innerHTML = `<div class="scroll paper r${c.round} ${fresh ? 'flip' : ''}"><header><small>${fresh ? '새 단서 · ' : ''}단서 ${id} · ${PLACES[c.place].name} · ${c.d}</small><b>${c.t}</b></header><div class="cardbody">${c.b}</div>
      <button class="btn ${fresh ? 'red' : ''}" data-close style="width:100%">${fresh ? '보관함에 넣겠소' : '덮기'}</button></div>`;
    $('#pop').hidden = false;
  }
  let toastT = null;
  function toast(t) { const el = $('#ptoast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2800); }

  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || !R) return;
    const d = t.dataset;
    if ('close' in d) { $('#pop').hidden = true; paint(); return; }
    if (d.tab) { tab = d.tab; paint(); window.scrollTo(0, 0); return; }
    if ('ok' in d) { ok(); return; }
    if (d.page) { page += +d.page; paint(); window.scrollTo(0, 0); return; }
    if (d.place) { draw(d.place); return; }
    if (d.card) { openCard(d.card, false); return; }
    if (d.poll) { NET.update({ [`poll/${ME}`]: d.poll }); return; }
    if (d.pick) { pick = d.pick; paint(); return; }
    if ('vote' in d && pick) { NET.tx(r => { if (!r || r.phase !== 'vote' || r.votes?.[ME]) return; r.votes = r.votes || {}; r.votes[ME] = pick; return r; }); return; }
  });
  document.addEventListener('DOMContentLoaded', () => {
    document.title = `돌아오지 못한 차사 — ${me.name}`;
    $('#face').src = ART.face(ME); $('#nm').textContent = me.name; $('#jb').textContent = me.job;
    NET.init();
    NET.on(r => { R = r; if (R) paint(); });
    document.addEventListener('sato-png', () => { if (R) { $('#main').dataset.h = ''; paint(); } });
    gate();
  });
})();
