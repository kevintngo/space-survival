import '@fontsource/b612/400.css'; import '@fontsource/b612/700.css'; import '@fontsource/b612-mono/400.css';
import '../style.css';
import { sfx } from './audio.js';
const root = document.getElementById('ui');
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export function clear() { root.innerHTML = ''; }

export class Hud {
  constructor(orbit) {
    this.o = orbit; this.e = el('div', 'hud');
    this.e.innerHTML = `<div class="orbit"><div class="track"><i class="lit"></i><i class="shade"></i><b class="dot"></b></div><div class="when"></div></div><div class="goal"></div><div class="stat"></div><div class="prompt"></div><div class="ring"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/></svg></div><div class="line"></div><i class="aim"></i>`;
    root.append(this.e); const q = (s) => this.e.querySelector(s); this.q = { dot: q('.dot'), lit: q('.lit'), when: q('.when'), goal: q('.goal'), stat: q('.stat'), prompt: q('.prompt'), line: q('.line'), ring: q('.ring'), arc: q('.ring circle'), aim: q('.aim') };
    this.q.lit.style.width = (orbit.sun / (orbit.sun + orbit.dark)) * 100 + '%'; this.last = {}; this.queue = []; this.saying = null;
  }
  put(k, html) { if (this.last[k] === html) return; this.last[k] = html; this.q[k].innerHTML = html; this.q[k].classList.toggle('on', !!html); }
  goal(t) { this.put('goal', t); } stat(t) { this.put('stat', t); } prompt(t) { this.put('prompt', t || ''); }
  aim(on) { this.q.aim.classList.toggle('on', on); }
  hold(v) { this.q.ring.classList.toggle('on', v > 0); this.q.arc.style.strokeDashoffset = 100.5 * (1 - v); }
  say(who, text, keep = 4.5) { this.queue.push({ who, text, keep, n: 0, t: 0 }); }
  hush() { this.queue = []; this.saying = null; this.put('line', ''); }
  update(dt) {
    const o = this.o, s = Math.ceil(o.left); this.q.dot.style.left = o.pos * 100 + '%';
    this.put('when', `<span>Orbit ${o.n} of ${o.total}</span><span>${o.phase === 'sun' ? 'Sunset in' : o.phase === 'dark' ? 'Sunrise in' : 'Sunrise'} ${o.phase === 'dawn' ? '' : `0:${String(Math.min(59, s)).padStart(2, '0')}`}</span>`);
    this.e.classList.toggle('dark', o.phase === 'dark'); this.e.classList.toggle('dusk', o.phase === 'sun' && o.left < 10);
    if (!this.saying && this.queue.length) this.saying = this.queue.shift();
    const l = this.saying; if (!l) return; l.t += dt; const n = Math.min(l.text.length, Math.floor(l.t * 30)); if (n !== l.n) { if (n % 2) sfx.tele(); l.n = n; }
    this.put('line', `<em>${l.who}</em> ${l.text.slice(0, n)}`); if (l.t > l.text.length / 30 + l.keep) { this.saying = null; this.put('line', ''); }
  }
  remove() { this.e.remove(); }
}

export function card({ title, lines, keys, button = 'Begin', onGo, onBack }) {
  const c = el('div', 'card', `<div class="in"><h2>${title}</h2>${lines.map((l) => `<p>${l}</p>`).join('')}${keys ? `<dl>${keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}<div class="row"><button class="go">${button}</button><button class="quiet">Back to title</button></div></div>`);
  root.append(c); c.querySelector('.go').onclick = () => { sfx.button(); c.remove(); onGo(); }; c.querySelector('.quiet').onclick = () => { sfx.button(); c.remove(); onBack(); }; c.querySelector('.go').focus({ preventScroll: true }); return c;
}
export function mount(e) { root.append(e); return e; }
