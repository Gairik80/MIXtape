const steps = [
  ['#sourceDropdownToggle', 'Paste a YouTube playlist link, or play songs from your own folder(local uploads cannot be synced between two users).'],
  ['.Buttons', 'Previous, play, pause and next.'],
  ['#shuffleBtn', 'Shuffle your songs.'],
  ['#playlistToggle', 'See all tracks and pick one.'],
  ['#chat-window', 'महफ़िल: sign in using your Google account to chat in a room and listen together.']
];

function startTour() {
  const list = steps.filter(([s]) => document.querySelector(s)?.getClientRects().length);

  const card = document.createElement('div');
  card.id = 'tour-card';
  card.innerHTML = '<p></p><button class="skip">Skip</button><button class="next">Next</button>';
  const shade = document.createElement('div');
  shade.id = 'tour-shade';
  document.body.append(shade, card);

  let i = 0, current;

  function cutHole() {
    if (!current) return;
    const r = current.getBoundingClientRect();
    const p = 4;   // gap around the control
    const x = r.left - p, y = r.top - p, w = r.width + p * 2, h = r.height + p * 2;
    const own = parseFloat(getComputedStyle(current).borderRadius) || 0;
    const c = Math.min(Math.max(own + p, 4), w / 2, h / 2);   // corner radius

        const hole =
      `M${x + c} ${y}H${x + w - c}A${c} ${c} 0 0 1 ${x + w} ${y + c}` +
      `V${y + h - c}A${c} ${c} 0 0 1 ${x + w - c} ${y + h}` +
      `H${x + c}A${c} ${c} 0 0 1 ${x} ${y + h - c}` +
      `V${y + c}A${c} ${c} 0 0 1 ${x + c} ${y}Z`;

    shade.style.clipPath = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z${hole}")`;
  }

  function end() {
    current?.classList.remove('tour-focus');
    card.remove();
    shade.remove();
    window.removeEventListener('resize', cutHole);
    try { localStorage.setItem('tourDone', '1'); } catch {}
  }

  function show() {
    current?.classList.remove('tour-focus');
    if (i >= list.length) return end();
    const [selector, text] = list[i];
    current = document.querySelector(selector);
    current.classList.add('tour-focus');
    current.scrollIntoView({ block: 'center' });
    card.querySelector('p').textContent = `${i + 1}/${list.length}: ${text}`;
    card.classList.toggle('top', current.getBoundingClientRect().top > innerHeight / 2);
    cutHole();   // moves the hole on every step
  }

  card.querySelector('.next').onclick = (e) => { e.stopPropagation(); i++; show(); };
  card.querySelector('.skip').onclick = end;
  window.addEventListener('resize', cutHole);
  show();
}

const help = document.createElement('button');
help.id = 'tour-help';
help.textContent = '?';
help.setAttribute('aria-label', 'Show tutorial');
help.onclick = () => { if (!document.getElementById('tour-card')) startTour(); };
document.body.appendChild(help);

window.addEventListener('load', () => {
  let done = false;
  try { done = localStorage.getItem('tourDone'); } catch {}
  if (!done) setTimeout(startTour, 1200);
});