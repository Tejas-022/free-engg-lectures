// Free Engg Lectures — page logic.
// Data: lectures.js (window.LECTURES). Settings: config.js (window.SITE_CONFIG).
(() => {
const CFG = window.SITE_CONFIG || {};
const L = window.LECTURES || [];
const C = window.COURSES || [];
const courseOf = id => C.find(c => c.id === id);
// Branch ids in COURSES and their display names, in the order they appear on the Videos page.
const BRANCHES = [['First year', 'First year'], ['Mechanical', 'Mechanical Engineering'], ['EEE', 'Electrical and Electronics Engineering']];
const inCourse = cid => L.filter(l => l.course === cid);
const isLecture = id => L.some(l => l.id === id);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d){ try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
const secs = l => { const [m, s] = l.duration.split(':').map(Number); return m*60 + s; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let watched = new Set(store.get('fel_watched', []));
// Only trust the cached profile while a Supabase session is stored; it's re-checked once the client loads.
const hasSession = () => { try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } };
let profile = hasSession() ? store.get('fel_profile', null) : null;
let course = (C[0] || {}).id, unit = 3, current = null;
// Videos and PDFs unlock once the visitor has signed up on this device (or signed in by email link).
const isIn = () => !!profile;

/* ---------- hero facts (real numbers only) ---------- */
const liveCount = L.filter(l => l.youtubeId).length;
const hours = L.reduce((s, l) => s + secs(l), 0) / 3600;
$('#facts').innerHTML = [[C.length, C.length === 1 ? 'course live' : 'courses live'], [L.length, 'lectures'], [hours.toFixed(1) + ' h', 'of teaching'], ['₹0', 'for every student']]
  .map(([v, k]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

const andList = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.slice(-1) : a.join('');
const liveGroups = [...new Set(C.map(c => c.branch + '|' + c.year))].map(g => {
  const [b, y] = g.split('|');
  return andList(C.filter(c => c.branch === b && c.year === +y).map(c => `<a href="${inCourse(c.id).length ? '#' + c.id : '#notes'}">${esc(c.name)}</a>`)) + ` for ${esc(b)}, Year ${y}`;
});
$('#livenow').innerHTML = 'Live now: ' + liveGroups.join('; ') + '. More subjects coming, in the order students vote for them.';

/* ---------- hero drawing: involute pinion + gear in mesh ---------- */
function gearPath(z, m){
  const a = 20 * Math.PI / 180, inv = t => Math.tan(t) - t;
  const rp = m*z/2, rb = rp*Math.cos(a), ra = rp + m, rf = rp - 1.25*m;
  const half = r => Math.PI/(2*z) + inv(a) - inv(Math.acos(Math.min(1, rb/r)));
  const P = (r, t) => `${(r*Math.cos(t)).toFixed(2)} ${(r*Math.sin(t)).toFixed(2)}`;
  const r0 = Math.max(rb, rf), N = 8; let d = '';
  for (let k = 0; k < z; k++){
    const c = 2*Math.PI*k/z, right = [], left = [];
    for (let i = 0; i <= N; i++){ const r = r0 + (ra - r0)*i/N; right.push(P(r, c - half(r))); left.unshift(P(r, c + half(r))); }
    const start = c - half(r0), end = c + half(r0), next = 2*Math.PI*(k+1)/z - half(r0);
    d += (k ? 'L' : 'M') + P(rf, start) + 'L' + right.join('L') + 'L' + left.join('L') + 'L' + P(rf, end);
    d += `A${rf.toFixed(2)} ${rf.toFixed(2)} 0 0 1 ${P(rf, next)}`;
  }
  return { d: d + 'Z', rp, rb, ra, rf };
}
(function drawMesh(){
  const svg = $('#mesh'); if (!svg) return;
  const m = 14, z1 = 13, z2 = 21;
  const g1 = gearPath(z1, m), g2 = gearPath(z2, m);
  const cy = 250, x1 = 170, x2 = x1 + g1.rp + g2.rp, px = x1 + g1.rp;
  const a = 20*Math.PI/180, L1 = 150, dx = Math.sin(a)*L1, dy = Math.cos(a)*L1; // line of action
  // pressure angle is measured between the common tangent (vertical through P) and the line of action.
  // Draw it above-left of P, where the line of action has cleared both gears' teeth.
  const ar = 110, arc = `M${px} ${cy-ar} A${ar} ${ar} 0 0 0 ${(px-Math.sin(a)*ar).toFixed(1)} ${(cy-Math.cos(a)*ar).toFixed(1)}`;
  const lab = (t, r) => [(px - Math.sin(t)*r).toFixed(1), (cy - Math.cos(t)*r).toFixed(1)];
  const [ax, ay] = lab(a/2, ar + 16);
  const hub = (r, hr) => `<circle r="${r}" fill="none" stroke="#7FF0D6" stroke-width="1.4"/><circle r="${hr}" fill="#0B2E2A" stroke="#7FF0D6" stroke-width="1.4"/><rect x="-3" y="${-hr-6}" width="6" height="7" fill="#7FF0D6"/>`;
  svg.innerHTML = `
  <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="6" stroke="#7FF0D6" stroke-opacity=".18" stroke-width="2"/></pattern></defs>
  <g stroke="#7FF0D6" stroke-opacity=".35" fill="none" stroke-width="1">
    <line x1="${x1-g1.ra-24}" y1="${cy}" x2="${x2+g2.ra+24}" y2="${cy}" stroke-dasharray="14 4 2 4"/>
    <line x1="${x1}" y1="${cy-g1.ra-24}" x2="${x1}" y2="${cy+g1.ra+24}" stroke-dasharray="14 4 2 4"/>
    <line x1="${x2}" y1="${cy-g2.ra-24}" x2="${x2}" y2="${cy+g2.ra+24}" stroke-dasharray="14 4 2 4"/>
  </g>
  <g transform="translate(${x1} ${cy})"><g id="gA"><path d="${g1.d}" fill="url(#hatch)" stroke="#7FF0D6" stroke-width="1.8" stroke-linejoin="round"/>${hub(g1.rf*.55, 16)}</g></g>
  <g transform="translate(${x2} ${cy})"><g id="gB"><path d="${g2.d}" fill="none" stroke="#7FF0D6" stroke-width="1.8" stroke-linejoin="round"/>${hub(g2.rf*.6, 22)}<circle r="${g2.rf*.82}" fill="none" stroke="#7FF0D6" stroke-opacity=".35" stroke-dasharray="3 5"/></g></g>
  <g fill="none" stroke-width="1.3">
    <circle cx="${x1}" cy="${cy}" r="${g1.rp}" stroke="#FFD447" stroke-dasharray="8 6"/>
    <circle cx="${x2}" cy="${cy}" r="${g2.rp}" stroke="#FFD447" stroke-dasharray="8 6"/>
    <circle cx="${x2}" cy="${cy}" r="${g2.ra}" stroke="#7FF0D6" stroke-opacity=".5" stroke-dasharray="2 4"/>
    <line x1="${px-dx}" y1="${cy-dy}" x2="${px+dx}" y2="${cy+dy}" stroke="#FFD447"/>
    <line x1="${px}" y1="${cy-140}" x2="${px}" y2="${cy+140}" stroke="#FFD447" stroke-opacity=".5"/>
    <path d="${arc}" stroke="#FFD447"/>
  </g>
  <circle cx="${px}" cy="${cy}" r="4.5" fill="#FFD447"/>
  <g stroke="#BFE3DA" stroke-width="1">
    <line x1="${(x1-g1.rp*.7).toFixed(1)}" y1="${(cy+g1.rp*.7).toFixed(1)}" x2="70" y2="370"/>
    <line x1="${(x2+g2.ra*.62).toFixed(1)}" y1="${(cy+g2.ra*.78).toFixed(1)}" x2="560" y2="412"/>
  </g>
  <g>
    <text x="${ax}" y="${ay}" class="hlt" text-anchor="middle">20°</text>
    <text x="${px}" y="${cy+162}" class="hlt" text-anchor="middle">Pitch point P</text>
    <text x="${(px-dx-8).toFixed(1)}" y="${(cy-dy-2).toFixed(1)}" text-anchor="end">Line of action</text>
    <text x="22" y="392">Pinion, 13 teeth</text>
    <text x="22" y="418" class="hlt" style="font-weight:550">Pitch circle</text>
    <text x="626" y="434" text-anchor="end">Addendum circle</text>
    <text x="${x2}" y="${cy-g2.ra-22}" text-anchor="middle">Gear, 21 teeth</text>
    <text x="320" y="${cy+g2.ra+66}" text-anchor="middle" class="minor">Module 14 (drawing units), pressure angle 20°, full-depth involute teeth</text>
  </g>`;
  const A = $('#gA'), B = $('#gB'), ratio = z1/z2, phaseB = 180 - 180/z2;
  const set = t => { A.setAttribute('transform', `rotate(${t})`); B.setAttribute('transform', `rotate(${phaseB - t*ratio})`); };
  set(0);
  // Runs only while visible and while the user allows motion; reacts if the OS setting changes mid-visit.
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let t = 0, last = 0, visible = true, raf = 0;
  const run = () => { if (!raf && visible && !mq.matches) { last = 0; raf = requestAnimationFrame(tick); } };
  function tick(now){
    raf = 0;
    if (!visible || mq.matches) return;
    if (last) t += (now - last) * 0.012;
    last = now; set(t); raf = requestAnimationFrame(tick);
  }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; run(); }).observe(svg);
  mq.addEventListener('change', run);
  run();
})();

/* ---------- syllabus map ---------- */
const YEARS = ['Year 1', 'Year 2', 'Year 3', 'Year 4'];
const ROWS = [
  { name: 'First year', sub: 'All branches', cells: [{ sems: 'Sem 1 and 2', live: [] }, null, null, null] },
  { name: 'Mechanical', sub: 'ME', cells: ['fy', { sems: 'Sem 3 and 4', live: [] }, { sems: 'Sem 5 and 6', live: [] }, { sems: 'Sem 7 and 8', live: [] }] },
  { name: 'EEE', sub: 'Electrical and electronics', cells: ['fy', { sems: 'Sem 3 and 4', live: [] }, { sems: 'Sem 5 and 6', live: [] }, { sems: 'Sem 7 and 8', live: [] }] }
];
// Fill each branch/year cell with its live subjects from COURSES.
ROWS.forEach(r => r.cells.forEach((c, ci) => {
  if (!c || c === 'fy') return;
  c.live = C.filter(k => k.branch === r.name && k.year === ci + 1).map(k => {
    const n = inCourse(k.id).length, us = k.units.map(u => u.u);
    return n ? { name: k.name, meta: `Units ${us.join(' and ')}, ${n} ${n === 1 ? 'lecture' : 'lectures'}`, href: '#' + k.id } : { name: k.name, meta: 'Notes for all units, lectures coming soon', href: '#notes' };
  });
}));
$('#map').innerHTML = '<div class="hd" role="columnheader">Branch</div>' + YEARS.map(y => `<div class="hd" role="columnheader">${y}</div>`).join('') +
  ROWS.map((r, ri) => {
    const lastRow = ri === ROWS.length - 1 ? ' last' : '';
    return `<div class="rh${lastRow}" role="rowheader"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></div>` + r.cells.map((c, ci) => {
      if (c === null) return `<div class="na${lastRow}" role="cell"></div>`;
      if (c === 'fy') return `<div class="na${lastRow}" role="cell"><span>Common first year</span></div>`;
      const inner = c.live.length
        ? c.live.map(x => `<a class="live" href="${x.href}"><i>Live now</i><b>${esc(x.name)}</b><small>${esc(x.meta)}</small></a>`).join('') + `<p style="margin:10px 0 0"><a class="vote" href="#join">Vote for the next ${esc(r.name)} subject</a></p>`
        : `<span class="muted" style="font-size:14px;display:block;margin-bottom:8px">${esc(c.sems)}: coming soon</span><a class="vote" href="#join">Vote for this year</a>`;
      return `<div class="cell${lastRow}" role="cell" data-year="${YEARS[ci]}">${inner}</div>`;
    }).join('');
  }).join('');

/* ---------- course player ---------- */
const thumb = l => `thumbs/${l.id}.jpg`;
const inUnit = () => L.filter(l => l.course === course && l.unit === unit);
function playlist(){
  $('#playlist').innerHTML = inUnit().map(l => {
    const st = watched.has(l.id) ? '<span class="tag ok">Watched</span>' : l.youtubeId ? '' : '<span class="tag up">Uploading</span>';
    return `<li><button class="pl" data-id="${l.id}" ${current && current.id === l.id ? 'aria-current="true"' : ''}>
      <span class="n">${l.part}</span><img src="${thumb(l)}" alt="" loading="lazy" width="112" height="63">
      <span><b>${esc(l.short)}</b><small>${esc(l.duration)} ${st}</small></span></button></li>`;
  }).join('');
}
function show(id, play){
  const l = L.find(x => x.id === id); if (!l) return;
  if (l.course !== course) { course = l.course; unit = l.unit; renderCourse(); }
  else if (l.unit !== unit) { unit = l.unit; tabs(); }
  current = l;
  const vid = $('#vid');
  if (l.youtubeId && !isIn()) {
    vid.innerHTML = `<div class="soon"><img src="${thumb(l)}" alt=""><div><b>Free with sign-up</b><p>Make a free account to watch every lecture and open every PDF. It takes a minute.</p><a class="btn btn-hl" href="#join">Sign up to watch</a></div></div>`;
  } else if (l.youtubeId && play) {
    vid.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(l.youtubeId)}?rel=0&autoplay=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(l.title)}"></iframe>`;
  } else if (l.youtubeId) {
    vid.innerHTML = `<button class="poster" id="poster" aria-label="Play ${esc(l.title)}"><img src="${thumb(l)}" alt=""><span class="play"><svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z" fill="#0E2622"/></svg></span></button>`;
    $('#poster').onclick = () => show(l.id, true);
  } else {
    vid.innerHTML = `<div class="soon"><img src="${thumb(l)}" alt=""><div><b>Uploading this week</b><p>This lecture is recorded and waiting for YouTube. <a href="#join">Make an account</a> and we'll email you when it goes live.</p></div></div>`;
  }
  $('#partno').textContent = `${courseOf(l.course).short}, Unit ${l.unit}, ${l.label || 'Part ' + l.part}. ${l.duration} min`;
  $('#nowtitle').textContent = l.title;
  $('#topics').innerHTML = l.topics.map(t => `<li>${esc(t)}</li>`).join('');
  const w = watched.has(l.id);
  $('#mark').textContent = w ? 'Watched' : 'Mark as watched';
  $('#mark').setAttribute('aria-pressed', w);
  const nx = nextOf(l);
  $('#nextbtn').hidden = !nx;
  const yt = $('#ytlink');
  yt.hidden = !l.youtubeId || !isIn();
  if (l.youtubeId) { yt.href = `https://www.youtube.com/watch?v=${encodeURIComponent(l.youtubeId)}`; yt.setAttribute('aria-label', `Watch ${l.title} on YouTube (opens in a new tab)`); }
  $('#copied').textContent = '';
  playlist();
}
const nextOf = l => { const list = inCourse(l.course); return list[list.indexOf(l) + 1]; };
// Arrow keys move between tabs (WAI-ARIA tabs pattern).
function tabKeys(sel){
  const list = [...document.querySelectorAll(sel)];
  list.forEach((b, i) => { b.onkeydown = e => {
    const k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: list.length - 1 - i }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    const t = list[(i + k + list.length) % list.length];
    t.focus(); t.click();
  }; });
}
function tabs(){
  document.querySelectorAll('.unit').forEach(b => {
    const on = +b.dataset.u === unit;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
  });
}
// Subject tabs for the section (branch + year) the current subject belongs to, then its header and unit tabs.
function renderCourse(){
  const k = courseOf(course); if (!k) return;
  const sib = C.filter(c => c.branch === k.branch && c.year === k.year && inCourse(c.id).length);
  const bname = (BRANCHES.find(b => b[0] === k.branch) || [, k.branch])[1];
  $('#secname').innerHTML = `${esc(bname)} <span aria-hidden="true">/</span> Year ${k.year}`;
  $('#subjects').innerHTML = sib.map(c => `<button role="tab" class="subject" data-c="${c.id}" aria-selected="${c.id === course}" tabindex="${c.id === course ? 0 : -1}"><b>${esc(c.short)}</b><span>${esc(c.name)}</span></button>`).join('')
    + `<a class="subject more" href="#join"><b>More soon</b><span>Vote for the next Year ${k.year} subject</span></a>`;
  document.querySelectorAll('.subject[data-c]').forEach(b => { b.onclick = () => { if (b.dataset.c !== course) { location.hash = '#' + b.dataset.c; } }; });
  tabKeys('.subject[data-c]');
  $('#coursecrumb').innerHTML = `Semester ${k.sem}` + (k.code ? ` <span aria-hidden="true">/</span> ${esc(k.code)}` : '');
  $('#coursename').textContent = k.name;
  $('#coursecode').textContent = k.blurb;
  if (!k.units.some(u => u.u === unit)) unit = k.units[0].u;
  $('#units').innerHTML = k.units.map(u => `<button role="tab" class="unit" data-u="${u.u}" aria-selected="${u.u === unit}" aria-controls="playlist" tabindex="${u.u === unit ? 0 : -1}">Unit ${u.u}<span>${esc(u.name)}</span></button>`).join('');
  document.querySelectorAll('.unit').forEach(b => { b.onclick = () => { unit = +b.dataset.u; tabs(); const f = inUnit()[0]; if (f) show(f.id); }; });
  tabKeys('.unit');
}
function openCourse(cid){
  if (!courseOf(cid)) return;
  if (!inCourse(cid).length) { location.hash = '#notes'; return; }
  course = cid; const k = courseOf(cid); unit = k.units[0].u;
  renderCourse();
  const f = inCourse(cid)[0]; if (f) show(f.id);
}
$('#share').onclick = async () => {
  if (!current) return;
  const url = location.origin + location.pathname + '#' + current.id;
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) {}
    ta.remove();
  }
  $('#copied').textContent = ok ? 'Link copied' : url;
};
$('#playlist').addEventListener('click', e => {
  const b = e.target.closest('.pl'); if (!b) return;
  show(b.dataset.id, true);
  if (innerWidth < 1000) $('#vid').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
});
$('#mark').onclick = () => {
  if (!current) return;
  watched.has(current.id) ? watched.delete(current.id) : watched.add(current.id);
  store.set('fel_watched', [...watched]);
  const w = watched.has(current.id);
  $('#mark').textContent = w ? 'Watched' : 'Mark as watched';
  $('#mark').setAttribute('aria-pressed', w);
  playlist(); dash(); lib();
};
$('#nextbtn').onclick = () => { const nx = current && nextOf(current); if (nx) show(nx.id, true); };

