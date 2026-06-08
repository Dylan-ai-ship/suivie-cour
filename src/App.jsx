import { supabase } from './lib/supabase'
import { useState, useEffect, useCallback, useRef } from "react";

const DAYS = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'];
const HOURS = ['7h00','8h00','9h00','10h00','11h00','12h00','13h00','14h00','15h00','16h00','17h00','18h00'];
const PAL = ['#2563eb','#7c3aed','#0891b2','#059669','#d97706','#dc2626','#db2777','#0f766e','#4f46e5','#b45309','#0369a1','#84cc16'];

const EVT = {
  cancel:      { icon:'❌', label:'Cours annulé',     color:'#dc2626', bg:'#fef2f2' },
  absent:      { icon:'👤', label:'Prof absent',      color:'#d97706', bg:'#fffbeb' },
  room_change: { icon:'🏫', label:'Changement salle', color:'#ea580c', bg:'#fff7ed' },
  student_abs: { icon:'🚫', label:'Élève absent',     color:'#7c3aed', bg:'#f3e8ff' },
  info:        { icon:'ℹ️',  label:'Info',             color:'#2563eb', bg:'#eff6ff' },
  warning:     { icon:'⚠️', label:'Attention',        color:'#d97706', bg:'#fffbeb' },
  urgent:      { icon:'🚨', label:'Urgent',            color:'#dc2626', bg:'#fef2f2' },
};

function getISOWeek(d) {
  const date = new Date(d || new Date());
  date.setHours(0,0,0,0);
  date.setDate(date.getDate() + 3 - (date.getDay() + 6) % 7);
  const w1 = new Date(date.getFullYear(), 0, 4);
  return 1 + Math.round(((date - w1) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7);
}
const getWT  = (d) => getISOWeek(d || new Date()) % 2 === 0 ? 'A' : 'B';
const toISO  = (d) => new Date(d || new Date()).toISOString().split('T')[0];
const frDate = (s, sh) => { if (!s) return ''; const [y,m,dd] = s.split('-'); return sh ? `${dd}/${m}` : `${dd}/${m}/${y}`; };
const todayISO     = toISO(new Date());
const todayDayName = () => ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'][new Date().getDay()];
const uid    = () => Math.random().toString(36).slice(2, 9);
const dl     = (s) => Math.round((new Date(s).setHours(0,0,0,0) - new Date(todayISO).setHours(0,0,0,0)) / 86400000);
const dlC    = (n) => n < 0 ? '#dc2626' : n <= 2 ? '#ea580c' : n <= 5 ? '#d97706' : '#059669';
const dlBg   = (n) => n < 0 ? '#fef2f2' : n <= 2 ? '#fff7ed' : n <= 5 ? '#fffbeb' : '#f0fdf4';

const P = '#1d4ed8', PL = '#eff6ff', BD = '#e2e8f0', BG = '#f8faff';
const IS = { padding:'9px 12px', borderRadius:10, border:'2px solid '+BD, fontSize:13, outline:'none', width:'100%', boxSizing:'border-box', color:'#0f172a', fontFamily:'inherit' };
const LS = { fontSize:11, fontWeight:700, color:'#64748b', display:'block', marginBottom:4, letterSpacing:'0.5px' };
const crd = (x) => Object.assign({ background:'white', borderRadius:16, padding:16, boxShadow:'0 2px 12px rgba(15,23,42,0.07)', border:'1px solid '+BD, marginBottom:12 }, x || {});
const btn = (on, col) => ({ padding:'7px 16px', borderRadius:10, border:'none', cursor:'pointer', fontWeight:700, fontSize:12, background: on ? (col||P) : (col ? col+'18' : PL), color: on ? 'white' : (col||P) });

const INIT = { accounts:[{id:'admin',username:'Administrateur',pin:'0000',role:'admin'}], subjects:[], timetable:{}, events:{}, absences:{}, homework:{}, grades:{}, news:{} };

function ensureAcc(data, id) {
  const d = JSON.parse(JSON.stringify(data));
  if (!d.timetable[id]) d.timetable[id] = {A:{},B:{}};
  ['A','B'].forEach(wt => DAYS.forEach(day => { if (!d.timetable[id][wt][day]) d.timetable[id][wt][day] = []; }));
  if (!d.events[id])  d.events[id]  = [];
  if (!d.absences[id])d.absences[id]= [];
  if (!d.homework[id])d.homework[id]= [];
  if (!d.grades)      d.grades      = {};
  if (!d.grades[id])  d.grades[id]  = [];
  if (!d.news)        d.news        = {};
  if (!d.news[id])    d.news[id]    = [];
  return d;
}

// ── UI PRIMITIVES ─────────────────────────────────────────────────────────────
function Tag({ name, sc, sm }) {
  const c = sc(name);
  return (
    <span style={{ background:c+'18', color:c, borderRadius:8, padding:sm?'2px 7px':'4px 11px', fontSize:sm?11:12, fontWeight:700, whiteSpace:'nowrap', border:`1px solid ${c}28` }}>
      {name || '—'}
    </span>
  );
}

function Ring({ pct, size, color, label }) {
  const sz = size || 72;
  const r = (sz - 10) / 2;
  const circ = 2 * Math.PI * r;
  const off  = circ * (1 - Math.min(pct || 0, 100) / 100);
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
      <div style={{ position:'relative', width:sz, height:sz, display:'flex', alignItems:'center', justifyContent:'center' }}>
        <svg width={sz} height={sz} style={{ position:'absolute', transform:'rotate(-90deg)' }}>
          <circle cx={sz/2} cy={sz/2} r={r} fill='none' stroke='#f1f5f9' strokeWidth={8}/>
          <circle cx={sz/2} cy={sz/2} r={r} fill='none' stroke={color||P} strokeWidth={8} strokeDasharray={circ} strokeDashoffset={off} strokeLinecap='round'/>
        </svg>
        <div style={{ textAlign:'center', zIndex:1 }}>
          <div style={{ fontSize:13, fontWeight:800, color:color||P, lineHeight:1 }}>{pct||0}%</div>
        </div>
      </div>
      {label && <div style={{ fontSize:10, color:'#64748b', fontWeight:700, textAlign:'center' }}>{label}</div>}
    </div>
  );
}

function PinBoxes({ value, onChange, onSubmit }) {
  const refs = useRef([]);
  function handle(i, v) {
    const d = v.replace(/\D/,'').slice(-1);
    const arr = Array.from({length:4}, (_, k) => value[k] || '');
    arr[i] = d;
    onChange(arr.join(''));
    if (d && i < 3) refs.current[i+1] && refs.current[i+1].focus();
  }
  function handleKey(i, e) {
    if (e.key === 'Backspace' && !value[i] && i > 0) {
      refs.current[i-1] && refs.current[i-1].focus();
      const arr = Array.from({length:4}, (_, k) => value[k] || '');
      arr[i-1] = '';
      onChange(arr.join(''));
    }
    if (e.key === 'Enter' && onSubmit) onSubmit();
  }
  return (
    <div style={{ display:'flex', gap:10, justifyContent:'center' }}>
      {[0,1,2,3].map(i => (
        <input key={i} ref={el => { refs.current[i] = el; }} type='password' value={value[i]||''} maxLength={1}
          onChange={e => handle(i, e.target.value)} onKeyDown={e => handleKey(i, e)}
          style={{ width:54, height:62, textAlign:'center', fontSize:28, fontWeight:800, border:`2px solid ${value[i]?P:BD}`, borderRadius:12, outline:'none', color:P, background:value[i]?PL:'#f8faff', fontFamily:'monospace' }}/>
      ))}
    </div>
  );
}

// ── SCROLLING TICKER ──────────────────────────────────────────────────────────
function TickerBar({ items }) {
  const trackRef = useRef(null);
  const posRef   = useRef(0);
  const animRef  = useRef(null);
  const lastRef  = useRef(null);

  useEffect(function() {
    const track = trackRef.current;
    if (!track || !items || !items.length) return;
    posRef.current = 0;
    lastRef.current = null;

    function tick(ts) {
      if (!lastRef.current) lastRef.current = ts;
      const dt = ts - lastRef.current;
      lastRef.current = ts;
      posRef.current += dt * 0.045;
      const half = track.scrollWidth / 2;
      if (posRef.current >= half) posRef.current = 0;
      track.style.transform = 'translateX(-' + posRef.current + 'px)';
      animRef.current = requestAnimationFrame(tick);
    }
    animRef.current = requestAnimationFrame(tick);
    return function() { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [items.length]);

  if (!items || !items.length) return null;
  const doubled = items.concat(items);

  return (
    <div style={{ overflow:'hidden', position:'relative', background:'#0f172a', borderRadius:14, height:48, display:'flex', alignItems:'center', marginBottom:12 }}>
      <div ref={trackRef} style={{ display:'inline-flex', alignItems:'center', whiteSpace:'nowrap', willChange:'transform', paddingLeft:24 }}>
        {doubled.map(function(item, i) {
          const cfg = EVT[item.type] || EVT.info;
          const txt = item.displayText || item.content || item.subject || '—';
          return (
            <span key={item.id + '-' + i} style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'0 24px' }}>
              <span style={{ background:cfg.color, color:'white', borderRadius:6, padding:'2px 8px', fontSize:10, fontWeight:800, flexShrink:0 }}>
                {cfg.icon} {cfg.label.toUpperCase()}
              </span>
              <span style={{ color:'white', fontSize:12, fontWeight:600 }}>{txt}</span>
              {item.date && <span style={{ color:'rgba(255,255,255,0.4)', fontSize:10 }}>{frDate(item.date, true)}</span>}
              {item.endDate && <span style={{ color:'rgba(255,255,255,0.3)', fontSize:10 }}>→{frDate(item.endDate, true)}</span>}
              <span style={{ color:'rgba(255,255,255,0.2)', margin:'0 4px' }}>◆</span>
            </span>
          );
        })}
      </div>
      <div style={{ position:'absolute', left:0, top:0, bottom:0, width:48, background:'linear-gradient(to right,#0f172a,transparent)', pointerEvents:'none' }}/>
      <div style={{ position:'absolute', right:0, top:0, bottom:0, width:48, background:'linear-gradient(to left,#0f172a,transparent)', pointerEvents:'none' }}/>
    </div>
  );
}

