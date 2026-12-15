document.querySelectorAll('video').forEach(player => {
  player.addEventListener('contextmenu', event => event.preventDefault());
});

for (const screen of document.querySelectorAll('.timeline-screen')) {
  const player = screen.querySelector('video');
  const play = screen.querySelector('.timeline-play');
  play.hidden = false;
  player.controls = false;
  play.addEventListener('click', () => {
    player.controls = true;
    play.hidden = true;
    player.focus();
    player.play().catch(() => player.focus());
  });
  player.addEventListener('ended', () => {
    player.controls = false;
    play.hidden = false;
  });
}
const filmsOnPage = document.querySelectorAll('video');
for (const player of filmsOnPage) {
  player.addEventListener('play', () => {
    for (const other of filmsOnPage) if (other !== player) other.pause();
  });
}

const films = {
  editor: { src: 'assets/hero-navy.webp', title: 'Edit suite', alt: 'An editor in a navy T-shirt reviewing astronaut footage' },
  sequence: { src: 'assets/hero-fjord.webp', title: 'Timeline', alt: 'Editing timeline beneath a sailboat framed by snowy mountains' },
  food: { src: 'assets/hero-food.webp', title: 'Colour grading', alt: 'Colour wheels beside a shot of a chef grating cheese over pasta' }
};
const hero = document.querySelector('.hero');
const heroImage = hero.querySelector('.hero-image');
const frames = Object.keys(films);

for (const key of frames.slice(1)) {
  const image = new Image();
  image.fetchPriority = 'low';
  image.src = films[key].src;
}
let currentFrame = 0;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const cuts = [...hero.querySelectorAll('.cuts button')];
const transport = hero.querySelector('.transport');
const playhead = hero.querySelector('.playhead');
const slideDelay = 2000;
let paused = motion.matches;
let progress;
let slideTimer;
function scheduleSlide() {
  clearTimeout(slideTimer);
  progress?.cancel();
  cuts.forEach((cut, i) => cut.setAttribute('aria-pressed', String(i === currentFrame)));
  transport.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
  transport.classList.toggle('paused', paused);
  const left = currentFrame * 100 / frames.length + '%';
  playhead.style.left = left;
  if (!document.hidden && !paused) {
    if (!motion.matches) {
      progress = playhead.animate([{left}, {left:(currentFrame + 1) * 100 / frames.length + '%'}], slideDelay);
    }
    slideTimer = setTimeout(() => stepFrame(1), slideDelay);
  }
}
transport.addEventListener('click', () => {
  paused = !paused;
  scheduleSlide();
});
cuts.forEach((cut, i) => cut.addEventListener('click', () => stepFrame(i - currentFrame)));
document.addEventListener('visibilitychange', scheduleSlide);
motion.addEventListener('change', () => { paused = motion.matches; scheduleSlide(); });
scheduleSlide();

function stepFrame(offset) {
  currentFrame = (currentFrame + offset + frames.length) % frames.length;
  const key = frames[currentFrame];
  hero.dataset.frame = key;
  heroImage.src = films[key].src;
  if (!motion.matches) heroImage.animate([{opacity: .55}, {opacity: 1}], {duration: 300});
  heroImage.alt = films[key].alt;
  hero.querySelector('[data-frame-title]').textContent = films[key].title;
  hero.querySelector('[data-current]').textContent = String(currentFrame + 1).padStart(2, '0');
  scheduleSlide();
}
hero.querySelector('.prev').addEventListener('click', () => stepFrame(-1));
hero.querySelector('.next').addEventListener('click', () => stepFrame(1));

let swipeStart;
hero.addEventListener('touchstart', event => {
  swipeStart = event.touches.length === 1 && !event.target.closest('button') ? event.touches[0] : null;
  if (swipeStart) {
    clearTimeout(slideTimer);
    progress?.pause();
  }
}, {passive:true});
hero.addEventListener('touchend', event => {
  const end = event.changedTouches[0];
  if (swipeStart) {
    const dx = end.clientX - swipeStart.clientX;
    const dy = end.clientY - swipeStart.clientY;
    if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) {
      stepFrame(dx < 0 ? 1 : -1);
    } else scheduleSlide();
  } else scheduleSlide();
  swipeStart = null;
}, {passive:true});
hero.addEventListener('touchcancel', () => { swipeStart = null; scheduleSlide(); });