/* ---------- video library: branch sections, one folder per subject ---------- */
const openLib = new Set();
function lib(){
  document.querySelectorAll('#vlib details[open]').forEach(d => openLib.add(d.dataset.k));
  document.querySelectorAll('#vlib details:not([open])').forEach(d => openLib.delete(d.dataset.k));
  $('#vlib').innerHTML = BRANCHES.filter(([b]) => C.some(k => k.branch === b && inCourse(k.id).length)).map(([b, title]) => {
    const subs = C.filter(k => k.branch === b && inCourse(k.id).length).sort((x, y) => x.year - y.year || x.sem - y.sem);
    return `<section class="vbranch" aria-label="${esc(title)}"><h3 class="vbhead">${esc(title)} <small>${subs.length} ${subs.length === 1 ? 'subject' : 'subjects'}</small></h3>` +
      subs.map(k => {
        const all = inCourse(k.id), live = all.filter(l => l.youtubeId).length;
        const meta = [k.code, `Year ${k.year}, Semester ${k.sem}`].filter(Boolean).join(', ');
        return `<details class="nfolder" data-k="${k.id}"${openLib.has(k.id) ? ' open' : ''}>
      <summary><span class="nchev" aria-hidden="true"></span><span class="nfold" aria-hidden="true"></span>
        <span class="nfname"><b>${esc(k.name)}</b><small>${esc(meta)}</small></span>
        <span class="ncount">${all.length} ${all.length === 1 ? 'lecture' : 'lectures'}${live < all.length ? `, ${all.length - live} uploading` : ''}</span></summary>
      <div class="nfbody">` + k.units.map(u => {
          const ls = all.filter(l => l.unit === u.u); if (!ls.length) return '';
          return `<h4 class="ngroup">Unit ${u.u}: ${esc(u.name)}</h4><ul class="nlist">` + ls.map(l => {
            const st = watched.has(l.id) ? '<span class="tag ok">Watched</span>' : l.youtubeId ? '' : '<span class="tag up">Uploading</span>';
            return `<li><a class="vrow" href="#${l.id}">
          <img src="${thumb(l)}" alt="" loading="lazy" width="128" height="72">
          <span class="ntext"><b>${esc(l.short)}</b><small>${esc(l.label || 'Part ' + l.part)}. ${esc(l.duration)} min ${st}</small></span>
          <span class="btn btn-teal nbtn" aria-hidden="true">${l.youtubeId ? 'Watch' : 'Details'}</span></a></li>`;
          }).join('') + '</ul>';
        }).join('') + '</div></details>';
      }).join('') + '</section>';
  }).join('');
}
lib();

