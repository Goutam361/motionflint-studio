const timelinePlayer = document.querySelector('.timeline-screen video');
const timelinePlay = document.querySelector('.timeline-play');
timelinePlay.hidden = false;
timelinePlayer.controls = false;
timelinePlay.addEventListener('click', () => {
  timelinePlayer.controls = true;
  timelinePlay.hidden = true;
  timelinePlayer.focus();
  timelinePlayer.play().catch(() => timelinePlayer.focus());
});
timelinePlayer.addEventListener('ended', () => {
  timelinePlayer.controls = false;
  timelinePlay.hidden = false;
});

const films = {
  redline: {
    title: 'Redline',
    category: 'Brand film',
    alt: 'A vermilion racing coupe sweeping around a track at dusk',
    note: 'A motorsport concept cut around the tension between a held frame and a sudden burst of speed.'
  },
  afterhours: {
    title: 'After Hours',
    category: 'Music video',
    alt: 'A musician in blue haze with red light tracing his profile',
    note: 'A music video study in shifting focus, saturated colour and cuts that land on the beat.'
  },
  offbeat: {
    title: 'Offbeat',
    category: 'Social edit',
    alt: 'A sprinter running through the curved lanes of a sunlit terracotta track',
    note: 'A sportswear concept. Track lines, long shadows and quick reframes set the pace for a short social cut.'
  }
};
const hero = document.querySelector('.hero');
const heroImage = hero.querySelector('.hero-image');
const frames = Object.keys(films);
let currentFrame = 0;

function stepFrame(offset) {
  currentFrame = (currentFrame + offset + frames.length) % frames.length;
  const key = frames[currentFrame];
  hero.dataset.frame = key;
  heroImage.src = 'assets/' + key + '.webp';
  heroImage.alt = films[key].alt;
  hero.querySelector('[data-frame-title]').textContent = films[key].title;
  hero.querySelector('[data-current]').textContent = String(currentFrame + 1).padStart(2, '0');
}
hero.querySelector('.prev').addEventListener('click', () => stepFrame(-1));
hero.querySelector('.next').addEventListener('click', () => stepFrame(1));