function startBrandStrip() {
  const strip = document.querySelector('#brand-strip');
  const row = strip.querySelector('.brand-row');
  const repeat = row.cloneNode(true);
  repeat.setAttribute('aria-hidden', 'true');
  repeat.querySelectorAll('a').forEach(link => { link.tabIndex = -1; });
  strip.append(repeat);

  let visible = false;
  let hovered = false;
  let interacting = false;
  let wheelTimer;
  let manualTimer;
  let openedLink = null;
  let frame = 0;
  let lastTime = 0;
  let position = 0;
  let loopWidth = row.getBoundingClientRect().width;

  function advance(time) {
    if (lastTime) position = (position + Math.min(time - lastTime, 64) * 0.038) % loopWidth;
    strip.scrollLeft = position;
    lastTime = time;
    frame = requestAnimationFrame(advance);
  }
  function sync() {
    cancelAnimationFrame(frame);
    const browsing = !openedLink && (hovered || strip.matches(':focus-within'));
    if (manualTimer || motion.matches || browsing || interacting || !visible || document.hidden || !loopWidth) return;
    lastTime = 0;
    position = strip.scrollLeft % loopWidth;
    frame = requestAnimationFrame(advance);
  }
  function endInteraction() {
    interacting = false;
    sync();
  }
  for (const button of document.querySelectorAll('.brand-controls button')) {
    button.addEventListener('click', () => {
      clearTimeout(manualTimer);
      manualTimer = setTimeout(() => { manualTimer = null; sync(); }, 3500);
      sync();
      const step = row.firstElementChild.getBoundingClientRect().width;
      const index = Math.round(strip.scrollLeft / step) + (button.classList.contains('prev') ? -1 : 1);
      strip.scrollLeft = (index * step + loopWidth) % loopWidth;
    });
  }
  strip.addEventListener('pointerenter', event => { hovered = event.pointerType === 'mouse'; sync(); });
  strip.addEventListener('pointerleave', () => { hovered = false; sync(); });
  strip.addEventListener('pointerdown', () => { interacting = true; sync(); });
  window.addEventListener('pointerup', endInteraction);
  window.addEventListener('pointercancel', endInteraction);
  strip.addEventListener('click', event => {
    openedLink = event.target.closest('a');
    if (openedLink) {
      hovered = false;
      endInteraction();
    }
  });
  strip.addEventListener('wheel', event => { if (event.deltaX || event.shiftKey) {
    interacting = true;
    sync();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(endInteraction, 500);
  } }, { passive: true });
  strip.addEventListener('focusin', sync);
  strip.addEventListener('keydown', () => { openedLink = null; sync(); });
  strip.addEventListener('focusout', () => queueMicrotask(sync));
  motion.addEventListener('change', sync);
  function resumeAfterNavigation() {
    if (openedLink) hovered = false;
    endInteraction();
  }
  document.addEventListener('visibilitychange', resumeAfterNavigation);
  window.addEventListener('focus', resumeAfterNavigation);
  window.addEventListener('pageshow', resumeAfterNavigation);
  new ResizeObserver(() => { loopWidth = row.getBoundingClientRect().width; sync(); }).observe(row);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(strip);
  sync();
}
startBrandStrip();

const filmDialog = document.querySelector('#film-dialog');
const briefDialog = document.querySelector('#brief-dialog');
const video = filmDialog.querySelector('video');

function openPlayer({title, category, note, portrait, poster, src}) {
  filmDialog.querySelector('#film-title').textContent = title;
  filmDialog.querySelector('#film-type').textContent = category;
  const filmNote = filmDialog.querySelector('#film-note');
  filmNote.textContent = note;
  filmDialog.classList.toggle('portrait-film', portrait);
  video.poster = poster;
  video.setAttribute('aria-label', title);
  filmDialog.showModal();
  document.body.classList.add('modal-open');

  video.src = src;
  video.play().catch(error => {
    if (filmDialog.open && error.name !== 'AbortError') {
      filmNote.textContent = 'Press play in the video controls to start the film.';
    }
  });
}
const editFilters = document.querySelectorAll('[data-edit-filter]');
const editCards = document.querySelectorAll('.edit-card');
let previewTimer;
let preview;
function stopPreview() {
  clearTimeout(previewTimer);
  if (!preview) return;
  preview.pause();
  preview.remove();
  preview.removeAttribute('src');
  preview.load();
  preview = null;
}
function queuePreview(link) {
  stopPreview();
  if (motion.matches || navigator.connection?.saveData || document.hidden) return;
  previewTimer = setTimeout(() => {
    const clip = document.createElement('video');
    preview = clip;
    clip.className = 'edit-preview';
    clip.muted = clip.playsInline = true;
    clip.setAttribute('aria-hidden', 'true');
    clip.src = 'assets/previews/' + link.dataset.src.split('/').pop();
    clip.onplaying = () => clip.classList.add('ready');
    clip.onended = () => { if (clip === preview) stopPreview(); };
    link.querySelector('.edit-poster picture').after(clip);
    clip.play().catch(() => { if (clip === preview) stopPreview(); });
  }, 200);
}
document.addEventListener('visibilitychange', stopPreview);
motion.addEventListener('change', stopPreview);

