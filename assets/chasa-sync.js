/* 돌아오지 못한 차사 — 방 상태 동기화.
   기본은 Firebase 실시간 데이터베이스. 주소에 ?local=1 이 있거나 Firebase 를 쓸 수 없으면
   같은 브라우저의 탭끼리만 통하는 "이 기기 안에서만" 방식으로 바꾼다 (개발 · 시연용).

   NET.init()            → 'firebase' | 'local'
   NET.create()          → 새 방 코드 (진행 화면)
   NET.join(code)        → 방이 있으면 true
   NET.on(fn)            → 방 전체가 바뀔 때마다 fn(room)
   NET.update({경로: 값}) → 여러 경로를 한 번에 바꾼다 (값 null = 지움)
   NET.tx(fn)            → 방 전체를 읽고 고쳐 쓰는 거래. fn(room) 이 undefined 를 돌려주면 그만둔다
   NET.now()             → 서버 기준 시각(ms) */
window.NET = (() => {
  const ROOT = window.CHASA_DB_ROOT || 'mm/chasa/v1/rooms/';
  const CODE = /^[A-HJ-NP-Z2-9]{4}$/;
  let mode = 'local', db = null, room = null, offset = 0;
  const subs = [];
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('chasa-room') : null;
  const lkey = () => 'chasa-room:' + room;
  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const fire = v => subs.forEach(f => { try { f(clone(v) || null); } catch (e) { console.error(e); } });

  function lget() { try { return JSON.parse(localStorage.getItem(lkey()) || 'null'); } catch (e) { return null; } }
  function lput(v) {
    if (v == null) localStorage.removeItem(lkey()); else localStorage.setItem(lkey(), JSON.stringify(v));
    if (chan) chan.postMessage(room);
    fire(v);
  }
  function setPath(obj, path, val) {
    const ks = path.split('/'); let o = obj;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (val === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = val;
  }
  const ref = p => db.ref(ROOT + room + (p ? '/' + p : ''));

  function init() {
    const q = new URLSearchParams(location.search);
    if (q.get('local') === '1' || location.protocol === 'file:') return (mode = 'local');
    try {
      if (!window.firebase || !window.CHASA_FB) return (mode = 'local');
      if (!firebase.apps.length) firebase.initializeApp(window.CHASA_FB);
      db = firebase.database();
      db.ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0; });
      return (mode = 'firebase');
    } catch (e) { console.warn('Firebase 를 쓸 수 없어 이 기기 안에서만 진행합니다', e); return (mode = 'local'); }
  }
  const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); };

  async function create(initial) {
    for (let k = 0; k < 8; k++) {
      room = newCode();
      if (mode === 'local') { if (!lget()) { lput(initial); listen(); return room; } continue; }
      try {
        const r = await ref().transaction(cur => cur === null ? initial : undefined);
        if (r.committed) { listen(); return room; }
      } catch (e) {            // 쓰기가 막혀 있으면 이 기기 안에서만 진행한다
        console.warn('방을 만들지 못해 이 기기 안에서만 진행합니다', e);
        mode = 'local'; k = -1;
      }
    }
    throw new Error('방 코드를 만들지 못했습니다');
  }
  async function join(code) {
    if (!CODE.test(code || '')) return false;
    room = code;
    if (mode === 'local') { const ok = !!lget(); if (ok) listen(); return ok; }
    try { const s = await ref('at').once('value'); if (s.exists()) { listen(); return true; } } catch (e) { console.warn(e); }
    return false;
  }
  let listening = false;
  function listen() {
    if (listening) return; listening = true;
    if (mode === 'local') {
      if (chan) chan.onmessage = e => { if (e.data === room) fire(lget()); };
      window.addEventListener('storage', e => { if (e.key === lkey()) fire(lget()); });
      setTimeout(() => fire(lget()), 0);
    } else {
      ref().on('value', s => fire(s.val()));
    }
  }
  function update(paths) {
    if (mode === 'local') { const v = lget() || {}; Object.keys(paths).forEach(p => setPath(v, p, paths[p])); lput(v); return Promise.resolve(); }
    return ref().update(paths);
  }
  async function tx(fn) {
    if (mode === 'local') { const v = lget(); const out = fn(clone(v)); if (out === undefined) return false; lput(out); return true; }
    const r = await ref().transaction(cur => { if (cur === null) return cur; return fn(cur); });
    return !!r.committed;
  }
  function remove() { if (mode === 'local') { lput(null); return Promise.resolve(); } return ref().remove(); }

  return { init, create, join, on: f => subs.push(f), update, tx, remove, now: () => Date.now() + offset, get mode() { return mode; }, get room() { return room; }, CODE };
})();
