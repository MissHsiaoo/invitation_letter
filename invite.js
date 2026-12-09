const guest = new URLSearchParams(window.location.search).get('to')?.trim();
if (guest && Array.from(guest).length <= 32) {
  document.getElementById('salutation').textContent = guest + '，你好：';
}

const eventStart = Date.parse(document.getElementById('starts').dateTime);
const countdown = document.getElementById('countdown');
const digits = countdown.querySelectorAll('[data-clock]');
let timer;

function updateCountdown() {
  clearTimeout(timer);
  const remaining = eventStart - Date.now();
  const started = remaining <= 0;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const parts = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60
  ];
  digits.forEach((digit, index) => {
    const value = String(parts[index]).padStart(2, '0');
    if (digit.textContent !== value) digit.textContent = value;
  });
  document.getElementById('clock-label').textContent = started ? '北京 · 12.17' : '距离见面';
  countdown.querySelector('.clock').hidden = started;
  document.getElementById('clock-end').hidden = !started;
  countdown.hidden = false;
  if (!started && !document.hidden) timer = setTimeout(updateCountdown, remaining % 1000 || 1000);
}

updateCountdown();
document.addEventListener('visibilitychange', updateCountdown);
window.addEventListener('pageshow', updateCountdown);

// Opening motion adapted from the AgentHub homepage, GenesisHero.jsx and BrandWordmark.jsx.
function lerpRange(value, input, output) {
  if (value <= input[0]) return output[0];
  const last = input.length - 1;
  if (value >= input[last]) return output[last];
  for (let i = 0; i < last; i++) {
    if (value <= input[i + 1]) {
      const t = (value - input[i]) / (input[i + 1] - input[i]);
      return output[i] + (output[i + 1] - output[i]) * t;
    }
  }
  return output[last];
}


function applyWordmarkProgress(elements, progress) {
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (!el) continue;
    const t = Math.max(0, Math.min(1, (progress - LETTER_STARTS[i]) / .28));
    const phase = t * t * (3 - 2 * t);
    const inv = 1 - phase;
    el.style.opacity = String(phase);
    el.style.transform = inv === 0
      ? 'none'
      : `translate3d(${(LETTER_DX[i] * inv).toFixed(2)}px, ${(18 * inv).toFixed(2)}px, 0)`;
  }
}

const cover = document.getElementById('cover');
const invitation = document.getElementById('invitation');
const openLink = document.getElementById('open-invite');
const backLink = document.querySelector('.back');
const title = document.querySelector('.cover-title');
const mast = document.querySelector('.cover-head');
const leftHand = document.querySelector('.left-hand');
const rightHand = document.querySelector('.right-hand');
const galaxy = document.querySelector('.genesis-logo');
const wordmark = document.querySelector('.genesis-wordmark');
const letters = Array.from(wordmark.querySelectorAll('g'));
const LETTER_STARTS = letters.map((_, index) => .47 + Math.abs(index - 3.5) * .012);
const LETTER_DX = letters.map(letter => (Number(letter.dataset.center) - 427) * .075);
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const inside = document.querySelector('.inside');
let progress = 0, target = 0, velocity = 0;
let frame = 0, previousTime = 0, handsActive, drag = null, focusAfter = false;

function paint(p) {
  // The homepage's translations, rotations, fade and galaxy scale curves.
  const x = lerpRange(p, [0, .12, .67], [0, 2, 57]);
  const angle = lerpRange(p, [0, .65], [0, 12]);
  const opacity = lerpRange(p, [0, .45, .7], [1, .9, 0]);
  const scale = lerpRange(p, [0, .06, .52, .86], [.025, .025, .82, 1]);
  leftHand.style.transform = 'translate3d(' + (-x) + '%,0,0) rotate(' + (-angle) + 'deg)';
  rightHand.style.transform = 'translate3d(' + x + '%,0,0) rotate(' + angle + 'deg)';
  leftHand.style.opacity = rightHand.style.opacity = opacity;
  galaxy.style.transform = 'scale(' + scale + ')';
  galaxy.style.opacity = lerpRange(p, [0, .05, .22], [0, 0, 1]);
  wordmark.style.opacity = 1;
  applyWordmarkProgress(letters, p);
  const reveal = lerpRange(p, [.76, .995], [0, 1]);
  cover.style.opacity = 1 - reveal;
  inside.style.transform = reveal === 1 ? '' : 'translateY(' + ((1 - reveal) * 15) + 'px)';
  mast.style.opacity = title.style.opacity = lerpRange(p, [0,.42], [1,0]);
  openLink.style.opacity = lerpRange(p, [0,.24], [1,0]);
  const active = p < .72;
  if (active !== handsActive) {
    handsActive = active;
    document.dispatchEvent(new CustomEvent('invitation:cover-active', {detail:active}));
  }
}