function showEdits(filter) {
  stopPreview();
  for (const button of editFilters) {
    button.setAttribute('aria-pressed', String(button.dataset.editFilter === filter));
  }
  for (const card of editCards) {
    const visible = filter === 'all' || filter === card.dataset.editGroup ||
      (filter === 'featured' && card.hasAttribute('data-featured'));
    card.hidden = !visible;
  }
}
showEdits('featured');
for (const button of editFilters) {
  button.addEventListener('click', () => {
    showEdits(button.dataset.editFilter);
    if (!motion.matches) {
      document.querySelectorAll('.edit-card:not([hidden])').forEach((card, i) => {
        card.animate([{opacity:0, transform:'translateY(12px)'}, {opacity:1, transform:'none'}],
          {duration:260, delay:Math.min(i,5)*35, easing:'ease-out', fill:'backwards'});
      });
    }
  });
}
for (const link of document.querySelectorAll('.edit-link')) {
  link.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') queuePreview(link);
  });
  link.addEventListener('pointerleave', stopPreview);
  link.addEventListener('click', stopPreview);
  link.addEventListener('click', event => {
    event.preventDefault();
    openPlayer({
      title: link.querySelector('h3').textContent,
      category: link.querySelector('.edit-caption > span').textContent,
      note: link.dataset.note,
      portrait: !link.hasAttribute("data-landscape"),
      poster: link.querySelector('img').src,
      src: link.dataset.src
    });
  });
}
const featuredFilm = document.querySelector('.edit-link[data-src="assets/motionflint-film.mp4"]');
hero.querySelector('[data-reel]').addEventListener('click', () => featuredFilm.click());
filmDialog.addEventListener('close', () => {
  if (filmDialog.open) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
});

document.querySelectorAll('[data-brief]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  briefDialog.showModal();
  document.body.classList.add('modal-open');
}));
for (const dialog of [filmDialog, briefDialog]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (outside) dialog.close();
  });
}
const form = document.querySelector('#brief-form');
const studioWhatsApp = 'https://wa.me/917853860024';
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get('name').trim();
  const description = data.get('description').trim();
  if (!name || !description) {
    form.querySelector('.form-feedback').textContent = 'Add your name and a few project details to continue.';
    return;
  }
  const subject = data.get('type') + ' enquiry from ' + name;
  const message = 'Hi Motionflint,\n\n' + subject + '\n\n' + description + '\n\n' + name;
  if (event.submitter?.value === 'email') {
    window.location.href = 'mailto:goutam@motionflint.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
    form.querySelector('.form-feedback').textContent = 'Finish sending your brief in your email app.';
  } else {
    window.open(studioWhatsApp + '?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
    form.querySelector('.form-feedback').textContent = 'Finish sending your brief in WhatsApp.';
  }
});

const meetingForm = document.querySelector('#meeting');
const meetingName = meetingForm.elements.namedItem('name');
const meetingDate = meetingForm.elements.namedItem('date');
const meetingTime = meetingForm.elements.namedItem('time');
const meetingPhone = meetingForm.elements.namedItem('phone');
const meetingFields = meetingForm.querySelector('.meeting-fields');
const meetingFeedback = meetingForm.querySelector('.meeting-feedback');
const meetingFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long',
  year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
});