function startBrandStrip() {
  const strip = document.querySelector('#brand-strip');
  const row = strip.querySelector('.brand-row');
  const button = document.querySelector('.brand-motion');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const repeat = row.cloneNode(true);
  repeat.setAttribute('aria-hidden', 'true');
  repeat.querySelectorAll('a').forEach(link => { link.tabIndex = -1; });
  strip.append(repeat);

  let paused = motion.matches;
  let visible = false;
  let hovered = false;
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
    button.textContent = paused ? 'Play scroll' : 'Pause scroll';
    if (paused || hovered || !visible || document.hidden || strip.matches(':focus-within') || !loopWidth) return;
    lastTime = 0;
    position = strip.scrollLeft % loopWidth;
    frame = requestAnimationFrame(advance);
  }
  function pauseForBrowsing() { paused = true; sync(); }
  button.hidden = false;
  button.addEventListener('click', () => { paused = !paused; sync(); });
  strip.addEventListener('pointerenter', event => { hovered = event.pointerType === 'mouse'; sync(); });
  strip.addEventListener('pointerleave', () => { hovered = false; sync(); });
  strip.addEventListener('pointerdown', pauseForBrowsing);
  strip.addEventListener('wheel', event => { if (event.deltaX || event.shiftKey) pauseForBrowsing(); }, { passive: true });
  strip.addEventListener('focusin', sync);
  strip.addEventListener('focusout', () => queueMicrotask(sync));
  motion.addEventListener('change', () => { paused = motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(() => { loopWidth = row.getBoundingClientRect().width; sync(); }).observe(row);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(strip);
  sync();
}
startBrandStrip();

const filmDialog = document.querySelector('#film-dialog');
const briefDialog = document.querySelector('#brief-dialog');
const video = filmDialog.querySelector('video');
let filmRequest;
let filmObjectUrl;

async function openPlayer({title, category, note, portrait, poster, src}) {
  const controller = new AbortController();
  filmRequest = controller;
  filmDialog.querySelector('#film-title').textContent = title;
  filmDialog.querySelector('#film-type').textContent = category;
  const filmNote = filmDialog.querySelector('#film-note');
  filmNote.textContent = 'Loading film…';
  filmDialog.classList.toggle('portrait-film', portrait);
  video.poster = poster;
  video.setAttribute('aria-label', title);
  filmDialog.showModal();
  document.body.classList.add('modal-open');

  // Some static hosts ignore Range and return the whole MP4. A local blob lets
  // the native controls seek anywhere in that response without another download.
  let blob;
  try {
    const response = await fetch(src, {headers: {Range: 'bytes=0-0'}, signal: controller.signal});
    if (response.status === 200) blob = await response.blob();
    else await response.body?.cancel();
  } catch {
    // If the range probe fails, let the native player request the original URL.
  }
  if (controller.signal.aborted || !filmDialog.open || filmRequest !== controller) return;
  filmObjectUrl = blob ? URL.createObjectURL(blob) : null;
  video.src = filmObjectUrl || src;
  filmNote.textContent = note;
  video.play().catch(() => { /* Native playback controls remain available. */ });
}
const editFilters = document.querySelectorAll('[data-edit-filter]');
const editCards = document.querySelectorAll('.edit-card');
function showEdits(filter) {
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
  button.addEventListener('click', () => showEdits(button.dataset.editFilter));
}
for (const link of document.querySelectorAll('.edit-link')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openPlayer({
      title: link.querySelector('h3').textContent,
      category: link.querySelector('.edit-caption > span').textContent,
      note: link.dataset.note,
      portrait: true,
      poster: link.querySelector('img').src,
      src: link.href
    });
  });
}
document.querySelector('[data-reel]').addEventListener('click', () => openPlayer({
  title: 'Studio concept reel',
  category: 'Motionflint / Concept reel',
  note: 'Three original concept studies in picture, rhythm and sound.',
  portrait: false,
  poster: 'assets/redline.webp',
  src: 'assets/studio-reel.mp4'
}));
filmDialog.addEventListener('close', () => {
  if (filmDialog.open) return;
  filmRequest?.abort();
  video.pause();
  video.removeAttribute('src');
  video.load();
  if (filmObjectUrl) URL.revokeObjectURL(filmObjectUrl);
  filmObjectUrl = null;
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
    window.location.href = 'mailto:goutammohanty438@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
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
    _subject: meetingForm.elements.namedItem('_subject').value,
    _url: location.origin + location.pathname
  });
  const endpoint = new URL(meetingForm.action);
  endpoint.pathname = '/ajax' + endpoint.pathname;
  meetingFields.disabled = true;
  meetingFeedback.textContent = 'Sending your request…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { Accept: 'application/json' },
      body: payload, signal: AbortSignal.timeout(25000)
    });
    const result = await response.json();
    if (!response.ok || String(result.success) !== 'true') throw new Error('Submission unconfirmed');
    meetingForm.reset();
    meetingFeedback.textContent = 'Request sent for ' + when + '. Goutam will contact you to confirm.';
  } catch {
    const emailLink = document.createElement('a');
    const body = [
      'Hi Goutam, I would like to request a meeting.',
      '',
      'Preferred time: ' + when,
      'Name: ' + name,
      'Email: ' + payload.get('email'),
      'Phone: ' + phone,
      'Project: ' + payload.get('Project')
    ].join('\r\n');
    emailLink.href = 'mailto:goutammohanty438@gmail.com?subject='
      + encodeURIComponent(payload.get('_subject')) + '&body=' + encodeURIComponent(body);
    emailLink.textContent = 'Open meeting email';
    meetingFeedback.replaceChildren('Delivery unconfirmed. ', emailLink,
      ' to open your details in your email app, then press Send.');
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
matchMedia('(min-width: 641px)').addEventListener('change', event => { if (event.matches) setMenu(false); });


