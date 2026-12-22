import { mount, el } from './core/ui.js';
import { READY } from './ready.js';
export function create({ pick }) {
  const e = mount(el('div', 'title on', `<div><h1>Nightside</h1><p class="lede">Your station circles a dead planet. In sunlight you prepare. In its shadow, you are not alone.</p></div><div class="picks">${[['Keep the lights on', 'First person. It walks the dark corridors. You can’t light them all.'], ['Count the crew', 'At the cameras. Five people are aboard. Tonight you count six.'], ['Hold the doors', 'From above. It only moves where you aren’t looking.']].map(([t, d], i) => `<button data-n="${i + 1}" ${READY.includes(i + 1) ? '' : 'disabled'}><strong>${t}</strong><i>${READY.includes(i + 1) ? 'Version ' + (i + 1) : 'Being built'}</i><span>${d}</span></button>`).join('')}</div><div class="foot"><span>Headphones help.</span></div>`));
  e.querySelectorAll('button[data-n]:not([disabled])').forEach((b) => (b.onclick = () => pick(+b.dataset.n)));
  return { update() {}, render() {}, dispose() { e.remove(); } };
}
