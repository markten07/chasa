/* 한 판 전체를 자동으로 돌려 보는 시험. dev.html 을 연 창의 콘솔에서 실행한다.
     await CHASA_SIM.run('local')     // 이 기기 안에서만
     await CHASA_SIM.run('firebase')  // 실제 서버 (끝나면 시험 방을 지운다)
   진행 화면 1개와 휴대폰 4개를 보이지 않는 틀로 띄우고, 사람이 누르듯 단추를 눌러 끝까지 간다. */
window.CHASA_SIM = (() => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  let host, phones = [], log = [], fails = [];
  const H = () => host.contentDocument, R = () => host.contentWindow.CHASA_DEBUG.room;
  const P = () => phones.map(f => f.contentDocument);
  const ok = (name, cond, extra = '') => { log.push(`${cond ? '통과' : '실패'} · ${name}${extra ? ' · ' + extra : ''}`); if (!cond) fails.push(name); };
  async function until(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (fn()) { await W(450); return true; } } catch (e) {} await W(120); } return false; }
  const frame = (src, w, h) => { const f = document.createElement('iframe'); f.style.cssText = `position:fixed;left:-3000px;top:0;width:${w}px;height:${h}px`; f.src = src; document.body.appendChild(f); return f; };
  const all = sel => P().forEach(d => d.querySelector(sel)?.click());
  const okAll = () => all('[data-ok]:not([disabled])');
  async function drawAll(label, expect) {
    let n = 0; const order = [];
    while (R().phase === 'inv' && n < 20) {
      const i = P().findIndex(d => d.querySelector('[data-place]:not([disabled])'));
      if (i < 0) { await W(200); if (!await until(() => R().phase !== 'inv' || P().some(d => d.querySelector('[data-place]:not([disabled])')), 4000)) break; continue; }
      const d = P()[i], turns = P().filter(x => x.querySelector('[data-place]:not([disabled])')).length;
      if (turns !== 1) fails.push(`${label}: 차례가 ${turns}명에게 동시에 열림`);
      const before = R().inv.i;
      d.querySelector('[data-place]:not([disabled])').click();
      if (!await until(() => !d.querySelector('#pop').hidden, 5000)) { fails.push(`${label}: 단서 창이 안 뜸`); break; }
      d.querySelector('[data-close]').click();
      await until(() => R().phase !== 'inv' || R().inv.i > before, 5000);
      order.push(i + 1); n++;
    }
    ok(`${label}: ${expect}장 뽑음`, n === expect, `뽑은 차례 ${order.join('')}`);
    return n;
  }
  const handCount = () => Object.values(R().hands || {}).map(s => s.split(',').filter(Boolean).length);
  const noDup = () => { const a = Object.values(R().hands || {}).join(',').split(',').filter(Boolean); return new Set(a).size === a.length; };

  async function run(mode) {
    log = []; fails = []; phones = [];
    const q = mode === 'local' ? '?local=1&sim=' + Date.now() : '?sim=' + Date.now();
    const keep = sessionStorage.getItem('chasaHostRoom'); sessionStorage.removeItem('chasaHostRoom');
    localStorage.setItem('chasaBgm', 'off');
    host = frame('index.html' + q, 1440, 810);
    ok('방 만들기', await until(() => host.contentWindow.NET?.room && R(), 12000), '');
    const net = host.contentWindow.NET, room = net.room;
    ok('연결 방식', net.mode === mode, net.mode);
    for (let n = 1; n <= 4; n++) phones.push(frame(`${n}.html${q}&r=${room}`, 390, 800));
    await until(() => P().every(d => d.querySelector('#go')), 10000);
    all('#go');
    ok('넷 모두 입장', await until(() => R().players && Object.keys(R().players).length === 4 && P().every(d => d.querySelector('#gate').hidden)));
    ok('모이기: 역할지 탭 잠김', P().every(d => d.querySelector('[data-tab=sheet]').disabled));

    okAll();
    ok('모두 준비 → 프롤로그', await until(() => R().phase === 'prologue'));
    const v = H().querySelector('#video');
    ok('프롤로그 영상 열림', await until(() => !H().querySelector('#cinema').hidden && v.src.includes('prologue')));
    await until(() => v.readyState >= 1 && v.duration > 0, 15000);
    ok('프롤로그 영상 길이', v.duration > 120, Math.round(v.duration) + '초');
    v.muted = true; v.playbackRate = 16; await v.play().catch(() => {});
    ok('영상이 끝나면 저절로 당부로', await until(() => R().phase === 'rules', 40000));
    ok('영상 창 닫힘', H().querySelector('#cinema').hidden);

    okAll(); ok('모두 알겠소 → 역할지', await until(() => R().phase === 'role'));
    await until(() => P().every(d => !d.querySelector('[data-tab=sheet]').disabled));
    ok('다 읽기 전에는 단추 꺼짐', P().every(d => d.querySelector('[data-ok]')?.disabled));
    const pages = [];
    for (const d of P()) { d.querySelector('[data-tab=sheet]').click(); await W(80); let n = 1; while (d.querySelector('[data-page="1"]:not([disabled])')) { d.querySelector('[data-page="1"]').click(); await W(40); n++; } pages.push(n); d.querySelector('[data-ok]').click(); }
    ok('역할지 쪽수', pages.join(',') === '6,6,8,6', pages.join(','));
    ok('모두 다 읽었소 → 첫째 조사', await until(() => R().phase === 'inv' && R().round === 1 && R().lap === 'base'));

    await drawAll('첫째 조사', 8);
    ok('첫째 조사 뒤 이야기', await until(() => R().phase === 'talk'));
    ok('각자 2장', handCount().join('') === '2222', handCount().join(','));
    P().forEach((d, i) => d.querySelector(`[data-poll=${i < 3 ? 'more' : 'next'}]`).click());
    ok('더 조사 3 · 넘어가기 1 → 한 장씩 더', await until(() => R().phase === 'inv' && R().lap === 'extra'));
    await drawAll('첫째 추가 조사', 4);
    ok('추가 조사 뒤 이야기', await until(() => R().phase === 'talk' && R().lap === 'extra'));
    ok('1회차 12장 모두, 겹침 없음', handCount().join('') === '3333' && noDup(), handCount().join(','));
    ok('남은 단서 없으면 고르기 대신 "이야기 끝났소"', P().every(d => !d.querySelector('[data-poll]') && d.querySelector('[data-ok]')));
    okAll();
    ok('→ 둘째 조사', await until(() => R().phase === 'inv' && R().round === 2 && R().lap === 'base'));
    await drawAll('둘째 조사', 8);
    await until(() => R().phase === 'talk');
    P().forEach((d, i) => d.querySelector(`[data-poll=${i < 2 ? 'more' : 'next'}]`).click());
    ok('반반(2 대 2)이면 더 조사', await until(() => R().phase === 'inv' && R().lap === 'extra'));
    await drawAll('둘째 추가 조사', 4);
    await until(() => R().phase === 'talk');
    ok('24장 모두, 겹침 없음', handCount().join('') === '6666' && noDup(), handCount().join(','));
    ok('보관함 숫자가 휴대폰에 6', P().every(d => d.querySelector('.tab .cnt')?.textContent === '6'));
    const d0 = P()[0]; d0.querySelector('[data-tab=kit]').click(); await W(150);
    ok('보관함에 내 단서 6장만', d0.querySelectorAll('.kitcard').length === 6);
    d0.querySelector('.kitcard').click(); await W(150);
    ok('보관함의 단서를 다시 펴 볼 수 있음', !d0.querySelector('#pop').hidden); d0.querySelector('[data-close]').click();
    d0.querySelector('[data-tab=now]').click(); await W(100);
    okAll(); ok('→ 마지막 이야기', await until(() => R().phase === 'final'));
    okAll(); ok('→ 투표', await until(() => R().phase === 'vote'));
    ok('자기 자신은 후보에 없음', P().every((d, i) => !d.querySelector(`[data-pick=${['makdong', 'kang', 'yun', 'bongi'][i]}]`) && d.querySelectorAll('[data-pick]').length === 3));
    const pick = ['yun', 'yun', 'kang', 'yun'];
    for (let i = 0; i < 4; i++) { const d = P()[i]; d.querySelector(`[data-pick=${pick[i]}]`).click(); await W(120); d.querySelector('[data-vote]').click(); await W(150); }
    ok('넷 모두 투표 → 결과', await until(() => R().phase === 'result'));
    ok('결과: 윤문겸 지목', /윤문겸/.test(H().querySelector('.verdict')?.textContent || ''), H().querySelector('.verdict')?.textContent);
    ok('결과 화면에 범인 여부를 밝히지 않음', !/찾아냈|피했/.test(H().querySelector('#panel').textContent));
    okAll(); ok('→ 진상 영상', await until(() => R().phase === 'truth'));
    await until(() => v.src.includes('truth') && v.readyState >= 1 && v.duration > 0, 15000);
    ok('진상 영상 길이', v.duration > 300, Math.round(v.duration) + '초');
    v.muted = true; v.playbackRate = 16; await v.play().catch(() => {});
    ok('영상이 끝나면 저절로 마침', await until(() => R().phase === 'end', 80000));
    ok('마침: 찾아냈다고 표시', /찾아냈소/.test(H().querySelector('#btitle').textContent), H().querySelector('#btitle').textContent);
    d0.querySelector('[data-tab=kit]').click(); await W(200);
    ok('마침: 휴대폰에서 네 보관함 24장 모두 공개', d0.querySelectorAll('.kitcard').length === 24, d0.querySelectorAll('.kitcard').length + '장');

    // 새로 고침 · 다시 들어오기
    const before = JSON.stringify(R().hands);
    host.contentWindow.location.reload();
    ok('진행 화면 새로 고침 뒤 같은 방 · 같은 단계', await until(() => host.contentWindow.NET?.room === room && R()?.phase === 'end' && JSON.stringify(R().hands) === before, 12000));
    phones[2].contentWindow.location.reload();
    ok('휴대폰 새로 고침 뒤 저절로 다시 들어옴', await until(() => phones[2].contentDocument.querySelector('#gate')?.hidden && phones[2].contentDocument.querySelector('.tabs'), 12000));

    if (mode === 'firebase') { try { await host.contentWindow.NET.remove(); ok('시험 방 지움', true, room); } catch (e) { ok('시험 방 지움', false, String(e)); } }
    [host, ...phones].forEach(f => f.remove());
    localStorage.removeItem('chasaBgm');
    if (keep) sessionStorage.setItem('chasaHostRoom', keep); else sessionStorage.removeItem('chasaHostRoom');
    return { mode, room, passed: log.length - fails.length, failed: fails, log };
  }
  return { run };
})();