// ── LOGIN ─────────────────────────────────────────────────────────────────────
function LoginScreen({ data, onLogin }) {
  const [id, setId]     = useState('');
  const [pin, setPin]   = useState('');
  const [err, setErr]   = useState('');
  const [shake, setShake] = useState(false);

  function handle() {
    const acc = data.accounts.find(a => a.username.toLowerCase() === id.toLowerCase() && a.pin === pin);
    if (acc) { onLogin(acc); }
    else { setErr('Identifiant ou code incorrect'); setPin(''); setShake(true); setTimeout(() => setShake(false), 400); }
  }

  return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(135deg,#0f172a,#1e3a8a 50%,#0c4a6e)', display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
      <div style={{ position:'fixed', top:-80, right:-80, width:360, height:360, borderRadius:'50%', background:'rgba(59,130,246,0.12)', pointerEvents:'none' }}/>
      <div style={{ position:'fixed', bottom:-120, left:-80, width:440, height:440, borderRadius:'50%', background:'rgba(139,92,246,0.09)', pointerEvents:'none' }}/>
      <div style={{ background:'rgba(255,255,255,0.98)', borderRadius:24, padding:36, width:'100%', maxWidth:380, boxShadow:'0 30px 70px rgba(0,0,0,0.35)', transform:shake?'translateX(-5px)':'none', transition:'transform 0.08s' }}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ width:68, height:68, borderRadius:20, background:'linear-gradient(135deg,#1e3a8a,#3b82f6)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:32, margin:'0 auto 14px', boxShadow:'0 10px 28px rgba(29,78,216,0.4)' }}>📚</div>
          <h1 style={{ margin:'0 0 4px', color:'#0f172a', fontSize:24, fontWeight:800, letterSpacing:'-0.5px' }}>Suivi de cours</h1>
          <p style={{ color:'#64748b', fontSize:13, margin:0 }}>Connectez-vous pour continuer</p>
        </div>
        <div style={{ marginBottom:16 }}>
          <span style={LS}>Identifiant</span>
          <input value={id} onChange={e => setId(e.target.value)} style={{ ...IS, fontSize:14 }} placeholder='Votre identifiant' onKeyDown={e => e.key === 'Enter' && handle()}/>
        </div>
        <div style={{ marginBottom:22 }}>
          <span style={LS}>Code PIN</span>
          <PinBoxes value={pin} onChange={setPin} onSubmit={handle}/>
        </div>
        {err && <div style={{ background:'#fef2f2', color:'#dc2626', padding:'10px 14px', borderRadius:10, fontSize:12, fontWeight:700, marginBottom:14, border:'1px solid #fecaca' }}>⚠️ {err}</div>}
        <button onClick={handle} disabled={pin.length < 4 || !id} style={{ ...btn(true), width:'100%', padding:'13px', fontSize:14, borderRadius:12, boxShadow:'0 4px 16px rgba(29,78,216,0.3)', opacity:(pin.length<4||!id)?0.5:1 }}>
          🔓 Se connecter
        </button>
        <div style={{ marginTop:16, padding:'10px 14px', background:PL, borderRadius:10, fontSize:11, color:'#64748b', textAlign:'center', lineHeight:1.8, border:'1px solid '+BD }}>
          Admin par défaut : <b style={{ color:P }}>Administrateur</b> / <b style={{ color:P, fontFamily:'monospace', letterSpacing:4 }}>0000</b>
        </div>
      </div>
    </div>
  );
}

