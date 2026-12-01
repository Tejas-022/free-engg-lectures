// Emails every signed-up student when new lectures go live, and keeps the welcome email up to date.
// Runs in GitHub Actions (.github/workflows/announce.yml) whenever lectures.js changes on main.
// Sending happens inside Supabase (public.announce → Brevo), so the only secret here is SUPABASE_SERVICE_ROLE_KEY.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import vm from 'node:vm';

const SITE = 'https://tejas-022.github.io/free-engg-lectures/';
const FEEDBACK = 'https://tally.so/r/OQ7bVA';
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const URL_ = (readFileSync('config.js', 'utf8').match(/SUPABASE_URL:\s*"([^"]+)"/) || [])[1];
const IDS = (process.env.IDS || '').split(',').map(s => s.trim()).filter(Boolean);
const TEST_TO = (process.env.TEST_TO || '').trim();
const BEFORE = (process.env.BEFORE || '').trim();

const load = src => { const window = {}; vm.runInNewContext(src, { window }); return { C: window.COURSES || [], L: window.LECTURES || [] }; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const now = load(readFileSync('lectures.js', 'utf8'));
let before = { C: [], L: [] };
try {
  const ref = BEFORE && !/^0+$/.test(BEFORE) ? BEFORE : 'HEAD~1';
  before = load(execSync(`git show ${ref}:lectures.js`, { encoding: 'utf8' }));
} catch (e) { console.log('No previous lectures.js to compare with.'); }

// New = live on YouTube now, and either new or not yet live in the previous version.
const wasLive = new Set(before.L.filter(l => l.youtubeId).map(l => l.id));
const fresh = IDS.length
  ? now.L.filter(l => IDS.includes(l.id) && l.youtubeId)
  : now.L.filter(l => l.youtubeId && !wasLive.has(l.id));

const course = id => now.C.find(c => c.id === id) || { id, name: id, code: '' };
const shell = (inner) => `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#0E2622;line-height:1.55;font-size:15px">
<div style="background:#0B2E2A;color:#7FF0D6;padding:16px 22px;border-radius:12px 12px 0 0;font-weight:bold;font-size:17px">Free Engg Lectures</div>
<div style="border:1px solid #CBD7D3;border-top:0;border-radius:0 0 12px 12px;padding:22px">${inner}
<p style="margin:22px 0 0">Found a mistake, or want a subject next? <a href="${FEEDBACK}" style="color:#0C7563">Tell us in 1 minute</a>.</p>
<p style="margin:18px 0 0">Free Engg Lectures<br><span style="color:#4F6661">Free for every student, always.</span></p></div>
<p style="font-size:12px;color:#4F6661;text-align:center;margin:14px 0">You get this because you signed up at Free Engg Lectures. <a href="{{unsub}}" style="color:#4F6661">Unsubscribe</a></p></div>`;
const btn = (href, text) => `<a href="${href}" style="display:inline-block;background:#FFD447;color:#0E2622;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:999px;margin:4px 8px 4px 0">${esc(text)}</a>`;

async function rpc(path, body, extra = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...extra },
    body: JSON.stringify(body)
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${path}: ${r.status} ${t}`);
  return t;
}

// Welcome email: everything live right now.
function welcome() {
  const list = now.C.map(c => {
    const n = now.L.filter(l => l.course === c.id && l.youtubeId).length;
    return `<li style="margin:6px 0"><b>${esc(c.name)}</b> (${esc(c.code)}): ${n} ${n === 1 ? 'lecture' : 'lectures'}, units ${c.units.map(u => u.u).join(' and ')}${(c.notes || []).length ? ', plus notes' : ''}</li>`;
  }).join('');
  return {
    subject: 'Welcome to Free Engg Lectures',
    html: shell(`<p style="margin:0 0 12px">Hi {{name}},</p>
<p>Your free account is ready. Every lecture and PDF is unlocked. Here's what's live:</p><ul style="padding-left:20px">${list}</ul>
<p>We'll email you whenever new lectures go up.</p>
<p>${btn(SITE, 'Start watching')}</p>`)
  };
}

function announcement() {
  const byCourse = [...new Set(fresh.map(l => l.course))];
  const names = byCourse.map(id => course(id).name);
  const subject = `New on Free Engg Lectures: ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.slice(-1) : names[0]}`;
  const blocks = byCourse.map(id => {
    const c = course(id), ls = fresh.filter(l => l.course === id);
    return `<h3 style="margin:18px 0 6px;font-size:16px">${esc(c.name)} <span style="color:#4F6661;font-weight:normal">(${esc(c.code)})</span></h3>
<ul style="padding-left:20px;margin:0">${ls.map(l => `<li style="margin:5px 0"><a href="${SITE}#${encodeURIComponent(l.id)}" style="color:#0C7563">Unit ${l.unit}${l.label ? '' : ', Part ' + l.part}: ${esc(l.title)}</a> (${esc(l.duration)})</li>`).join('')}</ul>
<p style="margin:10px 0 0">${btn(SITE + '#' + c.id, 'Watch ' + c.short)}</p>`;
  }).join('');
  return { subject, html: shell(`<p style="margin:0 0 12px">Hi {{name}},</p><p>New lectures are live on Free Engg Lectures, free as always.</p>${blocks}`) };
}

(async () => {
  if (!KEY || !URL_) { console.log('SUPABASE_SERVICE_ROLE_KEY secret not set yet, so no emails were sent. See EMAILS.md.'); return; }
  const w = welcome();
  await rpc('mail_templates?on_conflict=key', { key: 'welcome', subject: w.subject, html: w.html, updated_at: new Date().toISOString() }, { Prefer: 'resolution=merge-duplicates' });
  console.log('Welcome email updated.');
  if (!fresh.length) { console.log('No new lectures in this change, so no announcement was sent.'); return; }
  const a = announcement();
  console.log(`Announcing ${fresh.length} lecture(s): ${fresh.map(l => l.id).join(', ')}`);
  const sent = await rpc('rpc/announce', { p_subject: a.subject, p_html: a.html, p_test_to: TEST_TO || null });
  console.log(TEST_TO ? `Test email sent to ${TEST_TO}.` : `Announcement queued for ${sent} student(s).`);
})().catch(e => { console.error(e.message); process.exit(1); });