/* ---------- notes ---------- */
// Notes live on each subject in COURSES: [file, title, description, pages, group]
// Each subject is a folder: closed by default, click to show all its notes. Open folders stay open across re-renders (log in / log out).
const openShelf = new Set();
function shelf(){
  const open = isIn();
  document.querySelectorAll('#shelf details[open]').forEach(d => openShelf.add(d.dataset.k));
  document.querySelectorAll('#shelf details:not([open])').forEach(d => openShelf.delete(d.dataset.k));
  $('#shelf').innerHTML = (open ? '' : '<p class="nlock">Make a free account to open the PDFs. <a href="#join">Sign up or log in</a></p>') +
    C.filter(k => (k.notes || []).length).map(k => {
      const groups = [...new Set(k.notes.map(n => n[4]))];
      const n = k.notes.length;
      return `<details class="nfolder" id="notes-${k.id}" data-k="${k.id}"${openShelf.has(k.id) ? ' open' : ''}>
      <summary><span class="nchev" aria-hidden="true"></span><span class="nfold" aria-hidden="true"></span>
        <span class="nfname"><b>${esc(k.name)}</b><small>${esc(k.code)}, ${esc(k.branch)} Year ${k.year}</small></span>
        <span class="ncount">${n} ${n === 1 ? 'PDF' : 'PDFs'}</span></summary>
      <div class="nfbody">` +
        groups.map(g => `<h3 class="ngroup">${esc(g)}</h3><ul class="nlist">` + k.notes.filter(x => x[4] === g).map(([f, t, s, p]) => `<li class="nrow">
      <span class="nicon" aria-hidden="true">PDF</span>
      <span class="ntext"><b>${esc(t)}</b><small>${esc(s)}</small></span>
      <span class="npg">${p} ${p === 1 ? 'page' : 'pages'}</span>
      ${open ? `<a class="btn btn-teal nbtn" href="materials/${f}" target="_blank" rel="noopener" aria-label="Open ${esc(t)} (PDF, opens in a new tab)">Open PDF</a>`
             : `<a class="btn btn-line nbtn" href="#join">Sign up to open</a>`}
    </li>`).join('') + '</ul>').join('') + '</div></details>';
    }).join('');
}
shelf();