// ── ACCOUNTS MANAGER ──────────────────────────────────────────────────────────
function AccountsManager({ data, save }) {
  const [form, setForm] = useState({ username:'', pin:'', role:'user' });
  const [editId, setEditId] = useState(null);
  const [editPin, setEditPin] = useState('');
  const [err, setErr] = useState('');

  function addAcc() {
    if (!form.username.trim()) { setErr('Identifiant requis'); return; }
    if (form.pin.length !== 4) { setErr('PIN = 4 chiffres'); return; }
    if (data.accounts.find(a => a.username.toLowerCase() === form.username.trim().toLowerCase())) { setErr('Déjà utilisé'); return; }
    save({ ...data, accounts: [...data.accounts, { id:uid(), username:form.username.trim(), pin:form.pin, role:form.role }] });
    setForm({ username:'', pin:'', role:'user' }); setErr('');
  }
  function delAcc(id) {
    const acc = data.accounts.find(a => a.id === id);
    if (acc && acc.role === 'admin' && data.accounts.filter(a => a.role === 'admin').length <= 1) return;
    const nd = { ...data, accounts: data.accounts.filter(a => a.id !== id) };
    ['timetable','events','absences','homework','grades','news'].forEach(k => { if (nd[k]) delete nd[k][id]; });
    save(nd);
  }
  function updatePin(id) {
    if (editPin.length !== 4) return;
    save({ ...data, accounts: data.accounts.map(a => a.id === id ? { ...a, pin:editPin } : a) });
    setEditId(null); setEditPin('');
  }

  return (
    <div>
      <h2 style={{ margin:'0 0 16px', color:P, fontSize:18, fontWeight:800 }}>👥 Gestion des comptes</h2>
      <div style={crd()}>
        <div style={{ fontWeight:800, color:P, marginBottom:12, fontSize:13 }}>➕ Créer un compte</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
          <div><span style={LS}>Identifiant</span><input value={form.username} onChange={e => setForm({...form,username:e.target.value})} style={IS} placeholder='Nom / ID'/></div>
          <div><span style={LS}>Code PIN</span><PinBoxes value={form.pin} onChange={v => setForm({...form,pin:v})} onSubmit={addAcc}/></div>
          <div style={{ gridColumn:'1/-1' }}><span style={LS}>Rôle</span>
            <select value={form.role} onChange={e => setForm({...form,role:e.target.value})} style={IS}>
              <option value='user'>👤 Utilisateur — EDT uniquement</option>
              <option value='admin'>🔑 Administrateur — accès complet</option>
            </select>
          </div>
        </div>
        {err && <div style={{ color:'#dc2626', fontSize:12, fontWeight:700, marginBottom:8 }}>⚠️ {err}</div>}
        <button onClick={addAcc} style={{ ...btn(true), width:'100%' }}>+ Créer</button>
      </div>
      {data.accounts.map(function(acc) {
        const isLastAdmin = acc.role === 'admin' && data.accounts.filter(a => a.role === 'admin').length <= 1;
        return (
          <div key={acc.id} style={crd({ borderLeft:`4px solid ${acc.role==='admin'?'#7c3aed':P}`, marginBottom:8 })}>
            <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
              <div style={{ width:38, height:38, borderRadius:10, background:acc.role==='admin'?'#f3e8ff':PL, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>
                {acc.role === 'admin' ? '🔑' : '👤'}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:800, color:'#0f172a', fontSize:14 }}>{acc.username}</div>
                <div style={{ fontSize:11, color:'#64748b' }}>
                  <span style={{ background:acc.role==='admin'?'#f3e8ff':PL, color:acc.role==='admin'?'#7c3aed':P, padding:'1px 8px', borderRadius:20, fontWeight:700, fontSize:10 }}>
                    {acc.role === 'admin' ? 'Admin' : 'Utilisateur'}
                  </span>
                </div>
              </div>
              <div style={{ display:'flex', gap:5, flexWrap:'wrap' }}>
                <button onClick={() => { setEditId(editId===acc.id?null:acc.id); setEditPin(''); }} style={{ ...btn(false), fontSize:10, padding:'4px 9px' }}>🔑 PIN</button>
                {!isLastAdmin && (
                  <button onClick={() => delAcc(acc.id)} style={{ ...btn(false,'#dc2626'), fontSize:10, padding:'4px 9px' }}>🗑</button>
                )}
              </div>
            </div>
            {editId === acc.id && (
              <div style={{ marginTop:12, paddingTop:12, borderTop:'1px solid '+BD }}>
                <span style={LS}>Nouveau PIN</span>
                <div style={{ display:'flex', gap:8, alignItems:'flex-end', marginTop:4 }}>
                  <div style={{ flex:1 }}><PinBoxes value={editPin} onChange={setEditPin} onSubmit={() => updatePin(acc.id)}/></div>
                  <button onClick={() => updatePin(acc.id)} style={btn(true)}>✓</button>
                  <button onClick={() => setEditId(null)} style={btn(false)}>✕</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function Dashboard({ data, accId, sc, save }) {
  const [period, setPeriod] = useState('week');
  const [qSubj, setQSubj]   = useState('');
  const [qDesc, setQDesc]   = useState('');
  const [qDate, setQDate]   = useState(todayISO);
  const now      = new Date();
  const wt       = getWT();
  const dayName  = todayDayName();
  const tt       = data.timetable[accId] || {A:{},B:{}};
  const hw       = data.homework[accId]  || [];
  const events   = data.events[accId]   || [];
  const absences = data.absences[accId] || [];
  const news     = data.news[accId]     || [];
  const acc      = data.accounts.find(a => a.id === accId);
  const subjects = data.subjects.map(s => s.name);

  function getWeekDates() {
    const d = new Date(now), mon = new Date(d);
    mon.setDate(d.getDate() - (d.getDay() || 7) + 1);
    return Array.from({length:5}, function(_, i) { const x = new Date(mon); x.setDate(mon.getDate()+i); return toISO(x); });
  }
  function getMonthDates() {
    const d = new Date(now), y = d.getFullYear(), m = d.getMonth(), days = [];
    for (let i = 1; i <= new Date(y,m+1,0).getDate(); i++) { const dt = new Date(y,m,i); if (dt.getDay()>=1&&dt.getDay()<=5) days.push(toISO(dt)); }
    return days;
  }
  const dates = period === 'week' ? getWeekDates() : getMonthDates();
  let totalH = 0, doneH = 0;
  dates.forEach(function(date) {
    const dt = new Date(date), dwt = getWT(dt);
    const day = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'][dt.getDay()];
    (tt[dwt]?.[day] || []).forEach(function(c) {
      totalH++;
      if (date <= todayISO && !events.find(e => e.date===date&&e.courseId===c.id) && !absences.find(a => a.date===date&&a.courseId===c.id)) doneH++;
    });
  });
  const pct    = totalH > 0 ? Math.round(doneH/totalH*100) : 0;
  const hwDone = hw.filter(h => h.done).length;
  const hwPct  = hw.length > 0 ? Math.round(hwDone/hw.length*100) : 0;
  const urgentHw  = hw.filter(h => h.level==='Urgent'&&!h.done).sort((a,b) => a.date>b.date?1:-1);
  const upcomingHw = hw.filter(h => !h.done&&h.date>=todayISO).sort((a,b) => a.date>b.date?1:-1).slice(0,5);
  const todayCourses = (tt[wt]?.[dayName] || []).sort((a,b) => a.start>b.start?1:-1);
  const nowH = now.getHours();
  const currentCourse = todayCourses.find(function(c) { const sh=parseInt(c.start),eh=c.end?parseInt(c.end):sh+1; return nowH>=sh&&nowH<eh; });
  const nextCourse    = todayCourses.find(c => parseInt(c.start) > nowH);

  // Build ticker items
  const tickerItems = [];
  events.forEach(function(e) {
    const start = e.startDate || e.date;
    const end   = e.endDate   || e.date;
    if (todayISO >= start && todayISO <= end) {
      const cfg = EVT[e.type] || EVT.info;
      const subTxt = e.type === 'room_change' ? `${e.subject} → Salle ${e.newRoom}` : e.subject;
      tickerItems.push({ id:e.id, type:e.type, displayText:subTxt + (e.note?` — ${e.note}`:''), date:e.date, endDate:end });
    }
  });
  absences.forEach(function(a) {
    if (a.date === todayISO) {
      tickerItems.push({ id:a.id, type:'student_abs', displayText:`${a.subject} (${a.start})${a.motif?` — ${a.motif}`:''}`, date:a.date });
    }
  });
  news.forEach(function(n) {
    if (todayISO >= n.startDate && todayISO <= n.endDate) {
      tickerItems.push({ id:n.id, type:n.type||'info', displayText:n.content, date:n.startDate, endDate:n.endDate });
    }
  });

  function addQuick() {
    if (!qSubj || !qDesc) return;
    const nd = ensureAcc(data, accId);
    nd.homework[accId].push({ id:uid(), subject:qSubj, date:qDate, desc:qDesc, level:'Normal', done:false });
    save(nd); setQDesc('');
  }

  const recentEvents = [...events].filter(e => e.date >= toISO(new Date(now.getTime()-7*86400000)) && e.date <= todayISO).sort((a,b) => b.date>a.date?1:-1).slice(0,5);

  return (
    <div>
      {/* Hero */}
      <div style={crd({ background:'linear-gradient(135deg,#1e3a8a,#2563eb)', color:'white', padding:20 })}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:8 }}>
          <div>
            <div style={{ fontSize:11, opacity:0.7, fontWeight:700, letterSpacing:1, marginBottom:4 }}>BONJOUR</div>
            <div style={{ fontSize:22, fontWeight:800, letterSpacing:'-0.5px' }}>{acc?.username || accId} 👋</div>
            <div style={{ fontSize:12, opacity:0.75, marginTop:4 }}>
              {now.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})} —{' '}
              <span style={{ background:'rgba(255,255,255,0.2)', borderRadius:20, padding:'1px 8px', fontWeight:700 }}>Sem. {wt} (n°{getISOWeek()})</span>
            </div>
          </div>
          <div style={{ display:'flex', gap:16 }}>
            <Ring pct={pct} size={70} color='#60a5fa' label='Présence'/>
            <Ring pct={hwPct} size={70} color='#a78bfa' label='Devoirs'/>
          </div>
        </div>
        {currentCourse && (
          <div style={{ marginTop:14, padding:'8px 12px', background:'rgba(255,255,255,0.18)', borderRadius:10, fontSize:12, fontWeight:700 }}>
            📖 En cours : {currentCourse.subject}{currentCourse.room ? ` — Salle ${currentCourse.room}` : ''}
          </div>
        )}
      </div>

      <div style={{ display:'flex', gap:6, marginBottom:12 }}>
        <button onClick={() => setPeriod('week')}  style={{ ...btn(period==='week'),  flex:1 }}>Semaine</button>
        <button onClick={() => setPeriod('month')} style={{ ...btn(period==='month'), flex:1 }}>Mois</button>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, marginBottom:12 }}>
        {[{l:'Prévues',v:totalH+'h',i:'📅',c:'#2563eb'},{l:'Faites',v:doneH+'h',i:'✅',c:'#059669'},{l:'Absences',v:(totalH-doneH)+'h',i:'🚫',c:'#dc2626'}].map(function(s) {
          return (
            <div key={s.l} style={crd({ marginBottom:0, textAlign:'center', padding:'14px 8px', borderTop:`3px solid ${s.c}` })}>
              <div style={{ fontSize:20, marginBottom:4 }}>{s.i}</div>
              <div style={{ fontSize:20, fontWeight:800, color:s.c }}>{s.v}</div>
              <div style={{ fontSize:9, color:'#64748b', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.5px' }}>{s.l}</div>
            </div>
          );
        })}
      </div>

      {/* Ticker */}
      <TickerBar items={tickerItems}/>

      {/* Today timeline */}
      {todayCourses.length > 0 && (
        <div style={crd()}>
          <div style={{ fontWeight:800, color:P, fontSize:13, marginBottom:10 }}>Aujourd'hui — {todayCourses.length} cours</div>
          <div style={{ display:'flex', gap:4, overflowX:'auto', paddingBottom:4 }}>
            {todayCourses.map(function(c) {
              const sh=parseInt(c.start), eh=c.end?parseInt(c.end):sh+1;
              const isDone = nowH >= eh, isCur = nowH>=sh&&nowH<eh;
              const color = sc(c.subject);
              return (
                <div key={c.id} style={{ flexShrink:0, background:isCur?color:isDone?'#f1f5f9':color+'14', border:`2px solid ${isCur?color:isDone?'#e2e8f0':color+'40'}`, borderRadius:10, padding:'6px 10px', minWidth:80, textAlign:'center' }}>
                  <div style={{ fontSize:9, color:isCur?'white':isDone?'#94a3b8':color, fontWeight:700, marginBottom:2 }}>{c.start}</div>
                  <div style={{ fontSize:11, fontWeight:800, color:isCur?'white':isDone?'#94a3b8':color }}>{c.subject}</div>
                  {isCur && <div style={{ fontSize:8, color:'rgba(255,255,255,0.8)', marginTop:2 }}>En cours</div>}
                  {isDone && <div style={{ fontSize:8, color:'#94a3b8' }}>✓</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick add */}
      <div style={crd({ border:`2px dashed ${BD}`, background:BG })}>
        <div style={{ fontWeight:800, color:P, fontSize:13, marginBottom:8 }}>⚡ Ajout rapide de devoir</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
          <select value={qSubj} onChange={e => setQSubj(e.target.value)} style={{ ...IS, fontSize:12 }}>
            <option value=''>Matière...</option>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select>
          <input type='date' value={qDate} onChange={e => setQDate(e.target.value)} style={{ ...IS, fontSize:12 }}/>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <input value={qDesc} onChange={e => setQDesc(e.target.value)} style={{ ...IS, flex:1, fontSize:12 }} placeholder='Description...' onKeyDown={e => e.key==='Enter'&&addQuick()}/>
          <button onClick={addQuick} style={{ ...btn(true), flexShrink:0 }}>+ Ajouter</button>
        </div>
      </div>

      {/* Fil d'actu */}
      <h3 style={{ color:P, fontSize:14, margin:'4px 0 8px', fontWeight:800 }}>📡 Fil d'actualité</h3>
      {nextCourse && (
        <div style={crd({ borderLeft:'4px solid #3b82f6', background:'linear-gradient(to right,#eff6ff,white)', marginBottom:8 })}>
          <div style={{ fontSize:10, fontWeight:800, color:'#3b82f6', letterSpacing:1, marginBottom:4 }}>PROCHAIN COURS</div>
          <div style={{ fontWeight:700, color:'#0f172a', display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
            <span style={{ fontSize:16 }}>{nextCourse.start}</span>
            <Tag name={nextCourse.subject} sc={sc}/>
            {nextCourse.room && <span style={{ fontSize:11, color:'#64748b' }}>🏫 S.{nextCourse.room}</span>}
          </div>
        </div>
      )}
      {urgentHw.slice(0,2).map(function(h) {
        const n = dl(h.date);
        return (
          <div key={h.id} style={crd({ borderLeft:'4px solid #dc2626', marginBottom:8 })}>
            <div style={{ fontSize:10, fontWeight:800, color:'#dc2626', letterSpacing:1, marginBottom:4 }}>⚠️ DEVOIR URGENT</div>
            <div style={{ fontWeight:700, color:'#0f172a', fontSize:13, marginBottom:4 }}>{h.desc}</div>
            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
              <Tag name={h.subject} sc={sc} sm/>
              <span style={{ background:dlBg(n), color:dlC(n), borderRadius:20, padding:'2px 8px', fontSize:11, fontWeight:700 }}>
                {n < 0 ? `⚠️ ${-n}j retard` : n===0 ? "⚡ Aujourd'hui" : n===1 ? 'Demain' : `J-${n}`}
              </span>
            </div>
          </div>
        );
      })}
      {recentEvents.length > 0 ? recentEvents.map(function(e) {
        const cfg = EVT[e.type] || EVT.info;
        return (
          <div key={e.id} style={crd({ borderLeft:`4px solid ${cfg.color}`, marginBottom:8 })}>
            <div style={{ fontSize:10, fontWeight:800, color:cfg.color, letterSpacing:1, marginBottom:2 }}>{cfg.icon} {cfg.label.toUpperCase()}</div>
            <div style={{ fontWeight:600, fontSize:13 }}>
              <Tag name={e.subject} sc={sc} sm/>
              {e.type==='room_change' && e.newRoom && <span style={{ marginLeft:8, color:EVT.room_change.color, fontWeight:700 }}>→ Salle {e.newRoom}</span>}
              <span style={{ marginLeft:8, color:'#64748b' }}>— {frDate(e.date)}</span>
            </div>
            {e.note && <div style={{ fontSize:11, color:'#64748b', marginTop:2 }}>{e.note}</div>}
          </div>
        );
      }) : <div style={crd({ textAlign:'center', color:'#94a3b8', fontSize:12, padding:20 })}>✨ Aucun événement récent</div>}
      {upcomingHw.length > 0 && (
        <div>
          <h3 style={{ color:P, fontSize:14, margin:'12px 0 8px', fontWeight:800 }}>📝 À rendre prochainement</h3>
          {upcomingHw.map(function(h) {
            const n = dl(h.date);
            return (
              <div key={h.id} style={crd({ display:'flex', gap:10, alignItems:'center', marginBottom:8, borderLeft:`4px solid ${h.level==='Urgent'?'#dc2626':sc(h.subject)}` })}>
                <span style={{ fontSize:18 }}>{h.level==='Urgent'?'⚠️':'📋'}</span>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:600, color:'#0f172a', fontSize:13, marginBottom:3 }}>{h.desc}</div>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
                    <Tag name={h.subject} sc={sc} sm/>
                    <span style={{ background:dlBg(n), color:dlC(n), borderRadius:20, padding:'1px 7px', fontSize:10, fontWeight:700 }}>
                      {n===0?"Aujourd'hui":n===1?'Demain':`J-${n}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── TIMETABLE ─────────────────────────────────────────────────────────────────
function Timetable({ data, accId, sc }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const now = new Date();
  const refDate = new Date(now);
  refDate.setDate(now.getDate() + weekOffset * 7);
  const wt = getWT(refDate), weekNum = getISOWeek(refDate);
  const tt = data.timetable[accId] || {A:{},B:{}};
  const events   = data.events[accId]   || [];
  const absences = data.absences[accId] || [];

  function getMonday() { const m = new Date(refDate); m.setDate(refDate.getDate()-(refDate.getDay()||7)+1); m.setHours(0,0,0,0); return m; }
  function getColDate(i) { const m = getMonday(), d = new Date(m); d.setDate(m.getDate()+i); return d; }

  const allSlots = new Set();
  DAYS.forEach(day => (tt[wt][day]||[]).forEach(c => allSlots.add(c.start)));
  const slots = Array.from(allSlots).sort((a,b) => parseInt(a)-parseInt(b));

  const isCurrentWeek = weekOffset === 0;
  const dayName = todayDayName();
  const isToday = (i) => isCurrentWeek && DAYS[i] === dayName;

  function getEventsForCol(i) {
    const dt = getColDate(i);
    return events.filter(e => e.date === toISO(dt));
  }
  function getAbsForCol(i) {
    const dt = getColDate(i);
    return absences.filter(a => a.date === toISO(dt));
  }
  function getCourseStyle(c, evs, abs) {
    const ev  = evs.find(e => e.courseId === c.id);
    const ab  = abs.find(a => a.courseId === c.id);
    const def = sc(c.subject);
    if (ev && ev.type === 'cancel')      return { bg:'#fef2f2', border:'#dc2626', label:'❌ Annulé',      txt:'#dc2626', extra:null };
    if (ev && ev.type === 'absent')      return { bg:'#fffbeb', border:'#d97706', label:'👤 Prof absent',  txt:'#d97706', extra:null };
    if (ev && ev.type === 'room_change') return { bg:'#fff7ed', border:'#ea580c', label:'🏫 Salle changée',txt:'#ea580c', extra:ev.newRoom?`→ S.${ev.newRoom}`:null };
    if (ab)                              return { bg:'#f3e8ff', border:'#7c3aed', label:'🚫 Absent',        txt:'#7c3aed', extra:ab.motif||null };
    return { bg:def+'15', border:def, label:null, txt:def, extra:null };
  }

  return (
    <div>
      <div style={{ display:'flex', gap:8, marginBottom:12, alignItems:'center', flexWrap:'wrap' }}>
        <button onClick={() => setWeekOffset(v => v-1)} style={{ ...btn(false), padding:'7px 12px', fontSize:16 }}>‹</button>
        <div style={{ flex:1, textAlign:'center' }}>
          <div style={{ fontWeight:800, color:P, fontSize:14 }}>Sem. {weekNum} — Type {wt}</div>
          <div style={{ fontSize:11, color:'#64748b' }}>
            {frDate(toISO(getColDate(0)),true)} → {frDate(toISO(getColDate(4)),true)}
            {weekOffset===0 && <span style={{ marginLeft:6, background:P, color:'white', borderRadius:20, padding:'0 6px', fontSize:10, fontWeight:700 }}>Cette sem.</span>}
          </div>
        </div>
        <button onClick={() => setWeekOffset(v => v+1)} style={{ ...btn(false), padding:'7px 12px', fontSize:16 }}>›</button>
        {weekOffset!==0 && <button onClick={() => setWeekOffset(0)} style={{ ...btn(true), fontSize:11, padding:'5px 10px' }}>Auj.</button>}
      </div>
      {slots.length === 0 ? (
        <div style={crd({ textAlign:'center', padding:48, color:'#64748b' })}>
          <div style={{ fontSize:48, marginBottom:12 }}>📅</div>
          <b>Aucun cours — Sem. {wt}</b><br/>
          <span style={{ fontSize:12 }}>Ajoutez des cours dans Saisie</span>
        </div>
      ) : (
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'separate', borderSpacing:3, fontSize:11, minWidth:480 }}>
            <thead>
              <tr>
                <th style={{ padding:'8px', background:PL, color:P, fontWeight:700, width:44, borderRadius:8, border:'1px solid '+BD }}>⏰</th>
                {DAYS.map(function(day, i) {
                  const dt = getColDate(i);
                  return (
                    <th key={day} style={{ padding:'6px 4px', background:isToday(i)?P:PL, color:isToday(i)?'white':P, fontWeight:700, textAlign:'center', border:'1px solid '+BD, borderRadius:8, fontSize:12 }}>
                      {day.slice(0,3)}
                      <div style={{ fontSize:9, opacity:0.8, fontWeight:600 }}>{frDate(toISO(dt),true)}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {slots.map(function(slot) {
                return (
                  <tr key={slot}>
                    <td style={{ padding:'4px', background:PL, color:P, fontWeight:700, textAlign:'center', border:'1px solid '+BD, borderRadius:6, fontSize:10 }}>{slot}</td>
                    {DAYS.map(function(day, i) {
                      const courses = (tt[wt][day]||[]).filter(c => c.start===slot);
                      const dayEvs  = getEventsForCol(i);
                      const dayAbs  = getAbsForCol(i);
                      return (
                        <td key={day} style={{ padding:3, border:'1px solid '+BD, verticalAlign:'top', minWidth:80, background:isToday(i)?'#f0f7ff':'white', borderRadius:6 }}>
                          {courses.map(function(c) {
                            const st = getCourseStyle(c, dayEvs, dayAbs);
                            return (
                              <div key={c.id} style={{ background:st.bg, border:`2px solid ${st.border}44`, borderLeft:`3px solid ${st.border}`, borderRadius:8, padding:'4px 6px', marginBottom:2 }}>
                                <div style={{ fontWeight:800, color:st.txt, fontSize:10, lineHeight:1.3 }}>{c.subject}</div>
                                {c.teacher && <div style={{ fontSize:9, color:'#64748b' }}>{c.teacher}</div>}
                                {c.room && <div style={{ fontSize:9, color:'#94a3b8' }}>S.{c.room}</div>}
                                {c.end && <div style={{ fontSize:9, color:'#94a3b8' }}>→{c.end}</div>}
                                {st.label && <div style={{ fontSize:9, color:st.txt, fontWeight:700, marginTop:1 }}>{st.label}</div>}
                                {st.extra && <div style={{ fontSize:9, color:st.txt, fontWeight:600 }}>{st.extra}</div>}
                              </div>
                            );
                          })}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:8 }}>
        {Object.entries(EVT).slice(0,4).map(function([k, v]) {
          return (
            <span key={k} style={{ background:v.bg, color:v.color, borderRadius:8, padding:'3px 10px', fontSize:11, fontWeight:700, border:`1px solid ${v.color}30` }}>
              {v.icon} {v.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ── HOMEWORK ──────────────────────────────────────────────────────────────────
function Homework({ data, accId, save, sc }) {
  const hw = data.homework[accId] || [];
  const [filter, setFilter]   = useState('pending');
  const [search, setSearch]   = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ subject:'', date:todayISO, desc:'', level:'Normal' });
  const subjects = data.subjects.map(s => s.name);

  const filtered = hw.filter(function(h) {
    if (filter==='urgent')  return h.level==='Urgent'&&!h.done;
    if (filter==='pending') return !h.done;
    if (filter==='done')    return h.done;
    return true;
  }).filter(h => !search || h.desc.toLowerCase().includes(search.toLowerCase()) || h.subject.toLowerCase().includes(search.toLowerCase()))
    .sort((a,b) => a.done!==b.done ? (a.done?1:-1) : (a.date>b.date?1:-1));

  function addHw() {
    if (!form.subject||!form.desc) return;
    const nd = ensureAcc(data, accId);
    nd.homework[accId].push({ id:uid(), ...form, done:false });
    save(nd); setForm({ subject:'', date:todayISO, desc:'', level:'Normal' }); setShowForm(false);
  }
  function toggle(id) { const nd=ensureAcc(data,accId); nd.homework[accId]=nd.homework[accId].map(h=>h.id===id?{...h,done:!h.done}:h); save(nd); }
  function del(id)    { const nd=ensureAcc(data,accId); nd.homework[accId]=nd.homework[accId].filter(h=>h.id!==id); save(nd); }
  const done=hw.filter(h=>h.done).length, pct=hw.length>0?Math.round(done/hw.length*100):0;

  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <h2 style={{ margin:0, color:P, fontSize:18, fontWeight:800 }}>📝 Devoirs</h2>
        <button onClick={() => setShowForm(!showForm)} style={btn(showForm,'#dc2626')}>{showForm?'✕':'+ Ajouter'}</button>
      </div>
      <input value={search} onChange={e=>setSearch(e.target.value)} style={{ ...IS, marginBottom:10 }} placeholder='🔍  Rechercher...'/>
      <div style={crd({ padding:12, marginBottom:12 })}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6, fontSize:12, fontWeight:700, color:'#475569' }}>
          <span>Progression</span><span style={{ color:P }}>{done}/{hw.length} ({pct}%)</span>
        </div>
        <div style={{ background:'#f1f5f9', borderRadius:20, height:10, overflow:'hidden' }}>
          <div style={{ height:'100%', borderRadius:20, background:'linear-gradient(90deg,#60a5fa,#1d4ed8)', width:pct+'%', transition:'width 0.4s' }}/>
        </div>
      </div>
      {showForm && (
        <div style={crd({ border:`2px solid ${P}` })}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
            <div><span style={LS}>Matière</span><select value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} style={IS}><option value=''>Choisir...</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></div>
            <div><span style={LS}>Date limite</span><input type='date' value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={IS}/></div>
          </div>
          <div style={{ marginBottom:12 }}><span style={LS}>Description</span><textarea value={form.desc} onChange={e=>setForm({...form,desc:e.target.value})} style={{ ...IS, height:68, resize:'vertical' }} placeholder='Décrivez le devoir...'/></div>
          <div style={{ display:'flex', gap:8, justifyContent:'space-between', flexWrap:'wrap' }}>
            <div style={{ display:'flex', gap:6 }}>
              {['Normal','Urgent'].map(l => <button key={l} onClick={()=>setForm({...form,level:l})} style={btn(form.level===l,l==='Urgent'?'#dc2626':null)}>{l==='Urgent'?'⚠️ ':''}{l}</button>)}
            </div>
            <div style={{ display:'flex', gap:6 }}><button onClick={()=>setShowForm(false)} style={btn(false)}>Annuler</button><button onClick={addHw} style={btn(true)}>💾 Sauvegarder</button></div>
          </div>
        </div>
      )}
      <div style={{ display:'flex', gap:6, marginBottom:12, flexWrap:'wrap' }}>
        {[['all','Tous',hw.length],['pending','À faire',hw.filter(h=>!h.done).length],['urgent','⚠️',hw.filter(h=>h.level==='Urgent'&&!h.done).length],['done','✅',done]].map(function([k,v,n]) {
          return <button key={k} onClick={()=>setFilter(k)} style={{ ...btn(filter===k), fontSize:11, padding:'5px 12px' }}>{v} <span style={{ opacity:0.7 }}>({n})</span></button>;
        })}
      </div>
      {filtered.length === 0 ? (
        <div style={crd({ textAlign:'center', padding:40, color:'#94a3b8' })}><div style={{ fontSize:40, marginBottom:8 }}>🎉</div><b>Aucun devoir</b></div>
      ) : filtered.map(function(h) {
        const n = dl(h.date);
        return (
          <div key={h.id} style={crd({ display:'flex', gap:10, alignItems:'flex-start', opacity:h.done?0.5:1, borderLeft:`4px solid ${h.level==='Urgent'&&!h.done?'#dc2626':sc(h.subject)}`, marginBottom:8 })}>
            <input type='checkbox' checked={h.done} onChange={()=>toggle(h.id)} style={{ marginTop:4, width:16, height:16, cursor:'pointer', accentColor:P }}/>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700, textDecoration:h.done?'line-through':'none', color:'#0f172a', fontSize:13, marginBottom:5 }}>{h.desc}</div>
              <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
                <Tag name={h.subject} sc={sc} sm/>
                {!h.done && <span style={{ background:dlBg(n), color:dlC(n), borderRadius:20, padding:'1px 8px', fontSize:10, fontWeight:700 }}>{n<0?`⚠️ ${-n}j retard`:n===0?"⚡ Auj.":n===1?'Demain':`J-${n}`}</span>}
                {h.level==='Urgent'&&!h.done && <span style={{ background:'#fef2f2', color:'#dc2626', borderRadius:20, padding:'1px 8px', fontSize:10, fontWeight:700 }}>⚠️ URGENT</span>}
                {h.done && <span style={{ background:'#f0fdf4', color:'#059669', borderRadius:20, padding:'1px 8px', fontSize:10, fontWeight:700 }}>✅ Fait</span>}
              </div>
            </div>
            <button onClick={()=>del(h.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', fontSize:15, padding:2 }}>🗑</button>
          </div>
        );
      })}
    </div>
  );
}

// ── NOTES ─────────────────────────────────────────────────────────────────────
function Grades({ data, accId, save, sc }) {
  const grades   = (data.grades && data.grades[accId]) ? data.grades[accId] : [];
  const [form, setForm]     = useState({ subject:'', desc:'', value:'', max:'20', coeff:'1', date:todayISO });
  const [showForm, setShowForm] = useState(false);
  const subjects = data.subjects.map(s => s.name);
  function addGrade() {
    if (!form.subject||!form.value) return;
    const nd = ensureAcc(data, accId);
    nd.grades[accId].push({ id:uid(), ...form, value:parseFloat(form.value), max:parseFloat(form.max), coeff:parseFloat(form.coeff) });
    save(nd); setForm({ subject:'', desc:'', value:'', max:'20', coeff:'1', date:todayISO }); setShowForm(false);
  }
  function del(id) { const nd=ensureAcc(data,accId); nd.grades[accId]=nd.grades[accId].filter(g=>g.id!==id); save(nd); }
  const bySubj = {};
  grades.forEach(function(g) {
    if (!bySubj[g.subject]) bySubj[g.subject] = { sum:0, coeff:0, list:[] };
    bySubj[g.subject].sum   += (g.value/g.max*20)*g.coeff;
    bySubj[g.subject].coeff += g.coeff;
    bySubj[g.subject].list.push(g);
  });
  const subjectAvgs = Object.entries(bySubj).map(([s,d]) => ({ s, avg:d.coeff>0?d.sum/d.coeff:0, list:d.list }));
  const overall     = subjectAvgs.length > 0 ? subjectAvgs.reduce((a,x)=>a+x.avg*bySubj[x.s].coeff,0)/subjectAvgs.reduce((a,x)=>a+bySubj[x.s].coeff,0) : null;
  const gc = (n) => n>=15?'#059669':n>=10?'#d97706':'#dc2626';

  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <h2 style={{ margin:0, color:P, fontSize:18, fontWeight:800 }}>🎓 Notes</h2>
        <button onClick={()=>setShowForm(!showForm)} style={btn(showForm)}>{showForm?'✕':'+ Ajouter'}</button>
      </div>
      {overall !== null && (
        <div style={crd({ background:'linear-gradient(135deg,#1e3a8a,#2563eb)', color:'white', marginBottom:16 })}>
          <div style={{ fontSize:10, opacity:0.7, fontWeight:700, letterSpacing:1, marginBottom:4 }}>MOYENNE GÉNÉRALE</div>
          <div style={{ display:'flex', alignItems:'baseline', gap:8 }}>
            <span style={{ fontSize:40, fontWeight:800 }}>{overall.toFixed(2)}</span>
            <span style={{ fontSize:18, opacity:0.7 }}>/20</span>
            <span style={{ marginLeft:'auto', fontSize:28 }}>{overall>=15?'🌟':overall>=10?'📚':'💪'}</span>
          </div>
          <div style={{ marginTop:8, background:'rgba(255,255,255,0.2)', borderRadius:20, height:6, overflow:'hidden' }}>
            <div style={{ height:'100%', borderRadius:20, background:'white', width:(overall/20*100)+'%' }}/>
          </div>
        </div>
      )}
      {showForm && (
        <div style={crd({ border:`2px solid ${P}` })}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
            <div><span style={LS}>Matière</span><select value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} style={IS}><option value=''>Choisir...</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></div>
            <div><span style={LS}>Date</span><input type='date' value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={IS}/></div>
            <div><span style={LS}>Note obtenue</span><input type='number' value={form.value} onChange={e=>setForm({...form,value:e.target.value})} style={IS} placeholder='14.5' step='0.5'/></div>
            <div><span style={LS}>Note max</span><input type='number' value={form.max} onChange={e=>setForm({...form,max:e.target.value})} style={IS} placeholder='20'/></div>
            <div><span style={LS}>Coefficient</span><input type='number' value={form.coeff} onChange={e=>setForm({...form,coeff:e.target.value})} style={IS} placeholder='1' step='0.5'/></div>
            <div><span style={LS}>Description</span><input value={form.desc} onChange={e=>setForm({...form,desc:e.target.value})} style={IS} placeholder='Ex: Contrôle Ch.3'/></div>
          </div>
          <div style={{ display:'flex', gap:6, justifyContent:'flex-end' }}>
            <button onClick={()=>setShowForm(false)} style={btn(false)}>Annuler</button>
            <button onClick={addGrade} style={btn(true)}>💾 Sauvegarder</button>
          </div>
        </div>
      )}
      {subjectAvgs.length === 0 && <div style={crd({ textAlign:'center', padding:48, color:'#94a3b8' })}><div style={{ fontSize:48, marginBottom:8 }}>🎓</div><b>Aucune note</b></div>}
      {subjectAvgs.map(function({ s, avg, list }) {
        return (
          <div key={s} style={crd({ marginBottom:8 })}>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
              <Tag name={s} sc={sc}/>
              <span style={{ marginLeft:'auto', fontWeight:800, fontSize:18, color:gc(avg) }}>{avg.toFixed(2)}</span>
              <span style={{ color:'#94a3b8', fontSize:13 }}>/20</span>
            </div>
            <div style={{ background:'#f1f5f9', borderRadius:20, height:8, overflow:'hidden', marginBottom:8 }}>
              <div style={{ height:'100%', borderRadius:20, background:gc(avg), width:(avg/20*100)+'%' }}/>
            </div>
            {list.sort((a,b)=>b.date>a.date?1:-1).map(function(g) {
              const n = g.value/g.max*20;
              return (
                <div key={g.id} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 8px', background:'#f8faff', borderRadius:8, marginBottom:4, border:'1px solid '+BD }}>
                  <span style={{ fontWeight:800, color:gc(n), fontSize:14, width:36, textAlign:'center' }}>{g.value}</span>
                  <span style={{ color:'#94a3b8', fontSize:11 }}>/{g.max}</span>
                  <span style={{ flex:1, fontSize:12, color:'#475569' }}>{g.desc||'—'}</span>
                  <span style={{ fontSize:11, color:'#94a3b8' }}>{frDate(g.date,true)}</span>
                  <span style={{ fontSize:10, background:'#f1f5f9', color:'#64748b', borderRadius:6, padding:'1px 5px' }}>×{g.coeff}</span>
                  <button onClick={()=>del(g.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', fontSize:12 }}>🗑</button>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ── CAHIER DU JOUR ─────────────────────────────────────────────────────────────
function CahierDuJour({ data, accId, sc }) {
  const tt  = data.timetable[accId] || {A:{},B:{}};
  const hw  = data.homework[accId]  || [];
  const evs = data.events[accId]    || [];
  const wt  = getWT(), dayName = todayDayName(), now = new Date();
  const todayCourses = (tt[wt]?.[dayName] || []).sort((a,b)=>a.start>b.start?1:-1);
  const upcomingHw   = hw.filter(h => !h.done&&h.date>=todayISO&&h.date<=toISO(new Date(now.getTime()+4*86400000))).sort((a,b)=>a.date>b.date?1:-1);
  function getEv(id) { return evs.find(e => e.date===todayISO&&e.courseId===id); }
  const nowH = now.getHours();

  return (
    <div>
      <div style={crd({ background:'linear-gradient(135deg,#1e3a8a,#0891b2)', color:'white', marginBottom:16 })}>
        <div style={{ fontSize:10, opacity:0.7, fontWeight:700, letterSpacing:1, marginBottom:4 }}>CAHIER DU JOUR</div>
        <div style={{ fontSize:20, fontWeight:800, textTransform:'capitalize', letterSpacing:'-0.3px' }}>
          {now.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
        </div>
        <div style={{ display:'flex', gap:8, marginTop:8, flexWrap:'wrap' }}>
          {[`Sem. ${wt} (n°${getISOWeek()})`, `${todayCourses.length} cours`, `${upcomingHw.length} devoirs`].map(t => (
            <span key={t} style={{ background:'rgba(255,255,255,0.2)', borderRadius:20, padding:'2px 10px', fontSize:11, fontWeight:700 }}>{t}</span>
          ))}
        </div>
      </div>
      <h3 style={{ color:P, fontSize:14, margin:'0 0 8px', fontWeight:800 }}>📅 Cours du jour</h3>
      {todayCourses.length === 0 ? (
        <div style={crd({ textAlign:'center', padding:28, color:'#64748b' })}>
          <div style={{ fontSize:36, marginBottom:6 }}>{['Samedi','Dimanche'].includes(dayName)?'🎉':'📭'}</div>
          {['Samedi','Dimanche'].includes(dayName) ? 'Week-end !' : "Pas de cours aujourd'hui"}
        </div>
      ) : todayCourses.map(function(c) {
        const ev    = getEv(c.id);
        const cfg   = ev ? (EVT[ev.type]||EVT.info) : null;
        const color = sc(c.subject);
        const sh    = parseInt(c.start), eh = c.end?parseInt(c.end):sh+1;
        const isCur = nowH>=sh&&nowH<eh, isDone = nowH>=eh;
        return (
          <div key={c.id} style={crd({ borderLeft:`4px solid ${cfg?cfg.color:color}`, background:isCur?color+'10':'white', marginBottom:8 })}>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4, flexWrap:'wrap' }}>
              <span style={{ fontWeight:800, color:cfg?cfg.color:color, fontSize:14 }}>{c.start}{c.end?`→${c.end}`:''}</span>
              <Tag name={c.subject} sc={sc}/>
              {isCur  && <span style={{ background:color, color:'white', borderRadius:20, padding:'2px 10px', fontSize:10, fontWeight:700 }}>🔴 En cours</span>}
              {isDone && !isCur && <span style={{ background:'#f1f5f9', color:'#64748b', borderRadius:20, padding:'2px 10px', fontSize:10, fontWeight:700 }}>✓ Terminé</span>}
            </div>
            {c.teacher && <div style={{ fontSize:12, color:'#64748b' }}>👤 {c.teacher}</div>}
            {c.room    && <div style={{ fontSize:12, color:'#94a3b8' }}>🏫 Salle {c.room}</div>}
            {ev && (
              <div style={{ marginTop:8, padding:'6px 10px', background:cfg.bg, borderRadius:8, color:cfg.color, fontSize:11, fontWeight:700 }}>
                {cfg.icon} {cfg.label}{ev.type==='room_change'&&ev.newRoom?` → Salle ${ev.newRoom}`:''}
                {ev.note ? ` — ${ev.note}` : ''}
              </div>
            )}
          </div>
        );
      })}
      <h3 style={{ color:P, fontSize:14, margin:'16px 0 8px', fontWeight:800 }}>📝 Devoirs à venir</h3>
      {upcomingHw.length === 0 ? (
        <div style={crd({ textAlign:'center', padding:28, color:'#64748b' })}><div style={{ fontSize:36, marginBottom:6 }}>🎉</div>Aucun devoir dans les 4 prochains jours</div>
      ) : upcomingHw.map(function(h) {
        const n = dl(h.date);
        return (
          <div key={h.id} style={crd({ borderLeft:`4px solid ${h.level==='Urgent'?'#dc2626':sc(h.subject)}`, marginBottom:8 })}>
            <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:4, flexWrap:'wrap' }}>
              <span style={{ fontSize:18 }}>{h.level==='Urgent'?'⚠️':'📋'}</span>
              <Tag name={h.subject} sc={sc} sm/>
              <span style={{ marginLeft:'auto', background:dlBg(n), color:dlC(n), borderRadius:20, padding:'2px 10px', fontSize:10, fontWeight:700 }}>
                {n===0?"⚡ Aujourd'hui":n===1?'📅 Demain':`📅 J-${n}`}
              </span>
            </div>
            <div style={{ fontWeight:700, color:'#0f172a', fontSize:13 }}>{h.desc}</div>
          </div>
        );
      })}
    </div>
  );
}

// ── SAISIE ────────────────────────────────────────────────────────────────────
function Saisie({ data, accId, save, sc }) {
  const [tab, setTab] = useState('cours');
  const subjects = data.subjects.map(s => s.name);
  const tt       = data.timetable[accId] || {A:{},B:{}};
  const [cForm, setCForm] = useState({ wt:'A', day:'Lundi', start:'8h00', end:'9h00', subject:'', teacher:'', room:'' });
  const [eForm, setEForm] = useState({ date:todayISO, type:'cancel', courseId:'', note:'', newRoom:'', startDate:todayISO, endDate:todayISO });
  const [aForm, setAForm] = useState({ date:todayISO, courseId:'', justified:false, motif:'' });
  const [nForm, setNForm] = useState({ content:'', type:'info', startDate:todayISO, endDate:todayISO });

  function getCoursesForDate(dateStr) {
    if (!dateStr) return [];
    const dt = new Date(dateStr), wt = getWT(dt);
    const day = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'][dt.getDay()];
    return (tt[wt]?.[day] || []).sort((a,b) => a.start>b.start?1:-1);
  }
  function getCourseById(id) {
    for (const wt of ['A','B']) { for (const day of DAYS) { const c = (tt[wt]?.[day]||[]).find(c=>c.id===id); if (c) return c; } }
    return null;
  }
  function addCours() {
    if (!cForm.subject) return;
    const nd  = ensureAcc(data, accId);
    const wts = cForm.wt === 'AB' ? ['A','B'] : [cForm.wt];
    wts.forEach(wt => nd.timetable[accId][wt][cForm.day].push({ id:uid(), ...cForm, wt }));
    save(nd); setCForm({ ...cForm, subject:'', teacher:'', room:'' });
  }
  function delCours(wt, day, id) {
    const nd = ensureAcc(data, accId);
    nd.timetable[accId][wt][day] = nd.timetable[accId][wt][day].filter(c => c.id!==id);
    save(nd);
  }
  function addEvent() {
    if (!eForm.courseId) return;
    const course = getCourseById(eForm.courseId); if (!course) return;
    const nd = ensureAcc(data, accId);
    nd.events[accId].push({ id:uid(), date:eForm.date, type:eForm.type, courseId:eForm.courseId, subject:course.subject, teacher:course.teacher||'', note:eForm.note, newRoom:eForm.newRoom, startDate:eForm.startDate, endDate:eForm.endDate });
    save(nd); setEForm({ ...eForm, courseId:'', note:'', newRoom:'' });
  }
  function delEvent(id) { const nd=ensureAcc(data,accId); nd.events[accId]=nd.events[accId].filter(e=>e.id!==id); save(nd); }
  function addAbsence() {
    if (!aForm.courseId) return;
    const course = getCourseById(aForm.courseId); if (!course) return;
    const nd = ensureAcc(data, accId);
    nd.absences[accId].push({ id:uid(), date:aForm.date, courseId:aForm.courseId, subject:course.subject, start:course.start, justified:aForm.justified, motif:aForm.motif });
    save(nd); setAForm({ ...aForm, courseId:'', motif:'' });
  }
  function delAbsence(id) { const nd=ensureAcc(data,accId); nd.absences[accId]=nd.absences[accId].filter(a=>a.id!==id); save(nd); }
  function addNews() {
    if (!nForm.content.trim()) return;
    const nd = ensureAcc(data, accId);
    nd.news[accId].push({ id:uid(), ...nForm, createdAt:todayISO });
    save(nd); setNForm({ content:'', type:'info', startDate:todayISO, endDate:todayISO });
  }
  function delNews(id) { const nd=ensureAcc(data,accId); nd.news[accId]=nd.news[accId].filter(n=>n.id!==id); save(nd); }

  const cfe = getCoursesForDate(eForm.date);
  const cfa = getCoursesForDate(aForm.date);
  const TABS = [['cours','📅 EDT'],['events','⚠️ Événements'],['absences','🚫 Absences'],['news','📢 Fil d\'actu']];

  return (
    <div>
      <div style={{ display:'flex', gap:3, marginBottom:14, background:'white', borderRadius:12, padding:4, border:'1px solid '+BD }}>
        {TABS.map(([k,v]) => (
          <button key={k} onClick={()=>setTab(k)} style={{ flex:1, padding:'9px 4px', borderRadius:10, border:'none', cursor:'pointer', fontSize:11, fontWeight:700, background:tab===k?P:'transparent', color:tab===k?'white':'#64748b', transition:'all .2s' }}>{v}</button>
        ))}
      </div>

      {tab === 'cours' && (
        <div>
          <div style={crd()}>
            <div style={{ fontWeight:800, color:P, marginBottom:12, fontSize:14 }}>Ajouter un cours</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div><span style={LS}>Semaine</span><select value={cForm.wt} onChange={e=>setCForm({...cForm,wt:e.target.value})} style={IS}><option value='A'>Sem. A</option><option value='B'>Sem. B</option><option value='AB'>A + B</option></select></div>
              <div><span style={LS}>Jour</span><select value={cForm.day} onChange={e=>setCForm({...cForm,day:e.target.value})} style={IS}>{DAYS.map(d=><option key={d}>{d}</option>)}</select></div>
              <div><span style={LS}>Début</span><select value={cForm.start} onChange={e=>setCForm({...cForm,start:e.target.value})} style={IS}>{HOURS.map(h=><option key={h}>{h}</option>)}</select></div>
              <div><span style={LS}>Fin</span><select value={cForm.end} onChange={e=>setCForm({...cForm,end:e.target.value})} style={IS}>{HOURS.map(h=><option key={h}>{h}</option>)}</select></div>
              <div><span style={LS}>Matière</span><select value={cForm.subject} onChange={e=>setCForm({...cForm,subject:e.target.value})} style={IS}><option value=''>Choisir...</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></div>
              <div><span style={LS}>Professeur</span><input value={cForm.teacher} onChange={e=>setCForm({...cForm,teacher:e.target.value})} style={IS} placeholder='Nom'/></div>
            </div>
            <div style={{ marginBottom:10 }}><span style={LS}>Salle</span><input value={cForm.room} onChange={e=>setCForm({...cForm,room:e.target.value})} style={IS} placeholder='Ex: 101'/></div>
            <button onClick={addCours} style={{ ...btn(true), width:'100%' }}>+ Ajouter le cours</button>
          </div>
          {['A','B'].map(wt => (
            <div key={wt}>
              <div style={{ fontWeight:800, color:P, fontSize:13, margin:'12px 0 6px' }}>
                <span style={{ background:P, color:'white', borderRadius:20, padding:'3px 12px', fontSize:11 }}>Semaine {wt}</span>
              </div>
              {DAYS.map(function(day) {
                const courses = (tt[wt]?.[day]||[]).sort((a,b)=>parseInt(a.start)-parseInt(b.start));
                if (!courses.length) return null;
                return (
                  <div key={day} style={{ marginBottom:6 }}>
                    <div style={{ fontSize:11, fontWeight:700, color:'#94a3b8', marginBottom:3 }}>{day.toUpperCase()}</div>
                    {courses.map(c => (
                      <div key={c.id} style={crd({ display:'flex', alignItems:'center', gap:8, marginBottom:4, padding:'7px 12px', borderLeft:`3px solid ${sc(c.subject)}` })}>
                        <span style={{ fontSize:11, fontWeight:800, color:P, width:44 }}>{c.start}</span>
                        <Tag name={c.subject} sc={sc} sm/>
                        {c.teacher && <span style={{ fontSize:10, color:'#94a3b8', flex:1 }}>{c.teacher}</span>}
                        {c.room && <span style={{ fontSize:10, color:'#cbd5e1' }}>S.{c.room}</span>}
                        <button onClick={()=>delCours(wt,day,c.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', fontSize:13 }}>🗑</button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <div>
          <div style={crd()}>
            <div style={{ fontWeight:800, color:P, marginBottom:10, fontSize:14 }}>Signaler un événement</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div><span style={LS}>Date</span><input type='date' value={eForm.date} onChange={e=>setEForm({...eForm,date:e.target.value,courseId:''})} style={IS}/></div>
              <div><span style={LS}>Type</span>
                <select value={eForm.type} onChange={e=>setEForm({...eForm,type:e.target.value})} style={IS}>
                  <option value='cancel'>❌ Cours annulé</option>
                  <option value='absent'>👤 Prof absent</option>
                  <option value='room_change'>🏫 Changement salle</option>
                </select>
              </div>
              <div style={{ gridColumn:'1/-1' }}><span style={LS}>Cours concerné</span>
                <select value={eForm.courseId} onChange={e=>setEForm({...eForm,courseId:e.target.value})} style={IS}>
                  <option value=''>Sélectionner...</option>
                  {cfe.map(c => <option key={c.id} value={c.id}>{c.start}{c.end?`→${c.end}`:''} — {c.subject}{c.teacher?` (${c.teacher})`:''}</option>)}
                </select>
                {cfe.length===0 && <div style={{ fontSize:11, color:'#94a3b8', marginTop:3 }}>Aucun cours dans l'EDT pour cette date</div>}
              </div>
              {eForm.type === 'room_change' && (
                <div style={{ gridColumn:'1/-1' }}><span style={LS}>Nouvelle salle</span><input value={eForm.newRoom} onChange={e=>setEForm({...eForm,newRoom:e.target.value})} style={IS} placeholder='Ex: 203'/></div>
              )}
              <div style={{ gridColumn:'1/-1' }}><span style={LS}>Note / remarque</span><input value={eForm.note} onChange={e=>setEForm({...eForm,note:e.target.value})} style={IS} placeholder='Optionnel...'/></div>
              <div><span style={LS}>Afficher dans le ticker à partir du</span><input type='date' value={eForm.startDate} onChange={e=>setEForm({...eForm,startDate:e.target.value})} style={IS}/></div>
              <div><span style={LS}>Jusqu'au</span><input type='date' value={eForm.endDate} onChange={e=>setEForm({...eForm,endDate:e.target.value})} style={IS}/></div>
            </div>
            <button onClick={addEvent} style={{ ...btn(true), width:'100%' }}>Enregistrer</button>
          </div>
          {(data.events[accId]||[]).length===0
            ? <div style={crd({ textAlign:'center', color:'#94a3b8', padding:20 })}>Aucun événement</div>
            : [...(data.events[accId]||[])].sort((a,b)=>b.date>a.date?1:-1).map(function(e) {
              const cfg = EVT[e.type] || EVT.info;
              return (
                <div key={e.id} style={crd({ display:'flex', gap:8, alignItems:'flex-start', borderLeft:`4px solid ${cfg.color}`, marginBottom:6 })}>
                  <span style={{ fontSize:18, marginTop:2 }}>{cfg.icon}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:700, fontSize:12 }}><Tag name={e.subject} sc={sc} sm/> — {frDate(e.date)}</div>
                    {e.type==='room_change'&&e.newRoom && <div style={{ fontSize:11, color:EVT.room_change.color, fontWeight:700 }}>→ Salle {e.newRoom}</div>}
                    {e.note && <div style={{ fontSize:11, color:'#94a3b8' }}>{e.note}</div>}
                    <div style={{ fontSize:10, color:'#94a3b8', marginTop:2 }}>Ticker : {frDate(e.startDate,true)} → {frDate(e.endDate,true)}</div>
                  </div>
                  <button onClick={()=>delEvent(e.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', fontSize:13 }}>🗑</button>
                </div>
              );
            })
          }
        </div>
      )}

      {tab === 'absences' && (
        <div>
          <div style={crd()}>
            <div style={{ fontWeight:800, color:P, marginBottom:4, fontSize:14 }}>Saisir une absence <span style={{ fontSize:11, color:'#64748b', fontWeight:600 }}>— cours par cours</span></div>
            <div style={{ fontSize:12, color:'#64748b', marginBottom:12, padding:'6px 10px', background:'#f8faff', borderRadius:8, border:'1px solid '+BD }}>
              💡 Sélectionnez la date pour voir les cours de l'EDT
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div style={{ gridColumn:'1/-1' }}><span style={LS}>Date</span><input type='date' value={aForm.date} onChange={e=>setAForm({...aForm,date:e.target.value,courseId:''})} style={IS}/></div>
              <div style={{ gridColumn:'1/-1' }}><span style={LS}>Cours manqué</span>
                <select value={aForm.courseId} onChange={e=>setAForm({...aForm,courseId:e.target.value})} style={IS}>
                  <option value=''>Sélectionner le cours...</option>
                  {cfa.map(c => <option key={c.id} value={c.id}>{c.start}{c.end?`→${c.end}`:''} — {c.subject}{c.teacher?` (${c.teacher})`:''}</option>)}
                </select>
                {cfa.length===0 && <div style={{ fontSize:11, color:'#94a3b8', marginTop:3 }}>Aucun cours trouvé — vérifiez la semaine A/B</div>}
              </div>
              <div style={{ gridColumn:'1/-1' }}><span style={LS}>Motif de l'absence</span><input value={aForm.motif} onChange={e=>setAForm({...aForm,motif:e.target.value})} style={IS} placeholder='Ex: Maladie, Rendez-vous médical...'/></div>
              <div style={{ gridColumn:'1/-1', display:'flex', alignItems:'center', gap:8, padding:'8px 12px', background:'#f8faff', borderRadius:10, border:'1px solid '+BD }}>
                <input type='checkbox' id='just3' checked={aForm.justified} onChange={e=>setAForm({...aForm,justified:e.target.checked})} style={{ width:18, height:18, accentColor:P, cursor:'pointer' }}/>
                <label htmlFor='just3' style={{ fontSize:13, color:'#475569', cursor:'pointer', fontWeight:600, flex:1 }}>Absence justifiée</label>
              </div>
            </div>
            <button onClick={addAbsence} style={{ ...btn(true), width:'100%' }}>🚫 Enregistrer l'absence</button>
          </div>
          {(data.absences[accId]||[]).length===0
            ? <div style={crd({ textAlign:'center', color:'#94a3b8', padding:20 })}>Aucune absence</div>
            : [...(data.absences[accId]||[])].sort((a,b)=>b.date>a.date?1:-1).map(function(a) {
              return (
                <div key={a.id} style={crd({ display:'flex', gap:8, alignItems:'flex-start', borderLeft:`4px solid ${a.justified?'#059669':'#dc2626'}`, marginBottom:6 })}>
                  <span style={{ fontSize:18, marginTop:2 }}>{a.justified?'✅':'🚫'}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:700, fontSize:12 }}><Tag name={a.subject} sc={sc} sm/> — {frDate(a.date)}</div>
                    {a.motif && <div style={{ fontSize:11, color:'#475569', marginTop:2 }}>📝 {a.motif}</div>}
                    <div style={{ fontSize:11, color:'#64748b' }}>{a.start} • <span style={{ color:a.justified?'#059669':'#dc2626', fontWeight:700 }}>{a.justified?'Justifiée':'Non justifiée'}</span></div>
                  </div>
                  <button onClick={()=>delAbsence(a.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', fontSize:13 }}>🗑</button>
                </div>
              );
            })
          }
        </div>
      )}

      {tab === 'news' && (
        <div>
          <div style={crd({ border:`2px solid ${P}` })}>
            <div style={{ fontWeight:800, color:P, marginBottom:12, fontSize:14 }}>📢 Ajouter un post au fil d'actualité</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              <div style={{ gridColumn:'1/-1' }}><span style={LS}>Message</span><textarea value={nForm.content} onChange={e=>setNForm({...nForm,content:e.target.value})} style={{ ...IS, height:68, resize:'vertical' }} placeholder='Votre message dans le ticker...'/></div>
              <div><span style={LS}>Type</span>
                <select value={nForm.type} onChange={e=>setNForm({...nForm,type:e.target.value})} style={IS}>
                  <option value='info'>ℹ️ Info</option>
                  <option value='warning'>⚠️ Attention</option>
                  <option value='urgent'>🚨 Urgent</option>
                </select>
              </div>
              <div><span style={LS}>Afficher à partir du</span><input type='date' value={nForm.startDate} onChange={e=>setNForm({...nForm,startDate:e.target.value})} style={IS}/></div>
              <div><span style={LS}>Jusqu'au</span><input type='date' value={nForm.endDate} onChange={e=>setNForm({...nForm,endDate:e.target.value})} style={IS}/></div>
            </div>
            <button onClick={addNews} style={{ ...btn(true), width:'100%' }}>+ Publier dans le ticker</button>
          </div>
          {(data.news[accId]||[]).length===0
            ? <div style={crd({ textAlign:'center', color:'#94a3b8', padding:20 })}>Aucun post publié</div>
            : [...(data.news[accId]||[])].sort((a,b)=>b.createdAt>a.createdAt?1:-1).map(function(n) {
              const cfg = EVT[n.type] || EVT.info;
              const active = todayISO>=n.startDate&&todayISO<=n.endDate;
              return (
                <div key={n.id} style={crd({ display:'flex', gap:8, alignItems:'flex-start', borderLeft:`4px solid ${cfg.color}`, marginBottom:6, opacity:active?1:0.5 })}>
                  <span style={{ fontSize:18, marginTop:2 }}>{cfg.icon}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:'#0f172a' }}>{n.content}</div>
                    <div style={{ fontSize:10, color:'#94a3b8', marginTop:3 }}>Période : {frDate(n.startDate)} → {frDate(n.endDate)}</div>
                    <div style={{ fontSize:10, marginTop:2 }}>
                      <span style={{ background:active?'#f0fdf4':'#f1f5f9', color:active?'#059669':'#64748b', borderRadius:20, padding:'1px 7px', fontWeight:700 }}>
                        {active?'🟢 Actif':'⚪ Inactif'}
                      </span>
                    </div>
                  </div>
                  <button onClick={()=>delNews(n.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', fontSize:13 }}>🗑</button>
                </div>
              );
            })
          }
        </div>
      )}
    </div>
  );
}

// ── STATS ─────────────────────────────────────────────────────────────────────
function Stats({ data, accId, sc }) {
  const hw     = data.homework[accId]  || [];
  const abs    = data.absences[accId]  || [];
  const grades = (data.grades&&data.grades[accId]) ? data.grades[accId] : [];
  const total=hw.length, done=hw.filter(h=>h.done).length;
  const urgent=hw.filter(h=>h.level==='Urgent').length, uDone=hw.filter(h=>h.level==='Urgent'&&h.done).length;
  const pct=total>0?Math.round(done/total*100):0;
  const justAbs=abs.filter(a=>a.justified).length;
  const bySubj = {};
  hw.forEach(function(h) { if(!bySubj[h.subject])bySubj[h.subject]={t:0,d:0}; bySubj[h.subject].t++; if(h.done)bySubj[h.subject].d++; });
  const gradeBySubj = {};
  grades.forEach(function(g) { if(!gradeBySubj[g.subject])gradeBySubj[g.subject]=[]; gradeBySubj[g.subject].push(g.value/g.max*20); });
  const gc = (n) => n>=15?'#059669':n>=10?'#d97706':'#dc2626';

  return (
    <div>
      <h2 style={{ margin:'0 0 16px', color:P, fontSize:18, fontWeight:800 }}>📊 Statistiques</h2>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:10, marginBottom:12 }}>
        {[{l:'Total devoirs',v:total,i:'📝',c:'#2563eb'},{l:'Faits',v:`${done}/${total}`,i:'✅',c:'#059669'},{l:'Completion',v:pct+'%',i:'📈',c:'#7c3aed'},{l:'Absences',v:abs.length,i:'🚫',c:'#dc2626'}].map(s => (
          <div key={s.l} style={crd({ textAlign:'center', marginBottom:0, padding:'14px 8px', borderTop:`3px solid ${s.c}` })}>
            <div style={{ fontSize:24, marginBottom:4 }}>{s.i}</div>
            <div style={{ fontSize:22, fontWeight:800, color:s.c }}>{s.v}</div>
            <div style={{ fontSize:9, color:'#64748b', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.5px' }}>{s.l}</div>
          </div>
        ))}
      </div>
      <div style={crd()}>
        <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, fontWeight:700, color:'#475569', marginBottom:8 }}>
          <span>Progression devoirs</span><span style={{ color:P }}>{pct}%</span>
        </div>
        <div style={{ background:'#f1f5f9', borderRadius:20, height:12, overflow:'hidden', marginBottom:10 }}>
          <div style={{ height:'100%', borderRadius:20, background:'linear-gradient(90deg,#60a5fa,#1d4ed8)', width:pct+'%' }}/>
        </div>
        <div style={{ display:'flex', gap:12, fontSize:11, flexWrap:'wrap' }}>
          <span style={{ color:'#059669' }}>✅ {done} faits</span>
          <span style={{ color:'#dc2626' }}>⚠️ {urgent} urgents ({uDone} faits)</span>
          <span style={{ color:'#64748b' }}>⏳ {total-done} restants</span>
        </div>
      </div>
      {Object.keys(bySubj).length > 0 && (
        <div style={crd()}>
          <div style={{ fontWeight:800, color:P, fontSize:13, marginBottom:10 }}>Devoirs par matière</div>
          {Object.entries(bySubj).map(function([s,{t,d}]) {
            const p = t>0?Math.round(d/t*100):0, color=sc(s);
            return (
              <div key={s} style={{ marginBottom:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3, fontSize:12 }}>
                  <Tag name={s} sc={sc} sm/><span style={{ color:'#64748b' }}>{d}/{t} ({p}%)</span>
                </div>
                <div style={{ background:'#f1f5f9', borderRadius:20, height:7, overflow:'hidden' }}>
                  <div style={{ height:'100%', borderRadius:20, background:color, width:p+'%', transition:'width 0.4s' }}/>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {Object.keys(gradeBySubj).length > 0 && (
        <div style={crd()}>
          <div style={{ fontWeight:800, color:P, fontSize:13, marginBottom:10 }}>Moyennes par matière</div>
          {Object.entries(gradeBySubj).map(function([s,ns]) {
            const avg=ns.reduce((a,b)=>a+b,0)/ns.length;
            return (
              <div key={s} style={{ marginBottom:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4, fontSize:12 }}>
                  <Tag name={s} sc={sc} sm/><span style={{ fontWeight:800, color:gc(avg) }}>{avg.toFixed(2)}/20</span>
                </div>
                <div style={{ background:'#f1f5f9', borderRadius:20, height:7, overflow:'hidden' }}>
                  <div style={{ height:'100%', borderRadius:20, background:gc(avg), width:(avg/20*100)+'%' }}/>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div style={crd()}>
        <div style={{ fontWeight:800, color:P, fontSize:13, marginBottom:8 }}>Absences ({abs.length})</div>
        <div style={{ display:'flex', gap:16, fontSize:13, flexWrap:'wrap', marginBottom:abs.length>0?8:0 }}>
          <span>Total : <b style={{ color:P }}>{abs.length}</b></span>
          <span style={{ color:'#059669' }}>Justifiées : <b>{justAbs}</b></span>
          <span style={{ color:'#dc2626' }}>Non just. : <b>{abs.length-justAbs}</b></span>
        </div>
        {abs.length > 0 && (
          <div style={{ background:'#f1f5f9', borderRadius:20, height:8, overflow:'hidden' }}>
            <div style={{ height:'100%', borderRadius:20, background:'#059669', width:Math.round(justAbs/abs.length*100)+'%' }}/>
          </div>
        )}
      </div>
    </div>
  );
}

// ── SETTINGS ──────────────────────────────────────────────────────────────────
function Settings({ data, save }) {
  const [ns, setNs] = useState(''), [nc, setNc] = useState(PAL[0]);
  function addSubject() {
    if (!ns.trim()||data.subjects.find(s=>s.name===ns.trim())) return;
    save({ ...data, subjects:[...data.subjects,{name:ns.trim(),color:nc}] });
    setNs(''); setNc(PAL[data.subjects.length%PAL.length]);
  }
  function remSubject(name) { save({ ...data, subjects:data.subjects.filter(s=>s.name!==name) }); }
  function upColor(name, color) { save({ ...data, subjects:data.subjects.map(s=>s.name===name?{...s,color}:s) }); }
  return (
    <div>
      <h2 style={{ margin:'0 0 16px', color:P, fontSize:18, fontWeight:800 }}>⚙️ Paramètres</h2>
      <div style={crd()}>
        <div style={{ fontWeight:800, color:P, marginBottom:12, fontSize:14 }}>📚 Matières</div>
        <div style={{ display:'flex', gap:8, marginBottom:10, alignItems:'flex-end', flexWrap:'wrap' }}>
          <div style={{ flex:1, minWidth:120 }}><span style={LS}>Nom</span><input value={ns} onChange={e=>setNs(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addSubject()} style={IS} placeholder='Ex: Mathématiques'/></div>
          <div><span style={LS}>Couleur</span><div style={{ display:'flex', gap:4, flexWrap:'wrap', maxWidth:192 }}>{PAL.map(c=><div key={c} onClick={()=>setNc(c)} style={{ width:24,height:24,borderRadius:'50%',background:c,cursor:'pointer',border:nc===c?'3px solid #0f172a':'3px solid transparent',boxSizing:'border-box',transition:'transform .15s',transform:nc===c?'scale(1.15)':'scale(1)' }}/>)}</div></div>
          <button onClick={addSubject} style={{ ...btn(true), flexShrink:0, alignSelf:'flex-end' }}>Ajouter</button>
        </div>
        {data.subjects.length === 0
          ? <div style={{ color:'#94a3b8', fontSize:12, textAlign:'center', padding:16, border:'2px dashed '+BD, borderRadius:10 }}>Aucune matière</div>
          : data.subjects.map(s => (
            <div key={s.name} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6, padding:'8px 12px', background:s.color+'10', borderRadius:10, border:`1px solid ${s.color}30` }}>
              <span style={{ width:14,height:14,borderRadius:'50%',background:s.color,flexShrink:0 }}/>
              <span style={{ fontWeight:700,color:s.color,flex:1,fontSize:13 }}>{s.name}</span>
              <div style={{ display:'flex', gap:3 }}>{PAL.map(c=><div key={c} onClick={()=>upColor(s.name,c)} style={{ width:16,height:16,borderRadius:'50%',background:c,cursor:'pointer',border:s.color===c?'2px solid #0f172a':'2px solid transparent',boxSizing:'border-box' }}/>)}</div>
              <button onClick={()=>remSubject(s.name)} style={{ background:'none',border:'none',cursor:'pointer',color:'#cbd5e1',fontSize:14,marginLeft:4 }}>🗑</button>
            </div>
          ))
        }
      </div>
      <div style={crd({ background:PL })}>
        <div style={{ fontWeight:800, color:P, marginBottom:8, fontSize:13 }}>ℹ️ Infos</div>
        <div style={{ fontSize:12, color:'#475569', lineHeight:2 }}>
          <div>📅 Sem. A = paires | Sem. B = impaires</div>
          <div>💾 Données sauvegardées automatiquement</div>
          <div style={{ marginTop:6, padding:'8px 12px', background:P+'18', borderRadius:10, fontWeight:800, color:P }}>
            Semaine actuelle : n°{getISOWeek()} → Sem. {getWT()}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── APP ────────────────────────────────────────────────────────────────────────
export default function App() {
useEffect(() => {
  const loadData = async () => {

    const { data, error } = await supabase
      .from('homework')
      .select('*')

    console.log("📦 HOMEWORK DATA:", data)
    console.log("❌ ERROR:", error)

  }

  loadData()
}, [])
  const [data, setData]         = useState(null);
  const [session, setSession]   = useState(null);
  const [page, setPage]         = useState('dashboard');
  const [viewId, setViewId]     = useState(null);
  const [showPicker, setShowPicker] = useState(false);

  useEffect(function() {
    (async function() {
      try { const r = await window.storage.get('sdb_v7'); if (r?.value) { setData(JSON.parse(r.value)); return; } } catch(e) {}
      setData({ ...INIT });
    })();
  }, []);

  const save = useCallback(async function(nd) {
    setData(nd);
    try { await window.storage.set('sdb_v7', JSON.stringify(nd)); } catch(e) {}
  }, []);

  function login(acc) { setSession(acc); setViewId(acc.id); setPage(acc.role==='admin'?'dashboard':'timetable'); }
  function logout() { setSession(null); setViewId(null); setPage('dashboard'); }

  if (!data) {
    return (
      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:BG, color:P, fontFamily:'sans-serif', flexDirection:'column', gap:12 }}>
        <div style={{ fontSize:40 }}>📚</div>
        <div style={{ fontWeight:800, fontSize:16 }}>Chargement...</div>
      </div>
    );
  }
  if (!session) return <LoginScreen data={data} onLogin={login}/>;

  const accId = viewId || session.id;
  const d     = ensureAcc(data, accId);
  const sc    = (name) => { const s = d.subjects.find(s => s.name===name); return s ? s.color : '#3b82f6'; };
  const isAdmin      = session.role === 'admin';
  const viewingOther = isAdmin && viewId !== session.id;
  const viewedAcc    = data.accounts.find(a => a.id===accId);
  const hw           = d.homework[accId] || [];
  const urgentCount  = hw.filter(h => h.level==='Urgent'&&!h.done).length;
  const todayHwCount = hw.filter(h => !h.done&&h.date===todayISO).length;

  const ADMIN_NAV = [
    {id:'dashboard', icon:'🏠', label:'Accueil'},
    {id:'cahier',    icon:'📖', label:'Cahier',  dot:todayHwCount},
    {id:'timetable', icon:'📅', label:'EDT'},
    {id:'homework',  icon:'📝', label:'Devoirs', dot:urgentCount, dotColor:'#dc2626'},
    {id:'grades',    icon:'🎓', label:'Notes'},
    {id:'saisie',    icon:'✏️', label:'Saisie'},
    {id:'stats',     icon:'📊', label:'Stats'},
    {id:'settings',  icon:'⚙️', label:'Params'},
    {id:'accounts',  icon:'👥', label:'Comptes'},
  ];
  const USER_NAV = [{id:'timetable',icon:'📅',label:'Mon EDT'}];
  const NAV = isAdmin ? ADMIN_NAV : USER_NAV;

  function renderPage() {
    if (page==='dashboard') return <Dashboard  data={d} accId={accId} sc={sc} save={save}/>;
    if (page==='timetable') return <Timetable  data={d} accId={accId} sc={sc}/>;
    if (page==='homework')  return <Homework   data={d} accId={accId} sc={sc} save={save}/>;
    if (page==='grades')    return <Grades     data={d} accId={accId} sc={sc} save={save}/>;
    if (page==='cahier')    return <CahierDuJour data={d} accId={accId} sc={sc}/>;
    if (page==='saisie')    return <Saisie     data={d} accId={accId} sc={sc} save={save}/>;
    if (page==='stats')     return <Stats      data={d} accId={accId} sc={sc}/>;
    if (page==='settings')  return <Settings   data={d} save={save}/>;
    if (page==='accounts')  return <AccountsManager data={d} save={save}/>;
    return null;
  }

  return (
    <div style={{ fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif', background:BG, minHeight:'100vh', display:'flex', flexDirection:'column' }}
      onClick={() => setShowPicker(false)}>

      {/* Top bar */}
      <div style={{ background:'linear-gradient(135deg,#0f172a,#1e3a8a)', padding:'0 14px', height:54, display:'flex', alignItems:'center', gap:10, position:'sticky', top:0, zIndex:100, boxShadow:'0 2px 16px rgba(15,23,42,0.4)' }}>
        <div style={{ width:32,height:32,borderRadius:10,background:'linear-gradient(135deg,#2563eb,#60a5fa)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0 }}>📚</div>
        <span style={{ color:'white', fontWeight:800, fontSize:15, flex:1, letterSpacing:'-0.3px' }}>Suivi de cours</span>
        {isAdmin && (
          <div style={{ position:'relative' }} onClick={e => e.stopPropagation()}>
            <button onClick={() => setShowPicker(!showPicker)} style={{ background:viewingOther?'#fbbf24':'rgba(255,255,255,0.15)', border:'none', cursor:'pointer', color:viewingOther?'#78350f':'white', borderRadius:20, padding:'5px 12px', fontSize:11, fontWeight:700, display:'flex', alignItems:'center', gap:5 }}>
              {viewingOther?'👁️':'👤'} {viewedAcc?.username} <span style={{ opacity:0.6 }}>▾</span>
            </button>
            {showPicker && (
              <div style={{ position:'absolute', top:38, right:0, background:'white', borderRadius:14, boxShadow:'0 12px 40px rgba(0,0,0,0.2)', zIndex:200, overflow:'hidden', minWidth:200, border:'1px solid '+BD }}>
                <div style={{ padding:'8px 14px', fontSize:10, fontWeight:800, color:'#94a3b8', letterSpacing:1, borderBottom:'1px solid '+BD }}>VOIR EN TANT QUE</div>
                {data.accounts.map(function(acc) {
                  return (
                    <div key={acc.id} onClick={() => { setViewId(acc.id); setShowPicker(false); if(acc.role==='user')setPage('timetable'); }}
                      style={{ padding:'10px 14px', cursor:'pointer', color:P, fontWeight:acc.id===accId?800:400, background:acc.id===accId?PL:'white', fontSize:13, borderBottom:'1px solid '+BD, display:'flex', alignItems:'center', gap:10 }}>
                      <span style={{ fontSize:16 }}>{acc.role==='admin'?'🔑':'👤'}</span>
                      <div>
                        <div>{acc.username}</div>
                        <div style={{ fontSize:10, color:'#94a3b8' }}>{acc.role==='admin'?'Admin':'Utilisateur'}</div>
                      </div>
                      {acc.id===session.id && <span style={{ marginLeft:'auto', fontSize:10, background:PL, color:P, borderRadius:20, padding:'1px 7px', fontWeight:700 }}>Moi</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {!isAdmin && <div style={{ background:'rgba(255,255,255,0.15)', borderRadius:20, padding:'4px 12px', color:'white', fontSize:11, fontWeight:700 }}>👤 {session.username}</div>}
        <button onClick={logout} style={{ background:'rgba(255,255,255,0.1)', border:'1px solid rgba(255,255,255,0.2)', cursor:'pointer', color:'white', borderRadius:20, padding:'5px 10px', fontSize:11, fontWeight:700 }}>Déco.</button>
      </div>

      {viewingOther && (
        <div style={{ background:'linear-gradient(90deg,#fbbf24,#f59e0b)', color:'#78350f', padding:'7px 16px', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', gap:10, justifyContent:'center' }}>
          👁️ Consultation des données de <b>{viewedAcc?.username}</b>
          <button onClick={() => setViewId(session.id)} style={{ background:'#78350f', color:'white', border:'none', borderRadius:20, padding:'2px 10px', fontSize:11, cursor:'pointer', fontWeight:700 }}>← Mon compte</button>
        </div>
      )}

      {/* Nav */}
      <div style={{ background:'white', display:'flex', overflowX:'auto', borderBottom:'2px solid '+BD, position:'sticky', top:viewingOther?88:54, zIndex:99 }}>
        {NAV.map(function(n) {
          return (
            <button key={n.id} onClick={() => setPage(n.id)}
              style={{ padding:'8px 6px', border:'none', background:'none', cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', gap:2, position:'relative', color:page===n.id?P:'#64748b', borderBottom:page===n.id?`3px solid ${P}`:'3px solid transparent', fontWeight:800, whiteSpace:'nowrap', flex:1, minWidth:50, transition:'all .15s' }}>
              <span style={{ fontSize:16 }}>{n.icon}</span>
              <span style={{ fontSize:8, letterSpacing:'0.3px' }}>{n.label}</span>
              {n.dot > 0 && (
                <span style={{ position:'absolute', top:4, right:'50%', transform:'translate(180%,-20%)', background:n.dotColor||P, color:'white', borderRadius:20, padding:'0 4px', fontSize:8, fontWeight:800, minWidth:14, textAlign:'center', lineHeight:'14px' }}>
                  {n.dot > 9 ? '9+' : n.dot}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div style={{ flex:1, padding:14, maxWidth:880, margin:'0 auto', width:'100%', boxSizing:'border-box' }}>
        {renderPage()}
      </div>
    </div>
  );
}