function finish() {
  const opened = target === 1;
  cover.hidden = opened;
  invitation.inert = !opened;
  cover.inert = opened;
  invitation.setAttribute('aria-hidden', String(!opened));
  cover.setAttribute('aria-hidden', String(opened));
  if (focusAfter) {
    (opened ? document.getElementById('letter-title') : openLink).focus({preventScroll:true});
    focusAfter = false;
  }
}

function step(now) {
  const dt = Math.min((now - previousTime) / 1000, .032);
  previousTime = now;
  const sub = dt / 2;
  for (let i = 0; i < 2; i++) {
    const acceleration = (120 * (target - progress) - 30 * velocity) / .6;
    velocity += acceleration * sub;
    progress += velocity * sub;
  }
  if (Math.abs(target - progress) < .001 && Math.abs(velocity) < .008) {
    progress = target; velocity = 0; frame = 0; paint(progress);
    if (!drag) finish();
  } else {
    paint(progress);
    frame = requestAnimationFrame(step);
  }
}

function aim(value, instant = false) {
  target = value;
  if (instant || preference.matches) {
    cancelAnimationFrame(frame); frame = 0; velocity = 0; progress = value;
    paint(value); if (!drag) finish();
  } else if (!frame) {
    previousTime = performance.now();
    frame = requestAnimationFrame(step);
  }
}

function wantsDetails() { return ['#invitation', '#letter', '#visit'].includes(location.hash); }
function syncView(instant = false) {
  drag = null;
  cover.hidden = false;
  aim(wantsDetails() ? 1 : 0, instant);
}
function openInvitation() {
  if (wantsDetails()) return;
  focusAfter = true;
  location.hash = 'invitation';
}

function grip(x, y) {
  if (wantsDetails()) return;
  drag = {x, y, start:performance.now(), amount:0};
}
function pull(x, y) {
  if (!drag) return;
  const distance = Math.max(0,drag.y - y);
  if (Math.abs(x - drag.x) > distance + 20) return;
  drag.amount = distance;
  if (!preference.matches) aim(Math.min(.72, distance / Math.min(360, cover.clientHeight * .6)));
}
function release(cancelled = false) {
  if (!drag) return;
  const {amount,start} = drag;
  const fast = amount > 26 && amount / Math.max(1, performance.now() - start) > .35;
  drag = null;
  if (!cancelled && (amount >= Math.min(70,cover.clientHeight * .105) || fast)) openInvitation();
  else aim(0);
}

cover.addEventListener('touchstart', event => {
  if (event.touches.length !== 1) { release(true); return; }
  grip(event.touches[0].clientX, event.touches[0].clientY);
}, {passive:true});
cover.addEventListener('touchmove', event => {
  if (event.touches.length === 1) pull(event.touches[0].clientX, event.touches[0].clientY);
}, {passive:true});
cover.addEventListener('touchend', event => {
  if (drag && event.changedTouches.length) pull(event.changedTouches[0].clientX,event.changedTouches[0].clientY);
  release();
}, {passive:true});
cover.addEventListener('touchcancel', () => release(true), {passive:true});
let wheelTotal = 0, lastWheel = 0;
cover.addEventListener('wheel', event => {
  if (wantsDetails() || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  if (event.cancelable) event.preventDefault();
  const now = performance.now();
  if (now - lastWheel > 180) wheelTotal = 0;
  lastWheel = now;
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? cover.clientHeight : 1);
  wheelTotal = Math.max(0, wheelTotal + delta);
  if (wheelTotal >= 40) { wheelTotal = 0; openInvitation(); }
}, {passive:false});
openLink.addEventListener('click', event => { event.preventDefault(); openInvitation(); });
backLink.addEventListener('click', () => { focusAfter = true; });
document.addEventListener('keydown', event => {
  if (!wantsDetails() && ['ArrowDown','PageDown',' '].includes(event.key) && !event.altKey && !event.metaKey && !event.ctrlKey) {
    event.preventDefault(); openInvitation();
  }
});
window.addEventListener('hashchange', () => syncView());
window.addEventListener('pageshow', () => syncView(true));
document.documentElement.classList.add('staged');
if (matchMedia('(hover: hover) and (pointer: fine)').matches) document.querySelector('.gesture-copy').textContent = '开启邀请函';
syncView(true);