function refreshMeetingLimits() {
  // The next bookable minute in IST, even when the visitor is in another time zone.
  const nextMinute = (Math.floor(Date.now() / 60000) + 1) * 60000;
  const indiaTime = new Date(nextMinute + 330 * 60000).toISOString();
  meetingDate.min = indiaTime.slice(0, 10);
  meetingTime.min = meetingDate.value === meetingDate.min ? indiaTime.slice(11, 16) : '';
}
refreshMeetingLimits();
meetingForm.addEventListener('focusin', refreshMeetingLimits);
meetingForm.addEventListener('input', () => {
  meetingName.setCustomValidity('');
  meetingPhone.setCustomValidity('');
  meetingTime.setCustomValidity('');
  meetingFeedback.replaceChildren();
  refreshMeetingLimits();
});
document.querySelector('.meeting-shortcut').addEventListener('click', () => {
  meetingName.value ||= form.elements.namedItem('name').value.trim();
  briefDialog.close();
  meetingName.focus({ preventScroll: true });
});
meetingForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (meetingFields.disabled) return;
  refreshMeetingLimits();
  const name = meetingName.value.trim();
  const phone = meetingPhone.value.trim();
  const digits = phone.replace(/\D/g, '');
  const validPhone = /^\+?[\d ().-]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
  const start = new Date(meetingDate.value + 'T' + meetingTime.value + '+05:30');
  meetingName.setCustomValidity(name ? '' : 'Please enter your name.');
  meetingPhone.setCustomValidity(validPhone ? '' : 'Enter a phone number with 7 to 15 digits.');
  meetingTime.setCustomValidity(Number.isFinite(start.getTime()) && start.getTime() > Date.now()
    ? '' : 'Choose a future meeting time in India Standard Time.');
  if (!meetingForm.reportValidity()) return;

  const when = meetingFormatter.format(start) + ' IST (UTC+05:30)';
  const payload = new URLSearchParams({
    name,
    email: meetingForm.elements.namedItem('email').value.trim(),
    Phone: phone,
    'Requested meeting': when,
    Project: meetingForm.elements.namedItem('topic').value.trim() || 'No project details supplied',
    subject: meetingForm.elements.namedItem('subject').value,
    access_key: meetingForm.elements.namedItem('access_key').value
  });
  meetingFields.disabled = true;
  meetingFeedback.textContent = 'Sending your request…';
  try {
    const response = await fetch(meetingForm.action, {
      method: 'POST', headers: { Accept: 'application/json' },
      body: payload, signal: AbortSignal.timeout(25000)
    });
    const result = await response.json();
    if (!response.ok || String(result.success) !== 'true') throw new Error('Submission unconfirmed');
    meetingForm.reset();
    meetingFeedback.textContent = 'Request sent for ' + when + '. Goutam will contact you to confirm.';
  } catch {
    meetingFeedback.textContent = 'Delivery unconfirmed. Your details are still here. Please try again in a moment.';
  } finally {
    meetingFields.disabled = false;
    refreshMeetingLimits();
  }
});

const menuButton = document.querySelector('.menu-button');
const mobileNav = document.querySelector('#mobile-nav');
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  mobileNav.hidden = !open;
}
menuButton.addEventListener('click', () => setMenu(mobileNav.hidden));
mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileNav.hidden) {
    setMenu(false);
    menuButton.focus();
  }
});
matchMedia('(min-width: 981px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

const breakdowns = document.querySelector('#breakdowns');
const pickers = breakdowns.querySelectorAll('.project-picker button');
function selectTimeline(id) {
  for (const picker of pickers) {
    const panel = document.getElementById(picker.getAttribute('aria-controls'));
    const selected = panel.id === id;
    picker.setAttribute('aria-pressed', String(selected));
    if (!selected) panel.querySelector('video').pause();
    panel.hidden = !selected;
  }
}
for (const picker of pickers) {
  picker.addEventListener('click', () => selectTimeline(picker.getAttribute('aria-controls')));
}
function openTimeline(hash) {
  if (hash !== '#motion-timeline' && hash !== '#edit-timeline') return false;
  selectTimeline(hash.slice(1));
  breakdowns.scrollIntoView({block:'start'});
  return true;
}
selectTimeline(location.hash === '#motion-timeline' ? 'motion-timeline' : 'edit-timeline');
document.querySelectorAll('.timeline-link').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openTimeline(link.hash);
    breakdowns.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
});

function clearSectionHash() {
  if (location.hash && document.getElementById(location.hash.slice(1))) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
}
window.addEventListener('hashchange', () => { openTimeline(location.hash); clearSectionHash(); });
window.addEventListener('pageshow', () => {
  const section = document.getElementById(location.hash.slice(1));
  if (section) {
    if (!openTimeline(location.hash)) section.scrollIntoView({ behavior: 'instant' });
    clearSectionHash();
  }
});