/* ---------- interests ---------- */
const INTERESTS = ['First-year subjects', 'Mechanical subjects', 'EEE subjects', 'DME', 'Heat Transfer', 'GATE ME', 'GATE CS / DA', 'Core placements', 'Software placements', 'Internships', 'Robotics', 'CAD / CAE', 'Higher studies', 'Notes and PYQs'];
$('#chips').innerHTML = INTERESTS.map(i => `<button type="button" class="chip" aria-pressed="false">${esc(i)}</button>`).join('');
$('#chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); });

/* ---------- where the visitor came from (?src= on launch-kit links) ---------- */
(() => {
  const SRC = { poster: 'Poster / QR code', wa: 'WhatsApp group', ig: 'Instagram', yt: 'YouTube', friend: 'Friend' };
  let s = null; try { s = new URLSearchParams(location.search).get('src'); } catch (e) {}
  if (SRC[s]) store.set('fel_src', SRC[s]);
  const v = store.get('fel_src', null);
  if (v && !$('#hd').value) $('#hd').value = v;
})();

/* ---------- dashboard ---------- */
function dash(){
  const p = profile;
  $('#profile').innerHTML = p
    ? `<div class="av">${esc((p.name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase())}</div><h3>${esc(p.name)}</h3><p>${esc(p.email)}</p>
       <div class="kv"><div><span>Mobile</span>${esc(p.phone || 'Not set')}</div><div><span>College</span>${esc(p.college || 'Not set')}</div><div><span>Branch</span>${esc(p.branch || 'Not set')}</div><div><span>Semester</span>${esc(p.semester || 'Not set')}</div></div>
       <div class="chips">${(p.interests || []).map(i => `<span class="chip on">${esc(i)}</span>`).join('')}</div>
       <button class="btn btn-line" type="button" data-logout style="margin-top:18px">Log out</button>`
    : `<div class="av">?</div><h3>Guest learner</h3><p>Make a free account to unlock every lecture and PDF. Your progress is saved in this browser.</p><a class="btn btn-teal" href="#join">Make a free account</a>`;
  const done = L.filter(l => watched.has(l.id)), hrs = done.reduce((s, l) => s + secs(l), 0) / 3600;
  $('#kpis').innerHTML = [[`${done.length}/${L.length}`, 'lectures watched'], [hrs.toFixed(1) + ' h', 'learning time'], [Math.round(done.length / (L.length || 1) * 100) + '%', 'of all lectures']]
    .map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join('');
  $('#progress').innerHTML = C.filter(k => inCourse(k.id).length).map(k => `<div class="card"><h3>${esc(k.name)}</h3>` + k.units.map(u => {
    const all = L.filter(l => l.course === k.id && l.unit === u.u), d = all.filter(l => watched.has(l.id)).length;
    return `<div class="prog"><div class="lb"><span>Unit ${u.u}: ${esc(u.name)}</span><span>${d} of ${all.length}</span></div><div class="track"><i style="width:${all.length ? d / all.length * 100 : 0}%"></i></div></div>`;
  }).join('') + '</div>').join('');
  const next = L.filter(l => !watched.has(l.id)).slice(0, 3);
  $('#nextup').innerHTML = next.length
    ? next.map(l => `<button class="nx" data-id="${l.id}"><img src="${thumb(l)}" alt=""><span><b>${esc(l.short)}</b><br><small>${esc(courseOf(l.course).short)}, Unit ${l.unit}. ${esc(l.duration)}</small></span></button>`).join('')
    : '<p class="muted">You have watched every lecture so far. Vote for the next subject in your account.</p>';
}
$('#nextup').addEventListener('click', e => { const c = e.target.closest('.nx'); if (c) { location.hash = '#' + c.dataset.id; } });

/* ---------- routing ---------- */
// Sections: home (landing, courses, sign-up), videos (#learn or a lecture id), notes, profile (#dashboard).
function viewFor(h){
  if (h === '#dashboard' || h === '#profile') return 'profile';
  if (h === '#learn' || h === '#videos' || isLecture(h.slice(1)) || courseOf(h.slice(1))) return 'videos';
  if (h === '#notes') return 'notes';
  return 'home';
}
function route(){
  const h = location.hash, v = viewFor(h);
  document.querySelectorAll('.view').forEach(el => { el.hidden = el.dataset.view !== v; });
  const navKey = v === 'home' && h === '#courses' ? 'courses' : v;
  document.querySelectorAll('[data-nav]').forEach(a => {
    const on = a.dataset.nav === navKey;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('#mnav').classList.remove('show'); $('#menu').setAttribute('aria-expanded', 'false');
  if (v === 'profile') dash();
  if (v === 'videos') { const pick = isLecture(h.slice(1)) || !!courseOf(h.slice(1)); $('#library').hidden = pick; $('#learn').hidden = !pick; }
  if (isLecture(h.slice(1))) show(h.slice(1));
  else if (courseOf(h.slice(1))) openCourse(h.slice(1));
  if (v !== 'home' || !h || h === '#top') { scrollTo(0, 0); return; }
  const el = document.getElementById(h.slice(1)); if (el) el.scrollIntoView();
}
addEventListener('hashchange', route);
$('#menu').onclick = () => { const o = $('#mnav').classList.toggle('show'); $('#menu').setAttribute('aria-expanded', o); };

/* ---------- accounts (Supabase: email + password) ---------- */
const say = (id, t, ok) => { const m = $(id); m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); };
const msg = (t, ok) => say('#msg', t, ok);
const validEmail = s => /^\S+@\S+\.\S+$/.test(s);
// Indian mobile number as 10 digits: accepts "+91 98450 12345", "098450...", "9845012345".
const normPhone = s => { let d = String(s || '').replace(/\D/g, ''); if (d.length === 12 && d.startsWith('91')) d = d.slice(2); if (d.length === 11 && d.startsWith('0')) d = d.slice(1); return d; };
const validPhone = d => /^[6-9]\d{9}$/.test(d);
const here = () => location.origin + location.pathname;
// Read before the Supabase client strips the tokens from the URL.
const recovering = /type=recovery/.test(location.hash);
let sb = null;
async function client(){
  if (!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY)) return null;
  if (!sb) { const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm'); sb = mod.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); }
  return sb;
}
const form = () => ({
  name: $('#nm').value.trim(), email: $('#em').value.trim().toLowerCase(), phone: normPhone($('#ph').value), college: $('#cl').value.trim(),
  branch: $('#br').value, semester: $('#sm').value, heard_from: $('#hd').value, next_subject: $('#nx').value.trim(),
  interests: [...document.querySelectorAll('#chips .chip[aria-pressed=true]')].map(c => c.textContent), consent: $('#ok').checked
});
// Which account form shows: 'signup', 'login' or 'setpw' (new password after a reset link).
function mode(m){
  ['signup', 'login', 'setpw'].forEach(x => { $('#' + x).hidden = x !== m; });
  $('.authtabs').hidden = m === 'setpw';
  document.querySelectorAll('.atab').forEach(b => b.setAttribute('aria-selected', b.dataset.mode === m));
}
document.querySelectorAll('.atab').forEach(b => { b.onclick = () => mode(b.dataset.mode); });
// Signed in: the join section becomes a welcome card, and the header button goes to My learning.
function joinView(){
  const p = profile;
  $('#joinout').hidden = !!p; $('#welcome').hidden = !p;
  const first = p ? (p.name || '').trim().split(/\s+/)[0] || 'there' : '';
  const nj = $('.navjoin'); nj.textContent = p ? `Hi, ${first}` : 'Join free'; nj.href = p ? '#dashboard' : '#join';
  document.querySelectorAll('.joinlink').forEach(a => { a.hidden = !!p; });
  if (!p) return;
  $('#whello').textContent = `Welcome, ${first}`;
  const nx = L.find(l => l.youtubeId && !watched.has(l.id)), go = $('#wgo');
  if (nx) { go.textContent = watched.size ? `Continue: ${courseOf(nx.course).short} Unit ${nx.unit}` : 'Start watching'; go.href = '#' + nx.id; }
  else { go.textContent = 'Start watching'; go.href = '#learn'; }
}
// Signed in: unlock videos and PDFs and show the welcome card. jump: scroll to it.
function unlock(p, jump){
  profile = p; store.set('fel_profile', p);
  shelf(); lib(); dash(); joinView();
  if (current) show(current.id);
  if (jump) setTimeout(() => $('#join').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }), 50);
}
function lock(){
  profile = null; try { localStorage.removeItem('fel_profile'); } catch (e) {}
  shelf(); lib(); dash(); joinView(); mode('signup');
  if (current) show(current.id);
}
// The student's row in `students`, created from the sign-up details if it doesn't exist yet.
async function loadProfile(c, u){
  const { data: me } = await c.from('students').select('*').eq('email', u.email).maybeSingle();
  if (me) { if (!me.user_id) await c.from('students').update({ user_id: u.id }).eq('email', u.email); return me; }
  const meta = u.user_metadata || {};
  const row = Object.assign({ name: meta.full_name || meta.name || u.email.split('@')[0], interests: [], consent: true }, store.get('fel_pending', null) || {}, { email: u.email, user_id: u.id });
  await c.from('students').upsert(row, { onConflict: 'email' });
  return row;
}
// Disable the submit button while a request runs, so a double tap doesn't send twice.
async function busy(e, fn){
  const b = e.submitter || e.target.querySelector('[type=submit]'); if (b) b.disabled = true;
  try { await fn(); } catch (err) { console.error(err); } finally { if (b) b.disabled = false; }
}
$('#gbtn').onclick = async () => {
  const c = await client();
  if (!c) { msg('Sign-up is unavailable for a moment. Try again in a few minutes.', false); return; }
  if (!$('#ok').checked) { msg('Tick the box to let us save your details, then continue.', false); return; }
  store.set('fel_pending', form());
  await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here() } });
};
$('#signup').addEventListener('submit', e => { e.preventDefault(); busy(e, async () => {
  const d = form(), pw = $('#pw').value;
  if (!d.name || !validEmail(d.email)) return msg('Enter your name and a valid email address.', false);
  if (!validPhone(d.phone)) return msg('Enter a valid 10-digit mobile number.', false);
  if (pw.length < 8) return msg('Choose a password of at least 8 characters.', false);
  if (!d.consent) return msg('Tick the box to let us save your details, then sign up.', false);
  const c = await client();
  if (!c) return msg('Sign-up is unavailable for a moment, so nothing was saved. Try again in a few minutes.', false);
  const { data: taken, error: tErr } = await c.rpc('phone_taken', { p_phone: d.phone, p_email: d.email });
  if (tErr) return msg('Sign-up is unavailable for a moment, so nothing was saved. Try again in a few minutes.', false);
  if (taken) return msg('This mobile number is already registered. Log in instead, or use a different number.', false);
  const { data, error } = await c.auth.signUp({ email: d.email, password: pw, options: { data: { full_name: d.name }, emailRedirectTo: here() } });
  const exists = (error && /registered|exists/i.test(error.message)) || (data && data.user && data.user.identities && data.user.identities.length === 0);
  if (exists) {
    mode('login'); $('#lem').value = d.email; $('#lpw').focus();
    return say('#lmsg', 'This email already has an account. Log in, or tap "Forgot password?" if you never set one.', false);
  }
  if (error) return msg(/password/i.test(error.message) ? error.message : 'Your account could not be created. Check your connection and try again.', false);
  if (data.session) {
    const row = Object.assign({}, d, { user_id: data.user.id });
    await c.from('students').upsert(row, { onConflict: 'email' });
    $('#pw').value = '';
    unlock(row, true);
  } else { // the project asks people to confirm their email first
    store.set('fel_pending', d);
    await c.from('students').insert(d);
    msg(`Almost done. Open the link we emailed to ${d.email} to finish signing up.`, true);
  }
}); });
$('#login').addEventListener('submit', e => { e.preventDefault(); busy(e, async () => {
  const id = $('#lem').value.trim().toLowerCase(), pw = $('#lpw').value;
  const byPhone = !id.includes('@'), ph = normPhone(id);
  if (!pw || (byPhone ? !validPhone(ph) : !validEmail(id))) return say('#lmsg', 'Enter your email or 10-digit mobile number, and your password.', false);
  const c = await client();
  if (!c) return say('#lmsg', 'Log-in is unavailable for a moment. Try again in a few minutes.', false);
  let em = id;
  if (byPhone) { // the database returns the account's email only if the password matches
    const { data: found, error: pErr } = await c.rpc('email_for_phone_login', { p_phone: ph, p_password: pw });
    if (pErr) return say('#lmsg', /too_many/.test(pErr.message) ? 'Too many wrong tries. Wait 15 minutes, or log in with your email.' : 'Log-in is unavailable for a moment. Try again in a few minutes.', false);
    if (!found) return say('#lmsg', 'Wrong mobile number or password.', false);
    em = found;
  }
  const { data, error } = await c.auth.signInWithPassword({ email: em, password: pw });
  if (error) return say('#lmsg', /confirm/i.test(error.message) ? 'Confirm your email first: open the link we sent you.' : byPhone ? 'Wrong mobile number or password.' : 'Wrong email or password.', false);
  $('#lpw').value = ''; say('#lmsg', '', true);
  unlock(await loadProfile(c, data.user), true);
}); });
$('#forgot').onclick = async () => {
  const em = $('#lem').value.trim().toLowerCase();
  if (!validEmail(em)) { say('#lmsg', 'Type your email (not your mobile number) above, then tap "Forgot password?". The reset link is sent by email.', false); $('#lem').focus(); return; }
  const c = await client(); if (!c) return;
  const { error } = await c.auth.resetPasswordForEmail(em, { redirectTo: here() });
  if (error) console.warn('reset email:', error.status, error.message);
  const tooSoon = error && (error.status === 429 || /seconds|security purposes|rate limit/i.test(error.message));
  say('#lmsg', !error ? `If ${em} has an account, a reset link is on its way. Check spam too.`
    : tooSoon ? 'A reset link was sent to this email a moment ago. Check your inbox and spam, or try again in a minute.'
    : 'The reset email could not be sent right now. Try again in a few minutes.', !error || tooSoon);
};
$('#setpw').addEventListener('submit', e => { e.preventDefault(); busy(e, async () => {
  const pw = $('#npw').value;
  if (pw.length < 8) return say('#smsg', 'Use at least 8 characters.', false);
  const c = await client();
  const { data, error } = await c.auth.updateUser({ password: pw });
  if (error) return say('#smsg', 'The password could not be saved. Open the reset link from your email again.', false);
  $('#npw').value = '';
  unlock(await loadProfile(c, data.user), true);
}); });
async function logout(){ const c = await client(); if (c) await c.auth.signOut(); lock(); }
$('#logout').onclick = logout;
$('#profile').addEventListener('click', e => { if (e.target.closest('[data-logout]')) logout(); });
joinView();
(async () => { // restore the session on page load (also after a confirmation, reset or Google link)
  const c = await client(); if (!c) return;
  const { data } = await c.auth.getSession(); const u = data && data.session && data.session.user;
  if (!u) { if (profile) lock(); return; }
  unlock(await loadProfile(c, u), false);
  store.set('fel_pending', null);
  if (recovering) { $('#joinout').hidden = false; $('#welcome').hidden = true; mode('setpw'); $('#join').scrollIntoView(); $('#npw').focus(); }
})();

/* ---------- unsubscribe link from emails (#unsubscribe=email:token) ---------- */
(async () => {
  const m = location.hash.match(/^#unsubscribe=([^:]+):([0-9a-f]{64})$/); if (!m) return;
  const email = decodeURIComponent(m[1]), token = m[2];
  const bar = document.createElement('div'); bar.className = 'unsubbar'; bar.setAttribute('role', 'status');
  bar.textContent = 'Unsubscribing…'; document.body.prepend(bar);
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  let ok = false;
  try { const c = await client(); if (c) { const { data } = await c.rpc('unsubscribe', { p_email: email, p_token: token }); ok = data === true; } } catch (e) {}
  bar.textContent = ok ? `Done. ${email} won't get new-lecture emails any more.` : 'This unsubscribe link didn\'t work. Reply to any of our emails with "stop" and we\'ll remove you.';
})();

renderCourse(); show(inCourse(course)[0].id); route();
})();
