/* Everything made of HTML: the HUD, fast-travel map, door prompt, dialogs and plain view.
   The UI never touches game state. It is told what to show and reports clicks through callbacks. */
Town.ui = (() => {
  const $ = id => document.getElementById(id);
  const BACKGROUND = ['#stage', '#hud-left', '#hud-right', '#map', '#prompt', '#title'];
  const TYPE_INTERVAL_MS = 24;
  const TOAST_MS = 1800;

  const escapeHtml = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const safeHref = href => (/^(https?:|mailto:|tel:|#)/i.test(href) ? href : '#');
  const metaLine = s => [s.org, s.when, s.place].filter(Boolean).map(escapeHtml).join(' · ');
  const mapLabel = s => (s.kind === 'gate' ? 'Town gate' : s.kind === 'oracle' ? 'The Oracle' : s.sign);
  /** Items are plain text and get escaped; pass {html} to include markup you built safely. */
  const list = (cls, items) => `<ul class="${cls}">${items.map(i => `<li>${i.html || escapeHtml(i)}</li>`).join('')}</ul>`;
  const tagRow = tags => (tags && tags.length ? `<div class="p-tags">${tags.map(t => `<span>${escapeHtml(t)}</span>`).join('')}</div>` : '');
  const scrollLine = sc => [sc.title, sc.issuer, sc.when, sc.note, (sc.tags || []).join(', ')].filter(Boolean).join('. ');
  const blurbHtml = s => (s.blurb ? `<p class="p-blurb">${escapeHtml(s.blurb)}</p>` : '');
  /** The plain, text-only body of a stop. A shop's scrolls become a list here. */
  const stopBody = s =>
    blurbHtml(s) + list('p-points', s.points || []) + (s.scrolls ? list('p-points', s.scrolls.map(scrollLine)) : '') + tagRow(s.tags);

  /** One certification as an old scroll: a wooden rod with a wax seal that unrolls into a sheet. */
  function scrollHtml(sc, i) {
    const bodyId = `scroll-body-${i}`;
    return '<li class="scroll">' +
      `<button class="scroll-head" type="button" aria-expanded="false" aria-controls="${bodyId}">` +
      `<span class="seal" aria-hidden="true">${escapeHtml(sc.seal || '\u2605')}</span>` +
      `<span class="scroll-name">${escapeHtml(sc.title)}</span>` +
      `<span class="scroll-when">${escapeHtml(sc.when || '')}</span></button>` +
      `<div class="scroll-paper" id="${bodyId}" inert><div class="scroll-clip"><div class="scroll-sheet">` +
      `<p class="scroll-issuer">${escapeHtml(sc.issuer || '')}</p>` +
      (sc.note ? `<p class="scroll-note">${escapeHtml(sc.note)}</p>` : '') +
      `${tagRow(sc.tags)}</div><div class="scroll-rod" aria-hidden="true"></div></div></div></li>`;
  }
  const storeBody = s => blurbHtml(s) + `<ul class="scrolls">${(s.scrolls || []).map(scrollHtml).join('')}</ul>`;

  let typer = null;
  let toastTimer = null;
  let panelClose = null;
  let opener = null;           // element to give focus back to when a dialog closes
  let promptText = null;

  /** While a dialog or the plain view is open, nothing behind it can be tabbed to or read. */
  function setBackgroundInert(on) {
    BACKGROUND.forEach(sel => { const el = document.querySelector(sel); if (el) el.inert = on; });
  }

  /* ---------- HUD ---------- */
  function setIdentity(data) {
    document.title = `${data.name}'s town`;
    $('hud-name').textContent = (data.shortName || data.name).toUpperCase();
    $('title-name').innerHTML = data.name.split(' ').map(escapeHtml).join('<br>');
    $('tagline').textContent = data.tagline;
  }

  /** Build the progress pips and the fast-travel list once. */
  function init(stops, handlers) {
    $('pips').innerHTML = stops.map(s => `<div class="pip" id="pip-${s.id}" title="${escapeHtml(mapLabel(s))}"></div>`).join('');
    const map = $('map');
    map.innerHTML = '<div class="cap">FAST TRAVEL</div>';
    stops.forEach(s => {
      const b = document.createElement('button');
      b.id = 'map-' + s.id;
      b.innerHTML = `<span class="tick">◇</span><span>${escapeHtml(mapLabel(s))}</span>`;
      b.addEventListener('click', () => { closeMap(); handlers.travel(s); });
      map.appendChild(b);
    });
    $('btn-map').addEventListener('click', () => { handlers.click(); toggleMap(); });
    $('btn-plain').addEventListener('click', handlers.plain);
    $('btn-skip').addEventListener('click', handlers.plain);
    $('btn-sound').addEventListener('click', handlers.sound);
    $('btn-start').addEventListener('click', handlers.start);
    $('prompt').addEventListener('click', handlers.prompt);
  }

  function updateProgress(stops, visited) {
    stops.forEach(s => {
      $('pip-' + s.id).classList.toggle('on', visited.has(s.id));
      $('map-' + s.id).querySelector('.tick').textContent = visited.has(s.id) ? '◆' : '◇';
    });
    $('count').textContent = `STOPS ${visited.size}/${stops.length}`;
  }

  function toggleMap() {
    const open = $('map').classList.toggle('open');
    $('btn-map').setAttribute('aria-expanded', open);
  }
  function closeMap() { $('map').classList.remove('open'); $('btn-map').setAttribute('aria-expanded', 'false'); }
  const isMapOpen = () => $('map').classList.contains('open');

  function setSoundLabel(muted) { $('btn-sound').textContent = muted ? 'SOUND OFF' : 'SOUND ON'; }
  function hideTitle() { $('title').classList.add('gone'); }
  function fadeHint(ms) { setTimeout(() => { $('hint').style.opacity = 0; }, ms); }
  function focusStart() { $('btn-start').focus(); }

  /** Show or hide the "press E" button. Skips the DOM write when nothing changed. */
  function showPrompt(text) {
    if (text === promptText) return;
    promptText = text;
    const p = $('prompt');
    if (text) { p.textContent = text; p.classList.add('show'); } else p.classList.remove('show');
  }

  /** Say something to screen readers only. The sighted version of a villager's line is a speech bubble on the canvas. */
  function announce(message) { $('announcer').textContent = message; }

  function toast(message) {
    const el = $('toast');
    el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), TOAST_MS);
  }

  /* ---------- dialog ---------- */
  function typewrite(el, text, onBlip, onDone) {
    clearInterval(typer);
    if (Town.prefs.reduceMotion) { el.textContent = text; onDone(); return; }
    let i = 0;
    el.textContent = '';
    const finish = () => { clearInterval(typer); el.textContent = text; el.onclick = null; onDone(); };
    typer = setInterval(() => {
      i++; el.textContent = text.slice(0, i);
      if (i % 2 === 0) onBlip();
      if (i >= text.length) finish();
    }, TYPE_INTERVAL_MS);
    el.onclick = finish;
  }

  function contactCards(contacts) {
    return contacts.map(c => {
      const label = escapeHtml(c.label), text = escapeHtml(c.text), href = escapeHtml(safeHref(c.href));
      return c.copy
        ? `<button class="c" data-copy="${escapeHtml(c.copy)}" data-label="${label}"><small>${label}</small><span>${text}</span></button>` +
          `<a href="${href}"><small>SEND A MESSAGE</small><span>Open your mail app</span></a>`
        : `<a href="${href}" target="_blank" rel="noopener"><small>${label}</small><span>${text}</span></a>`;
    }).join('');
  }

  function oracleHtml(s, info) {
    return `<div class="p-top"><span class="p-stop">STOP ${info.index} / ${info.total} · THE END OF THE ROAD</span><button class="p-x" aria-label="Close">X</button></div>` +
      '<h2 id="p-title">The Oracle</h2><p class="p-meta">Contact</p><p class="oracle-say" id="osay"></p>' +
      `<div class="contacts" id="ocon">${contactCards(s.contacts)}</div>` +
      '<div class="p-foot"><button class="btn" id="p-again">WALK IT AGAIN</button><button class="btn" id="p-stay">STAY AND LOOK AROUND</button></div>';
  }

  function placeHtml(s, info) {
    const next = info.next;
    return `<div class="p-top"><span class="p-stop">STOP ${info.index} / ${info.total} · ${escapeHtml(mapLabel(s))}</span><button class="p-x" aria-label="Close">X</button></div>` +
      `<h2 id="p-title">${escapeHtml(s.title)}</h2><p class="p-meta">${metaLine(s)}</p>${s.kind === 'store' ? storeBody(s) : stopBody(s)}` +
      '<div class="p-foot">' +
      (next ? `<button class="btn primary" id="p-next">WALK TO ${escapeHtml(mapLabel(next).toUpperCase())} ▶</button>` : '') +
      '<button class="btn" id="p-stay">STAY HERE</button></div>';
  }

  /** One scroll is unrolled at a time. The first starts open so the shelf never looks empty. */
  function wireScrolls(panel, onToggle) {
    const scrolls = [...panel.querySelectorAll('.scroll')];
    const setOpen = (scroll, open) => {
      scroll.classList.toggle('open', open);
      scroll.querySelector('.scroll-head').setAttribute('aria-expanded', open);
      scroll.querySelector('.scroll-paper').inert = !open;
    };
    scrolls.forEach((scroll, i) => {
      setOpen(scroll, i === 0);
      scroll.querySelector('.scroll-head').onclick = () => {
        const opening = !scroll.classList.contains('open');
        scrolls.forEach(other => setOpen(other, opening && other === scroll));
        onToggle();
      };
    });
  }

  /**
   * Open the dialog for a stop.
   * info: { index, total, next, allVisited }
   * cb:   { close, walkNext, restart, blip }
   */
  function openStop(s, info, cb) {
    const panel = $('panel');
    const isOracle = s.kind === 'oracle';
    opener = document.activeElement;
    panel.className = 'open' + (isOracle ? ' oracle' : s.kind === 'store' ? ' store' : '');
    panel.innerHTML = isOracle ? oracleHtml(s, info) : placeHtml(s, info);
    panelClose = cb.close;
    setBackgroundInert(true);

    panel.querySelector('.p-x').onclick = closePanel;
    const stay = $('p-stay'); if (stay) stay.onclick = closePanel;
    const next = $('p-next'); if (next) next.onclick = () => { closePanel(); cb.walkNext(); };
    panel.querySelectorAll('button[data-copy]').forEach(b => {
      b.onclick = () => {
        const text = b.dataset.copy, done = () => toast(`${b.dataset.label} COPIED`);
        try { navigator.clipboard.writeText(text).then(done, () => toast(text)); } catch (e) { toast(text); }
      };
    });
    if (s.kind === 'store') wireScrolls(panel, cb.blip);
    if (isOracle) {
      const say = s.lines.join(' ') + (info.allVisited
        ? ' You have seen every corner of the town. Well done, traveller.'
        : ' There are buildings you skipped, but the road is always open.');
      panel.querySelector('#osay').setAttribute('aria-label', say);
      typewrite($('osay'), say, cb.blip, () => $('ocon').classList.add('show'));
      $('p-again').onclick = () => { closePanel(); cb.restart(); };
    }
    (panel.querySelector('.primary') || panel.querySelector('.p-x')).focus();
  }

  function closePanel() {
    clearInterval(typer);
    $('panel').className = '';
    setBackgroundInert(false);
    if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    opener = null;
    const cb = panelClose; panelClose = null;
    if (cb) cb();
  }
  const isPanelOpen = () => $('panel').classList.contains('open');

  /* ---------- plain (text-only) view, built from the content data ---------- */
  function openPlain(data, onBack) {
    const contacts = data.oracle.contacts.map(c =>
      ({ html: `<a href="${escapeHtml(safeHref(c.href))}">${escapeHtml(c.label)}: ${escapeHtml(c.text)}</a>` }));
    $('plain-body').innerHTML =
      `<h1>${escapeHtml(data.name)}</h1><p class="p-blurb">${escapeHtml(data.tagline)}</p>` +
      '<button class="btn" id="plain-back">BACK TO THE TOWN</button>' +
      data.places.map(s => `<article><h2>${escapeHtml(s.title)}</h2><p class="p-meta">${metaLine(s)}</p>${stopBody(s)}</article>`).join('') +
      `<article><h2>Contact</h2><p class="p-blurb">${escapeHtml(data.oracle.lines.join(' '))}</p>${list('p-points', contacts)}</article>`;
    $('plain-back').onclick = onBack;
    opener = document.activeElement;
    setBackgroundInert(true);
    $('plain').classList.add('open');
    $('plain-back').focus();
  }

  function closePlain() {
    $('plain').classList.remove('open');
    setBackgroundInert(false);
    if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    opener = null;
  }

  return {
    setIdentity, init, updateProgress, closeMap, isMapOpen, setSoundLabel, hideTitle, fadeHint, focusStart,
    showPrompt, toast, announce, openStop, closePanel, isPanelOpen, openPlain, closePlain
  };
})();
