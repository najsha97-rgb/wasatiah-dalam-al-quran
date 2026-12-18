(function () {
  'use strict';

  const DATA = window.WASATIAH_SALABIY_DATA;
  if (!DATA) {
    console.error('WASATIAH_SALABIY_DATA tidak ditemui!');
    return;
  }

  const STORAGE_KEYS = {
    theme: 'wasatiah_salabiy_theme',
    fontSize: 'wasatiah_salabiy_font_v1',
    readSubs: 'wasatiah_salabiy_read_subs_v1',
    bookmarks: 'wasatiah_salabiy_bookmarks_v1',
    lastPos: 'wasatiah_salabiy_last_pos_v1',
    tashkil: 'wasatiah_salabiy_tashkil_v1',
    langMode: 'wasatiah_salabiy_lang_mode_v1',
    viewScope: 'wasatiah_salabiy_view_scope_v1',
    sectionFilter: 'wasatiah_salabiy_section_filter_v1',
    arVoice: 'wasatiah_salabiy_ar_voice_v1',
    arRate: 'wasatiah_salabiy_ar_rate_v1',
    heroCompact: 'wasatiah_salabiy_hero_compact_v1',
    autoIntisari: 'wasatiah_salabiy_auto_intisari_v1',
    musicTrack: 'wasatiah_salabiy_music_track_v1',
    musicVol: 'wasatiah_salabiy_music_vol_v1',
    quizAnswers: 'wasatiah_salabiy_quiz_v1',
    quizGroup: 'wasatiah_salabiy_quiz_group_v1',
    quizOrder: 'wasatiah_salabiy_quiz_order_v1',
    railMotionPaused: 'wasatiah_salabiy_rail_motion_paused_v1',
  };

  function safeStorageGet(key, fallback = null) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
  }

  function safeStorageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  }

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  const state = {
    activeTab: 'reader',
    sectionFilter: safeStorageGet(STORAGE_KEYS.sectionFilter, 'all'),
    chIdx: 0,
    stIdx: 0,
    langMode: safeStorageGet(STORAGE_KEYS.langMode, 'parallel'),
    viewScope: safeStorageGet(STORAGE_KEYS.viewScope, 'single'),
    showTashkil: safeStorageGet(STORAGE_KEYS.tashkil, 'true') !== 'false',
    theme: safeStorageGet(STORAGE_KEYS.theme, 'light'),
    readerFontPx: parseInt(safeStorageGet(STORAGE_KEYS.fontSize, '17'), 10) || 17,
    heroCompact: false,
    focusMode: false,
    readSubs: new Set(safeJsonParse(safeStorageGet(STORAGE_KEYS.readSubs, '[]'), [])),
    bookmarks: new Set(safeJsonParse(safeStorageGet(STORAGE_KEYS.bookmarks, '[]'), [])),
    quizAnswers: safeJsonParse(safeStorageGet(STORAGE_KEYS.quizAnswers, '{}'), {}) || {},
    quizOrder: safeJsonParse(safeStorageGet(STORAGE_KEYS.quizOrder, '{}'), {}) || {},
    railMotionPaused: safeStorageGet(STORAGE_KEYS.railMotionPaused, 'false') === 'true',
    quizMatchDraft: {},
    quizTfDraft: {},
    quizMultiDraft: {},
    quizFillDraft: {},
    quizGroup: safeStorageGet(STORAGE_KEYS.quizGroup, 'm'),
    quizShowQuestions: false,
    quoteGroup: 'm',
    quoteShowList: false,
    quoteF36Part: 'all',
    summaryF36Part: 'p1',
    quizF36Part: 'all',
    quizRevealSchema: false,
    readerQuizSchema: false,
    lightboxTarget: null,
    selectedVoiceURI: safeStorageGet(STORAGE_KEYS.arVoice, ''),
    ttsRate: parseFloat(safeStorageGet(STORAGE_KEYS.arRate, '0.95')) || 0.95,
    ttsQueue: [],
    ttsActive: false,
    archiveView: 'footnotes',
    scholarEra: 'all',
    showAllIntisari: safeStorageGet(STORAGE_KEYS.autoIntisari, 'false') === 'true',
    openIntisariIds: new Set(),
    activeSearchQuery: '',
    searchResults: [],
    currentSearchResultIdx: -1,
    activeMatchIdx: 0,
  };

  const savedPos = safeJsonParse(safeStorageGet(STORAGE_KEYS.lastPos, 'null'), null);
  if (savedPos && DATA.chapters[savedPos.chIdx]?.subtopics[savedPos.stIdx]) {
    state.chIdx = savedPos.chIdx;
    state.stIdx = savedPos.stIdx;
  }

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const svgIcon = (id, cls = 'ic') =>
    `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function stripTashkil(ar) {
    return String(ar || '')
      .replace(/\u0671/g, 'ا')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  }

  function normalizeSearchText(str) {
    return stripTashkil(String(str || ''))
      .replace(/[\u0640«»﴿﴾۝۞]/g, '')
      .replace(/[أإآ\u0671]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/['\u2018\u2019\u02bb\u02bc`]/g, "'")
      .toLowerCase()
      .trim();
  }

  function escapeRegexChar(ch) {
    return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildFlexibleSearchRegex(rawQuery) {
    const nq = normalizeSearchText(rawQuery);
    if (!nq || (nq.length < 2 && !/^\d+$/.test(String(rawQuery || '').trim()))) return null;
    const optTashkil = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*';
    const latinMap = {
      a: '[aāáàâä]', i: '[iīíìîï]', u: '[uūúùûü]',
      e: '[eēéèêë]', o: '[oōóòôö]',
      h: '[hḥ]', s: '[sṣ]', d: '[dḍ]', t: '[tṭ]', z: '[zẓż]',
    };
    let pattern = '';
    for (const ch of nq) {
      if (/\s/.test(ch)) {
        pattern += '\\s+';
      } else if (ch === "'") {
        pattern += "['\\u2018\\u2019\\u02bb\\u02bc`]";
      } else if (ch >= '\u0621' && ch <= '\u064A') {
        if (ch === 'ا') pattern += `[اأإآ\\u0671]${optTashkil}`;
        else if (ch === 'ي') pattern += `[يى]${optTashkil}`;
        else if (ch === 'ه') pattern += `[هة]${optTashkil}`;
        else pattern += `${escapeRegexChar(ch)}${optTashkil}`;
      } else if (latinMap[ch]) {
        pattern += latinMap[ch];
      } else {
        pattern += escapeRegexChar(ch);
      }
    }
    try {
      return new RegExp(`(${pattern})`, 'gi');
    } catch (e) {
      return null;
    }
  }

  function wrapQuranSpans(html, includeDir = true, splitLongBlock = false) {
    const attr = includeDir ? ' dir="rtl" lang="ar"' : '';
    return html.replace(/(﴿[^﴾]+﴾)/g, (_, full) => {
      if (splitLongBlock && full.split(/\s+/).length >= 5) {
        return `<span class="quran-verse-block"${attr}>${full}</span>`;
      }
      return `<span class="quran-verse"${attr}>${full}</span>`;
    });
  }

  function formatMalayText(text, opts = {}) {
    let html = escHtml(text);
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    if (opts.hideInlineQuran) {
      html = html.replace(/﴿[^﴾]+﴾/g, '<span class="quran-ref-chip" title="Teks Mushaf Uthmani penuh dipaparkan pada lajur Arab bersebelahan">[Ayat al-Quran ↦]</span>');
    } else {
      html = wrapQuranSpans(html, true, true);
    }
    html = html.replace(/\[(\d+)\]/g, (_, n) =>
      `<button type="button" class="fn-sup-btn" data-fn="${n}" aria-label="Lihat Nota Kaki ${n}">[${n}]</button>`
    );
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  function formatArabicText(ar) {
    const display = state.showTashkil ? ar : stripTashkil(ar);
    let html = escHtml(display);
    html = wrapQuranSpans(html, false);
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  function formatRichSnippet(text) {
    let html = escHtml(text);
    html = wrapQuranSpans(html, true);
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  function announceStatus(msg) {
    const el = $('#appStatusLive');
    if (el) el.textContent = msg;
  }

  function getFlatSubtopics(filterSection = state.sectionFilter) {
    const list = [];
    DATA.chapters.forEach((ch, ci) => {
      if (filterSection !== 'all' && ch.section !== filterSection) return;
      ch.subtopics.forEach((st, si) => {
        list.push({ chIdx: ci, stIdx: si, ch, st });
      });
    });
    return list;
  }

  function ensureValidReaderPosition() {
    const curCh = DATA.chapters[state.chIdx];
    if (!curCh || (state.sectionFilter !== 'all' && curCh.section !== state.sectionFilter)) {
      const flat = getFlatSubtopics(state.sectionFilter);
      if (flat.length > 0) {
        state.chIdx = flat[0].chIdx;
        state.stIdx = flat[0].stIdx;
      }
    }
  }

  /* ================== NATIVE DIALOGS + CLOSED-BY FALLBACK ================== */
  function openDialog(dlg) {
    if (!dlg || dlg.open) return;
    dlg.showModal();
  }

  function closeDialog(dlg) {
    if (dlg && dlg.open) dlg.close();
  }

  function installDialogLightDismissFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of $$('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  /* ================== WEB INSTALL API + BEFOREINSTALLPROMPT ================== */
  function setupInstallButton() {
    const installStrip = $('#installStrip');
    const installBtn = $('#installAppBtn');
    const dismissBtn = $('#dismissInstallBtn');
    if (!installStrip || !installBtn) return;

    const supportsWebInstall = typeof Navigator.prototype.install === 'function';
    let deferredInstallPrompt;

    if (supportsWebInstall) {
      installStrip.hidden = false;
    }

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      if (!supportsWebInstall) {
        installStrip.hidden = false;
      }
    });

    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        installStrip.hidden = true;
      });
    }

    installBtn.addEventListener('click', async () => {
      if (installBtn.getAttribute('aria-disabled') === 'true') return;
      installBtn.setAttribute('aria-disabled', 'true');

      try {
        if (supportsWebInstall) {
          await navigator.install();
          announceStatus('Aplikasi berjaya dipasang atau dibuka.');
          installStrip.hidden = true;
        } else if (deferredInstallPrompt) {
          const promptEvent = deferredInstallPrompt;
          deferredInstallPrompt = undefined;
          await promptEvent.prompt();
          const { outcome } = await promptEvent.userChoice;
          announceStatus(outcome === 'accepted' ? 'Aplikasi berjaya dipasang.' : 'Pemasangan dibatalkan.');
          if (!deferredInstallPrompt) {
            installStrip.hidden = true;
          }
        }
      } catch (error) {
        if (error && error.name === 'AbortError') {
          announceStatus('Pemasangan dibatalkan.');
        } else {
          announceStatus('Pemasangan tidak dapat dimulakan.');
          console.error(error);
        }
      } finally {
        installBtn.removeAttribute('aria-disabled');
      }
    });
  }

  /* ================== THEME, MASTHEAD, FOCUS & PROGRESS ================== */
  function applyTheme(theme, persist = true) {
    const valid = ['system', 'light', 'sepia', 'dark'].includes(theme) ? theme : 'light';
    state.theme = valid;

    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      if (valid === 'dark') meta.content = 'dark';
      else if (valid === 'light' || valid === 'sepia') meta.content = 'light';
      else meta.content = 'light dark';
    }

    document.documentElement.dataset.theme = valid;

    if (persist) {
      if (valid === 'light') safeStorageRemove(STORAGE_KEYS.theme);
      else safeStorageSet(STORAGE_KEYS.theme, valid);
    }

    $$('.theme-btn').forEach(b => {
      const isAct = b.dataset.theme === valid;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
  }

  function applyFontSize(px) {
    state.readerFontPx = Math.max(14, Math.min(24, px));
    safeStorageSet(STORAGE_KEYS.fontSize, String(state.readerFontPx));
    document.documentElement.style.setProperty('--reader-font', `${state.readerFontPx}px`);
    document.documentElement.style.setProperty('--ar-font', `${Number((state.readerFontPx * 1.32).toFixed(1))}px`);
  }

  function updateTopbarHeightVar() {
    const tb = $('.topbar');
    const h = tb ? Math.ceil(tb.getBoundingClientRect().height) : 108;
    document.documentElement.style.setProperty('--topbar-h', `${h}px`);
    return h;
  }

  function getStickyHeaderOffset() {
    return updateTopbarHeightVar() + 12;
  }

  function scrollToElementTop(el, behavior = 'smooth') {
    if (!el) return;
    const offset = getStickyHeaderOffset();
    const targetY = Math.max(0, window.scrollY + el.getBoundingClientRect().top - offset);
    const resolved = Math.abs(targetY - window.scrollY) > 2200 ? 'instant' : behavior;
    window.scrollTo({ top: targetY, behavior: resolved });
  }

  function scrollToReaderArticle(behavior = 'smooth') {
    const st = DATA.chapters[state.chIdx]?.subtopics[state.stIdx];
    const subCard = (state.viewScope === 'chapter' && st) ? $(`.subtopic-card[data-sub-id="${st.id}"]`, $('#readerContent')) : null;
    const target = subCard || $('#readerArticle') || $('#main-content');
    if (target) scrollToElementTop(target, behavior);
  }

  function syncViewScopeUI() {
    $$('#viewScopeToggle .seg-btn').forEach(x => x.classList.toggle('active', x.dataset.scope === state.viewScope));
  }

  function goHomeToFrontpage() {
    if (state.focusMode) toggleFocusMode(false);
    if (state.heroCompact) applyHeroCompact(false);
    if (state.activeTab !== 'reader') switchTab('reader');
    const resolved = window.scrollY > 2200 ? 'instant' : 'smooth';
    window.scrollTo({ top: 0, behavior: resolved });
  }

  function applyHeroCompact(compact) {
    state.heroCompact = Boolean(compact);
    safeStorageRemove(STORAGE_KEYS.heroCompact);
    $('#heroMasthead').classList.toggle('is-compact', state.heroCompact);
    const btn = $('#toggleHeroCompactBtn');
    if (btn) {
      btn.textContent = state.heroCompact ? 'Papar Pengenalan' : 'Lipat Pengenalan';
      btn.setAttribute('aria-expanded', state.heroCompact ? 'false' : 'true');
    }
  }

  function syncSectionFilterUI(section) {
    $$('#sectionSwitcher .ris-btn').forEach(x => x.classList.toggle('active', x.dataset.section === section));
    $$('#dockTiles .dock-tile').forEach(x => x.classList.toggle('active', x.dataset.section === section));
    const allBtn = $('#dockShowAllBtn');
    if (allBtn) allBtn.classList.toggle('active', section === 'all');
  }

  function selectSection(section, scrollToReader = false) {
    state.sectionFilter = section || 'all';
    safeStorageSet(STORAGE_KEYS.sectionFilter, state.sectionFilter);
    syncSectionFilterUI(state.sectionFilter);
    ensureValidReaderPosition();
    if (state.activeTab !== 'reader') switchTab('reader');
    renderSidebar();
    renderReader();
    if (scrollToReader) {
      scrollToElementTop($('#main-content'));
    }
  }

  function toggleFocusMode(force) {
    state.focusMode = typeof force === 'boolean' ? force : !state.focusMode;
    document.body.classList.toggle('focus-mode', state.focusMode);
    const btn = $('#focusModeBtn');
    btn.classList.toggle('active', state.focusMode);
    btn.setAttribute('aria-pressed', state.focusMode ? 'true' : 'false');
    if (state.focusMode && state.activeTab !== 'reader') {
      switchTab('reader');
    }
  }

  function updateScrollReadLine() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    $('#scrollReadLine').style.width = `${pct.toFixed(1)}%`;
  }

  function updateProgressUI() {
    const total = DATA.meta.totalSubtopics || 36;
    const done = state.readSubs.size;
    const pct = Math.round((done / total) * 100);
    $('#progressText').textContent = `${done} / ${total} Subtopik (${pct}%)`;
    $('#progressFill').style.width = `${pct}%`;
    const bar = $('#readingProgressBar');
    if (bar) bar.setAttribute('aria-valuenow', String(done));
    $('#bookmarkBadge').textContent = String(state.bookmarks.size);
    const activeSub = DATA.chapters[state.chIdx]?.subtopics[state.stIdx];
    if (activeSub && $('#heroActiveTitle')) {
      $('#heroActiveTitle').textContent = `${activeSub.num} · ${activeSub.title}`;
    }
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    $$('.tab-btn').forEach(b => {
      const active = b.dataset.tab === tabId;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      b.setAttribute('tabindex', active ? '0' : '-1');
      if (active) {
        b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
    });
    $$('.drawer-tab-btn').forEach(b => {
      const active = b.dataset.tab === tabId;
      b.classList.toggle('active', active);
      if (active) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
    if (tabId !== 'reader') {
      stopTTS();
      removeFloatingSearchToolbar();
    } else if (state.activeSearchQuery) {
      setTimeout(() => applySearchHighlightInReader({ skipScroll: true }), 40);
    }
    updateNavScrollHints();
    updateScrollReadLine();
  }

  function jumpToSubtopic(chIdx, stIdx, opts = {}) {
    const ch = DATA.chapters[chIdx];
    if (!ch || !ch.subtopics[stIdx]) return;
    if (state.sectionFilter !== 'all' && ch.section !== state.sectionFilter) {
      state.sectionFilter = 'all';
      safeStorageSet(STORAGE_KEYS.sectionFilter, 'all');
      syncSectionFilterUI('all');
    }
    if (!opts.preserveScope && state.viewScope !== 'single') {
      state.viewScope = 'single';
      safeStorageSet(STORAGE_KEYS.viewScope, 'single');
      syncViewScopeUI();
    }
    state.chIdx = chIdx;
    state.stIdx = stIdx;
    if (opts.fromSearch) state.activeMatchIdx = 0;
    safeStorageSet(STORAGE_KEYS.lastPos, JSON.stringify({ chIdx, stIdx }));
    switchTab('reader');
    renderSidebar();
    $('#sidebarTree')?.querySelector('.sidebar-sub-btn.active')?.scrollIntoView({ block: 'nearest' });
    renderReader(opts);
    closeMobileSidebar(false);
    if (!state.activeSearchQuery || !opts.fromSearch) {
      scrollToReaderArticle('smooth');
    }
  }

  /* ================== MOBILE & TABLET SIDEBAR DRAWER ================== */
  const mobileMq = window.matchMedia('(max-width: 1024px)');
  let lastSidebarTrigger = null;

  function setOutsideDrawerInert(isInert) {
    ['.install-strip', 'header.topbar', '#heroMasthead', '#main-content', '.app-footer'].forEach(sel => {
      const el = $(sel);
      if (el) el.inert = isInert;
    });
  }

  function syncSidebarMount() {
    const sidebar = $('#readerSidebar');
    const backdrop = $('#sidebarBackdrop');
    const layout = $('.reader-layout');
    const article = $('#readerArticle');
    if (!sidebar || !backdrop || !layout || !article) return;

    if (mobileMq.matches) {
      if (sidebar.parentElement !== document.body) {
        document.body.appendChild(backdrop);
        document.body.appendChild(sidebar);
      }
      sidebar.setAttribute('role', 'dialog');
      if (!sidebar.classList.contains('open')) {
        sidebar.inert = true;
      }
    } else {
      closeMobileSidebar(false);
      sidebar.removeAttribute('role');
      sidebar.removeAttribute('aria-modal');
      sidebar.inert = false;
      if (sidebar.parentElement !== layout) {
        layout.insertBefore(sidebar, article);
        layout.insertBefore(backdrop, article);
      }
    }
  }

  function syncDrawerTriggerStates(isOpen) {
    ['#headerMenuBtn', '#toggleSidebarBtn'].forEach(sel => {
      const btn = $(sel);
      if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  function openMobileSidebar(triggerEl) {
    const sidebar = $('#readerSidebar');
    const backdrop = $('#sidebarBackdrop');
    const closeBtn = $('#closeSidebarBtn');
    if (!sidebar || !backdrop) return;
    if (triggerEl instanceof Element) lastSidebarTrigger = triggerEl;
    if (mobileMq.matches) syncSidebarMount();
    sidebar.inert = false;
    sidebar.classList.add('open');
    backdrop.classList.remove('hidden');
    if (mobileMq.matches) {
      sidebar.setAttribute('aria-modal', 'true');
      setOutsideDrawerInert(true);
      document.body.classList.add('drawer-open');
    }
    syncDrawerTriggerStates(true);
    if (closeBtn) closeBtn.focus();
  }

  function closeMobileSidebar(restoreFocus = true) {
    const sidebar = $('#readerSidebar');
    const backdrop = $('#sidebarBackdrop');
    if (!sidebar || !backdrop) return;
    const wasOpen = sidebar.classList.contains('open');
    sidebar.classList.remove('open');
    sidebar.removeAttribute('aria-modal');
    backdrop.classList.add('hidden');
    setOutsideDrawerInert(false);
    document.body.classList.remove('drawer-open');
    if (mobileMq.matches) sidebar.inert = true;
    syncDrawerTriggerStates(false);
    const targetBtn = (lastSidebarTrigger && document.contains(lastSidebarTrigger))
      ? lastSidebarTrigger
      : ($('#headerMenuBtn') || $('#toggleSidebarBtn'));
    if (wasOpen && restoreFocus && targetBtn && mobileMq.matches) {
      targetBtn.focus();
    }
  }

  function setupDrawerSwipeGesture() {
    const sidebar = $('#readerSidebar');
    if (!sidebar) return;
    let startX = 0;
    let startY = 0;
    let tracking = false;
    sidebar.addEventListener('touchstart', (e) => {
      if (!mobileMq.matches || !sidebar.classList.contains('open') || e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });
    sidebar.addEventListener('touchend', (e) => {
      if (!tracking || e.changedTouches.length !== 1) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (dx < -56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        closeMobileSidebar(true);
      }
    }, { passive: true });
  }

  /* ================== READER & SIDEBAR ================== */
  function renderSidebar() {
    const q = normalizeSearchText($('#sidebarSearch').value);
    const tree = $('#sidebarTree');
    const htmlParts = [];

    DATA.chapters.forEach((ch, ci) => {
      if (state.sectionFilter !== 'all' && ch.section !== state.sectionFilter) return;
      const matchingSubs = ch.subtopics
        .map((st, si) => ({ st, si }))
        .filter(({ st }) => {
          if (!q) return true;
          return (
            normalizeSearchText(st.title).includes(q) ||
            normalizeSearchText(st.titleAr).includes(q) ||
            normalizeSearchText(st.num).includes(q) ||
            String(st.page).includes(q) ||
            String(st.fihrisNo).includes(q)
          );
        });
      if (matchingSubs.length === 0) return;

      htmlParts.push(`
        <div class="sidebar-chap-group">
          <button type="button" class="sidebar-chap-btn" data-jump-ch="${ci}">
            <span>${escHtml(ch.sectionLabel)}</span>
            <span>(${matchingSubs.length})</span>
          </button>
          <div class="sidebar-sub-list">
            ${matchingSubs.map(({ st, si }) => {
              const isAct = ci === state.chIdx && si === state.stIdx;
              const isRead = state.readSubs.has(st.id);
              const isBm = state.bookmarks.has(st.id);
              return `
                <button type="button" class="sidebar-sub-btn ${isAct ? 'active' : ''}" data-ch="${ci}" data-st="${si}">
                  <span><span class="sub-num-tag">${escHtml(st.num)}</span> ${escHtml(st.title)}</span>
                  <span class="sub-icons">
                    <span class="sub-page-tag">hlm.${st.page}</span>
                    ${isBm ? svgIcon('i-bookmark', 'ic ic-sm') : ''}
                    ${isRead ? svgIcon('i-check', 'ic ic-sm') : ''}
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `);
    });

    tree.innerHTML = htmlParts.join('') || '<p style="font-size:0.85rem;color:var(--text-muted);">Tiada subtopik sepadan.</p>';
    tree.querySelectorAll('.sidebar-sub-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        jumpToSubtopic(parseInt(btn.dataset.ch, 10), parseInt(btn.dataset.st, 10));
      });
    });
    tree.querySelectorAll('.sidebar-chap-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        jumpToSubtopic(parseInt(btn.dataset.jumpCh, 10), 0);
      });
    });
  }

  function renderSubtopicBlockHtml(ch, st) {
    const totalBlocks = Math.max(st.blocks.length, st.arabicBlocks.length);
    const blocksHtml = Array.from({ length: totalBlocks }, (_, bi) => {
      const b = st.blocks[bi] || { type: st.arabicBlocks[bi]?.type || 'p', text: '' };
      const ab = st.arabicBlocks[bi] || { type: b.type, ar: '' };
      const isHead = b.type === 'h3' || ab.type === 'h3';
      const isQuote = b.type === 'quote' || ab.type === 'quote';
      const isPoem = b.type === 'poem' || ab.type === 'poem';
      const rowCls = [
        'block-row',
        state.langMode === 'parallel' ? 'parallel-grid' : '',
        isQuote ? 'is-quote' : '',
        isHead ? 'is-heading' : '',
        isPoem ? 'is-poem' : '',
      ].filter(Boolean).join(' ');
      const blockDomId = `blk-${st.id}-${bi}`;

      const colCls = `${isHead ? 'is-h3' : ''} ${isQuote ? 'is-quote' : ''} ${isPoem ? 'is-poem' : ''}`.trim();
      const isParallel = state.langMode === 'parallel';

      const bmText = String(b.text || '');
      const bmBodyHtml = bmText
        ? (isHead
            ? `<h3>${formatMalayText(bmText, { hideInlineQuran: isParallel })}</h3>`
            : formatMalayText(bmText, { hideInlineQuran: isParallel }))
        : '<span class="phase1-bm-placeholder" style="color:var(--text-muted);font-size:0.84rem;font-style:italic;">[Fasa 1: Teks Arab penuh tersedia · Terjemahan penuh BM pada Fasa 2]</span>';

      const bmHtml = state.langMode !== 'arabic'
        ? `<div class="bm-col ${colCls}">${bmBodyHtml}</div>`
        : '';

      const arHtml = state.langMode !== 'malay'
        ? `<div class="ar-col ${colCls}" dir="rtl" lang="ar">
             <div>${isHead ? `<h3>${formatArabicText(ab.ar)}</h3>` : formatArabicText(ab.ar)}</div>
             <button type="button" class="ar-speak-btn" data-speak-text="${escHtml(ab.ar)}" data-speak-block="${blockDomId}">
               ${svgIcon('i-volume', 'ic ic-sm')} Dengar
             </button>
           </div>`
        : '';

      return `<div class="${rowCls}" id="${blockDomId}">${bmHtml}${arHtml}</div>`;
    }).join('');

    const titleArHtml = state.showTashkil ? escHtml(st.titleAr) : escHtml(stripTashkil(st.titleAr));
    const fnCount = (st.footnoteNums || []).length;
    const isScaffold = st.status === 'scaffold' || st.status === 'phase1';
    const isIntisariOpen = state.showAllIntisari || state.openIntisariIds.has(st.id);

    return `
      <section class="subtopic-card" data-sub-id="${escHtml(st.id)}">
        <div class="subtopic-head">
          <span class="risalah-pill">${escHtml(ch.sectionLabel)} · Fihris #${st.fihrisNo} · hlm. ${st.page}</span>
          <h2 class="subtopic-title-bm">${escHtml(st.num)} · ${escHtml(st.title)}</h2>
          ${st.titleAr ? `<p class="subtopic-title-ar" dir="rtl" lang="ar">${titleArHtml}</p>` : ''}
          <div class="subtopic-meta">
            <span>Halaman buku asal: <strong>hlm. ${st.page}</strong></span>
            <span>${st.wordCount > 0 ? `${st.wordCount.toLocaleString()} perkataan` : 'Slot Struktur Sedia'}</span>
            <span>${fnCount} nota kaki takhrij</span>
            <button type="button" class="sub-intisari-btn ${isIntisariOpen ? 'active' : ''}" data-toggle-intisari="${escHtml(st.id)}" aria-expanded="${isIntisariOpen ? 'true' : 'false'}" aria-controls="intisari-${escHtml(st.id)}">
              ${svgIcon('i-file', 'ic ic-sm')} Intisari &amp; Ringkasan Topik
            </button>
            <button type="button" class="ar-speak-btn" data-speak-sub="${escHtml(st.id)}">
              ${svgIcon('i-volume', 'ic ic-sm')} Baca Tajuk &amp; Teks Arab
            </button>
          </div>
        </div>
        <div class="subtopic-intisari-box" id="intisari-${escHtml(st.id)}" ${isIntisariOpen ? '' : 'hidden'}>
          <div class="intisari-head">
            <strong>Intisari &amp; Ringkasan Subtopik ${escHtml(st.num)}</strong>
            <span>Fihris #${st.fihrisNo} · hlm. ${st.page}</span>
          </div>
          <p class="intisari-summary">${formatRichSnippet(st.summary)}</p>
          ${(st.keyPoints || []).length ? `
            <ul class="intisari-points">
              ${st.keyPoints.map(kp => `<li>${formatRichSnippet(kp)}</li>`).join('')}
            </ul>
          ` : ''}
        </div>
        <div class="subtopic-blocks">${blocksHtml}</div>
        ${isScaffold ? `
          <div class="scaffold-note">
            <strong>Status Fasa 1 PWA:</strong> Teks penuh Arab bagi entri Fihris #${st.fihrisNo} (hlm. ${st.page}) telah dimuatkan daripada <code>sumber_arab/</code>. Semakan tasykil penuh serta terjemahan Melayu perenggan demi perenggan akan disempurnakan pada Fasa 2.
          </div>
        ` : ''}
      </section>
    `;
  }

  function renderReader(opts = {}) {
    ensureValidReaderPosition();
    const ch = DATA.chapters[state.chIdx];
    const st = ch.subtopics[state.stIdx];
    safeStorageSet(STORAGE_KEYS.lastPos, JSON.stringify({ chIdx: state.chIdx, stIdx: state.stIdx }));

    const container = $('#readerContent');
    let readerHtml = '';
    if (state.viewScope === 'chapter') {
      readerHtml = ch.subtopics.map(item => renderSubtopicBlockHtml(ch, item)).join('');
    } else {
      readerHtml = renderSubtopicBlockHtml(ch, st);
    }

    const isAtEndOfChapter = state.viewScope === 'chapter' || state.stIdx === ch.subtopics.length - 1;
    if (isAtEndOfChapter) {
      readerHtml += renderChapterEndQuizSection(ch);
    }
    container.innerHTML = readerHtml;

    bindReaderQuizEvents(container, ch);

    container.querySelectorAll('.fn-sup-btn').forEach(btn => {
      btn.addEventListener('click', () => openFootnoteModal(parseInt(btn.dataset.fn, 10)));
    });

    container.querySelectorAll('[data-toggle-intisari]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.toggleIntisari;
        const box = document.getElementById(`intisari-${sid}`);
        if (!box) return;
        const nextOpen = box.hidden;
        box.hidden = !nextOpen;
        btn.classList.toggle('active', nextOpen);
        btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        if (nextOpen) state.openIntisariIds.add(sid);
        else state.openIntisariIds.delete(sid);
      });
    });

    container.querySelectorAll('[data-speak-text]').forEach(btn => {
      btn.addEventListener('click', () => {
        speakArabicQueue([{ text: btn.dataset.speakText, blockId: btn.dataset.speakBlock, audioKey: btn.dataset.speakBlock }]);
      });
    });

    container.querySelectorAll('[data-speak-sub]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.speakSub;
        const found = getFlatSubtopics('all').find(x => x.st.id === sid);
        if (found) {
          const queue = [];
          if (found.st.titleAr) queue.push({ text: found.st.titleAr, blockId: null, audioKey: `title-${found.st.id}` });
          found.st.arabicBlocks.forEach((a, bi) => {
            if (a.ar) queue.push({ text: a.ar, blockId: `blk-${found.st.id}-${bi}`, audioKey: `blk-${found.st.id}-${bi}` });
          });
          speakArabicQueue(queue);
        }
      });
    });

    const flat = getFlatSubtopics(state.sectionFilter);
    const curPos = flat.findIndex(x => x.chIdx === state.chIdx && x.stIdx === state.stIdx);
    const prevBtn = $('#prevSubBtn');
    const nextBtn = $('#nextSubBtn');
    prevBtn.disabled = curPos <= 0;
    nextBtn.disabled = curPos < 0 || curPos >= flat.length - 1;
    prevBtn.onclick = () => curPos > 0 && jumpToSubtopic(flat[curPos - 1].chIdx, flat[curPos - 1].stIdx);
    nextBtn.onclick = () => curPos < flat.length - 1 && jumpToSubtopic(flat[curPos + 1].chIdx, flat[curPos + 1].stIdx);

    const isRead = state.readSubs.has(st.id);
    const readBtn = $('#markReadBtn');
    readBtn.innerHTML = `${svgIcon('i-check')} ${isRead ? 'Sudah Dibaca' : 'Tandakan Selesai'}`;
    readBtn.classList.toggle('active', isRead);

    const isBm = state.bookmarks.has(st.id);
    const bmBtn = $('#bookmarkSubBtn');
    bmBtn.innerHTML = `${svgIcon('i-bookmark')} ${isBm ? 'Ditandakan' : 'Tanda'}`;
    bmBtn.classList.toggle('active', isBm);

    updateProgressUI();
    updateScrollReadLine();
    if (state.activeSearchQuery && state.activeTab === 'reader') {
      applySearchHighlightInReader(opts);
    } else {
      removeFloatingSearchToolbar();
    }
  }

  /* ================== SUMMARY TAB & CHAPTER SUMMARY MODAL ================== */
  function openChapterSummaryModal(targetChIdx = state.chIdx) {
    const ch = DATA.chapters[targetChIdx] || DATA.chapters[0];
    const body = $('#chapterSummaryModalBody');
    const titleEl = $('#chapterSummaryModalTitle');
    if (!ch || !body) return;
    const cs = ch.chapterSummary;
    if (titleEl) titleEl.innerHTML = `${svgIcon('i-file', 'ic')} Rumusan Umum · ${escHtml(ch.sectionLabel)}`;
    const arHead = ch.arabicTitle
      ? `<p class="card-ar" dir="rtl" lang="ar">${escHtml(state.showTashkil ? ch.arabicTitle : stripTashkil(ch.arabicTitle))}</p>`
      : '';
    body.innerHTML = `
      <div class="peradaban-intro-card">
        <div class="peradaban-badge">${escHtml(ch.sectionLabel)} · ${ch.subtopics.length} Subtopik · hlm. ${escHtml(ch.pageRange || '')}</div>
        <h2>${escHtml(ch.title)}</h2>
        ${arHead}
        ${cs ? `<p>${formatRichSnippet(cs.overview)}</p>` : ''}
      </div>
      ${cs?.highlights?.length ? `
        <div class="peradaban-domain-card" style="margin-bottom:0.9rem;">
          <h3>Teras &amp; Rumusan Utama Fasal</h3>
          <ul style="margin-top:0.5rem;">
            ${cs.highlights.map(h => `<li>${formatRichSnippet(h)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}
      ${cs?.takeaway ? `
        <div class="peradaban-keys-box">
          <h3>Nilai Praktikal &amp; Hala Tuju</h3>
          <p style="margin:0; font-size:0.9rem; line-height:1.6;">${formatRichSnippet(cs.takeaway)}</p>
        </div>
      ` : ''}
      <div class="chapter-sum-actions">
        <button type="button" class="ctrl-btn primary" id="modalOpenSummaryTabBtn">Lihat Semua ${ch.subtopics.length} Intisari Subtopik Fasal Ini</button>
      </div>
    `;
    $('#modalOpenSummaryTabBtn')?.addEventListener('click', () => {
      closeDialog($('#chapterSummaryModal'));
      $('#summaryFilterSelect').value = `ch-${targetChIdx}`;
      state.summaryF36Part = 'p1';
      switchTab('summary');
      renderSummary();
      scrollToElementTop($('#main-content'));
    });
    openDialog($('#chapterSummaryModal'));
  }

  function renderChapterSummaryCard(ch, ci, showJumpBtn = true) {
    const cs = ch.chapterSummary;
    if (!cs) return '';
    const overview = cs.overview || cs.thesis || '';
    const points = Array.isArray(cs.highlights) ? cs.highlights : (Array.isArray(cs.pillars) ? cs.pillars : []);
    const takeaway = cs.takeaway || cs.kunciAmal || '';
    const arHead = ch.arabicTitle
      ? `<p class="card-ar" dir="rtl" lang="ar">${escHtml(state.showTashkil ? ch.arabicTitle : stripTashkil(ch.arabicTitle))}</p>`
      : '';
    return `
      <article class="chapter-sum-card">
        <div class="module-num">${escHtml(ch.sectionLabel)} · ${ch.subtopics.length} Subtopik · hlm. ${escHtml(ch.pageRange || '')}</div>
        <h3>${escHtml(ch.title)}</h3>
        ${arHead}
        <p class="chapter-sum-overview">${formatRichSnippet(overview)}</p>
        <ul class="chapter-sum-points">
          ${points.map(h => `<li>${formatRichSnippet(h)}</li>`).join('')}
        </ul>
        <div class="chapter-sum-takeaway"><strong>Rumusan Nilai:</strong> ${formatRichSnippet(takeaway)}</div>
        <div class="chapter-sum-actions">
          ${showJumpBtn ? `<button type="button" class="ctrl-btn primary" data-sum-mode="ch-${ci}">Intisari ${ch.subtopics.length} Subtopik</button>` : ''}
          <button type="button" class="ctrl-btn" data-jump-ch="${ci}" data-jump-st="0">Buka Fasal di Pembaca</button>
        </div>
      </article>
    `;
  }

  function initSummaryFilter() {
    const sel = $('#summaryFilterSelect');
    const pillsEl = $('#summaryQuickPills');
    const opts = [
      `<option value="exec" selected>Rumusan Umum 9 Bahagian &amp; 4 Teras Utama</option>`,
      `<option value="all-subtopics">Semua ${DATA.meta.totalSubtopics} Intisari Subtopik (Fihris #1–#36)</option>`,
    ];
    DATA.chapters.forEach((ch, ci) => {
      opts.push(`<option value="ch-${ci}">${escHtml(ch.sectionLabel)} — Rumusan &amp; ${ch.subtopics.length} Subtopik</option>`);
    });
    sel.innerHTML = opts.join('');
    sel.addEventListener('change', () => {
      state.summaryF36Part = 'p1';
      renderSummary();
    });

    if (pillsEl) {
      const pills = [
        { val: 'exec', label: 'Rumusan 9 Bahagian' },
        ...DATA.chapters.map((ch, ci) => ({
          val: `ch-${ci}`,
          label: `${ch.sectionLabel.split('·')[0].trim()} (${ch.subtopics.length})`,
        })),
        { val: 'all-subtopics', label: `Semua ${DATA.meta.totalSubtopics} Subtopik` },
      ];
      pillsEl.innerHTML = pills.map(p =>
        `<button type="button" class="summary-pill-btn ${p.val === 'exec' ? 'active' : ''}" data-sum-pill="${p.val}">${escHtml(p.label)}</button>`
      ).join('');
      pillsEl.querySelectorAll('[data-sum-pill]').forEach(btn => {
        btn.addEventListener('click', () => {
          sel.value = btn.dataset.sumPill;
          state.summaryF36Part = 'p1';
          renderSummary();
        });
      });
    }
  }

  function renderSummary() {
    const mode = $('#summaryFilterSelect').value || 'exec';
    const box = $('#summaryContainer');
    const footerNav = $('#summaryFooterNav');
    const ex = DATA.executiveSummary;
    const isSplitF36 = false;
    const f36Part = 'all';

    $$('#summaryQuickPills .summary-pill-btn').forEach(b => b.classList.toggle('active', b.dataset.sumPill === mode));

    let html = '';
    if (mode === 'exec') {
      html += `
        <div class="exec-banner">
          <h3>${escHtml(ex.title)}</h3>
          <p>${formatRichSnippet(ex.intro)}</p>
          <div class="pillars-grid">
            ${ex.pillars.map(p => `
              <div class="pillar-card">
                <div class="pillar-code">${escHtml(p.code)}</div>
                <h4>${escHtml(p.title)}</h4>
                <p>${escHtml(p.desc)}</p>
              </div>
            `).join('')}
          </div>
          ${DATA.peradaban ? `
            <div class="exec-umkn-callout">
              <div>
                <strong>Sumbangan Utama kepada Ummah Fadhilah (UM), Kuasa Nasional (KN) &amp; Peradaban Baru Islam (PBI)</strong>
                <span>Lihat pemetaan peranan buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm dalam membina umat pertengahan, ketahanan institusi, dan tajdid peradaban.</span>
              </div>
              <button type="button" class="ctrl-btn primary" id="execOpenPeradabanBtn">${svgIcon('i-globe', 'ic ic-sm')} Terokai UM · KN · PBI</button>
            </div>
          ` : ''}
        </div>
        <h3 class="sub-section-title">1. Rumusan &amp; Ringkasan Umum Bahagian (Mukadimah, Juzuk 1–3 &amp; Sumber)</h3>
        <div class="chapter-summary-grid">
          ${DATA.chapters.map((ch, ci) => renderChapterSummaryCard(ch, ci, true)).join('')}
        </div>
        <h3 class="sub-section-title">2. Contoh Intipati Subtopik Pembuka (Pilih Bahagian di atas untuk semua Intisari)</h3>
      `;
    } else if (mode.startsWith('ch-')) {
      const ci = parseInt(mode.split('-')[1], 10);
      const targetCh = DATA.chapters[ci];
      if (targetCh) {
        const partPills = isSplitF36 ? `
          <div class="summary-pills-row" id="summaryF36SubPills" style="margin:0 0 0.95rem;">
            <button type="button" class="summary-pill-btn ${f36Part === 'p1' ? 'active' : ''}" data-sum-f36part="p1">Bahagian (I) · Subtopik 36.1–36.32 (/32)</button>
            <button type="button" class="summary-pill-btn ${f36Part === 'p2' ? 'active' : ''}" data-sum-f36part="p2">Bahagian (II) · Subtopik 36.33–36.64 (/32)</button>
            <button type="button" class="summary-pill-btn ${f36Part === 'all' ? 'active' : ''}" data-sum-f36part="all">Semua Fasal 36 (64 Entri)</button>
          </div>
        ` : '';
        const partHeadingSuffix = isSplitF36
          ? (f36Part === 'p1' ? ' — Bahagian (I) · 32 Entri' : (f36Part === 'p2' ? ' — Bahagian (II) · 32 Entri' : ''))
          : '';
        html += `
          <h3 class="sub-section-title">1. Rumusan Umum ${escHtml(targetCh.sectionLabel)}</h3>
          <div style="margin-bottom:1.35rem;">
            ${renderChapterSummaryCard(targetCh, ci, false)}
          </div>
          <h3 class="sub-section-title" id="summarySubHeading">2. Ringkasan &amp; Intipati Setiap Subtopik (${targetCh.subtopics.length} Entri${partHeadingSuffix})</h3>
          ${partPills}
        `;
      }
    } else {
      html += `<h3 class="sub-section-title">Semua ${DATA.meta.totalSubtopics} Ringkasan &amp; Intipati Subtopik Buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm</h3>`;
    }

    const items = [];
    DATA.chapters.forEach((ch, ci) => {
      if (mode.startsWith('ch-') && `ch-${ci}` !== mode) return;
      if (mode === 'exec' && ci > 0) return;
      ch.subtopics.forEach((st, si) => {
        if (mode === 'exec' && si >= 6) return;
        if (isSplitF36) {
          if (f36Part === 'p1' && si >= 32) return;
          if (f36Part === 'p2' && si < 32) return;
        }
        items.push({ ch, ci, st, si });
      });
    });

    html += `
      <div class="summary-grid">
        ${items.map(({ ch, ci, st, si }) => `
          <article class="card-box">
            <div class="module-num">${escHtml(ch.sectionLabel)} · Fihris #${st.fihrisNo} · hlm. ${st.page}</div>
            <h3>${escHtml(st.num)} · ${escHtml(st.title)}</h3>
            <p class="card-ar" dir="rtl" lang="ar">${escHtml(state.showTashkil ? st.titleAr : stripTashkil(st.titleAr))}</p>
            <p>${formatRichSnippet(st.summary)}</p>
            ${(st.keyPoints || []).length ? `
              <ul class="intisari-points" style="margin:0 0 0.75rem;">
                ${st.keyPoints.map(kp => `<li>${formatRichSnippet(kp)}</li>`).join('')}
              </ul>
            ` : ''}
            <button type="button" class="ctrl-btn primary" data-jump-ch="${ci}" data-jump-st="${si}">Buka di Pembaca</button>
          </article>
        `).join('')}
      </div>
    `;

    box.innerHTML = html;
    $('#execOpenPeradabanBtn')?.addEventListener('click', openPeradabanModal);
    box.querySelectorAll('[data-sum-f36part]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.summaryF36Part = btn.dataset.sumF36part;
        renderSummary();
      });
    });
    box.querySelectorAll('[data-sum-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        $('#summaryFilterSelect').value = btn.dataset.sumMode;
        state.summaryF36Part = 'p1';
        renderSummary();
        scrollToElementTop($('#summaryQuickPills') || $('#main-content'));
      });
    });
    box.querySelectorAll('[data-jump-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
        jumpToSubtopic(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt, 10));
      });
    });

    if (footerNav) {
      const prevBtn = isSplitF36 && f36Part === 'p2'
        ? `<button type="button" class="nav-sub-btn" id="summaryPrevPartBtn">${svgIcon('i-arrow-l', 'ic')} Bahagian (I) · 36.1–36.32</button>`
        : '';
      const nextBtn = isSplitF36 && f36Part === 'p1'
        ? `<button type="button" class="nav-sub-btn" id="summaryNextPartBtn">Bahagian (II) · 36.33–36.64 ${svgIcon('i-arrow-r', 'ic')}</button>`
        : '';
      footerNav.innerHTML = `
        ${prevBtn}
        <button type="button" class="ctrl-btn panel-home-btn" id="summaryPanelHomeBtn" title="Kembali ke Paparan Utama &amp; Frontpage Pengenalan" aria-label="Kembali ke Paparan Utama (Home)">
          ${svgIcon('i-home', 'ic')} Home
        </button>
        ${nextBtn}
      `;
      $('#summaryPrevPartBtn')?.addEventListener('click', () => {
        state.summaryF36Part = 'p1';
        renderSummary();
        scrollToElementTop($('#summarySubHeading') || $('#summaryQuickPills') || $('#main-content'));
      });
      $('#summaryNextPartBtn')?.addEventListener('click', () => {
        state.summaryF36Part = 'p2';
        renderSummary();
        scrollToElementTop($('#summarySubHeading') || $('#summaryQuickPills') || $('#main-content'));
      });
      $('#summaryPanelHomeBtn')?.addEventListener('click', goHomeToFrontpage);
    }
  }

  /* ================== MODULES & INFOGRAPHICS TAB ================== */
  function openLightbox(idx) {
    const inf = DATA.infographics[idx];
    if (!inf) return;
    state.lightboxTarget = inf;
    $('#lightboxTitle').textContent = inf.title;
    const img = $('#lightboxImg');
    img.src = inf.src;
    img.alt = inf.title;
    $('#lightboxCaption').innerHTML = formatRichSnippet(inf.caption);
    const jumpBtn = $('#lightboxJumpBtn');
    if (jumpBtn) jumpBtn.hidden = typeof inf.targetCh !== 'number';
    openDialog($('#lightboxModal'));
  }

  function renderInfographics() {
    const modGrid = $('#modulesGrid');
    modGrid.innerHTML = DATA.modules.map(m => `
      <article class="card-box">
        <div class="module-num">MODUL ${escHtml(m.num)} · ${escHtml(m.pages)}</div>
        <h3>${escHtml(m.title)}</h3>
        <p>${escHtml(m.desc)}</p>
        <button type="button" class="ctrl-btn primary" data-jump-ch="${m.targetCh}" data-jump-st="${m.targetSt}">Terokai Bahagian</button>
      </article>
    `).join('');

    modGrid.querySelectorAll('[data-jump-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
        jumpToSubtopic(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt, 10));
      });
    });

    const postersGrid = $('#postersGrid');
    if (!DATA.infographics.length) {
      postersGrid.innerHTML = '<div class="empty-state">Belum ada poster infografik dimuatkan ke dalam struktur ini. Fail grafik kelak boleh ditempatkan di folder <code>images/</code> dan didaftarkan dalam <code>data.js</code> serta <code>sw.js</code>.</div>';
      return;
    }

    postersGrid.innerHTML = DATA.infographics.map((inf, idx) => `
      <article class="card-box">
        <img src="${escHtml(inf.src)}" alt="${escHtml(inf.title)}" loading="lazy" />
        <h3>${escHtml(inf.title)}</h3>
        <p>${formatRichSnippet(inf.caption)}</p>
        <button type="button" class="ctrl-btn" data-open-lightbox="${idx}">Zum Penuh</button>
      </article>
    `).join('');

    postersGrid.querySelectorAll('[data-open-lightbox]').forEach(btn => {
      btn.addEventListener('click', () => openLightbox(parseInt(btn.dataset.openLightbox, 10)));
    });
  }

  /* ================== UM · KN · PBI MODAL ================== */
  function renderPeradabanModal() {
    const body = $('#peradabanModalBody');
    const p = DATA.peradaban;
    if (!body || !p) return;
    body.innerHTML = `
      <div class="peradaban-intro-card">
        <div class="peradaban-badge">${escHtml(p.badge)}</div>
        <h2>${escHtml(p.title)}</h2>
        <p style="font-weight:600; color:var(--text-muted); margin-top:0;">${escHtml(p.subtitle)}</p>
        <hr style="border:none; border-top:1px solid var(--border); margin:0.75rem 0;" />
        <h3 style="margin:0 0 0.35rem; font-size:1rem; color:var(--primary);">${escHtml(p.positioning.heading)}</h3>
        ${p.positioning.paragraphs.map(para => `<p>${formatRichSnippet(para)}</p>`).join('')}
      </div>
      <div class="peradaban-domains-grid">
        ${p.domains.map(dom => `
          <article class="peradaban-domain-card">
            <div class="module-num">${escHtml(dom.code)}</div>
            <h3>${escHtml(dom.title)}</h3>
            <div class="peradaban-domain-focus">${escHtml(dom.focus)}</div>
            <ul>
              ${dom.points.map(pt => `<li>${formatRichSnippet(pt)}</li>`).join('')}
            </ul>
          </article>
        `).join('')}
      </div>
      <div class="peradaban-keys-box">
        <h3>Kunci Amal Pejuang, Pentadbir &amp; Murabbi</h3>
        <ul>
          ${p.actionKeys.map(k => `<li>${formatRichSnippet(k)}</li>`).join('')}
        </ul>
      </div>
      ${p.wasatiyyah ? `
      <div class="peradaban-intro-card" style="margin-top:0.9rem;border-left:4px solid var(--gold-bright);">
        <h3 style="margin:0 0 0.35rem; font-size:1rem; color:var(--primary);">${escHtml(p.wasatiyyah.heading)}</h3>
        ${p.wasatiyyah.paragraphs.map(para => `<p>${formatRichSnippet(para)}</p>`).join('')}
      </div>` : ''}
      <div class="doc-download-row" style="margin-top:0.25rem;">
        <a href="./Gagasan_Ummah_Fadhilah_Kuasa_Nasional_dan_PBI.pdf" target="_blank" rel="noopener" class="doc-pill-btn gold">
          ${svgIcon('i-file', 'ic ic-sm')}
          <span><strong>Dokumen Am PDF (.pdf · 425 KB)</strong><small>Gagasan Ummah Fadhilah, Kuasa Nasional &amp; Peradaban Baru Islam</small></span>
        </a>
      </div>
      <div class="panel-footer-nav panel-footer-modal">
        <button type="button" class="ctrl-btn" id="peradabanHomeBtn" title="Tutup &amp; Kembali ke Paparan Utama (Home)" aria-label="Kembali ke Paparan Utama (Home)">
          ${svgIcon('i-home', 'ic')} Home
        </button>
      </div>
    `;
    $('#peradabanHomeBtn')?.addEventListener('click', () => {
      closeDialog($('#peradabanModal'));
      goHomeToFrontpage();
    });
  }

  function openPeradabanModal() {
    renderPeradabanModal();
    openDialog($('#peradabanModal'));
  }

  /* ================== KAEDAH TRANSLITERASI MODAL ================== */
  const TRANSLIT_CONSONANTS = [
    ['ا / أ / إ', '— (awal) / ’', 'Aḥmad, Islām, al-Qur’ān, al-Rā’id'],
    ['ب', 'b', 'bāb, al-Baṣrī, tab‘iyyah'],
    ['ت', 't', 'taqwīm, taqrīr, tarbiyah / tarbiah'],
    ['ث', 'th', 'al-thawāb, īthār, ḥadīth'],
    ['ج', 'j', 'jihād, al-Jawzī, ijtihād'],
    ['ح', 'ḥ', 'Muḥammad, ḥikmah, iḥsān'],
    ['خ', 'kh', 'Khāṭir, al-Khuldī, akhlāq'],
    ['د', 'd', 'da‘wah, ‘Ādil, maydānī'],
    ['ذ', 'dh', 'al-dhāt, dhawq, Ustādh, al-nadhīr'],
    ['ر', 'r', 'al-Rāsyid, risālah, rabbāniyyah'],
    ['ز', 'z', 'zuhd, zakāt, al-zād'],
    ['س', 's', 'sunnah, al-Sīsī, istinbāṭ'],
    ['ش', 'sy', 'Asy-Syeikh, al-Syuwaikh, syūrā, syarak'],
    ['ص', 'ṣ', 'Ṣayd al-Khāṭir, ṣunnā‘ al-ḥayāh, ṣabr'],
    ['ض', 'ḍ', 'raḍiyallāhu ‘anhu, Faḍā’iḥ, nabḍ, wamḍ'],
    ['ط', 'ṭ', 'al-ṭā‘ah, al-Munṭalaq, ‘Aṭā’, nataṭawwar'],
    ['ظ', 'ẓ', 'Mawā‘iẓ, naẓariyyah, al-ẓāhir'],
    ['ع', '‘', '‘Abīr, Khayāl, Ḥubb, Muḥārib'],
    ['غ', 'gh', 'maghbūn, al-gharībah, ghāyah'],
    ['ف', 'f', 'fiqh, al-Fatḥ, Fāris, futūr'],
    ['ق', 'q', 'taqwīm, taqrīr, al-Qalam, qanā‘ah'],
    ['ك', 'k', 'al-Kīlānī, kalimah, kanzī'],
    ['ل', 'l', 'al-layl, salaf, lughah'],
    ['م', 'm', 'maydānī, murū’ah, mu‘allim'],
    ['ن', 'n', 'nafs, naḥw, al-naṣīḥah'],
    ['هـ', 'h', 'himmah, hijrah, hidāyah'],
    ['و', 'w', 'waḥy, awlawiyyāt, wujūb'],
    ['ي', 'y', 'ḥayāt, ījābiyyah, maydānī'],
    ['ة', 'h / t', 'risālah (waqaf) · rabbāniyyat al-ta‘līm (iḍāfah)'],
    ['ء', '’', 'Rasā’il, murū’ah, ‘ulamā’, ‘Aṭā’'],
  ];

  function renderTranslitModal() {
    const body = $('#translitModalBody');
    if (!body) return;
    const half = Math.ceil(TRANSLIT_CONSONANTS.length / 2);
    const colA = TRANSLIT_CONSONANTS.slice(0, half);
    const colB = TRANSLIT_CONSONANTS.slice(half);
    const renderRows = (rows) => rows.map(([ar, rumi, ex]) => `
      <tr>
        <td class="translit-ar-glyph" dir="rtl" lang="ar">${escHtml(ar)}</td>
        <td><span class="translit-rumi-code">${escHtml(rumi)}</span></td>
        <td><em>${escHtml(ex)}</em></td>
      </tr>
    `).join('');

    body.innerHTML = `
      <div class="translit-intro">
        <h2>Piawaian Transliterasi Arab–Rumi <em>Buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm</em></h2>
        <p>Aplikasi ini menggunakan sistem transliterasi ilmiah <strong>Akademik Nusantara / JAKIM–DBP</strong> (berasaskan jadual Library of Congress dengan penyesuaian konsonan Melayu seperti <strong>sy</strong> bagi <em>ش</em>), supaya bacaan sebutan istilah Arab, nama tokoh ulama serta judul kitab dan buku kekal tepat serta seragam dari Mukadimah hingga Juzuk 3.</p>
      </div>

      <section class="translit-section" aria-label="Jadual Huruf Konsonan Arab">
        <h3 class="translit-section-title">${svgIcon('i-glossary', 'ic sm')} 1. Jadual Padanan Konsonan Arab – Rumi (30 Huruf &amp; Tanda)</h3>
        <div class="translit-two-col">
          <div class="translit-table-wrap">
            <table class="translit-table">
              <thead><tr><th>Huruf</th><th>Rumi</th><th>Contoh dalam Aplikasi</th></tr></thead>
              <tbody>${renderRows(colA)}</tbody>
            </table>
          </div>
          <div class="translit-table-wrap">
            <table class="translit-table">
              <thead><tr><th>Huruf</th><th>Rumi</th><th>Contoh dalam Aplikasi</th></tr></thead>
              <tbody>${renderRows(colB)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="translit-section" aria-label="Vokal, Mad, Diftong dan Syaddah">
        <h3 class="translit-section-title">${svgIcon('i-book', 'ic sm')} 2. Vokal Pendek, Vokal Panjang (Mad), Diftong &amp; Syaddah</h3>
        <div class="translit-table-wrap">
          <table class="translit-table">
            <thead><tr><th>Kategori</th><th>Tanda / Gabungan</th><th>Padanan Rumi</th><th>Contoh Penggunaan</th></tr></thead>
            <tbody>
              <tr><td>Vokal Pendek</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">فَتْحَة · كَسْرَة · ضَمَّة</span></td><td><span class="translit-rumi-code">a · i · u</span></td><td><em>ḥakam, ‘ilm, zuhd</em></td></tr>
              <tr><td>Vokal Panjang (Mad)</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">ا / ى · ي · و</span></td><td><span class="translit-rumi-code">ā · ī · ū</span></td><td><em>risālah, Taqrīr, murū’ah</em></td></tr>
              <tr><td>Diftong</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">ـَوْ · ـَيْ</span></td><td><span class="translit-rumi-code">aw · ay</span></td><td><em>dhawq, awlawiyyāt, al-‘Ayn, maydānī</em></td></tr>
              <tr><td>Syaddah / Tasydīd</td><td>Huruf berganda</td><td><span class="translit-rumi-code">bb, ṭṭ, -iyy / -iyyah</span></td><td><em>Muḥammad, nataṭawwar, rabbāniyyah, al-Ījābiyyah</em></td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="translit-section" aria-label="Kaedah Penulisan Khas Aplikasi">
        <h3 class="translit-section-title">${svgIcon('i-file', 'ic sm')} 3. Kaedah Penulisan &amp; Penyelarasan Bahasa Melayu</h3>
        <ul class="translit-rules-list">
          <li><strong>Kata Sandang (<em>Alif-Lām</em> / الـ):</strong> Ditulis secara seragam dengan <strong>al-</strong> tanpa asimilasi huruf syamsiah demi menjaga ketepatan akar kata Arab — cth: <em>al-Rāsyid</em>, <em>al-Syuwaikh</em>, <em>al-Ta‘līm</em>, <em>al-Dhāt</em>, <em>al-Ījābiyyah</em> (berhuruf besar <em>Al-</em> hanya pada permulaan ayat atau gelaran khas tertentu seperti <em>Asy-Syeikh</em> mengikut kelaziman Melayu).</li>
          <li><strong>Pembezaan <em>‘Ayn</em> (‘) dan <em>Hamzah</em> (’):</strong> Konsonan <strong>ع</strong> diwakili tanda koma terbalik atas membuka (<strong>‘</strong>, cth: <em>al-‘Ayn</em>, <em>Mawā‘iẓ</em>, <em>da‘wah</em>), manakala hamzah tengah/akhir <strong>ء</strong> diwakili tanda apostrof menutup (<strong>’</strong>, cth: <em>Rasā’il</em>, <em>murū’ah</em>, <em>‘ulamā’</em>). Hamzah pada awal kata digugurkan tandanya (<em>Aḥmad</em>, <em>Islām</em>).</li>
          <li><strong>Kata Pinjaman Serapan DBP vs Istilah Teknikal:</strong> Kata pinjaman Arab yang telah dibakukan dalam ejaan rasmi Bahasa Melayu (DBP) dalam teks prosa terjemahan dikekalkan tanpa diakritik berat supaya selesa dibaca — seperti <em>al-Quran</em>, <em>hadis</em>, <em>solat</em>, <em>zakat</em>, <em>jihad</em>, <em>tarbiah</em>, <em>dakwah</em>, <em>akhlak</em>, <em>takwa</em>, <em>syariah</em> dan <em>da‘i</em>; manakala judul kitab klasik serta buku moden, nama tokoh dan istilah khusus Arab dicondongkan dengan transliterasi penuh.</li>
          <li><strong>Ayat al-Quran &amp; Teks Arab Asal:</strong> Setiap petikan ayat al-Quran dipaparkan terus dalam Rasm Uthmani bertanda kurungan wahyu <code>﴿...﴾</code> bersama teks Arab asal bertasykil penuh yang boleh ditogol (<em>Tasykil: HIDUP/PADAM</em>) serta disokong bacaan suara Arab (TTS).</li>
        </ul>
      </section>
    `;
  }

  function openTranslitModal() {
    renderTranslitModal();
    openDialog($('#translitModal'));
  }

  /* ================== QUOTES, GLOSSARY, QUIZ, FOOTNOTES ================== */
  const QUOTE_GROUPS = [
    { id: 'm', short: 'Mukadimah', label: 'Mukadimah · Pengenalan & Muqaddimah', pages: 'hlm. 1–12', prefix: 'Mukadimah' },
    { id: 'j1b1', short: 'J1 · Bab 1', label: 'J1 Bab 1 · Definisi & Asas Wasatiah', pages: 'hlm. 13–56', prefix: 'J1 · Bab 1' },
    { id: 'j1b2', short: 'J1 · Bab 2', label: 'J1 Bab 2 · Ciri-Ciri & Wajah Wasatiah', pages: 'hlm. 57–158', prefix: 'J1 · Bab 2' },
    { id: 'j2a', short: 'J2 · Akidah I', label: 'J2 (A) · Tauhid, Malaikat, Kitab & Rasul', pages: 'hlm. 159–256', prefix: 'J2 (A)' },
    { id: 'j2b', short: 'J2 · Akidah II', label: 'J2 (B) · Hari Akhirat, Qada & Qadar', pages: 'hlm. 257–328', prefix: 'J2 (B)' },
    { id: 'j3a', short: 'J3 · Ibadah', label: 'J3 (A) · Wasatiah dalam Ibadah', pages: 'hlm. 329–381', prefix: 'J3 (A)' },
    { id: 'j3b', short: 'J3 · Akhlak', label: 'J3 (B) · Wasatiah dalam Akhlak', pages: 'hlm. 382–437', prefix: 'J3 (B)' },
    { id: 'j3c', short: 'J3 · Syariat', label: 'J3 (C) · Wasatiah dalam Tasyri‘ & Syariat', pages: 'hlm. 438–494', prefix: 'J3 (C)' },
    { id: 'ref', short: 'Sumber', label: 'Sumber & Bibliografi Rujukan', pages: 'hlm. 495–506', prefix: 'Rujukan' },
  ];

  function getQuoteGroupId(item) {
    const sec = String(item?.section || '');
    const found = QUOTE_GROUPS.find(g => sec.startsWith(g.prefix));
    return found ? found.id : 'm';
  }

  function renderQuotes() {
    const box = $('#quotesGrid');
    const dash = $('#quotesDashboard');
    const subBar = $('#quotesSubFilterBar');
    const activeBox = $('#quotesActiveSummary');
    const footerNav = $('#quotesFooterNav');
    if (!box) return;

    if (!DATA.quotes.length) {
      if (dash) dash.hidden = true;
      if (subBar) subBar.hidden = true;
      if (activeBox) activeBox.hidden = true;
      box.hidden = false;
      box.innerHTML = '<div class="empty-state">Slot Mutiara Kata Hikmah Dwibahasa sedia diisi daripada petikan terpilih Mukadimah hingga Juzuk 3.</div>';
      if (footerNav) footerNav.innerHTML = '';
      return;
    }

    const q = normalizeSearchText($('#quoteSearchInput')?.value || '');
    const showDashboard = !state.quoteShowList && !q;

    if (dash) {
      dash.hidden = !showDashboard;
      if (showDashboard) {
        dash.innerHTML = QUOTE_GROUPS.map(g => {
          const cnt = DATA.quotes.filter(item => getQuoteGroupId(item) === g.id).length;
          return `
            <button type="button" class="quiz-dash-card" data-quote-group="${g.id}">
              <div class="qdc-top">
                <span class="qdc-tag">${escHtml(g.short)}</span>
                <span class="qdc-pct">${cnt} petikan</span>
              </div>
              <div class="qdc-title">${escHtml(g.label.replace(/^[^·]+·\s*/, ''))}</div>
              <div class="qdc-meta">
                <span>Sumber: <strong>${escHtml(g.pages)}</strong></span>
                <span>${'Buka →'}</span>
              </div>
            </button>
          `;
        }).join('');
        dash.querySelectorAll('[data-quote-group]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.quoteGroup = btn.dataset.quoteGroup;
            state.quoteF36Part = 'p1';
            state.quoteShowList = true;
            renderQuotes();
            scrollToElementTop($('#main-content'));
          });
        });
      }
    }

    if (showDashboard) {
      if (subBar) { subBar.innerHTML = ''; subBar.hidden = true; }
      if (activeBox) { activeBox.innerHTML = ''; activeBox.hidden = true; }
      box.innerHTML = '';
      box.hidden = true;
      if (footerNav) {
        footerNav.innerHTML = `
          <button type="button" class="ctrl-btn panel-home-btn" id="quotesFrontHomeBtn" title="Kembali ke Paparan Utama &amp; Frontpage Pengenalan" aria-label="Kembali ke Paparan Utama (Home)">
            ${svgIcon('i-home', 'ic')} Home
          </button>
        `;
        $('#quotesFrontHomeBtn')?.addEventListener('click', goHomeToFrontpage);
      }
      return;
    }

    const activeMeta = QUOTE_GROUPS.find(g => g.id === state.quoteGroup) || QUOTE_GROUPS[0];
    const groupAll = DATA.quotes.filter(item => getQuoteGroupId(item) === activeMeta.id);
    const isSplitF36 = false;
    const part = 'all';

    if (subBar) {
      if (isSplitF36) {
        subBar.hidden = false;
        subBar.innerHTML = `
          <div class="summary-pills-row" style="margin:0;">
            <button type="button" class="summary-pill-btn ${part === 'p1' ? 'active' : ''}" data-qtpart="p1">Bahagian (I) · Petikan 1–32 (/32)</button>
            <button type="button" class="summary-pill-btn ${part === 'p2' ? 'active' : ''}" data-qtpart="p2">Bahagian (II) · Petikan 33–64 (/32)</button>
            <button type="button" class="summary-pill-btn ${part === 'all' ? 'active' : ''}" data-qtpart="all">Semua Fasal 36 (${groupAll.length} Petikan)</button>
          </div>
        `;
        subBar.querySelectorAll('[data-qtpart]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.quoteF36Part = btn.dataset.qtpart;
            renderQuotes();
          });
        });
      } else {
        subBar.innerHTML = '';
        subBar.hidden = true;
      }
    }

    let baseList = state.quoteShowList ? groupAll : DATA.quotes;
    if (isSplitF36) {
      if (part === 'p1') baseList = groupAll.slice(0, 32);
      else if (part === 'p2') baseList = groupAll.slice(32, 64);
    }
    const filtered = baseList.filter(item =>
      !q || normalizeSearchText(item.bm).includes(q) || normalizeSearchText(item.ar).includes(q) || normalizeSearchText(item.section).includes(q)
    );

    const partTitleSuffix = isSplitF36
      ? (part === 'p1' ? ' — Bahagian (I) · Petikan 1–32' : (part === 'p2' ? ' — Bahagian (II) · Petikan 33–64' : ' — Semua 64 Petikan'))
      : '';

    if (activeBox) {
      activeBox.hidden = false;
      activeBox.innerHTML = state.quoteShowList
        ? `
          <div class="qas-left">
            <h3>${escHtml(activeMeta.label)}${escHtml(partTitleSuffix)}</h3>
            <p>Memaparkan <strong>${filtered.length}</strong> daripada <strong>${baseList.length}</strong> mutiara kata terpilih (${escHtml(activeMeta.pages)}).</p>
          </div>
          <div class="qas-metrics">
            <div class="qas-pct-box">
              <strong>${filtered.length}</strong>
              <span>petikan</span>
            </div>
          </div>
        `
        : `
          <div class="qas-left">
            <h3>Hasil Carian Mutiara Kata</h3>
            <p>Ditemui <strong>${filtered.length}</strong> padanan merentas ${DATA.quotes.length} petikan untuk kata kunci "<strong>${escHtml($('#quoteSearchInput')?.value || '')}</strong>".</p>
          </div>
        `;
    }

    box.hidden = false;
    box.innerHTML = filtered.map((item, idx) => `
      <article class="card-box">
        ${item.section ? `<div class="module-num">${escHtml(item.section)}</div>` : ''}
        <p class="card-ar" dir="rtl" lang="ar">${escHtml(state.showTashkil ? item.ar : stripTashkil(item.ar))}</p>
        <p>${escHtml(item.bm)}</p>
        <div class="quote-actions">
          <button type="button" class="ar-speak-btn" data-speak-quote="${escHtml(item.ar)}" data-quote-id="${escHtml(item.id || String(idx))}">
            ${svgIcon('i-volume', 'ic ic-sm')} Dengar Arab
          </button>
          <button type="button" class="quote-copy-btn" data-copy-quote="${escHtml(item.id || String(idx))}">
            Salin Arab + BM
          </button>
        </div>
      </article>
    `).join('') || '<div class="empty-state">Tiada mutiara kata sepadan.</div>';
    box.querySelectorAll('[data-speak-quote]').forEach(btn => {
      btn.addEventListener('click', () => speakArabicQueue([{
        text: btn.dataset.speakQuote,
        blockId: null,
        audioKey: btn.dataset.quoteId ? `quote-${btn.dataset.quoteId}` : null,
      }]));
    });
    const copyMap = new Map(filtered.map((item, idx) => [String(item.id || idx), item]));
    box.querySelectorAll('[data-copy-quote]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const item = copyMap.get(btn.dataset.copyQuote);
        if (!item) return;
        const arTxt = state.showTashkil ? item.ar : stripTashkil(item.ar);
        const ref = item.section ? ` (${item.section})` : '';
        const textToCopy = `${arTxt}\n\n«${item.bm}»\n— Buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm${ref}`;
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(textToCopy);
            copied = true;
          }
        } catch {}
        if (!copied) {
          const ta = document.createElement('textarea');
          ta.value = textToCopy;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          allowProgrammaticCopy = true;
          try { copied = document.execCommand('copy'); } catch {}
          finally { allowProgrammaticCopy = false; }
          document.body.removeChild(ta);
        }
        if (copied) {
          btn.textContent = '✓ Disalin!';
          btn.classList.add('is-copied');
          clearTimeout(btn._copyTimer);
          btn._copyTimer = setTimeout(() => {
            btn.textContent = 'Salin Arab + BM';
            btn.classList.remove('is-copied');
          }, 1800);
        }
      });
    });

    if (footerNav) {
      const prevPartBtn = isSplitF36 && part === 'p2'
        ? `<button type="button" class="nav-sub-btn" id="quotesPrevPartBtn">${svgIcon('i-arrow-l', 'ic')} Bahagian (I) · 1–32</button>`
        : '';
      const nextPartBtn = isSplitF36 && part === 'p1'
        ? `<button type="button" class="nav-sub-btn" id="quotesNextPartBtn">Bahagian (II) · 33–64 ${svgIcon('i-arrow-r', 'ic')}</button>`
        : '';
      footerNav.innerHTML = `
        ${prevPartBtn}
        <button type="button" class="ctrl-btn panel-home-btn" id="quotesHomeToDashBtn" title="Kembali ke Frontpage Semua Fasal Mutiara Kata" aria-label="Kembali ke Frontpage Mutiara Kata (Home)">
          ${svgIcon('i-home', 'ic')} Home
        </button>
        ${nextPartBtn}
      `;
      $('#quotesPrevPartBtn')?.addEventListener('click', () => {
        state.quoteF36Part = 'p1';
        renderQuotes();
        scrollToElementTop($('#main-content'));
      });
      $('#quotesNextPartBtn')?.addEventListener('click', () => {
        state.quoteF36Part = 'p2';
        renderQuotes();
        scrollToElementTop($('#main-content'));
      });
      $('#quotesHomeToDashBtn')?.addEventListener('click', () => {
        state.quoteShowList = false;
        state.quoteF36Part = 'p1';
        const inp = $('#quoteSearchInput');
        if (inp) inp.value = '';
        renderQuotes();
        scrollToElementTop($('#main-content'));
      });
    }
  }

  function renderGlossary() {
    const box = $('#glossaryGrid');
    if (!DATA.glossary.length) {
      box.innerHTML = '<div class="empty-state">Slot Glosari Istilah Al-Wasaṭiyyah fī al-Qur’ān al-Karīm sedia diisi.</div>';
      return;
    }
    const q = normalizeSearchText($('#glossarySearchInput').value);
    const filtered = DATA.glossary.filter(item =>
      !q || normalizeSearchText(item.term).includes(q) || normalizeSearchText(item.ar).includes(q) || normalizeSearchText(item.def).includes(q)
    );
    box.innerHTML = filtered.map(item => `
      <article class="card-box">
        <p class="card-ar" dir="rtl" lang="ar">${escHtml(state.showTashkil ? item.ar : stripTashkil(item.ar))}</p>
        <h3>${escHtml(item.term)}</h3>
        <p>${formatRichSnippet(item.def)}</p>
      </article>
    `).join('') || '<div class="empty-state">Tiada istilah sepadan.</div>';
  }

  const QUIZ_GROUPS = [
    { id: 'm', short: 'Mukadimah', label: 'Mukadimah · Pengenalan & Muqaddimah', chIdx: 0 },
    { id: 'j1b1', short: 'J1 · Bab 1', label: 'J1 Bab 1 · Definisi & Asas Wasatiah', chIdx: 1 },
    { id: 'j1b2', short: 'J1 · Bab 2', label: 'J1 Bab 2 · Ciri-Ciri & Wajah Wasatiah', chIdx: 2 },
    { id: 'j2a', short: 'J2 · Akidah I', label: 'J2 (A) · Tauhid, Malaikat, Kitab & Rasul', chIdx: 3 },
    { id: 'j2b', short: 'J2 · Akidah II', label: 'J2 (B) · Hari Akhirat, Qada & Qadar', chIdx: 4 },
    { id: 'j3a', short: 'J3 · Ibadah', label: 'J3 (A) · Wasatiah dalam Ibadah', chIdx: 5 },
    { id: 'j3b', short: 'J3 · Akhlak', label: 'J3 (B) · Wasatiah dalam Akhlak', chIdx: 6 },
    { id: 'j3c', short: 'J3 · Syariat', label: 'J3 (C) · Wasatiah dalam Tasyri‘ & Syariat', chIdx: 7 },
    { id: 'ref', short: 'Sumber', label: 'Sumber & Bibliografi Rujukan', chIdx: 8 },
  ];

  function chapterIdToQuizGroup(chId) {
    const m = String(chId || '').match(/^ch_([a-z0-9]+)$/);
    return m ? m[1] : null;
  }

  function saveQuizAnswers() {
    safeStorageSet(STORAGE_KEYS.quizAnswers, JSON.stringify(state.quizAnswers));
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const QUIZ_DASH_CARDS = [
    { id: 'm', part: 'all', short: 'Mukadimah', label: 'Hādzā al-Kitāb & Mukadimah Pengarang' },
    { id: 'j1b1', part: 'all', short: 'J1 · Bab 1', label: 'Ta‘rīf al-Wasaṭiyyah wa Ususuhā' },
    { id: 'j1b2', part: 'all', short: 'J1 · Bab 2', label: 'Malāmiḥ al-Wasaṭiyyah (6 Ciri Utama)' },
    { id: 'j2a', part: 'all', short: 'J2 · Akidah I', label: 'Al-‘Aqīdah: Tawḥīd, Malā’ikah, Kutub & Rusul' },
    { id: 'j2b', part: 'all', short: 'J2 · Akidah II', label: 'Al-Yawm al-Ākhir & al-Qaḍā’ wa al-Qadar' },
    { id: 'j3a', part: 'all', short: 'J3 · Ibadah', label: 'Wasaṭiyyat al-Qur’ān fī al-‘Ibādah' },
    { id: 'j3b', part: 'all', short: 'J3 · Akhlak', label: 'Wasaṭiyyat al-Qur’ān fī al-Akhlāq' },
    { id: 'j3c', part: 'all', short: 'J3 · Syariat', label: 'Wasaṭiyyat al-Qur’ān fī al-Tasyrī‘' },
    { id: 'ref', part: 'all', short: 'Sumber', label: 'Fihris al-Maṣādir wa al-Marāji‘' },
  ];

  function shuffleQuizGroupOrder(groupId, part = 'all') {
    const baseIndices = DATA.quiz
      .map((item, qi) => ({ item, qi }))
      .filter(x => x.item.chapterGroup === groupId)
      .map(x => x.qi);
    if (baseIndices.length <= 1) return;

    const current = (Array.isArray(state.quizOrder[groupId]) && state.quizOrder[groupId].length === baseIndices.length)
      ? [...state.quizOrder[groupId]]
      : [...baseIndices];

    const shuffleSlice = (arr) => {
      let next = shuffleArray(arr);
      if (next.length > 1 && next.every((val, idx) => val === arr[idx])) {
        [next[0], next[1]] = [next[1], next[0]];
      }
      return next;
    };

    if (groupId === 'f36' && baseIndices.length >= 40) {
      const p1 = current.slice(0, 20);
      const p2 = current.slice(20, 40);
      if (part === 'p1') state.quizOrder[groupId] = [...shuffleSlice(p1), ...p2];
      else if (part === 'p2') state.quizOrder[groupId] = [...p1, ...shuffleSlice(p2)];
      else state.quizOrder[groupId] = [...shuffleSlice(p1), ...shuffleSlice(p2)];
    } else {
      state.quizOrder[groupId] = shuffleSlice(current);
    }
    safeStorageSet(STORAGE_KEYS.quizOrder, JSON.stringify(state.quizOrder));
  }

  function getDefaultMixedGroupOrder(items) {
    if (items.length <= 5) return items;
    const oldPool = items.filter(it => !it.type);
    const newPool = items.filter(it => it.type && it.type !== 'single');
    if (!oldPool.length || !newPool.length) return items;
    // Interleave balanced formats deterministically per Risalah without changing item.qi
    const patterns = [
      ['new', 'old', 'new', 'old', 'new', 'old', 'old', 'new', 'old', 'new'],
      ['old', 'new', 'old', 'new', 'new', 'old', 'new', 'old', 'new', 'old'],
      ['new', 'old', 'old', 'new', 'old', 'new', 'new', 'old', 'new', 'old'],
    ];
    const gNum = parseInt(String(items[0]?.chapterGroup || '1').replace(/\D/g, ''), 10) || 1;
    const pat = patterns[(gNum - 1) % patterns.length];
    const mixed = [];
    let oi = 0;
    let ni = 0;
    for (const slot of pat) {
      if (slot === 'old' && oi < oldPool.length) mixed.push(oldPool[oi++]);
      else if (slot === 'new' && ni < newPool.length) mixed.push(newPool[ni++]);
    }
    while (oi < oldPool.length) mixed.push(oldPool[oi++]);
    while (ni < newPool.length) mixed.push(newPool[ni++]);
    return mixed;
  }

  function getIndexedQuizItems(groupId = null, f36Part = 'all') {
    const all = DATA.quiz.map((item, qi) => ({ ...item, qi }));
    if (!groupId || groupId === 'all') return all;
    const base = all.filter(item => item.chapterGroup === groupId);
    const customOrder = state.quizOrder[groupId];
    let grouped = getDefaultMixedGroupOrder(base);
    if (Array.isArray(customOrder) && customOrder.length === base.length) {
      const mapped = customOrder
        .map(qi => all[qi])
        .filter(it => it && it.chapterGroup === groupId);
      if (mapped.length === base.length) grouped = mapped;
    }
    if (groupId === 'f36') {
      if (f36Part === 'p1') return grouped.slice(0, 20);
      if (f36Part === 'p2') return grouped.slice(20, 40);
    }
    return grouped;
  }

  function getQuizGrade(pct, answered) {
    if (!answered) return { label: 'Belum Mula', cls: '' };
    if (pct >= 90) return { label: 'Mumtāz · Cemerlang', cls: 'grade-emerald' };
    if (pct >= 75) return { label: 'Jayyid Jiddan · Amat Baik', cls: 'grade-emerald' };
    if (pct >= 60) return { label: 'Jayyid · Baik', cls: 'grade-gold' };
    if (pct >= 50) return { label: 'Maqbūl · Lulus Asas', cls: 'grade-gold' };
    return { label: 'Perlu Ulang Kaji', cls: '' };
  }

  function isQuizItemAnswered(item) {
    const val = state.quizAnswers[item.qi];
    if (item.type === 'match') {
      return Boolean(val && typeof val === 'object' && val.submitted && Array.isArray(val.slots));
    }
    if (item.type === 'tf') {
      return Boolean(val && typeof val === 'object' && val.submitted && Array.isArray(val.choices));
    }
    if (item.type === 'multi') {
      return Boolean(val && typeof val === 'object' && val.submitted && Array.isArray(val.selected));
    }
    if (item.type === 'fill') {
      return Boolean(val && typeof val === 'object' && val.submitted && Array.isArray(val.choices));
    }
    return typeof val === 'number';
  }

  function isQuizItemCorrect(item) {
    if (!isQuizItemAnswered(item)) return false;
    const val = state.quizAnswers[item.qi];
    if (item.type === 'match') {
      const pairs = Array.isArray(item.pairs) ? item.pairs : [];
      return pairs.length > 0 && pairs.every((p, idx) => val.slots[idx] === p.match);
    }
    if (item.type === 'tf') {
      const rows = Array.isArray(item.items) ? item.items : [];
      return rows.length > 0 && rows.every((r, idx) => val.choices[idx] === Boolean(r.answer));
    }
    if (item.type === 'multi') {
      const ans = Array.isArray(item.answers) ? [...item.answers].sort((a, b) => a - b) : [];
      const sel = Array.isArray(val.selected) ? [...val.selected].sort((a, b) => a - b) : [];
      return ans.length > 0 && sel.length === ans.length && ans.every((v, idx) => sel[idx] === v);
    }
    if (item.type === 'fill') {
      const blanks = Array.isArray(item.blanks) ? item.blanks : [];
      return blanks.length > 0 && blanks.every((b, idx) => val.choices[idx] === b.answer);
    }
    return val === item.answer;
  }

  function getMatchBankChoices(item) {
    const pairs = Array.isArray(item.pairs) ? item.pairs : [];
    const list = pairs.map(p => p.match);
    if (list.length <= 1) return list;
    let seed = (item.qi + 1) * 2654435761;
    const shuffled = [...list];
    for (let i = shuffled.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    if (shuffled.every((v, idx) => v === list[idx])) {
      shuffled.push(shuffled.shift());
    }
    return shuffled;
  }

  function getMatchDraft(item) {
    const len = Array.isArray(item.pairs) ? item.pairs.length : 0;
    const existing = state.quizMatchDraft[item.qi];
    if (existing && Array.isArray(existing.slots) && existing.slots.length === len) {
      return existing;
    }
    const fresh = { slots: Array(len).fill(null), selectedChoice: null };
    state.quizMatchDraft[item.qi] = fresh;
    return fresh;
  }

  function getTfDraft(item) {
    const len = Array.isArray(item.items) ? item.items.length : 0;
    const existing = state.quizTfDraft[item.qi];
    if (existing && Array.isArray(existing.choices) && existing.choices.length === len) {
      return existing;
    }
    const fresh = { choices: Array(len).fill(null) };
    state.quizTfDraft[item.qi] = fresh;
    return fresh;
  }

  function getMultiDraft(item) {
    const existing = state.quizMultiDraft[item.qi];
    if (existing && Array.isArray(existing.selected)) {
      return existing;
    }
    const fresh = { selected: [] };
    state.quizMultiDraft[item.qi] = fresh;
    return fresh;
  }

  function getFillDraft(item) {
    const len = Array.isArray(item.blanks) ? item.blanks.length : 0;
    const existing = state.quizFillDraft[item.qi];
    if (existing && Array.isArray(existing.choices) && existing.choices.length === len) {
      return existing;
    }
    const fresh = { choices: Array(len).fill(null) };
    state.quizFillDraft[item.qi] = fresh;
    return fresh;
  }

  function computeQuizStats(items) {
    const total = items.length;
    let answered = 0;
    let correct = 0;
    for (const item of items) {
      if (isQuizItemAnswered(item)) {
        answered++;
        if (isQuizItemCorrect(item)) correct++;
      }
    }
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const pctAnswered = answered ? Math.round((correct / answered) * 100) : 0;
    return {
      total,
      answered,
      correct,
      wrong: answered - correct,
      pct,
      pctAnswered,
      grade: getQuizGrade(pct, answered),
    };
  }

  function renderMatchQuizCardBody(item, revealSchema = false) {
    const pairs = Array.isArray(item.pairs) ? item.pairs : [];
    const answered = isQuizItemAnswered(item);
    const saved = state.quizAnswers[item.qi];
    const draft = answered ? null : getMatchDraft(item);
    const currentSlots = answered ? saved.slots : draft.slots;
    const allChoices = getMatchBankChoices(item);
    const bankChoices = answered ? [] : allChoices.filter(ch => !currentSlots.includes(ch));
    const filledCount = currentSlots.filter(Boolean).length;
    const selectedChoice = draft?.selectedChoice || null;

    const bankHtml = answered
      ? `<div class="quiz-bank-done">Semua ${pairs.length} pasangan telah dihantar untuk semakan.</div>`
      : (bankChoices.length
          ? `<div class="quiz-chip-list">
              ${bankChoices.map(ch => {
                const isSel = selectedChoice === ch;
                return `
                  <button type="button"
                    class="quiz-chip ${isSel ? 'is-selected' : ''}"
                    draggable="true"
                    data-match-chip="true"
                    data-qi="${item.qi}"
                    data-choice="${escHtml(ch)}"
                    aria-pressed="${isSel ? 'true' : 'false'}">
                    <span class="quiz-chip-grip" aria-hidden="true">⋮⋮</span>
                    <span>${formatRichSnippet(ch)}</span>
                  </button>
                `;
              }).join('')}
            </div>`
          : `<div class="quiz-bank-done">Semua jawapan di Kotak A telah ditempatkan ke Kotak B. Klik mana-mana jawapan di Kotak B untuk memulangkannya atau tekan <strong>Semak Padanan</strong>.</div>`);

    const rowsHtml = pairs.map((pair, pi) => {
      const placed = currentSlots[pi] || null;
      const isRowOk = answered && placed === pair.match;
      const isRowErr = answered && placed !== pair.match;
      const rowCls = isRowOk ? 'is-row-ok' : (isRowErr ? 'is-row-err' : '');
      const slotInner = placed
        ? `<button type="button"
             class="quiz-placed-chip ${isRowOk ? 'is-ok' : (isRowErr ? 'is-err' : '')}"
             ${answered ? 'disabled' : `draggable="true" title="Klik untuk pulangkan ke Kotak A, atau seret ke petak lain"`}
             data-match-placed="true"
             data-qi="${item.qi}"
             data-slot="${pi}"
             data-choice="${escHtml(placed)}">
             <span>${formatRichSnippet(placed)}</span>
             ${!answered ? '<span class="quiz-chip-remove" aria-hidden="true">✕</span>' : ''}
           </button>`
        : `<button type="button"
             class="quiz-slot-empty-btn ${selectedChoice ? 'is-awaiting' : ''}"
             ${answered ? 'disabled' : ''}
             data-match-slot-btn="true"
             data-qi="${item.qi}"
             data-slot="${pi}">
             ${selectedChoice ? 'Klik untuk letak jawapan terpilih di sini' : 'Seret jawapan dari Kotak A atau klik pilihan dahulu'}
           </button>`;

      const rowFix = (isRowErr || (!answered && revealSchema))
        ? `<div class="quiz-match-fix"><strong>Jawapan tepat:</strong> ${formatRichSnippet(pair.match)}</div>`
        : (isRowOk ? `<div class="quiz-match-ok-tag">✓ Padanan Tepat</div>` : '');

      return `
        <div class="quiz-match-row ${rowCls}">
          <div class="quiz-match-prompt">
            <span class="quiz-match-num">${pi + 1}.</span>
            <span>${formatRichSnippet(pair.prompt)}</span>
          </div>
          <div class="quiz-match-slot ${placed ? 'has-chip' : ''} ${selectedChoice && !answered ? 'is-ready-target' : ''}"
               data-match-dropzone="true"
               data-qi="${item.qi}"
               data-slot="${pi}">
            ${slotInner}
          </div>
          ${rowFix}
        </div>
      `;
    }).join('');

    const actionsHtml = !answered
      ? `
        <div class="quiz-match-actions">
          <button type="button" class="ctrl-btn primary" data-match-submit="${item.qi}" ${filledCount < pairs.length ? 'disabled' : ''}>
            Semak Padanan (${filledCount}/${pairs.length})
          </button>
          <button type="button" class="ctrl-btn" data-match-clear="${item.qi}" ${filledCount === 0 && !selectedChoice ? 'disabled' : ''}>
            Kosongkan
          </button>
        </div>
      `
      : '';

    const schemaPreviewHtml = !answered && revealSchema
      ? `<div class="quiz-explain schema-preview"><strong>Skema Padanan:</strong><ul class="quiz-match-schema-list">${pairs.map((p, idx) => `<li><strong>${idx + 1}. ${formatRichSnippet(p.prompt)}</strong> → ${formatRichSnippet(p.match)}</li>`).join('')}</ul></div>`
      : '';

    const explainHtml = answered && item.explain
      ? `<div class="quiz-explain"><strong>Skema &amp; Penjelasan (${isQuizItemCorrect(item) ? 'Tepat Semua' : 'Semak Jawapan Tepat'}):</strong> ${formatRichSnippet(item.explain)}</div>`
      : schemaPreviewHtml;

    return `
      <div class="quiz-match-board" data-match-qi="${item.qi}">
        <p class="quiz-match-hint">Gerakkan jawapan dari <strong>Kotak A</strong> ke petak padanan di <strong>Kotak B</strong> (seret &amp; lepas, atau klik jawapan di Kotak A lalu klik petak di Kotak B).</p>
        <div class="quiz-match-columns">
          <div class="quiz-match-col quiz-bank-col" data-bank-dropzone="true" data-qi="${item.qi}">
            <div class="quiz-match-col-head">Kotak A · Pilihan Jawapan</div>
            ${bankHtml}
          </div>
          <div class="quiz-match-col quiz-target-col">
            <div class="quiz-match-col-head">Kotak B · Padanan Pasangan</div>
            <div class="quiz-match-rows">
              ${rowsHtml}
            </div>
          </div>
        </div>
        ${actionsHtml}
        ${explainHtml}
      </div>
    `;
  }

  function renderTfQuizCardBody(item, revealSchema = false) {
    const rows = Array.isArray(item.items) ? item.items : [];
    const answered = isQuizItemAnswered(item);
    const saved = state.quizAnswers[item.qi];
    const draft = answered ? null : getTfDraft(item);
    const currentChoices = answered ? saved.choices : draft.choices;
    const filledCount = currentChoices.filter(v => typeof v === 'boolean').length;

    const rowsHtml = rows.map((row, ri) => {
      const picked = currentChoices[ri];
      const targetAns = Boolean(row.answer);
      const isRowOk = answered && picked === targetAns;
      const isRowErr = answered && picked !== targetAns;
      const rowCls = isRowOk ? 'is-row-ok' : (isRowErr ? 'is-row-err' : '');

      const mkBtn = (val, label, icon) => {
        const isPicked = picked === val;
        let stateCls = '';
        if (answered) {
          if (val === targetAns) stateCls = 'is-correct';
          else if (isPicked && val !== targetAns) stateCls = 'is-wrong';
        } else if (revealSchema) {
          if (val === targetAns) stateCls = 'is-correct';
        } else if (isPicked) {
          stateCls = 'is-picked';
        }
        return `
          <button type="button"
            class="quiz-tf-btn ${val ? 'is-true-opt' : 'is-false-opt'} ${stateCls}"
            data-tf-pick="true"
            data-qi="${item.qi}"
            data-row="${ri}"
            data-val="${val ? 'true' : 'false'}"
            aria-pressed="${isPicked ? 'true' : 'false'}"
            ${answered ? 'disabled' : ''}>
            <span class="quiz-tf-icon" aria-hidden="true">${icon}</span>
            <span>${label}</span>
          </button>
        `;
      };

      const verdictHtml = (isRowErr || (!answered && revealSchema))
        ? `<div class="quiz-match-fix"><strong>Jawapan tepat:</strong> ${targetAns ? 'BETUL' : 'SALAH'}</div>`
        : (isRowOk ? `<div class="quiz-match-ok-tag">✓ Tepat (${targetAns ? 'Betul' : 'Salah'})</div>` : '');

      return `
        <div class="quiz-tf-row ${rowCls}">
          <div class="quiz-tf-statement">
            <span class="quiz-match-num">${ri + 1}.</span>
            <span>${formatRichSnippet(row.statement)}</span>
          </div>
          <div class="quiz-tf-controls">
            <div class="quiz-tf-btns">
              ${mkBtn(true, 'BETUL', '✓')}
              ${mkBtn(false, 'SALAH', '✗')}
            </div>
            ${verdictHtml}
          </div>
        </div>
      `;
    }).join('');

    const actionsHtml = !answered
      ? `
        <div class="quiz-match-actions">
          <button type="button" class="ctrl-btn primary" data-tf-submit="${item.qi}" ${filledCount < rows.length ? 'disabled' : ''}>
            Semak Pilihan (${filledCount}/${rows.length})
          </button>
          <button type="button" class="ctrl-btn" data-tf-clear="${item.qi}" ${filledCount === 0 ? 'disabled' : ''}>
            Kosongkan
          </button>
        </div>
      `
      : '';

    const schemaPreviewHtml = !answered && revealSchema
      ? `<div class="quiz-explain schema-preview"><strong>Skema Betul / Salah:</strong><ul class="quiz-match-schema-list">${rows.map((r, idx) => `<li><strong>${idx + 1}.</strong> ${r.answer ? 'BETUL' : 'SALAH'} — ${formatRichSnippet(r.statement)}</li>`).join('')}</ul></div>`
      : '';

    const explainHtml = answered && item.explain
      ? `<div class="quiz-explain"><strong>Skema &amp; Penjelasan (${isQuizItemCorrect(item) ? 'Tepat Semua' : 'Semak Jawapan Tepat'}):</strong> ${formatRichSnippet(item.explain)}</div>`
      : schemaPreviewHtml;

    return `
      <div class="quiz-tf-board" data-tf-qi="${item.qi}">
        <p class="quiz-match-hint">Tandakan sama ada setiap pernyataan dalam senarai di bawah <strong>BETUL</strong> atau <strong>SALAH</strong>, kemudian tekan <strong>Semak Pilihan</strong>.</p>
        <div class="quiz-tf-list">
          ${rowsHtml}
        </div>
        ${actionsHtml}
        ${explainHtml}
      </div>
    `;
  }

  function renderMultiQuizCardBody(item, revealSchema = false) {
    const opts = Array.isArray(item.options) ? item.options : [];
    const ans = Array.isArray(item.answers) ? item.answers : [];
    const answered = isQuizItemAnswered(item);
    const saved = state.quizAnswers[item.qi];
    const draft = answered ? null : getMultiDraft(item);
    const selected = answered ? saved.selected : draft.selected;

    const optsHtml = opts.map((opt, oi) => {
      const isPicked = selected.includes(oi);
      const isAns = ans.includes(oi);
      let cls = '';
      if (answered) {
        if (isPicked && isAns) cls = 'is-correct';
        else if (isPicked && !isAns) cls = 'is-wrong';
        else if (!isPicked && isAns) cls = 'is-missed';
      } else if (revealSchema && isAns) {
        cls = 'is-correct';
      } else if (isPicked) {
        cls = 'is-picked-multi';
      }
      const mark = (answered || revealSchema)
        ? (isAns ? '☑' : (isPicked ? '☒' : '☐'))
        : (isPicked ? '☑' : '☐');
      return `
        <button type="button" class="quiz-opt-btn is-multi-opt ${cls}" data-multi-opt="true" data-qi="${item.qi}" data-oi="${oi}" aria-pressed="${isPicked ? 'true' : 'false'}" ${answered ? 'disabled' : ''}>
          <span class="quiz-multi-check" aria-hidden="true">${mark}</span>
          <span class="quiz-letter">${String.fromCharCode(65 + oi)}.</span>
          <span>${formatRichSnippet(opt)}</span>
        </button>
      `;
    }).join('');

    const actionsHtml = !answered
      ? `
        <div class="quiz-match-actions">
          <button type="button" class="ctrl-btn primary" data-multi-submit="${item.qi}" ${selected.length === 0 ? 'disabled' : ''}>
            Semak Pilihan (${selected.length} dipilih)
          </button>
          <button type="button" class="ctrl-btn" data-multi-clear="${item.qi}" ${selected.length === 0 ? 'disabled' : ''}>
            Kosongkan
          </button>
        </div>
      `
      : '';

    const ansLetters = ans.map(i => String.fromCharCode(65 + i)).join(', ');
    const schemaPreviewHtml = !answered && revealSchema
      ? `<div class="quiz-explain schema-preview"><strong>Skema Multi Jawapan (${ansLetters}):</strong> ${ans.map(i => formatRichSnippet(opts[i])).join(' · ')}${item.explain ? ` — ${formatRichSnippet(item.explain)}` : ''}</div>`
      : '';

    const explainHtml = answered && item.explain
      ? `<div class="quiz-explain"><strong>Skema &amp; Penjelasan (${ansLetters} · ${isQuizItemCorrect(item) ? 'Tepat Semua' : 'Semak Jawapan Tepat'}):</strong> ${formatRichSnippet(item.explain)}</div>`
      : schemaPreviewHtml;

    return `
      <div class="quiz-multi-board" data-multi-qi="${item.qi}">
        <p class="quiz-match-hint">Pilih <strong>semua jawapan yang betul</strong> (lebih daripada satu pilihan), kemudian tekan <strong>Semak Pilihan</strong>.</p>
        <div class="quiz-options">${optsHtml}</div>
        ${actionsHtml}
        ${explainHtml}
      </div>
    `;
  }

  function renderFillQuizCardBody(item, revealSchema = false) {
    const blanks = Array.isArray(item.blanks) ? item.blanks : [];
    const answered = isQuizItemAnswered(item);
    const saved = state.quizAnswers[item.qi];
    const draft = answered ? null : getFillDraft(item);
    const currentChoices = answered ? saved.choices : draft.choices;
    const filledCount = currentChoices.filter(v => typeof v === 'number' && v >= 0).length;

    const templateHtml = formatRichSnippet(item.template || '').replace(/\{(\d+)\}/g, (_, numStr) => {
      const bi = parseInt(numStr, 10);
      const b = blanks[bi];
      if (!b) return `[${numStr}]`;
      const picked = currentChoices[bi];
      const hasPick = typeof picked === 'number' && picked >= 0;
      const isOk = answered && picked === b.answer;
      const isErr = answered && picked !== b.answer;
      const cls = answered
        ? (isOk ? 'is-correct' : 'is-wrong')
        : (hasPick ? 'is-filled' : '');
      const optsHtml = (b.options || []).map((opt, oi) =>
        `<option value="${oi}" ${picked === oi ? 'selected' : ''}>${escHtml(opt)}</option>`
      ).join('');
      return `
        <span class="quiz-fill-slot-wrap">
          <select class="quiz-fill-select ${cls}" data-fill-select="true" data-qi="${item.qi}" data-blank="${bi}" aria-label="Tempat kosong ${bi + 1}" ${answered ? 'disabled' : ''}>
            <option value="" ${!hasPick ? 'selected' : ''}>— Pilih jawapan ${blanks.length > 1 ? `(${bi + 1})` : ''} —</option>
            ${optsHtml}
          </select>
          ${isErr ? `<span class="quiz-fill-fix">Tepat: <strong>${escHtml(b.options[b.answer] || '')}</strong></span>` : ''}
        </span>
      `;
    });

    const actionsHtml = !answered
      ? `
        <div class="quiz-match-actions">
          <button type="button" class="ctrl-btn primary" data-fill-submit="${item.qi}" ${filledCount < blanks.length ? 'disabled' : ''}>
            Semak Isian (${filledCount}/${blanks.length})
          </button>
          <button type="button" class="ctrl-btn" data-fill-clear="${item.qi}" ${filledCount === 0 ? 'disabled' : ''}>
            Kosongkan
          </button>
        </div>
      `
      : '';

    const schemaList = blanks.map((b, bi) => `<li><strong>Tempat Kosong ${bi + 1}:</strong> ${escHtml(b.options?.[b.answer] || '')}</li>`).join('');
    const schemaPreviewHtml = !answered && revealSchema
      ? `<div class="quiz-explain schema-preview"><strong>Skema Isi Tempat Kosong:</strong><ul class="quiz-match-schema-list">${schemaList}</ul></div>`
      : '';

    const explainHtml = answered && item.explain
      ? `<div class="quiz-explain"><strong>Skema &amp; Penjelasan (${isQuizItemCorrect(item) ? 'Tepat Semua' : 'Semak Jawapan Tepat'}):</strong> ${formatRichSnippet(item.explain)}</div>`
      : schemaPreviewHtml;

    return `
      <div class="quiz-fill-board" data-fill-qi="${item.qi}">
        <p class="quiz-match-hint">Pilih perkataan atau ungkapan paling tepat bagi setiap ruang kosong, kemudian tekan <strong>Semak Isian</strong>.</p>
        <div class="quiz-fill-passage">${templateHtml}</div>
        ${actionsHtml}
        ${explainHtml}
      </div>
    `;
  }

  function renderQuizCardHtml(item, idxInSet, totalInSet, revealSchema = false) {
    const refBadge = item.subRef ? ` · Rujukan ${escHtml(item.subRef)}` : '';
    const typeLabel = item.type === 'match'
      ? 'Padanan (Kotak A → B)'
      : (item.type === 'multi'
          ? 'MCQ · Multi Jawapan'
          : (item.type === 'fill'
              ? 'Isi Tempat Kosong'
              : (item.type === 'roman'
                  ? 'Pilihan Kombinasi (i–iv)'
                  : (item.type === 'tf' ? 'Pilihan Betul / Salah' : 'Aneka Pilihan'))));
    const typeCls = item.type === 'match'
      ? 'is-match'
      : (item.type === 'multi'
          ? 'is-multi'
          : (item.type === 'fill'
              ? 'is-fill'
              : (item.type === 'roman' ? 'is-roman' : (item.type === 'tf' ? 'is-tf' : ''))));

    if (item.type === 'match') {
      return `
        <article class="card-box quiz-card quiz-card-match">
          <div class="module-num quiz-card-meta">
            <span>SOALAN ${idxInSet + 1} / ${totalInSet}${refBadge}</span>
            <span class="quiz-type-badge ${typeCls}">${typeLabel}</span>
          </div>
          <h3>${formatRichSnippet(item.q)}</h3>
          ${renderMatchQuizCardBody(item, revealSchema)}
        </article>
      `;
    }

    if (item.type === 'tf') {
      return `
        <article class="card-box quiz-card quiz-card-tf">
          <div class="module-num quiz-card-meta">
            <span>SOALAN ${idxInSet + 1} / ${totalInSet}${refBadge}</span>
            <span class="quiz-type-badge ${typeCls}">${typeLabel}</span>
          </div>
          <h3>${formatRichSnippet(item.q)}</h3>
          ${renderTfQuizCardBody(item, revealSchema)}
        </article>
      `;
    }

    if (item.type === 'multi') {
      return `
        <article class="card-box quiz-card quiz-card-multi">
          <div class="module-num quiz-card-meta">
            <span>SOALAN ${idxInSet + 1} / ${totalInSet}${refBadge}</span>
            <span class="quiz-type-badge ${typeCls}">${typeLabel}</span>
          </div>
          <h3>${formatRichSnippet(item.q)}</h3>
          ${renderMultiQuizCardBody(item, revealSchema)}
        </article>
      `;
    }

    if (item.type === 'fill') {
      return `
        <article class="card-box quiz-card quiz-card-fill">
          <div class="module-num quiz-card-meta">
            <span>SOALAN ${idxInSet + 1} / ${totalInSet}${refBadge}</span>
            <span class="quiz-type-badge ${typeCls}">${typeLabel}</span>
          </div>
          <h3>${formatRichSnippet(item.q)}</h3>
          ${renderFillQuizCardBody(item, revealSchema)}
        </article>
      `;
    }

    const chosen = state.quizAnswers[item.qi];
    const answered = isQuizItemAnswered(item);
    const statementsHtml = item.type === 'roman' && Array.isArray(item.statements)
      ? `<ul class="quiz-statements">${item.statements.map(st => `<li>${formatRichSnippet(st)}</li>`).join('')}</ul>`
      : '';
    const schemaHtml = !answered && revealSchema
      ? `<div class="quiz-explain schema-preview"><strong>Skema Jawapan (${String.fromCharCode(65 + item.answer)}):</strong> ${formatRichSnippet(item.options[item.answer])}${item.explain ? ` — ${formatRichSnippet(item.explain)}` : ''}</div>`
      : '';
    return `
      <article class="card-box quiz-card ${item.type === 'roman' ? 'quiz-card-roman' : ''}">
        <div class="module-num quiz-card-meta">
          <span>SOALAN ${idxInSet + 1} / ${totalInSet}${refBadge}</span>
          <span class="quiz-type-badge ${typeCls}">${typeLabel}</span>
        </div>
        <h3>${formatRichSnippet(item.q)}</h3>
        ${statementsHtml}
        <div class="quiz-options">
          ${item.options.map((opt, oi) => {
            const cls = (answered || revealSchema)
              ? (oi === item.answer ? 'is-correct' : (answered && oi === chosen ? 'is-wrong' : ''))
              : '';
            return `
              <button type="button" class="quiz-opt-btn ${cls}" data-qi="${item.qi}" data-oi="${oi}" ${answered ? 'disabled' : ''}>
                <span class="quiz-letter">${String.fromCharCode(65 + oi)}.</span>
                <span>${formatRichSnippet(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>
        ${answered && item.explain ? `<div class="quiz-explain"><strong>Skema &amp; Penjelasan (${String.fromCharCode(65 + item.answer)}):</strong> ${formatRichSnippet(item.explain)}</div>` : schemaHtml}
      </article>
    `;
  }

  function renderChapterEndQuizSection(ch) {
    const groupId = chapterIdToQuizGroup(ch.id);
    const groupMeta = QUIZ_GROUPS.find(g => g.id === groupId);
    if (!groupMeta) return '';

    const part = 'all';
    const items = getIndexedQuizItems(groupId, part);
    if (!items.length) return '';
    const stats = computeQuizStats(items);
    const fullGroupStats = stats;
    const isComplete = stats.total > 0 && stats.answered >= stats.total;
    if (!isComplete && state.readerQuizSchema) state.readerQuizSchema = false;

    const schemaSheet = isComplete && state.readerQuizSchema
      ? renderQuizSchemaSheetHtml(items, stats, groupMeta.label)
      : '';

    const subTabs = '';

    return `
      <section class="chapter-end-quiz-box" aria-label="Kuiz Kefahaman Akhir Fasal">
        <div class="chapter-end-quiz-head">
          <div>
            <div class="module-num">UJIAN PENGUKUHAN AKHIR FASAL</div>
            <h3>${escHtml(groupMeta.label)}</h3>
            <p>Dijawab: <strong>${stats.answered} / ${stats.total}</strong> · Markah Penuh: <strong>${stats.correct} / ${stats.total} (${stats.pct}%)</strong> · Gred: <strong>${escHtml(stats.grade.label)}</strong></p>
          </div>
          <div class="quiz-score-box">
            <span class="quiz-score-pill">${fullGroupStats.correct} / ${fullGroupStats.total} (${fullGroupStats.pct}%)</span>
            <button type="button" class="ctrl-btn ${isComplete ? (state.readerQuizSchema ? 'primary' : '') : 'is-locked'}" data-rquiz-schema="true" aria-disabled="${isComplete ? 'false' : 'true'}">${isComplete ? (state.readerQuizSchema ? 'Tutup Skema' : 'Skema Jawapan') : `${svgIcon('i-lock', 'ic ic-sm')} Skema (${stats.answered}/${stats.total})`}</button>
            <button type="button" class="ctrl-btn" data-rquiz-reset="${groupId}">Ulang Fasal Ini</button>
            <button type="button" class="ctrl-btn primary" data-rquiz-open="${groupId}">Buka di Tab Kuiz</button>
          </div>
        </div>
        ${subTabs}
        ${schemaSheet}
        <div class="quiz-container">
          ${items.map((item, idx) => renderQuizCardHtml(item, idx, items.length, isComplete && state.readerQuizSchema)).join('')}
        </div>
      </section>
    `;
  }

  function renderQuizSchemaSheetHtml(items, stats, title) {
    return `
      <div class="quiz-schema-sheet" role="region" aria-label="Skema Jawapan Lengkap">
        <div class="quiz-schema-sheet-head">
          <h4>Skema Jawapan &amp; Pemarkahan · ${escHtml(title)}</h4>
          <span class="quiz-score-pill">${stats.correct} / ${stats.total} (${stats.pct}%) · ${escHtml(stats.grade.label)}</span>
        </div>
        <div class="quiz-schema-grid">
          ${items.map((item, idx) => {
            if (item.type === 'match') {
              const pairs = Array.isArray(item.pairs) ? item.pairs : [];
              const ok = isQuizItemCorrect(item);
              const val = state.quizAnswers[item.qi];
              const hitCount = val && Array.isArray(val.slots)
                ? pairs.filter((p, pi) => val.slots[pi] === p.match).length
                : 0;
              return `
                <div class="quiz-schema-row ${ok ? 'is-ok' : 'is-err'}">
                  <div class="qsr-top">
                    <span>Soalan ${idx + 1} · Padanan${item.subRef ? ` (${escHtml(item.subRef)})` : ''}</span>
                    <span class="${ok ? 'qsr-status-ok' : 'qsr-status-err'}">${ok ? `✓ Tepat (${pairs.length}/${pairs.length})` : `✗ ${hitCount}/${pairs.length} tepat`}</span>
                  </div>
                  <div><strong>Padanan Tepat:</strong> ${pairs.map((p, pi) => `${pi + 1}) ${formatRichSnippet(p.prompt)} → <em>${formatRichSnippet(p.match)}</em>`).join(' · ')}</div>
                </div>
              `;
            }
            if (item.type === 'tf') {
              const rows = Array.isArray(item.items) ? item.items : [];
              const ok = isQuizItemCorrect(item);
              const val = state.quizAnswers[item.qi];
              const hitCount = val && Array.isArray(val.choices)
                ? rows.filter((r, ri) => val.choices[ri] === Boolean(r.answer)).length
                : 0;
              return `
                <div class="quiz-schema-row ${ok ? 'is-ok' : 'is-err'}">
                  <div class="qsr-top">
                    <span>Soalan ${idx + 1} · Betul / Salah${item.subRef ? ` (${escHtml(item.subRef)})` : ''}</span>
                    <span class="${ok ? 'qsr-status-ok' : 'qsr-status-err'}">${ok ? `✓ Tepat (${rows.length}/${rows.length})` : `✗ ${hitCount}/${rows.length} tepat`}</span>
                  </div>
                  <div><strong>Skema Tepat:</strong> ${rows.map((r, ri) => `${ri + 1}) <em>${r.answer ? 'BETUL' : 'SALAH'}</em>`).join(' · ')}</div>
                </div>
              `;
            }
            if (item.type === 'multi') {
              const ans = Array.isArray(item.answers) ? [...item.answers].sort((a, b) => a - b) : [];
              const ok = isQuizItemCorrect(item);
              const val = state.quizAnswers[item.qi];
              const sel = (val && Array.isArray(val.selected) ? [...val.selected].sort((a, b) => a - b) : []);
              const ansStr = ans.map(i => String.fromCharCode(65 + i)).join(', ');
              const selStr = sel.length ? sel.map(i => String.fromCharCode(65 + i)).join(', ') : '—';
              return `
                <div class="quiz-schema-row ${ok ? 'is-ok' : 'is-err'}">
                  <div class="qsr-top">
                    <span>Soalan ${idx + 1} · Multi Jawapan${item.subRef ? ` (${escHtml(item.subRef)})` : ''}</span>
                    <span class="${ok ? 'qsr-status-ok' : 'qsr-status-err'}">${ok ? `✓ Tepat (${ansStr})` : `✗ Anda: ${selStr} · Tepat: ${ansStr}`}</span>
                  </div>
                  <div><strong>Jawapan Tepat (${ansStr}):</strong> ${ans.map(i => formatRichSnippet(item.options[i])).join(' · ')}</div>
                </div>
              `;
            }
            if (item.type === 'fill') {
              const blanks = Array.isArray(item.blanks) ? item.blanks : [];
              const ok = isQuizItemCorrect(item);
              const val = state.quizAnswers[item.qi];
              const hitCount = val && Array.isArray(val.choices)
                ? blanks.filter((b, bi) => val.choices[bi] === b.answer).length
                : 0;
              return `
                <div class="quiz-schema-row ${ok ? 'is-ok' : 'is-err'}">
                  <div class="qsr-top">
                    <span>Soalan ${idx + 1} · Isi Tempat Kosong${item.subRef ? ` (${escHtml(item.subRef)})` : ''}</span>
                    <span class="${ok ? 'qsr-status-ok' : 'qsr-status-err'}">${ok ? `✓ Tepat (${blanks.length}/${blanks.length})` : `✗ ${hitCount}/${blanks.length} tepat`}</span>
                  </div>
                  <div><strong>Skema Tepat:</strong> ${blanks.map((b, bi) => `${bi + 1}) <em>${escHtml(b.options?.[b.answer] || '')}</em>`).join(' · ')}</div>
                </div>
              `;
            }
            const chosen = state.quizAnswers[item.qi];
            const ok = isQuizItemCorrect(item);
            const correctLtr = String.fromCharCode(65 + item.answer);
            const chosenLtr = typeof chosen === 'number' ? String.fromCharCode(65 + chosen) : '—';
            return `
              <div class="quiz-schema-row ${ok ? 'is-ok' : 'is-err'}">
                <div class="qsr-top">
                  <span>Soalan ${idx + 1}${item.subRef ? ` (${escHtml(item.subRef)})` : ''}</span>
                  <span class="${ok ? 'qsr-status-ok' : 'qsr-status-err'}">${ok ? `✓ Tepat (${correctLtr})` : `✗ Anda: ${chosenLtr} · Tepat: ${correctLtr}`}</span>
                </div>
                <div><strong>Jawapan (${correctLtr}):</strong> ${formatRichSnippet(item.options[item.answer])}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function openQuizLockPopup(items, stats, title, containerSel) {
    const body = $('#quizLockModalBody');
    const modal = $('#quizLockModal');
    if (!body || !modal) return;
    const remaining = Math.max(0, stats.total - stats.answered);
    const firstUnansweredPos = items.findIndex(it => !isQuizItemAnswered(it));
    body.innerHTML = `
      <div class="quiz-lock-box">
        <p class="quiz-lock-lead">Sila jawab soalan hingga tamat terlebih dahulu.</p>
        <p class="quiz-lock-sub">Butang <strong>Skema Jawapan</strong> dikunci bagi menjaga ketekunan penilaian kendiri sehingga kesemua <strong>${stats.total} soalan</strong> bagi <strong>${escHtml(title)}</strong> selesai dijawab.</p>
        <div class="quiz-lock-prog">
          Kemajuan semasa: <strong>${stats.answered} / ${stats.total}</strong> selesai · Baki belum dijawab: <strong>${remaining} soalan</strong>.
        </div>
        <div class="chapter-sum-actions">
          <button type="button" class="ctrl-btn primary" data-lock-jump="true">${firstUnansweredPos >= 0 ? `Pergi ke Soalan ${firstUnansweredPos + 1}` : 'Teruskan Menjawab'}</button>
          <button type="button" class="ctrl-btn" data-lock-close="true">Tutup</button>
        </div>
      </div>
    `;
    body.querySelector('[data-lock-close]')?.addEventListener('click', () => closeDialog(modal));
    body.querySelector('[data-lock-jump]')?.addEventListener('click', () => {
      closeDialog(modal);
      const container = document.querySelector(containerSel);
      if (container && firstUnansweredPos >= 0) {
        const cards = container.querySelectorAll('.quiz-card');
        const target = cards[firstUnansweredPos];
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    openDialog(modal);
  }

  function bindQuizInteractiveEvents(rootEl, afterChange) {
    if (!rootEl) return;

    rootEl.querySelectorAll('.quiz-opt-btn:not(.is-multi-opt)').forEach(btn => {
      btn.addEventListener('click', () => {
        const prevY = window.scrollY;
        const qi = parseInt(btn.dataset.qi, 10);
        const oi = parseInt(btn.dataset.oi, 10);
        state.quizAnswers[qi] = oi;
        saveQuizAnswers();
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    rootEl.querySelectorAll('[data-multi-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.qi, 10);
        const oi = parseInt(btn.dataset.oi, 10);
        const item = DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getMultiDraft(item);
        const pos = draft.selected.indexOf(oi);
        if (pos >= 0) draft.selected.splice(pos, 1);
        else draft.selected.push(oi);
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    rootEl.querySelectorAll('[data-multi-submit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.multiSubmit, 10);
        const item = DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getMultiDraft(item);
        if (!draft.selected.length) return;
        const sortedSel = [...draft.selected].sort((a, b) => a - b);
        const ans = Array.isArray(item.answers) ? [...item.answers].sort((a, b) => a - b) : [];
        const ok = ans.length > 0 && sortedSel.length === ans.length && ans.every((v, idx) => sortedSel[idx] === v);
        state.quizAnswers[qi] = { submitted: true, selected: sortedSel, ok };
        delete state.quizMultiDraft[qi];
        saveQuizAnswers();
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    rootEl.querySelectorAll('[data-multi-clear]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.multiClear, 10);
        const item = DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;
        if (!item || isQuizItemAnswered(item)) return;
        delete state.quizMultiDraft[qi];
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    rootEl.querySelectorAll('[data-fill-select]').forEach(sel => {
      sel.addEventListener('change', () => {
        const qi = parseInt(sel.dataset.qi, 10);
        const bi = parseInt(sel.dataset.blank, 10);
        const item = DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getFillDraft(item);
        draft.choices[bi] = sel.value === '' ? null : parseInt(sel.value, 10);
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    rootEl.querySelectorAll('[data-fill-submit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.fillSubmit, 10);
        const item = DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getFillDraft(item);
        const blanks = Array.isArray(item.blanks) ? item.blanks : [];
        if (draft.choices.filter(v => typeof v === 'number' && v >= 0).length < blanks.length) return;
        const ok = blanks.every((b, idx) => draft.choices[idx] === b.answer);
        state.quizAnswers[qi] = { submitted: true, choices: [...draft.choices], ok };
        delete state.quizFillDraft[qi];
        saveQuizAnswers();
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    rootEl.querySelectorAll('[data-fill-clear]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.fillClear, 10);
        const item = DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;
        if (!item || isQuizItemAnswered(item)) return;
        delete state.quizFillDraft[qi];
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    const getItemByQi = (qi) => DATA.quiz[qi] ? { ...DATA.quiz[qi], qi } : null;

    const placeChoiceInSlot = (qi, slotIdx, choiceText, fromSlot = null) => {
      const item = getItemByQi(qi);
      if (!item || isQuizItemAnswered(item)) return;
      const draft = getMatchDraft(item);
      const prevInTarget = draft.slots[slotIdx];
      // Clear any previous occurrence of choiceText in slots
      draft.slots = draft.slots.map(v => (v === choiceText ? null : v));
      if (fromSlot !== null && fromSlot !== slotIdx && prevInTarget) {
        draft.slots[fromSlot] = prevInTarget;
      }
      draft.slots[slotIdx] = choiceText;
      draft.selectedChoice = null;
      const prevY = window.scrollY;
      afterChange();
      window.scrollTo({ top: prevY, behavior: 'auto' });
    };

    const removeSlotToBank = (qi, slotIdx) => {
      const item = getItemByQi(qi);
      if (!item || isQuizItemAnswered(item)) return;
      const draft = getMatchDraft(item);
      draft.slots[slotIdx] = null;
      draft.selectedChoice = null;
      const prevY = window.scrollY;
      afterChange();
      window.scrollTo({ top: prevY, behavior: 'auto' });
    };

    // Click to select chip in Kotak A
    rootEl.querySelectorAll('[data-match-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.qi, 10);
        const choice = btn.dataset.choice;
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getMatchDraft(item);
        draft.selectedChoice = draft.selectedChoice === choice ? null : choice;
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
      btn.addEventListener('dragstart', (e) => {
        const payload = JSON.stringify({ qi: parseInt(btn.dataset.qi, 10), choice: btn.dataset.choice, fromSlot: null });
        e.dataTransfer.setData('text/plain', payload);
        e.dataTransfer.effectAllowed = 'move';
        btn.classList.add('is-dragging');
      });
      btn.addEventListener('dragend', () => btn.classList.remove('is-dragging'));
    });

    // Click empty slot in Kotak B when a chip in Kotak A is selected
    rootEl.querySelectorAll('[data-match-slot-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.qi, 10);
        const slotIdx = parseInt(btn.dataset.slot, 10);
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getMatchDraft(item);
        if (draft.selectedChoice) {
          placeChoiceInSlot(qi, slotIdx, draft.selectedChoice);
        } else {
          announceStatus('Sila pilih satu jawapan di Kotak A dahulu atau seret terus ke petak Kotak B.');
          const bank = rootEl.querySelector(`[data-bank-dropzone][data-qi="${qi}"]`);
          if (bank) {
            bank.classList.remove('is-nudge');
            void bank.offsetWidth;
            bank.classList.add('is-nudge');
          }
        }
      });
    });

    // Placed chip in Kotak B: click replaces if chip selected OR returns to Kotak A; also draggable
    rootEl.querySelectorAll('[data-match-placed]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.qi, 10);
        const slotIdx = parseInt(btn.dataset.slot, 10);
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getMatchDraft(item);
        if (draft.selectedChoice) {
          placeChoiceInSlot(qi, slotIdx, draft.selectedChoice);
        } else {
          removeSlotToBank(qi, slotIdx);
        }
      });
      btn.addEventListener('dragstart', (e) => {
        const payload = JSON.stringify({
          qi: parseInt(btn.dataset.qi, 10),
          choice: btn.dataset.choice,
          fromSlot: parseInt(btn.dataset.slot, 10),
        });
        e.dataTransfer.setData('text/plain', payload);
        e.dataTransfer.effectAllowed = 'move';
        btn.classList.add('is-dragging');
      });
      btn.addEventListener('dragend', () => btn.classList.remove('is-dragging'));
    });

    // Dropzones in Kotak B
    rootEl.querySelectorAll('[data-match-dropzone]').forEach(zone => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        zone.classList.add('is-drag-over');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('is-drag-over'));
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('is-drag-over');
        let data = null;
        try { data = JSON.parse(e.dataTransfer.getData('text/plain')); } catch {}
        const targetQi = parseInt(zone.dataset.qi, 10);
        const targetSlot = parseInt(zone.dataset.slot, 10);
        if (!data || data.qi !== targetQi || !data.choice) return;
        placeChoiceInSlot(targetQi, targetSlot, data.choice, typeof data.fromSlot === 'number' ? data.fromSlot : null);
      });
    });

    // Dropzone on Kotak A (dragging back from Kotak B)
    rootEl.querySelectorAll('[data-bank-dropzone]').forEach(bank => {
      bank.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        bank.classList.add('is-drag-over');
      });
      bank.addEventListener('dragleave', () => bank.classList.remove('is-drag-over'));
      bank.addEventListener('drop', (e) => {
        e.preventDefault();
        bank.classList.remove('is-drag-over');
        let data = null;
        try { data = JSON.parse(e.dataTransfer.getData('text/plain')); } catch {}
        const bankQi = parseInt(bank.dataset.qi, 10);
        if (!data || data.qi !== bankQi || typeof data.fromSlot !== 'number') return;
        removeSlotToBank(bankQi, data.fromSlot);
      });
    });

    // Submit match answer
    rootEl.querySelectorAll('[data-match-submit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.matchSubmit, 10);
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getMatchDraft(item);
        const pairs = Array.isArray(item.pairs) ? item.pairs : [];
        if (draft.slots.filter(Boolean).length < pairs.length) return;
        const ok = pairs.every((p, idx) => draft.slots[idx] === p.match);
        state.quizAnswers[qi] = { submitted: true, slots: [...draft.slots], ok };
        delete state.quizMatchDraft[qi];
        saveQuizAnswers();
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    // Clear unsubmitted draft
    rootEl.querySelectorAll('[data-match-clear]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.matchClear, 10);
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        delete state.quizMatchDraft[qi];
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    // Pick BETUL / SALAH in checklist row
    rootEl.querySelectorAll('[data-tf-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.qi, 10);
        const rowIdx = parseInt(btn.dataset.row, 10);
        const val = btn.dataset.val === 'true';
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getTfDraft(item);
        draft.choices[rowIdx] = draft.choices[rowIdx] === val ? null : val;
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    // Submit Betul/Salah checklist answer
    rootEl.querySelectorAll('[data-tf-submit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.tfSubmit, 10);
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        const draft = getTfDraft(item);
        const rows = Array.isArray(item.items) ? item.items : [];
        if (draft.choices.filter(v => typeof v === 'boolean').length < rows.length) return;
        const ok = rows.every((r, idx) => draft.choices[idx] === Boolean(r.answer));
        state.quizAnswers[qi] = { submitted: true, choices: [...draft.choices], ok };
        delete state.quizTfDraft[qi];
        saveQuizAnswers();
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });

    // Clear unsubmitted Betul/Salah draft
    rootEl.querySelectorAll('[data-tf-clear]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = parseInt(btn.dataset.tfClear, 10);
        const item = getItemByQi(qi);
        if (!item || isQuizItemAnswered(item)) return;
        delete state.quizTfDraft[qi];
        const prevY = window.scrollY;
        afterChange();
        window.scrollTo({ top: prevY, behavior: 'auto' });
      });
    });
  }

  function bindReaderQuizEvents(container, ch) {
    container.querySelector('[data-bridge-khatimah]')?.addEventListener('click', () => {
      const kIdx = DATA.chapters.findIndex(c => c.id === 'ch_khatimah');
      if (kIdx >= 0) jumpToSubtopic(kIdx, 0);
    });
    container.querySelector('[data-bridge-quiz]')?.addEventListener('click', (e) => {
      openQuizForGroup(e.currentTarget.dataset.bridgeQuiz);
    });
    container.querySelectorAll('[data-rquiz-part]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.quizF36Part = btn.dataset.rquizPart;
        state.readerQuizSchema = false;
        renderReader();
      });
    });
    container.querySelector('[data-rquiz-schema]')?.addEventListener('click', () => {
      const groupId = chapterIdToQuizGroup(ch.id);
      const groupMeta = QUIZ_GROUPS.find(g => g.id === groupId);
      const part = groupId === 'f36' ? state.quizF36Part : 'all';
      const items = getIndexedQuizItems(groupId, part);
      const stats = computeQuizStats(items);
      if (stats.answered < stats.total) {
        openQuizLockPopup(items, stats, groupMeta?.short || ch.title, '.chapter-end-quiz-box .quiz-container');
        return;
      }
      state.readerQuizSchema = !state.readerQuizSchema;
      renderReader();
    });
    container.querySelector('[data-rquiz-reset]')?.addEventListener('click', (e) => {
      const gid = e.currentTarget.dataset.rquizReset;
      getIndexedQuizItems(gid, 'all').forEach(it => {
        delete state.quizAnswers[it.qi];
        delete state.quizMatchDraft[it.qi];
        delete state.quizTfDraft[it.qi];
        delete state.quizMultiDraft[it.qi];
        delete state.quizFillDraft[it.qi];
      });
      shuffleQuizGroupOrder(gid);
      state.readerQuizSchema = false;
      state.quizRevealSchema = false;
      saveQuizAnswers();
      renderReader();
      renderQuiz();
      announceStatus('Kuiz fasal dimulakan semula dengan susunan soalan secara rawak.');
    });
    container.querySelector('[data-rquiz-open]')?.addEventListener('click', (e) => {
      openQuizForGroup(e.currentTarget.dataset.rquizOpen);
    });
    bindQuizInteractiveEvents(container.querySelector('.chapter-end-quiz-box'), () => {
      renderReader();
      renderQuiz();
    });
  }

  function renderQuizMenu() {
    const menu = $('#quizNavMenu');
    if (!menu) return;
    const allStats = computeQuizStats(getIndexedQuizItems('all'));
    menu.innerHTML = QUIZ_DASH_CARDS.map(g => {
      const items = getIndexedQuizItems(g.id, g.part);
      const st = computeQuizStats(items);
      const isActive = state.activeTab === 'quiz' && state.quizShowQuestions && state.quizGroup === g.id && (g.id !== 'f36' || state.quizF36Part === g.part);
      return `
        <button type="button" class="quiz-nav-item ${isActive ? 'active' : ''}" role="menuitem" data-quiz-group="${g.id}" data-quiz-part="${g.part}">
          <span class="quiz-nav-item-main">
            <strong>${escHtml(g.short)} (${items.length} soalan)</strong>
            <span>${escHtml(g.label)}</span>
          </span>
          <span class="quiz-nav-item-pct">${st.correct}/${st.total} · ${st.pct}%</span>
        </button>
      `;
    }).join('') + `
      <div class="quiz-nav-footer">
        <span>Jumlah Keseluruhan Al-Wasaṭiyyah fī al-Qur’ān al-Karīm</span>
        <strong>${allStats.correct} / ${allStats.total} (${allStats.pct}%)</strong>
      </div>
    `;
    menu.querySelectorAll('[data-quiz-group]').forEach(btn => {
      btn.addEventListener('click', () => {
        openQuizForGroup(btn.dataset.quizGroup, btn.dataset.quizPart || 'all');
      });
    });
  }

  function openQuizMenu() {
    const menu = $('#quizNavMenu');
    const trigger = $('#tabBtn-quiz');
    if (!menu || !trigger) return;
    renderQuizMenu();
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const rect = trigger.getBoundingClientRect();
    const menuW = menu.offsetWidth || 340;
    const left = Math.max(12, Math.min(window.innerWidth - menuW - 12, rect.left));
    menu.style.top = `${Math.round(rect.bottom + 6)}px`;
    menu.style.left = `${Math.round(left)}px`;
  }

  function closeQuizMenu() {
    const menu = $('#quizNavMenu');
    const trigger = $('#tabBtn-quiz');
    if (menu) menu.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  function openQuizForGroup(groupId, part = 'all') {
    if (!QUIZ_GROUPS.some(g => g.id === groupId)) groupId = 'm';
    state.quizGroup = groupId;
    state.quizShowQuestions = true;
    state.quizF36Part = 'all';
    safeStorageSet(STORAGE_KEYS.quizGroup, groupId);
    closeQuizMenu();
    switchTab('quiz');
    renderQuiz();
    scrollToElementTop($('#main-content'));
  }

  function renderQuiz() {
    const box = $('#quizContainer');
    const dash = $('#quizDashboard');
    const subBar = $('#quizSubFilterBar');
    const activeBox = $('#quizActiveSummary');
    const footerNav = $('#quizFooterNav');
    const schemaBtn = $('#quizSchemaToggleBtn');
    const resetGroupBtn = $('#quizResetGroupBtn');
    if (!box) return;

    if (!DATA.quiz.length) {
      $('#quizScoreText').textContent = 'Keseluruhan: 0 / 0 (0%)';
      if (dash) dash.hidden = true;
      if (subBar) subBar.hidden = true;
      if (activeBox) activeBox.hidden = true;
      box.hidden = false;
      box.innerHTML = '<div class="empty-state">Slot Kuiz Kefahaman Buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm sedia diisi setelah selesai terjemahan dan pengesahan soalan setiap Bahagian.</div>';
      if (footerNav) footerNav.innerHTML = '';
      return;
    }

    if (!QUIZ_GROUPS.some(g => g.id === state.quizGroup)) state.quizGroup = 'm';
    const allStats = computeQuizStats(getIndexedQuizItems('all'));
    $('#quizScoreText').textContent = `Keseluruhan: ${allStats.correct} / ${allStats.total} (${allStats.pct}%)`;

    if (dash) {
      dash.hidden = state.quizShowQuestions;
      dash.innerHTML = QUIZ_DASH_CARDS.map(g => {
        const gStats = computeQuizStats(getIndexedQuizItems(g.id, g.part));
        return `
          <button type="button" class="quiz-dash-card" data-dash-group="${g.id}" data-dash-part="${g.part}">
            <div class="qdc-top">
              <span class="qdc-tag">${escHtml(g.short)}</span>
              <span class="qdc-pct">${gStats.pct}%</span>
            </div>
            <div class="qdc-title">${escHtml(g.label)}</div>
            <div class="qdc-meta">
              <span>Skor: <strong>${gStats.correct}/${gStats.total}</strong></span>
              <span>Dijawab: ${gStats.answered}/${gStats.total}</span>
            </div>
            <div class="qdc-bar" aria-hidden="true">
              <div class="qdc-bar-fill" style="width:${gStats.pct}%;"></div>
            </div>
          </button>
        `;
      }).join('');
      dash.querySelectorAll('[data-dash-group]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.quizGroup = btn.dataset.dashGroup;
          state.quizShowQuestions = true;
          state.quizF36Part = btn.dataset.dashPart || 'all';
          state.quizRevealSchema = false;
          safeStorageSet(STORAGE_KEYS.quizGroup, state.quizGroup);
          renderQuiz();
          scrollToElementTop($('#main-content'));
        });
      });
    }

    if (!state.quizShowQuestions) {
      if (subBar) { subBar.innerHTML = ''; subBar.hidden = true; }
      if (activeBox) { activeBox.innerHTML = ''; activeBox.hidden = true; }
      box.innerHTML = '';
      box.hidden = true;
      if (schemaBtn) schemaBtn.hidden = true;
      if (resetGroupBtn) resetGroupBtn.hidden = true;
      if (footerNav) {
        footerNav.innerHTML = `
          <button type="button" class="ctrl-btn panel-home-btn" id="quizFrontHomeBtn" title="Kembali ke Paparan Utama &amp; Frontpage Pengenalan" aria-label="Kembali ke Paparan Utama (Home)">
            ${svgIcon('i-home', 'ic')} Home
          </button>
        `;
        $('#quizFrontHomeBtn')?.addEventListener('click', goHomeToFrontpage);
      }
      const menu = $('#quizNavMenu');
      if (menu && !menu.hidden) renderQuizMenu();
      return;
    }

    if (subBar) subBar.hidden = false;
    if (activeBox) activeBox.hidden = false;
    box.hidden = false;
    if (schemaBtn) schemaBtn.hidden = false;
    if (resetGroupBtn) resetGroupBtn.hidden = false;

    const activeMeta = QUIZ_GROUPS.find(g => g.id === state.quizGroup) || QUIZ_GROUPS[0];
    const part = state.quizGroup === 'f36' ? (state.quizF36Part === 'all' ? 'p1' : state.quizF36Part) : 'all';
    if (state.quizGroup === 'f36' && state.quizF36Part === 'all') state.quizF36Part = part;
    const items = getIndexedQuizItems(state.quizGroup, part);
    const stats = computeQuizStats(items);

    if (subBar) {
      if (state.quizGroup === 'f36') {
        subBar.innerHTML = `
          <div class="summary-pills-row" style="margin:0;">
            <button type="button" class="summary-pill-btn ${part === 'p1' ? 'active' : ''}" data-qpart="p1">Bahagian A · Soalan 1–20 (/20)</button>
            <button type="button" class="summary-pill-btn ${part === 'p2' ? 'active' : ''}" data-qpart="p2">Bahagian B · Soalan 21–40 (/20)</button>
          </div>
        `;
        subBar.querySelectorAll('[data-qpart]').forEach(btn => {
          btn.addEventListener('click', () => {
            state.quizF36Part = btn.dataset.qpart;
            state.quizRevealSchema = false;
            renderQuiz();
          });
        });
      } else {
        subBar.innerHTML = '';
      }
    }

    if (activeBox) {
      activeBox.innerHTML = `
        <div class="qas-left">
          <h3>${escHtml(activeMeta.label)}${state.quizGroup === 'f36' ? (part === 'p1' ? ' — Bahagian A (1–20)' : ' — Bahagian B (21–40)') : ''}</h3>
          <p>Skor Bahagian Ini: <strong>${stats.correct} / ${stats.total}</strong> · Dijawab: <strong>${stats.answered} / ${stats.total}</strong> · Ketepatan Semasa: <strong>${stats.pctAnswered}%</strong></p>
        </div>
        <div class="qas-metrics">
          <div class="qas-pct-box">
            <strong>${stats.pct}%</strong>
            <span>daripada 100%</span>
          </div>
          <span class="qas-grade ${stats.grade.cls}">${escHtml(stats.grade.label)}</span>
        </div>
      `;
    }

    const isComplete = stats.total > 0 && stats.answered >= stats.total;
    if (!isComplete && state.quizRevealSchema) state.quizRevealSchema = false;

    if (schemaBtn) {
      schemaBtn.classList.toggle('primary', isComplete && state.quizRevealSchema);
      schemaBtn.classList.toggle('is-locked', !isComplete);
      schemaBtn.setAttribute('aria-pressed', isComplete && state.quizRevealSchema ? 'true' : 'false');
      schemaBtn.setAttribute('aria-disabled', isComplete ? 'false' : 'true');
      schemaBtn.innerHTML = isComplete
        ? (state.quizRevealSchema ? 'Tutup Skema' : 'Skema Jawapan')
        : `${svgIcon('i-lock', 'ic ic-sm')} Skema Jawapan (${stats.answered}/${stats.total})`;
    }

    const activeLabel = `${activeMeta.short}${state.quizGroup === 'f36' ? (part === 'p1' ? ' · Bhg A' : ' · Bhg B') : ''}`;
    const schemaSheet = isComplete && state.quizRevealSchema
      ? renderQuizSchemaSheetHtml(items, stats, activeLabel)
      : '';

    box.innerHTML = schemaSheet + items.map((item, idx) => renderQuizCardHtml(item, idx, items.length, isComplete && state.quizRevealSchema)).join('');

    bindQuizInteractiveEvents(box, () => {
      renderQuiz();
      renderReader();
    });

    if (footerNav) {
      const prevPartBtn = state.quizGroup === 'f36' && part === 'p2'
        ? `<button type="button" class="nav-sub-btn" id="quizPrevPartBtn">${svgIcon('i-arrow-l', 'ic')} Bahagian A · 1–20</button>`
        : '';
      const nextPartBtn = state.quizGroup === 'f36' && part === 'p1'
        ? `<button type="button" class="nav-sub-btn" id="quizNextPartBtn">Bahagian B · 21–40 ${svgIcon('i-arrow-r', 'ic')}</button>`
        : '';
      footerNav.innerHTML = `
        ${prevPartBtn}
        <button type="button" class="ctrl-btn panel-home-btn" id="quizHomeToDashBtn" title="Kembali ke Frontpage Semua Fasal Kuiz" aria-label="Kembali ke Frontpage Kuiz (Home)">
          ${svgIcon('i-home', 'ic')} Home
        </button>
        ${nextPartBtn}
      `;
      $('#quizPrevPartBtn')?.addEventListener('click', () => {
        state.quizF36Part = 'p1';
        state.quizRevealSchema = false;
        renderQuiz();
        scrollToElementTop($('#main-content'));
      });
      $('#quizNextPartBtn')?.addEventListener('click', () => {
        state.quizF36Part = 'p2';
        state.quizRevealSchema = false;
        renderQuiz();
        scrollToElementTop($('#main-content'));
      });
      $('#quizHomeToDashBtn')?.addEventListener('click', () => {
        state.quizShowQuestions = false;
        state.quizRevealSchema = false;
        closeQuizMenu();
        renderQuiz();
        scrollToElementTop($('#main-content'));
      });
    }

    const menu = $('#quizNavMenu');
    if (menu && !menu.hidden) renderQuizMenu();
  }

  function renderFootnotes() {
    const fnBox = $('#footnotesList');
    const schBox = $('#scholarsGrid');
    const bibBox = $('#bibliographyGrid');
    const eraBar = $('#scholarEraToggle');
    const q = normalizeSearchText($('#fnSearchInput').value);

    $$('#archiveViewToggle .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.archive === state.archiveView));
    if (eraBar) eraBar.classList.toggle('hidden', state.archiveView !== 'scholars');

    fnBox?.classList.toggle('hidden', state.archiveView !== 'footnotes');
    schBox?.classList.toggle('hidden', state.archiveView !== 'scholars');
    bibBox?.classList.toggle('hidden', state.archiveView !== 'bibliography');

    if (state.archiveView === 'footnotes') {
      if (!DATA.footnotes.length) {
        fnBox.innerHTML = '<div class="empty-state">Slot Nota Kaki Takhrij Ilmiah sedia diisi mengikut Piawaian Penyelarasan (nota kaki [1], [2], ...).</div>';
        return;
      }
      const filtered = DATA.footnotes.filter(fn => !q || normalizeSearchText(fn.text).includes(q) || String(fn.num) === q);
      fnBox.innerHTML = filtered.map(fn => `
        <article class="card-box">
          <strong>[${fn.num}]</strong> ${formatMalayText(fn.text)}
        </article>
      `).join('') || '<div class="empty-state">Tiada nota kaki sepadan.</div>';
      return;
    }

    if (state.archiveView === 'scholars') {
      const list = (DATA.scholars || []).filter(s => {
        if (state.scholarEra !== 'all' && s.era !== state.scholarEra) return false;
        if (!q) return true;
        return (
          normalizeSearchText(s.name).includes(q) ||
          normalizeSearchText(s.nameAr).includes(q) ||
          normalizeSearchText(s.field).includes(q) ||
          normalizeSearchText(s.mainWorks).includes(q) ||
          normalizeSearchText(s.bio).includes(q) ||
          normalizeSearchText(s.contribution).includes(q)
        );
      });
      schBox.innerHTML = list.map(s => `
        <article class="card-box">
          <div class="scholar-meta-row">
            <span class="scholar-era-pill ${s.era === 'klasik' ? 'is-klasik' : 'is-moden'}">${s.era === 'klasik' ? 'Ulama Klasik' : 'Ulama Moden'}</span>
            <span class="module-num">${escHtml(s.dates)} · ${escHtml(s.citations)}</span>
          </div>
          <p class="card-ar" dir="rtl" lang="ar">${escHtml(state.showTashkil ? s.nameAr : stripTashkil(s.nameAr))}</p>
          <h3>${escHtml(s.name)}</h3>
          <div class="scholar-subline">${escHtml(s.field)}</div>
          <p><strong>Karya Rujukan:</strong> ${formatRichSnippet(s.mainWorks)}</p>
          <p>${formatRichSnippet(s.bio)}</p>
          <div class="scholar-contrib"><strong>Ketokohan &amp; Sumbangan dalam Al-Wasaṭiyyah fī al-Qur’ān al-Karīm:</strong> ${formatRichSnippet(s.contribution)}</div>
        </article>
      `).join('') || '<div class="empty-state">Tiada tokoh ulama sepadan dengan carian anda.</div>';
      return;
    }

    if (state.archiveView === 'bibliography') {
      const cats = (DATA.bibliography || []).map(cat => {
        const books = cat.books.filter(bk => !q || normalizeSearchText(bk.title).includes(q) || normalizeSearchText(bk.author).includes(q) || normalizeSearchText(cat.category).includes(q));
        return { ...cat, books };
      }).filter(cat => cat.books.length > 0);
      bibBox.innerHTML = cats.map(cat => `
        <article class="card-box">
          <p class="card-ar" dir="rtl" lang="ar">${escHtml(cat.categoryAr)}</p>
          <h3>${escHtml(cat.category)}</h3>
          <ol class="bib-list">
            ${cat.books.map(bk => `<li><strong>${escHtml(bk.title)}</strong> — ${formatRichSnippet(bk.author)}</li>`).join('')}
          </ol>
        </article>
      `).join('') || '<div class="empty-state">Tiada kitab atau buku rujukan sepadan.</div>';
    }
  }

  function openFootnoteModal(num) {
    const found = DATA.footnotes.find(f => f.num === num);
    $('#fnModalTitle').textContent = `Nota Kaki [${num}]`;
    $('#fnModalBody').innerHTML = found
      ? `<p>${formatMalayText(found.text)}</p>`
      : `<p>Nota kaki [${num}] belum didaftarkan dalam data semasa.</p>`;
    openDialog($('#fnModal'));
  }

  /* ================== SEARCH & BOOKMARKS ================== */
  function countMatchesInText(text, regex) {
    if (!text || !regex) return 0;
    const r = new RegExp(regex.source, regex.flags);
    let count = 0;
    let m;
    while ((m = r.exec(text)) !== null) {
      if (!m[0]) { r.lastIndex++; continue; }
      count++;
    }
    return count;
  }

  function buildSearchSnippetHtml(rawText, rawQuery, isArabic = false) {
    const clean = String(rawText || '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return '';
    const regex = buildFlexibleSearchRegex(rawQuery);
    let startIdx = 0;
    if (regex) {
      const m = regex.exec(clean);
      if (m) startIdx = Math.max(0, m.index - (isArabic ? 28 : 42));
    } else {
      const normText = normalizeSearchText(clean);
      const normQ = normalizeSearchText(rawQuery);
      const pos = normText.indexOf(normQ);
      if (pos >= 0) startIdx = Math.max(0, pos - 40);
    }
    const maxLen = isArabic ? 120 : 155;
    let slice = clean.slice(startIdx, startIdx + maxLen);
    const prefix = startIdx > 0 ? '...' : '';
    const suffix = startIdx + maxLen < clean.length ? '...' : '';
    let escaped = escHtml(slice);
    if (regex) {
      const r2 = new RegExp(regex.source, regex.flags);
      escaped = escaped.replace(r2, (hit) => (hit ? `<mark>${hit}</mark>` : hit));
    }
    return `${prefix}${escaped}${suffix}`;
  }

  function openSearchModal(prefillQuery) {
    const inp = $('#globalSearchInput');
    if (typeof prefillQuery === 'string' && inp) {
      inp.value = prefillQuery;
    }
    openDialog($('#searchModal'));
    if (inp && inp.value.trim()) {
      runGlobalSearch();
    }
    setTimeout(() => inp?.focus(), 40);
  }

  function removeHighlightsInElement(element) {
    if (!element) return;
    element.querySelectorAll('mark.content-search-match').forEach(mark => {
      const parent = mark.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(mark.textContent), mark);
        parent.normalize();
      }
    });
  }

  function highlightTextInElement(element, rawQuery) {
    if (!element || !rawQuery) return 0;
    removeHighlightsInElement(element);
    const regex = buildFlexibleSearchRegex(rawQuery);
    if (!regex) return 0;

    const textNodes = [];
    const walk = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          const p = node.parentElement;
          if (!p) return NodeFilter.FILTER_REJECT;
          if (
            p.tagName === 'SCRIPT' ||
            p.tagName === 'STYLE' ||
            p.tagName === 'BUTTON' ||
            p.tagName === 'CODE' ||
            p.closest('button, .subtopic-meta, .chapter-end-quiz-box, .subtopic-intisari-box[hidden]') ||
            p.classList.contains('content-search-match')
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    let node;
    while ((node = walk.nextNode())) {
      regex.lastIndex = 0;
      if (regex.test(node.nodeValue)) {
        textNodes.push(node);
      }
    }

    let matchCount = 0;
    textNodes.forEach(tNode => {
      const parent = tNode.parentNode;
      if (!parent) return;
      const text = tNode.nodeValue;
      const r = new RegExp(regex.source, regex.flags);
      const frag = document.createDocumentFragment();
      let lastIndex = 0;
      let m;
      while ((m = r.exec(text)) !== null) {
        if (!m[0]) { r.lastIndex++; continue; }
        if (m.index > lastIndex) {
          frag.appendChild(document.createTextNode(text.slice(lastIndex, m.index)));
        }
        const mark = document.createElement('mark');
        mark.className = 'content-search-match';
        mark.setAttribute('data-match-idx', String(matchCount));
        mark.textContent = m[0];
        frag.appendChild(mark);
        matchCount++;
        lastIndex = m.index + m[0].length;
      }
      if (lastIndex < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex)));
      }
      if (lastIndex > 0) {
        parent.replaceChild(frag, tNode);
      }
    });

    return matchCount;
  }

  function focusSearchMatch(idx, opts = {}) {
    const container = $('#readerContent');
    if (!container) return;
    const marks = container.querySelectorAll('mark.content-search-match');
    if (!marks.length) return;
    marks.forEach(m => m.classList.remove('active-match'));
    const safeIdx = ((idx % marks.length) + marks.length) % marks.length;
    state.activeMatchIdx = safeIdx;
    const target = marks[safeIdx];
    if (target) {
      target.classList.add('active-match');
      const details = target.closest('details');
      if (details) details.open = true;
      const intisariBox = target.closest('.subtopic-intisari-box');
      if (intisariBox && intisariBox.hidden) {
        intisariBox.hidden = false;
      }
      if (!opts.skipScroll) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    const countEl = $('#sfbCount');
    if (countEl) {
      countEl.textContent = `${safeIdx + 1}/${marks.length}`;
    }
  }

  function removeFloatingSearchToolbar() {
    const existing = $('#searchFloatingBar');
    if (existing) existing.remove();
  }

  function clearActiveSearch() {
    state.activeSearchQuery = '';
    state.searchResults = [];
    state.currentSearchResultIdx = -1;
    state.activeMatchIdx = 0;
    const inp = $('#globalSearchInput');
    if (inp) inp.value = '';
    removeFloatingSearchToolbar();
    removeHighlightsInElement($('#readerContent'));
  }

  function showFloatingSearchToolbar(query, totalMatches, statusNote = '') {
    removeFloatingSearchToolbar();
    const totalTopics = state.searchResults.length;
    let curTopicIdx = state.currentSearchResultIdx;
    if (curTopicIdx < 0 && totalTopics > 0) {
      curTopicIdx = state.searchResults.findIndex(r => r.ci === state.chIdx && r.si === state.stIdx);
      if (curTopicIdx >= 0) state.currentSearchResultIdx = curTopicIdx;
    }
    const hasTopics = totalTopics > 0;
    const topicLabel = hasTopics
      ? `📋 Hasil (${Math.max(1, curTopicIdx + 1)}/${totalTopics})`
      : '📋 Hasil Carian';

    const bar = document.createElement('div');
    bar.className = 'search-floating-bar';
    bar.id = 'searchFloatingBar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Navigasi Hasil Carian');
    bar.innerHTML = `
      <div class="sfb-badge">
        <span aria-hidden="true">🔍</span>
        <span>"<span class="sfb-query" title="${escHtml(query)}">${escHtml(query)}</span>"</span>
        <span class="sfb-count" id="sfbCount" title="Kedudukan padanan dalam subtopik ini">${totalMatches > 0 ? `1/${totalMatches}` : '0/0'}</span>
      </div>
      <div class="sfb-actions">
        <button type="button" class="sfb-btn" id="sfbPrevBtn" title="Padanan Sebelumnya Dalam Paparan Ini" aria-label="Padanan Sebelumnya" ${totalMatches <= 1 ? 'disabled' : ''}>▲</button>
        <button type="button" class="sfb-btn" id="sfbNextBtn" title="Padanan Seterusnya Dalam Paparan Ini" aria-label="Padanan Seterusnya" ${totalMatches <= 1 ? 'disabled' : ''}>▼</button>
        ${hasTopics ? `
          <span class="sfb-divider" aria-hidden="true"></span>
          <button type="button" class="sfb-topic-btn" id="sfbTopicListBtn" title="Buka Semula Senarai Semua ${totalTopics} Hasil Carian">${topicLabel}</button>
          <button type="button" class="sfb-btn" id="sfbPrevTopicBtn" title="Subtopik Hasil Carian Sebelumnya" aria-label="Subtopik Sebelumnya" ${curTopicIdx <= 0 ? 'disabled' : ''}>⏮</button>
          <button type="button" class="sfb-btn" id="sfbNextTopicBtn" title="Subtopik Hasil Carian Seterusnya" aria-label="Subtopik Seterusnya" ${curTopicIdx >= totalTopics - 1 ? 'disabled' : ''}>⏭</button>
        ` : ''}
        <span class="sfb-divider" aria-hidden="true"></span>
        <button type="button" class="sfb-btn sfb-close-btn" id="sfbCloseBtn" title="Padam Sorotan & Tutup Carian" aria-label="Tutup Carian">✕</button>
      </div>
    `;
    document.body.appendChild(bar);

    bar.querySelector('#sfbPrevBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      focusSearchMatch(state.activeMatchIdx - 1);
    });
    bar.querySelector('#sfbNextBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      focusSearchMatch(state.activeMatchIdx + 1);
    });
    bar.querySelector('#sfbTopicListBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openSearchModal(state.activeSearchQuery);
    });
    bar.querySelector('#sfbPrevTopicBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (curTopicIdx > 0) {
        const prevRes = state.searchResults[curTopicIdx - 1];
        state.currentSearchResultIdx = curTopicIdx - 1;
        jumpToSubtopic(prevRes.ci, prevRes.si, { fromSearch: true, searchPlace: prevRes.targetPlace });
      }
    });
    bar.querySelector('#sfbNextTopicBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (curTopicIdx < totalTopics - 1) {
        const nextRes = state.searchResults[curTopicIdx + 1];
        state.currentSearchResultIdx = curTopicIdx + 1;
        jumpToSubtopic(nextRes.ci, nextRes.si, { fromSearch: true, searchPlace: nextRes.targetPlace });
      }
    });
    bar.querySelector('#sfbCloseBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      clearActiveSearch();
    });

    if (statusNote) announceStatus(statusNote);
  }

  function applySearchHighlightInReader(opts = {}) {
    const query = state.activeSearchQuery;
    const container = $('#readerContent');
    if (!query || !container) {
      removeFloatingSearchToolbar();
      return;
    }
    const ch = DATA.chapters[state.chIdx];
    const st = ch?.subtopics[state.stIdx];
    const normQ = normalizeSearchText(query);

    // Jika padanan terletak dalam Intisari dan kotak Intisari masih tertutup, buka secara automatik
    if (st) {
      const intisariText = [st.summary || '', ...(st.keyPoints || [])].join(' ');
      const hasInIntisari = normalizeSearchText(intisariText).includes(normQ);
      const box = document.getElementById(`intisari-${st.id}`);
      const intisariBtn = document.querySelector(`[data-toggle-intisari="${st.id}"]`);
      if (box && box.hidden && (opts.searchPlace === 'intisari' || hasInIntisari)) {
        const bmAll = (st.blocks || []).map(b => b.text).join(' ');
        const arAll = [st.titleAr || '', ...(st.arabicBlocks || []).map(a => a.ar)].join(' ');
        const visibleProseHas =
          (state.langMode !== 'arabic' && normalizeSearchText(bmAll).includes(normQ)) ||
          (state.langMode !== 'malay' && normalizeSearchText(arAll).includes(normQ));
        if (opts.searchPlace === 'intisari' || !visibleProseHas) {
          box.hidden = false;
          intisariBtn?.classList.add('active');
          intisariBtn?.setAttribute('aria-expanded', 'true');
          state.openIntisariIds.add(st.id);
        }
      }
    }

    let matchCount = highlightTextInElement(container, query);

    // Jika tiada padanan dalam lajur bahasa semasa, tukar automatik ke mod Selari bila padanan ada di lajur sebelah
    if (matchCount === 0 && st && !opts._langSwitched) {
      const bmAll = (st.blocks || []).map(b => b.text).join(' ');
      const arAll = [st.titleAr || '', ...(st.arabicBlocks || []).map(a => a.ar)].join(' ');
      const hasBm = normalizeSearchText(bmAll).includes(normQ);
      const hasAr = normalizeSearchText(arAll).includes(normQ);
      if ((state.langMode === 'arabic' && hasBm) || (state.langMode === 'malay' && hasAr)) {
        state.langMode = 'parallel';
        safeStorageSet(STORAGE_KEYS.langMode, 'parallel');
        $$('#langModeToggle .seg-btn').forEach(x => x.classList.toggle('active', x.dataset.lang === 'parallel'));
        renderReader({ ...opts, _langSwitched: true });
        announceStatus('Mod paparan ditukar kepada Selari supaya padanan carian dapat diserlahkan.');
        return;
      }
    }

    showFloatingSearchToolbar(query, matchCount);
    if (matchCount > 0) {
      let startIdx = state.activeMatchIdx || 0;
      if (state.viewScope === 'chapter' && st && startIdx === 0) {
        const subCard = container.querySelector(`section.subtopic-card[data-sub-id="${st.id}"]`);
        const firstSubMark = subCard?.querySelector('mark.content-search-match');
        if (firstSubMark) {
          startIdx = parseInt(firstSubMark.getAttribute('data-match-idx') || '0', 10);
        }
      }
      setTimeout(() => focusSearchMatch(startIdx, { skipScroll: opts.skipScroll }), 80);
    } else if (opts.fromSearch && !opts.skipScroll) {
      scrollToReaderArticle('smooth');
    }
  }

  function runGlobalSearch() {
    const raw = ($('#globalSearchInput')?.value || '').trim();
    const list = $('#searchResultsList');
    const countEl = $('#searchResultsCount');
    if (!list || !countEl) return;
    const q = normalizeSearchText(raw);

    if (q.length < 2 && !/^\d+$/.test(raw)) {
      countEl.textContent = `Masukkan sekurang-kurangnya 2 aksara (atau nombor halaman) untuk mencari seluruh ${DATA.meta.totalSubtopics} subtopik, intisari, nota kaki, mutiara kata, dan glosari.`;
      list.innerHTML = '';
      return;
    }

    const flexRegex = buildFlexibleSearchRegex(raw);
    const fnMap = new Map((DATA.footnotes || []).map(f => [f.num, f.text]));
    const subHits = [];

    DATA.chapters.forEach((ch, ci) => {
      ch.subtopics.forEach((st, si) => {
        const matchedBm = (st.blocks || []).find(b => normalizeSearchText(b.text).includes(q));
        const matchedAr = (st.arabicBlocks || []).find(a => normalizeSearchText(a.ar).includes(q));
        const titleBmMatch = normalizeSearchText(st.title).includes(q);
        const titleArMatch = normalizeSearchText(st.titleAr).includes(q);
        const summaryMatch = normalizeSearchText(st.summary).includes(q);
        const matchedKp = (st.keyPoints || []).find(kp => normalizeSearchText(kp).includes(q));
        const matchedFnNum = (st.footnoteNums || []).find(n => normalizeSearchText(fnMap.get(n) || '').includes(q));
        const pageOrFihris = /^\d+$/.test(raw) && (String(st.page) === raw || String(st.fihrisNo) === raw);

        if (!matchedBm && !matchedAr && !titleBmMatch && !titleArMatch && !summaryMatch && !matchedKp && !matchedFnNum && !pageOrFihris) {
          return;
        }

        let targetPlace = 'bm';
        let badgeClass = 'badge-layer1';
        let badgeLabel = '📖 Teks Penuh';
        let snippetRaw = '';
        let snippetIsAr = false;

        if (matchedBm) {
          snippetRaw = matchedBm.text;
        } else if (matchedAr) {
          targetPlace = 'ar';
          badgeLabel = '📖 Teks Arab';
          snippetRaw = matchedAr.ar;
          snippetIsAr = true;
        } else if (titleBmMatch || titleArMatch) {
          targetPlace = titleArMatch && !titleBmMatch ? 'ar' : 'meta';
          badgeLabel = '📑 Tajuk Subtopik';
          snippetRaw = titleArMatch && !titleBmMatch ? st.titleAr : st.title;
          snippetIsAr = titleArMatch && !titleBmMatch;
        } else if (summaryMatch || matchedKp) {
          targetPlace = 'intisari';
          badgeClass = 'badge-layer2';
          badgeLabel = '📝 Intisari & Ringkasan';
          snippetRaw = summaryMatch ? st.summary : matchedKp;
        } else if (matchedFnNum) {
          targetPlace = 'footnote';
          badgeClass = 'badge-layer3';
          badgeLabel = `📎 Nota Kaki [${matchedFnNum}]`;
          snippetRaw = fnMap.get(matchedFnNum) || '';
        } else if (pageOrFihris) {
          targetPlace = 'meta';
          badgeLabel = `📄 hlm. ${st.page} · Fihris #${st.fihrisNo}`;
          snippetRaw = st.summary || st.title;
        }

        const totalOccurrences = flexRegex
          ? countMatchesInText(
              [
                st.title,
                st.titleAr,
                st.summary,
                ...(st.keyPoints || []),
                ...(st.blocks || []).map(b => b.text),
                ...(st.arabicBlocks || []).map(a => a.ar),
              ].join(' '),
              flexRegex
            )
          : 1;

        subHits.push({
          ch, ci, st, si,
          targetPlace,
          badgeClass,
          badgeLabel,
          totalOccurrences,
          snippetHtml: buildSearchSnippetHtml(snippetRaw, raw, snippetIsAr),
          snippetIsAr,
        });
      });
    });

    // Padanan tambahan dalam Mutiara Kata & Glosari (dipaparkan di bahagian bawah senarai jika wujud)
    const extraHits = [];
    (DATA.glossary || []).forEach((g) => {
      if (normalizeSearchText(`${g.term} ${g.ar} ${g.def}`).includes(q)) {
        extraHits.push({
          kind: 'glossary',
          title: `${g.term}${g.ar ? ` (${g.ar})` : ''}`,
          badgeLabel: '📚 Glosari Istilah',
          snippetHtml: buildSearchSnippetHtml(g.def, raw, false),
          term: g.term,
        });
      }
    });
    (DATA.quotes || []).slice(0, 200).forEach((qt) => {
      if (normalizeSearchText(`${qt.bm} ${qt.ar} ${qt.section}`).includes(q)) {
        extraHits.push({
          kind: 'quote',
          title: qt.section,
          badgeLabel: '💬 Mutiara Kata',
          snippetHtml: buildSearchSnippetHtml(qt.bm || qt.ar, raw, !qt.bm),
          filterText: qt.section,
        });
      }
    });

    state.searchResults = subHits;
    const extraNote = extraHits.length ? ` (+ ${extraHits.length} rujukan Glosari/Mutiara Kata)` : '';
    countEl.textContent = `Ditemui ${subHits.length} padanan subtopik untuk "${raw}"${extraNote}.`;

    const subHtml = subHits.slice(0, 60).map((hit, idx) => {
      const isCurrent = hit.ci === state.chIdx && hit.si === state.stIdx;
      return `
        <button type="button" class="search-hit ${isCurrent ? 'active-reading' : ''}" data-hit-idx="${idx}">
          <div class="search-hit-head">
            <span>${escHtml(hit.ch.sectionLabel)} · Fihris #${hit.st.fihrisNo} · hlm. ${hit.st.page}</span>
            <span class="search-hit-badges">
              <span class="search-layer-badge ${hit.badgeClass}">${escHtml(hit.badgeLabel)}</span>
              ${hit.totalOccurrences > 0 ? `<span class="search-match-count-pill">${hit.totalOccurrences}×</span>` : ''}
              ${isCurrent ? '<span class="search-result-current-badge">Sedang Dibaca 📖</span>' : ''}
            </span>
          </div>
          <div class="search-hit-title">${escHtml(hit.st.num)} · ${escHtml(hit.st.title)}</div>
          ${hit.st.titleAr ? `<div class="search-hit-ar" dir="rtl" lang="ar">${escHtml(hit.st.titleAr)}</div>` : ''}
          ${hit.snippetHtml ? `<div class="search-hit-snippet ${hit.snippetIsAr ? 'is-ar' : ''}" ${hit.snippetIsAr ? 'dir="rtl" lang="ar"' : ''}>${hit.snippetHtml}</div>` : ''}
        </button>
      `;
    }).join('');

    const extraHtml = extraHits.length ? `
      <div class="search-section-divider">Rujukan Tambahan dalam Glosari &amp; Mutiara Kata (${Math.min(extraHits.length, 12)})</div>
      ${extraHits.slice(0, 12).map((ex, idx) => `
        <button type="button" class="search-hit" data-extra-idx="${idx}">
          <div class="search-hit-head">
            <span>${escHtml(ex.badgeLabel)}</span>
            <span class="search-layer-badge badge-layer2">${ex.kind === 'glossary' ? 'Buka Glosari' : 'Buka Mutiara'}</span>
          </div>
          <div class="search-hit-title">${escHtml(ex.title)}</div>
          ${ex.snippetHtml ? `<div class="search-hit-snippet">${ex.snippetHtml}</div>` : ''}
        </button>
      `).join('')}
    ` : '';

    list.innerHTML = (subHtml + extraHtml) || '<div class="empty-state">Tiada padanan ditemui. Cuba kata kunci lain (Arab tanpa baris atau istilah BM).</div>';

    list.querySelectorAll('.search-hit[data-hit-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.hitIdx, 10);
        const hit = subHits[idx];
        if (!hit) return;
        state.activeSearchQuery = raw;
        state.searchResults = subHits;
        state.currentSearchResultIdx = idx;
        state.activeMatchIdx = 0;
        closeDialog($('#searchModal'));
        jumpToSubtopic(hit.ci, hit.si, { fromSearch: true, searchPlace: hit.targetPlace });
      });
    });

    list.querySelectorAll('.search-hit[data-extra-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ex = extraHits[parseInt(btn.dataset.extraIdx, 10)];
        if (!ex) return;
        closeDialog($('#searchModal'));
        if (ex.kind === 'glossary') {
          switchTab('glossary');
          const gi = $('#glossarySearchInput');
          if (gi) { gi.value = raw; renderGlossary(); }
        } else {
          switchTab('quotes');
          const qi = $('#quoteSearchInput');
          if (qi) { qi.value = raw; renderQuotes(); }
        }
      });
    });
  }

  function renderBookmarksModal() {
    const box = $('#bookmarksList');
    const flat = getFlatSubtopics('all').filter(x => state.bookmarks.has(x.st.id));
    if (!flat.length) {
      box.innerHTML = '<div class="empty-state">Belum ada penanda halaman disimpan. Tekan butang <strong>Tanda</strong> pada mana-mana subtopik untuk menyimpannya di sini.</div>';
      return;
    }
    box.innerHTML = flat.map(({ ch, chIdx, st, stIdx }) => `
      <button type="button" class="search-hit" data-bm-ch="${chIdx}" data-bm-st="${stIdx}">
        <div class="search-hit-head">
          <span>${escHtml(ch.sectionLabel)} · Fihris #${st.fihrisNo}</span>
          <span>hlm. ${st.page}</span>
        </div>
        <div class="search-hit-title">${escHtml(st.num)} · ${escHtml(st.title)}</div>
      </button>
    `).join('');

    box.querySelectorAll('[data-bm-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
        closeDialog($('#bookmarksModal'));
        jumpToSubtopic(parseInt(btn.dataset.bmCh, 10), parseInt(btn.dataset.bmSt, 10));
      });
    });
  }

  /* ================== ARABIC TTS (HYBRID R2 MP3 + WEB SPEECH) ================== */
  const R2_AUDIO_BASE = 'https://pub-b787df2470f24616a37ee7897414a45b.r2.dev/22-wasatiah-salabiy';
  let r2AudioKeys = new Set();
  const ttsAudio = new Audio();
  ttsAudio.preload = 'auto';

  async function loadR2AudioManifest() {
    try {
      const resp = await fetch(`${R2_AUDIO_BASE}/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const payload = await resp.json();
      if (payload && Array.isArray(payload.keys)) {
        r2AudioKeys = new Set(payload.keys);
        populateArabicVoices();
      }
    } catch (_) {}
  }

  function isArabicVoice(v) {
    if (!v) return false;
    const lang = String(v.lang || '').toLowerCase();
    const name = String(v.name || '').toLowerCase();
    if (lang.startsWith('ar') || lang.includes('_ar') || lang.includes('-ar')) return true;
    return /\b(arabic|arab|naayf|hamed|salma|tariq|maged|laila|zeina|zariyah)\b/.test(name) || /عرب/.test(name);
  }

  function getArabicVoices() {
    if (!('speechSynthesis' in window)) return [];
    const all = window.speechSynthesis.getVoices() || [];
    return all.filter(isArabicVoice);
  }

  function syncTtsAvailabilityUI(allCount, arCount) {
    const statusEl = $('#ttsStatusText');
    const helpBtn = $('#ttsHelpBtn');
    const hasR2 = r2AudioKeys.size > 0;
    const missing = allCount > 0 && arCount === 0;
    if (helpBtn) helpBtn.classList.toggle('is-needed', missing && !hasR2);
    if (!state.ttsActive && statusEl) {
      if (hasR2 && (!('speechSynthesis' in window) || missing)) {
        statusEl.textContent = `Audio R2 Neural aktif (${r2AudioKeys.size} segmen sedia)`;
        statusEl.classList.remove('is-warn');
      } else if (!('speechSynthesis' in window)) {
        statusEl.textContent = 'Pelayar tidak menyokong bacaan suara';
        statusEl.classList.add('is-warn');
      } else if (missing) {
        statusEl.textContent = 'Suara Arab gagal/tiada — guna Chrome/Firefox/Edge atau lihat Panduan';
        statusEl.classList.add('is-warn');
      } else if (hasR2) {
        statusEl.textContent = `Sedia membaca teks Arab (R2 Neural + Sistem)`;
        statusEl.classList.remove('is-warn');
      } else {
        statusEl.textContent = 'Sedia membaca teks Arab';
        statusEl.classList.remove('is-warn');
      }
    }
  }

  function populateArabicVoices() {
    if (!('speechSynthesis' in window)) {
      const sel = $('#arVoiceSelect');
      if (sel && r2AudioKeys.size > 0) {
        sel.innerHTML = '<option value="">Audio Awan R2 (Hamed ar-SA)</option>';
      }
      syncTtsAvailabilityUI(0, 0);
      return;
    }
    const sel = $('#arVoiceSelect');
    const all = window.speechSynthesis.getVoices() || [];
    const arVoices = all.filter(isArabicVoice);
    if (sel) {
      if (arVoices.length) {
        sel.innerHTML = arVoices.map(v => `<option value="${escHtml(v.voiceURI)}">${escHtml(v.name)} (${escHtml(v.lang)})</option>`).join('');
        if (state.selectedVoiceURI && arVoices.some(v => v.voiceURI === state.selectedVoiceURI)) {
          sel.value = state.selectedVoiceURI;
        } else {
          const preferred = arVoices.find(v => /naayf|hamed|salma|maged|tariq|google|natural/i.test(v.name)) || arVoices[0];
          if (preferred) {
            sel.value = preferred.voiceURI;
            state.selectedVoiceURI = preferred.voiceURI;
          }
        }
      } else if (r2AudioKeys.size > 0) {
        sel.innerHTML = '<option value="">Audio Awan R2 (Hamed ar-SA)</option>';
      } else {
        sel.innerHTML = all.length
          ? '<option value="">Tiada suara Arab dikesan (Cuba ar-SA)</option>'
          : '<option value="">Suara lalai sistem (ar-SA)</option>';
      }
    }
    syncTtsAvailabilityUI(all.length, arVoices.length);
  }

  function getActiveVoice() {
    const arVoices = getArabicVoices();
    if (!arVoices.length) return null;
    return arVoices.find(v => v.voiceURI === state.selectedVoiceURI)
      || arVoices.find(v => /naayf|hamed|salma|maged|tariq|google|natural/i.test(v.name))
      || arVoices[0];
  }

  function clearSpeakingHighlight() {
    $$('.speaking-active').forEach(el => el.classList.remove('speaking-active'));
  }

  function cleanArabicForSpeech(text) {
    return String(text || '')
      .replace(/\[\d+\]/g, ' ')
      .replace(/[﴿﴾۝]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitArabicChunks(text, maxLen = 155) {
    const cleaned = cleanArabicForSpeech(text);
    if (!cleaned) return [];
    if (cleaned.length <= maxLen) return [cleaned];
    const parts = cleaned.split(/(?<=[.،؛!؟:\n])\s+/);
    const chunks = [];
    let buf = '';
    for (const part of parts) {
      if (!part) continue;
      if ((buf ? `${buf} ${part}` : part).length <= maxLen) {
        buf = buf ? `${buf} ${part}` : part;
      } else {
        if (buf) {
          chunks.push(buf);
          buf = '';
        }
        if (part.length <= maxLen) {
          buf = part;
        } else {
          const words = part.split(/\s+/);
          for (const w of words) {
            if ((buf ? `${buf} ${w}` : w).length <= maxLen) {
              buf = buf ? `${buf} ${w}` : w;
            } else {
              if (buf) chunks.push(buf);
              buf = w;
            }
          }
        }
      }
    }
    if (buf) chunks.push(buf);
    return chunks;
  }

  let ttsTimer = null;
  function stopR2Audio() {
    ttsAudio.onended = null;
    ttsAudio.onerror = null;
    try {
      ttsAudio.pause();
      if (ttsAudio.getAttribute('src')) {
        ttsAudio.removeAttribute('src');
        ttsAudio.load();
      }
    } catch (_) {}
  }

  function stopTTS() {
    if (ttsTimer) {
      clearTimeout(ttsTimer);
      ttsTimer = null;
    }
    state.ttsQueue = [];
    state.ttsActive = false;
    clearSpeakingHighlight();
    stopR2Audio();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    $('#ttsStopBtn')?.classList.add('hidden');
    const all = ('speechSynthesis' in window) ? (window.speechSynthesis.getVoices() || []) : [];
    syncTtsAvailabilityUI(all.length, all.filter(isArabicVoice).length);
  }

  function openTtsGuideModal() {
    openDialog($('#ttsGuideModal'));
  }

  function speakNextInQueue() {
    clearSpeakingHighlight();
    if (!state.ttsQueue.length) {
      stopTTS();
      return;
    }
    const item = state.ttsQueue.shift();
    const audioUrl = item.audioUrl || null;
    const text = String(item.text || '').trim();
    if (!audioUrl && !text) {
      speakNextInQueue();
      return;
    }
    if (item.blockId) {
      const el = document.getElementById(item.blockId);
      if (el) {
        el.classList.add('speaking-active');
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
    const statusEl = $('#ttsStatusText');

    if (audioUrl) {
      if (statusEl) {
        statusEl.classList.remove('is-warn');
        statusEl.textContent = `Sedang membaca R2 Neural (${state.ttsQueue.length + 1} segmen)...`;
      }
      stopR2Audio();
      ttsAudio.src = audioUrl;
      ttsAudio.playbackRate = state.ttsRate || 0.95;
      ttsAudio.onended = () => { if (state.ttsActive) speakNextInQueue(); };
      ttsAudio.onerror = () => {
        if (!state.ttsActive) return;
        const fallback = item.fallbackText ? splitArabicChunks(item.fallbackText, 155) : [];
        if (fallback.length && 'speechSynthesis' in window && getArabicVoices().length) {
          const rest = state.ttsQueue;
          state.ttsQueue = fallback.map(p => ({ text: p, blockId: item.blockId || null })).concat(rest);
          speakNextInQueue();
          return;
        }
        stopTTS();
        if (statusEl) {
          statusEl.textContent = 'Gagal memuat audio Arab dari R2 — semak sambungan internet.';
          statusEl.classList.add('is-warn');
        }
      };
      const playPromise = ttsAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (ttsAudio.onerror) ttsAudio.onerror();
        });
      }
      return;
    }

    if (!('speechSynthesis' in window)) {
      stopTTS();
      openTtsGuideModal();
      return;
    }
    if (statusEl) {
      statusEl.classList.remove('is-warn');
      statusEl.textContent = `Sedang membaca (${state.ttsQueue.length + 1} segmen Arab)...`;
    }
    const utt = new SpeechSynthesisUtterance(text);
    const voice = getActiveVoice();
    utt.lang = (voice && voice.lang) ? voice.lang : 'ar-SA';
    utt.rate = state.ttsRate;
    if (voice) utt.voice = voice;
    utt.onend = () => { if (state.ttsActive) speakNextInQueue(); };
    utt.onerror = (ev) => {
      const errCode = ev && ev.error ? String(ev.error) : '';
      const wasActive = state.ttsActive;
      stopTTS();
      if (wasActive && errCode !== 'canceled' && errCode !== 'interrupted') {
        if (statusEl) {
          statusEl.textContent = 'Suara Arab disekat pelayar ini / belum dipasang — guna Chrome, Firefox atau Edge';
          statusEl.classList.add('is-warn');
        }
        openTtsGuideModal();
      }
    };
    window.speechSynthesis.speak(utt);
  }

  function speakArabicQueue(items) {
    const canR2 = item => Boolean(item && item.audioKey && r2AudioKeys.has(item.audioKey));
    const hasAnyR2 = (items || []).some(canR2);
    if (!hasAnyR2) {
      if (!('speechSynthesis' in window)) {
        announceStatus('Pelayar anda tidak menyokong bacaan suara Arab.');
        openTtsGuideModal();
        return;
      }
      const all = window.speechSynthesis.getVoices() || [];
      const arVoices = all.filter(isArabicVoice);
      if (all.length > 0 && arVoices.length === 0) {
        syncTtsAvailabilityUI(all.length, 0);
        announceStatus('Suara Arab belum diaktifkan atau disekat pelayar (Samsung/Mi Browser). Sila ikut panduan.');
        openTtsGuideModal();
        return;
      }
    }
    pauseMusicBox('Dijeda (Bacaan Arab aktif)');
    stopTTS();
    const chunked = [];
    for (const item of items) {
      if (!item || !item.text) continue;
      if (canR2(item)) {
        chunked.push({
          audioUrl: `${R2_AUDIO_BASE}/${encodeURIComponent(item.audioKey)}.mp3`,
          blockId: item.blockId || null,
          fallbackText: item.text,
        });
      } else {
        const parts = splitArabicChunks(item.text, 155);
        for (const p of parts) {
          chunked.push({ text: p, blockId: item.blockId || null });
        }
      }
    }
    state.ttsQueue = chunked;
    if (!state.ttsQueue.length) return;
    state.ttsActive = true;
    $('#ttsStopBtn').classList.remove('hidden');
    $('#ttsStatusText').textContent = `Menyediakan bacaan (${state.ttsQueue.length} segmen Arab)...`;
    if (state.ttsQueue[0].audioUrl) {
      speakNextInQueue();
    } else {
      ttsTimer = setTimeout(() => {
        ttsTimer = null;
        if (state.ttsActive) speakNextInQueue();
      }, 45);
    }
  }

  /* ================== TOPBAR NAV HORIZONTAL SCROLL ================== */
  function updateNavScrollHints() {
    const shell = $('#headerNavShell');
    const nav = $('#tabNav');
    const prevBtn = $('#navScrollPrev');
    const nextBtn = $('#navScrollNext');
    if (!shell || !nav) return;

    const maxScroll = Math.max(0, nav.scrollWidth - nav.clientWidth);
    const hasOverflow = maxScroll > 4;
    shell.classList.toggle('has-overflow', hasOverflow);

    const moreStart = hasOverflow && nav.scrollLeft > 4;
    const moreEnd = hasOverflow && nav.scrollLeft < maxScroll - 4;
    nav.classList.toggle('more-start', moreStart);
    nav.classList.toggle('more-end', moreEnd);

    if (prevBtn) prevBtn.disabled = !moreStart;
    if (nextBtn) nextBtn.disabled = !moreEnd;
  }

  function setupHeaderNavScroll() {
    const nav = $('#tabNav');
    const prevBtn = $('#navScrollPrev');
    const nextBtn = $('#navScrollNext');
    if (!nav) return;

    prevBtn?.addEventListener('click', () => {
      nav.scrollBy({ left: -Math.max(140, nav.clientWidth * 0.55), behavior: 'smooth' });
    });
    nextBtn?.addEventListener('click', () => {
      nav.scrollBy({ left: Math.max(140, nav.clientWidth * 0.55), behavior: 'smooth' });
    });

    nav.addEventListener('scroll', updateNavScrollHints, { passive: true });
    if ('ResizeObserver' in window) {
      new ResizeObserver(updateNavScrollHints).observe(nav);
    }
    window.addEventListener('resize', updateNavScrollHints, { passive: true });
    requestAnimationFrame(updateNavScrollHints);
  }

  /* ================== OFFLINE MUSIC BOX NASYID (WEB AUDIO API) ================== */
  const MUSIC_BOX_TRACKS = [
    {
      name: 'Hijāz Syahdu',
      stepMs: 430,
      // Maqam Hijaz on D: D4 Eb4 F#4 G4 A4 Bb4 C5 D5
      notes: [
        [293.66, 587.33], [369.99, null], [392.00, 196.00], [440.00, null],
        [466.16, 293.66], [440.00, null], [392.00, 196.00], [369.99, null],
        [311.13, 146.83], [369.99, null], [392.00, null], [440.00, 220.00],
        [392.00, null], [369.99, null], [311.13, null], [293.66, 146.83],
        [null, null], [440.00, 220.00], [523.25, null], [587.33, 293.66],
        [466.16, null], [440.00, null], [392.00, 196.00], [369.99, null],
        [311.13, null], [293.66, 146.83], [null, null], [null, null],
      ],
    },
    {
      name: 'Bayyātī Tenang',
      stepMs: 460,
      // Serene Kurd-Bayyati contemplative chime voicing (D-Eb/E-F-G-A-Bb-C-D)
      notes: [
        [293.66, 146.83], [349.23, null], [392.00, 196.00], [440.00, null],
        [392.00, null], [349.23, 220.00], [320.24, null], [293.66, 146.83],
        [null, null], [392.00, 196.00], [440.00, null], [466.16, 233.08],
        [523.25, null], [466.16, null], [440.00, 220.00], [392.00, null],
        [349.23, 174.61], [392.00, null], [349.23, null], [320.24, null],
        [293.66, 146.83], [null, null], [null, null],
      ],
    },
    {
      name: 'Nahāwand Damai',
      stepMs: 470,
      // Maqam Nahawand on C: C4 D4 Eb4 F4 G4 Ab4 Bb4 C5
      notes: [
        [261.63, 130.81], [311.13, null], [392.00, 196.00], [349.23, null],
        [311.13, 155.56], [293.66, null], [261.63, 130.81], [null, null],
        [392.00, 196.00], [415.30, null], [392.00, null], [349.23, 174.61],
        [311.13, null], [293.66, 146.83], [311.13, null], [349.23, null],
        [392.00, 196.00], [523.25, null], [466.16, 233.08], [415.30, null],
        [392.00, 196.00], [349.23, null], [293.66, null], [261.63, 130.81],
        [null, null], [null, null],
      ],
    },
    { name: 'Surah al-Baqarah (25m) · Syeikh Mishary al-Afasy', type: 'audio', src: './audio/surah-al-baqarah-25m.mp3' },
    { name: 'Lau Kāna Bainanā al-Ḥabīb (Music Box)', type: 'audio', src: './audio/lau-kana-bainana-al-habib.mp3' },
    { name: 'Yā Ḥabībal Qalbī (Flute)', type: 'audio', src: './audio/ya-habibal-qalbi-flute.mp3' },
  ];

  const musicBox = {
    ctx: null,
    audioEl: null,
    audioSrc: '',
    masterGain: null,
    playing: false,
    timer: null,
    step: 0,
    trackIdx: Math.max(0, Math.min(MUSIC_BOX_TRACKS.length - 1, parseInt(safeStorageGet(STORAGE_KEYS.musicTrack, '0'), 10) || 0)),
    volume: Math.max(0, Math.min(1, parseFloat(safeStorageGet(STORAGE_KEYS.musicVol, '0.38')) || 0.38)),
  };

  function ensureMusicAudio() {
    if (musicBox.ctx) return musicBox.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2600;

    const gain = ctx.createGain();
    gain.gain.value = musicBox.volume * 0.28;

    filter.connect(gain);
    gain.connect(ctx.destination);

    musicBox.ctx = ctx;
    musicBox.filterNode = filter;
    musicBox.masterGain = gain;
    return ctx;
  }

  function strikeMusicBoxNote(freq, gainScale) {
    if (!freq || !musicBox.ctx || !musicBox.filterNode) return;
    const ctx = musicBox.ctx;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainScale, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(musicBox.filterNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.4);
    osc2.stop(now + 1.4);
  }

  function updateMusicBoxUI(customStatus = null) {
    const bar = $('#musicBoxBar');
    const btn = $('#musicToggleBtn');
    const status = $('#musicStatusText');
    const select = $('#musicTrackSelect');
    const vol = $('#musicVolRange');

    if (select && String(select.value) !== String(musicBox.trackIdx)) {
      select.value = String(musicBox.trackIdx);
    }
    if (vol) {
      vol.value = String(Math.round(musicBox.volume * 100));
    }
    if (bar) bar.classList.toggle('is-playing', musicBox.playing);
    if (btn) {
      btn.innerHTML = musicBox.playing
        ? '<svg class="ic ic-sm" aria-hidden="true"><use href="#i-pause"/></svg><span>Henti</span>'
        : '<svg class="ic ic-sm" aria-hidden="true"><use href="#i-play"/></svg><span>Mainkan</span>';
    }
    if (status) {
      const track = MUSIC_BOX_TRACKS[musicBox.trackIdx];
      status.textContent = customStatus || (musicBox.playing ? `Bermain · ${track.name}` : 'Sedia · Luar talian');
    }
  }

  function tickMusicBox() {
    if (!musicBox.playing) return;
    const track = MUSIC_BOX_TRACKS[musicBox.trackIdx] || MUSIC_BOX_TRACKS[0];
    if (track.type === 'audio' || !track.notes) return;
    const pair = track.notes[musicBox.step % track.notes.length];
    if (pair) {
      if (pair[0]) strikeMusicBoxNote(pair[0], 0.42);
      if (pair[1]) strikeMusicBoxNote(pair[1], 0.18);
    }
    musicBox.step = (musicBox.step + 1) % track.notes.length;
    musicBox.timer = window.setTimeout(tickMusicBox, track.stepMs);
  }

  function playMusicBox() {
    window.clearTimeout(musicBox.timer);
    if (musicBox.audioEl) {
      musicBox.audioEl.pause();
    }
    const track = MUSIC_BOX_TRACKS[musicBox.trackIdx] || MUSIC_BOX_TRACKS[0];
    if (track.type === 'audio' && track.src) {
      if (!musicBox.audioEl) {
        musicBox.audioEl = new Audio();
        musicBox.audioEl.loop = true;
        musicBox.audioEl.preload = 'none';
      }
      const targetSrc = track.src;
      if (musicBox.audioSrc !== targetSrc) {
        musicBox.audioEl.src = targetSrc;
        musicBox.audioSrc = targetSrc;
      }
      musicBox.audioEl.volume = musicBox.volume;
      musicBox.playing = true;
      updateMusicBoxUI();
      const p = musicBox.audioEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (err && err.name === 'AbortError') return;
          if (musicBox.audioSrc !== targetSrc) return;
          musicBox.playing = false;
          updateMusicBoxUI('Klik Mainkan untuk mula audio');
        });
      }
      return;
    }

    const ctx = ensureMusicAudio();
    if (!ctx) {
      updateMusicBoxUI('Audio tidak disokong pelayar ini');
      return;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    musicBox.playing = true;
    updateMusicBoxUI();
    tickMusicBox();
  }

  function pauseMusicBox(customStatus = null) {
    window.clearTimeout(musicBox.timer);
    if (musicBox.audioEl) {
      musicBox.audioEl.pause();
    }
    musicBox.playing = false;
    updateMusicBoxUI(customStatus);
  }

  function initMusicBox() {
    const btn = $('#musicToggleBtn');
    const select = $('#musicTrackSelect');
    const vol = $('#musicVolRange');

    updateMusicBoxUI();

    btn?.addEventListener('click', () => {
      if (musicBox.playing) pauseMusicBox();
      else playMusicBox();
    });

    select?.addEventListener('change', (e) => {
      musicBox.trackIdx = Math.max(0, Math.min(MUSIC_BOX_TRACKS.length - 1, parseInt(e.target.value, 10) || 0));
      safeStorageSet(STORAGE_KEYS.musicTrack, String(musicBox.trackIdx));
      musicBox.step = 0;
      if (musicBox.playing) {
        playMusicBox();
      } else {
        updateMusicBoxUI();
      }
    });

    vol?.addEventListener('input', (e) => {
      musicBox.volume = Math.max(0, Math.min(1, parseInt(e.target.value, 10) / 100));
      safeStorageSet(STORAGE_KEYS.musicVol, String(musicBox.volume));
      if (musicBox.audioEl) {
        musicBox.audioEl.volume = musicBox.volume;
      }
      if (musicBox.masterGain && musicBox.ctx) {
        musicBox.masterGain.gain.setTargetAtTime(musicBox.volume * 0.28, musicBox.ctx.currentTime, 0.04);
      }
    });
  }

  /* ================== EVENT BINDINGS & INIT ================== */
  function bindEvents() {
    $$('.theme-btn').forEach(b => b.addEventListener('click', () => applyTheme(b.dataset.theme, true)));

    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.theme) {
        applyTheme(e.newValue || 'light', false);
      }
    });

    $('#fontDecBtn').addEventListener('click', () => applyFontSize(state.readerFontPx - 1));
    $('#fontIncBtn').addEventListener('click', () => applyFontSize(state.readerFontPx + 1));
    $('#printBtn').addEventListener('click', () => window.print());
    $('#focusModeBtn').addEventListener('click', () => toggleFocusMode());
    $('#toggleHeroCompactBtn').addEventListener('click', () => applyHeroCompact(!state.heroCompact));
    $('#expandHeroBtn')?.addEventListener('click', () => applyHeroCompact(false));
    $('#brandHomeBtn')?.addEventListener('click', goHomeToFrontpage);
    $('#footerHomeBtn')?.addEventListener('click', goHomeToFrontpage);
    $$('[data-home-frontpage]').forEach(btn => btn.addEventListener('click', goHomeToFrontpage));

    $('#heroStartReadBtn')?.addEventListener('click', () => {
      switchTab('reader');
      scrollToElementTop($('#main-content'));
    });
    $('#heroSummaryBtn')?.addEventListener('click', () => {
      switchTab('summary');
      scrollToElementTop($('#main-content'));
    });
    $('#openPeradabanBtn')?.addEventListener('click', openPeradabanModal);
    $('#heroPeradabanBtn')?.addEventListener('click', openPeradabanModal);
    $('#closePeradabanModal')?.addEventListener('click', () => closeDialog($('#peradabanModal')));
    $('#openTranslitBtn')?.addEventListener('click', openTranslitModal);
    $('#heroTranslitBtn')?.addEventListener('click', openTranslitModal);
    $('#closeTranslitModal')?.addEventListener('click', () => closeDialog($('#translitModal')));
    $('#footerCloseTranslitModal')?.addEventListener('click', () => closeDialog($('#translitModal')));
    $('#heroScholarsBtn')?.addEventListener('click', () => {
      state.archiveView = 'scholars';
      switchTab('footnotes');
      renderFootnotes();
      scrollToElementTop($('#main-content'));
    });

    $$('#dockTiles .dock-tile, #dockShowAllBtn').forEach(btn => {
      btn.addEventListener('click', () => selectSection(btn.dataset.section, true));
    });

    const tabButtons = $$('#tabNav .tab-btn');
    tabButtons.forEach((b, idx) => {
      b.addEventListener('click', () => {
        if (b.dataset.tab === 'quiz') {
          const menu = $('#quizNavMenu');
          const wasOpen = menu && !menu.hidden;
          const alreadyOnQuizHome = state.activeTab === 'quiz' && !state.quizShowQuestions;
          state.quizShowQuestions = false;
          switchTab('quiz');
          renderQuiz();
          scrollToElementTop($('#main-content'));
          if (!alreadyOnQuizHome || wasOpen) closeQuizMenu();
          else openQuizMenu();
          return;
        }
        if (b.dataset.tab === 'quotes') {
          state.quoteShowList = false;
          const qInp = $('#quoteSearchInput');
          if (qInp) qInp.value = '';
          renderQuotes();
        }
        closeQuizMenu();
        switchTab(b.dataset.tab);
        scrollToElementTop($('#main-content'));
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          closeQuizMenu();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const next = tabButtons[(idx + dir + tabButtons.length) % tabButtons.length];
          next.focus();
          switchTab(next.dataset.tab);
        }
      });
    });

    document.addEventListener('click', (e) => {
      const menu = $('#quizNavMenu');
      const trigger = $('#tabBtn-quiz');
      if (menu && !menu.hidden && !menu.contains(e.target) && !trigger?.contains(e.target)) {
        closeQuizMenu();
      }
    });

    $$('#sectionSwitcher .ris-btn').forEach(btn => {
      btn.addEventListener('click', () => selectSection(btn.dataset.section, false));
    });

    $$('#viewScopeToggle .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.viewScope = btn.dataset.scope;
        safeStorageSet(STORAGE_KEYS.viewScope, state.viewScope);
        syncViewScopeUI();
        renderReader();
        if (state.viewScope === 'chapter') {
          const activeId = DATA.chapters[state.chIdx]?.subtopics[state.stIdx]?.id;
          const card = activeId ? document.querySelector(`section.subtopic-card[data-sub-id="${activeId}"]`) : null;
          scrollToElementTop(card || $('#readerArticle'));
        } else {
          scrollToReaderArticle('smooth');
        }
      });
    });

    $$('#langModeToggle .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.langMode = btn.dataset.lang;
        safeStorageSet(STORAGE_KEYS.langMode, state.langMode);
        $$('#langModeToggle .seg-btn').forEach(x => x.classList.toggle('active', x === btn));
        renderReader();
      });
    });

    $('#tashkilBtn').addEventListener('click', () => {
      state.showTashkil = !state.showTashkil;
      safeStorageSet(STORAGE_KEYS.tashkil, String(state.showTashkil));
      const btn = $('#tashkilBtn');
      btn.textContent = state.showTashkil ? 'Tasykil: HIDUP' : 'Uji Bacaan (Tanpa Baris)';
      btn.classList.toggle('active', state.showTashkil);
      btn.setAttribute('aria-pressed', state.showTashkil ? 'true' : 'false');
      renderReader();
      renderSummary();
      renderGlossary();
      renderQuotes();
      renderFootnotes();
    });

    $('#toggleAllIntisariBtn')?.addEventListener('click', () => {
      state.showAllIntisari = !state.showAllIntisari;
      safeStorageSet(STORAGE_KEYS.autoIntisari, String(state.showAllIntisari));
      const btn = $('#toggleAllIntisariBtn');
      if (btn) {
        btn.textContent = state.showAllIntisari ? 'Intisari: PAPAR' : 'Intisari: TUTUP';
        btn.classList.toggle('active', state.showAllIntisari);
        btn.setAttribute('aria-pressed', state.showAllIntisari ? 'true' : 'false');
      }
      renderReader();
    });

    $('#openChapterSummaryBtn')?.addEventListener('click', () => openChapterSummaryModal(state.chIdx));
    $('#closeChapterSummaryModal')?.addEventListener('click', () => closeDialog($('#chapterSummaryModal')));

    $('#ttsChapterBtn').addEventListener('click', () => {
      const st = DATA.chapters[state.chIdx].subtopics[state.stIdx];
      const queue = [];
      if (st.titleAr) queue.push({ text: st.titleAr, blockId: null, audioKey: `title-${st.id}` });
      st.arabicBlocks.forEach((a, bi) => {
        if (a.ar) queue.push({ text: a.ar, blockId: `blk-${st.id}-${bi}`, audioKey: `blk-${st.id}-${bi}` });
      });
      speakArabicQueue(queue);
    });
    $('#ttsStopBtn').addEventListener('click', stopTTS);
    $('#ttsHelpBtn')?.addEventListener('click', openTtsGuideModal);
    $('#closeTtsGuideModal')?.addEventListener('click', () => closeDialog($('#ttsGuideModal')));
    $('#footerCloseTtsGuideModal')?.addEventListener('click', () => closeDialog($('#ttsGuideModal')));
    $('#arVoiceSelect').addEventListener('change', (e) => {
      state.selectedVoiceURI = e.target.value;
      safeStorageSet(STORAGE_KEYS.arVoice, state.selectedVoiceURI);
    });
    $$('.speed-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.ttsRate = parseFloat(btn.dataset.rate);
        safeStorageSet(STORAGE_KEYS.arRate, String(state.ttsRate));
        $$('.speed-btn').forEach(x => x.classList.toggle('active', x === btn));
        if (ttsAudio && !ttsAudio.paused) ttsAudio.playbackRate = state.ttsRate || 0.95;
      });
    });

    $('#headerMenuBtn')?.addEventListener('click', () => {
      const btn = $('#headerMenuBtn');
      if ($('#readerSidebar')?.classList.contains('open')) closeMobileSidebar(true);
      else openMobileSidebar(btn);
    });
    $('#toggleSidebarBtn')?.addEventListener('click', () => openMobileSidebar($('#toggleSidebarBtn')));
    $('#closeSidebarBtn')?.addEventListener('click', () => closeMobileSidebar(true));
    $('#sidebarBackdrop')?.addEventListener('click', () => closeMobileSidebar(true));
    $$('.drawer-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        if (!tab) return;
        closeMobileSidebar(false);
        switchTab(tab);
        scrollToElementTop($('#main-content'));
      });
    });
    if (mobileMq.addEventListener) mobileMq.addEventListener('change', syncSidebarMount);
    else if (mobileMq.addListener) mobileMq.addListener(syncSidebarMount);
    setupDrawerSwipeGesture();
    $('#sidebarSearch').addEventListener('input', renderSidebar);

    $('#markReadBtn').addEventListener('click', () => {
      const st = DATA.chapters[state.chIdx].subtopics[state.stIdx];
      if (state.readSubs.has(st.id)) state.readSubs.delete(st.id);
      else state.readSubs.add(st.id);
      safeStorageSet(STORAGE_KEYS.readSubs, JSON.stringify([...state.readSubs]));
      renderSidebar();
      renderReader();
    });

    $('#bookmarkSubBtn').addEventListener('click', () => {
      const st = DATA.chapters[state.chIdx].subtopics[state.stIdx];
      if (state.bookmarks.has(st.id)) state.bookmarks.delete(st.id);
      else state.bookmarks.add(st.id);
      safeStorageSet(STORAGE_KEYS.bookmarks, JSON.stringify([...state.bookmarks]));
      renderSidebar();
      renderReader();
    });

    $('#openSearchBtn').addEventListener('click', () => openSearchModal());
    $('#closeSearchModal').addEventListener('click', () => closeDialog($('#searchModal')));
    $('#globalSearchInput').addEventListener('input', runGlobalSearch);
    $('#globalSearchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runGlobalSearch();
        const firstHit = $('#searchResultsList')?.querySelector('.search-hit[data-hit-idx]');
        if (firstHit) firstHit.click();
      }
    });

    $('#openBookmarksBtn').addEventListener('click', () => {
      renderBookmarksModal();
      openDialog($('#bookmarksModal'));
    });
    $('#closeBookmarksModal').addEventListener('click', () => closeDialog($('#bookmarksModal')));
    $('#closeFnModal').addEventListener('click', () => closeDialog($('#fnModal')));
    $('#closeLightboxModal').addEventListener('click', () => closeDialog($('#lightboxModal')));
    $$('#lightboxZoomToggle .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#lightboxZoomToggle .seg-btn').forEach(x => x.classList.toggle('active', x === btn));
        const stage = $('#lightboxStage');
        if (stage) {
          stage.classList.remove('zoom-wide', 'zoom-fit', 'zoom-150');
          stage.classList.add(`zoom-${btn.dataset.zoom}`);
        }
      });
    });
    $('#lightboxJumpBtn')?.addEventListener('click', () => {
      const t = state.lightboxTarget;
      closeDialog($('#lightboxModal'));
      if (t && typeof t.targetCh === 'number') {
        jumpToSubtopic(t.targetCh, t.targetSt || 0);
      }
    });

    $$('#archiveViewToggle .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.archiveView = btn.dataset.archive;
        renderFootnotes();
      });
    });
    $$('#scholarEraToggle .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.scholarEra = btn.dataset.era;
        $$('#scholarEraToggle .seg-btn').forEach(x => x.classList.toggle('active', x === btn));
        renderFootnotes();
      });
    });

    $('#quoteSearchInput').addEventListener('input', renderQuotes);
    $('#glossarySearchInput').addEventListener('input', renderGlossary);
    $('#fnSearchInput').addEventListener('input', renderFootnotes);
    $('#closeQuizLockModal')?.addEventListener('click', () => closeDialog($('#quizLockModal')));
    $('#quizSchemaToggleBtn')?.addEventListener('click', () => {
      const part = state.quizGroup === 'f36' ? state.quizF36Part : 'all';
      const items = getIndexedQuizItems(state.quizGroup, part);
      const stats = computeQuizStats(items);
      const groupMeta = QUIZ_GROUPS.find(g => g.id === state.quizGroup);
      if (stats.answered < stats.total) {
        openQuizLockPopup(items, stats, groupMeta?.short || 'Bahagian Ini', '#quizContainer');
        return;
      }
      state.quizRevealSchema = !state.quizRevealSchema;
      renderQuiz();
    });
    $('#quizResetGroupBtn')?.addEventListener('click', () => {
      const part = state.quizGroup === 'f36' ? (state.quizF36Part === 'all' ? 'p1' : state.quizF36Part) : 'all';
      getIndexedQuizItems(state.quizGroup, part).forEach(it => {
        delete state.quizAnswers[it.qi];
        delete state.quizMatchDraft[it.qi];
        delete state.quizTfDraft[it.qi];
        delete state.quizMultiDraft[it.qi];
        delete state.quizFillDraft[it.qi];
      });
      shuffleQuizGroupOrder(state.quizGroup, part);
      state.quizRevealSchema = false;
      state.readerQuizSchema = false;
      saveQuizAnswers();
      renderQuiz();
      renderReader();
      announceStatus('Kuiz bahagian ini dimulakan semula dengan susunan soalan secara rawak.');
    });
    $('#quizResetBtn').addEventListener('click', () => {
      state.quizAnswers = {};
      state.quizMatchDraft = {};
      state.quizTfDraft = {};
      state.quizMultiDraft = {};
      state.quizFillDraft = {};
      QUIZ_GROUPS.forEach(g => shuffleQuizGroupOrder(g.id));
      state.quizRevealSchema = false;
      state.readerQuizSchema = false;
      saveQuizAnswers();
      renderQuiz();
      renderReader();
      announceStatus(`Semua ${DATA.quiz.length} soalan kuiz dimulakan semula dengan susunan secara rawak.`);
    });

    const syncRailMotionUI = () => {
      document.body.classList.toggle('rail-motion-paused', state.railMotionPaused);
      const rBtn = $('#railMotionToggleBtn');
      if (rBtn) {
        rBtn.innerHTML = state.railMotionPaused
          ? '<svg class="ic ic-sm" aria-hidden="true"><use href="#i-play"/></svg><span>Gerak Latar</span>'
          : '<svg class="ic ic-sm" aria-hidden="true"><use href="#i-pause"/></svg><span>Jeda Latar</span>';
      }
      const hBtn = $('#heroMotionToggleBtn');
      if (hBtn) {
        hBtn.textContent = state.railMotionPaused ? 'Main Gerak' : 'Jeda Gerak';
      }
    };
    syncRailMotionUI();
    const toggleMotionState = () => {
      state.railMotionPaused = !state.railMotionPaused;
      safeStorageSet(STORAGE_KEYS.railMotionPaused, state.railMotionPaused ? 'true' : 'false');
      syncRailMotionUI();
    };
    $('#railMotionToggleBtn')?.addEventListener('click', toggleMotionState);
    $('#heroMotionToggleBtn')?.addEventListener('click', toggleMotionState);

    window.addEventListener('scroll', updateScrollReadLine, { passive: true });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearchModal();
        return;
      }
      if (e.key === 'Escape') {
        if ($('#quizNavMenu') && !$('#quizNavMenu').hidden) {
          closeQuizMenu();
          return;
        }
        if ($('#readerSidebar').classList.contains('open')) {
          closeMobileSidebar(true);
          return;
        }
        if (state.focusMode) toggleFocusMode(false);
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ($$('dialog[open]').length > 0) return;
      if (e.key.toLowerCase() === 'f') {
        toggleFocusMode();
        return;
      }
      if (state.activeTab === 'reader') {
        if (e.key === 'ArrowLeft') $('#prevSubBtn').click();
        else if (e.key === 'ArrowRight') $('#nextSubBtn').click();
      }
    });
  }

  function restoreControlStates() {
    applyTheme(state.theme, false);
    applyFontSize(state.readerFontPx);
    applyHeroCompact(state.heroCompact);
    syncSectionFilterUI(state.sectionFilter);
    $$('#viewScopeToggle .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.scope === state.viewScope));
    $$('#langModeToggle .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === state.langMode));
    const tashkilBtn = $('#tashkilBtn');
    tashkilBtn.textContent = state.showTashkil ? 'Tasykil: HIDUP' : 'Uji Bacaan (Tanpa Baris)';
    tashkilBtn.classList.toggle('active', state.showTashkil);
    tashkilBtn.setAttribute('aria-pressed', state.showTashkil ? 'true' : 'false');
    const intisariAllBtn = $('#toggleAllIntisariBtn');
    if (intisariAllBtn) {
      intisariAllBtn.textContent = state.showAllIntisari ? 'Intisari: PAPAR' : 'Intisari: TUTUP';
      intisariAllBtn.classList.toggle('active', state.showAllIntisari);
      intisariAllBtn.setAttribute('aria-pressed', state.showAllIntisari ? 'true' : 'false');
    }
    $$('.speed-btn').forEach(b => b.classList.toggle('active', parseFloat(b.dataset.rate) === state.ttsRate));
  }

  let allowProgrammaticCopy = false;
  let toastHideTimer = null;

  function showToast(msg) {
    const toast = $('#toastNotice');
    const msgEl = $('#toastMsg');
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  function enableCopyProtection() {
    const isEditableTarget = (target) =>
      target instanceof Element &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

    const protectedMsg = 'Kandungan dilindungi. Sila baca secara terus dalam aplikasi 📖';

    ['copy', 'cut', 'contextmenu', 'dragstart'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (allowProgrammaticCopy || isEditableTarget(e.target)) return;
        e.preventDefault();
        if (evt === 'copy' || evt === 'cut' || evt === 'contextmenu') {
          showToast(protectedMsg);
        }
      });
    });

    document.addEventListener('selectstart', (e) => {
      if (allowProgrammaticCopy || isEditableTarget(e.target)) return;
      e.preventDefault();
    });

    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = String(e.key || '').toLowerCase();
      if (['c', 'x', 'a', 's', 'u'].includes(key)) {
        if ((key === 'c' || key === 'x' || key === 'a') && isEditableTarget(e.target)) {
          return;
        }
        e.preventDefault();
        showToast(protectedMsg);
      }
    });
  }

  function init() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').then(reg => reg.update()).catch(() => {});
    }
    enableCopyProtection();
    updateTopbarHeightVar();
    window.addEventListener('resize', updateTopbarHeightVar, { passive: true });
    installDialogLightDismissFallback();
    setupInstallButton();
    restoreControlStates();
    syncSidebarMount();
    bindEvents();
    setupHeaderNavScroll();
    initMusicBox();

    [
      initSummaryFilter,
      renderSidebar,
      renderReader,
      renderSummary,
      renderInfographics,
      renderQuotes,
      renderGlossary,
      renderQuiz,
      renderFootnotes,
      renderAskView,
    ].forEach(fn => {
      try { fn(); } catch (err) { console.error('Render error in', fn.name, err); }
    });

    loadR2AudioManifest();
    if ('speechSynthesis' in window) {
      populateArabicVoices();
      window.speechSynthesis.onvoiceschanged = populateArabicVoices;
      setTimeout(populateArabicVoices, 350);
      setTimeout(populateArabicVoices, 1200);
    } else {
      syncTtsAvailabilityUI(0, 0);
    }

    const urlTab = new URLSearchParams(window.location.search).get('tab');
    if (urlTab && ['reader', 'summary', 'infographic', 'quotes', 'glossary', 'quiz', 'footnotes', 'ask'].includes(urlTab)) {
      switchTab(urlTab);
    }
  }

  /* ================== TANYA BUKU (AI) ================== */
  const askState = {
    answerMode: 'hybrid',
    question: '',
    loading: false,
    answer: '',
    usedMode: '',
    error: '',
    model: '',
    sources: []
  };

  const ASK_STOPWORDS = new Set([
    'apa', 'apakah', 'siapa', 'siapakah', 'bila', 'bilakah', 'mana', 'manakah',
    'bagaimana', 'bagaimanakah', 'mengapa', 'kenapa', 'adakah', 'berapakah',
    'yang', 'dan', 'atau', 'serta', 'di', 'ke', 'dari', 'daripada', 'kepada',
    'pada', 'dalam', 'untuk', 'bagi', 'dengan', 'oleh', 'tentang', 'mengenai',
    'adalah', 'ialah', 'merupakan', 'iaitu', 'yakni', 'ini', 'itu', 'tersebut',
    'saya', 'aku', 'kita', 'kami', 'anda', 'kamu', 'mereka', 'beliau', 'dia',
    'boleh', 'dapat', 'ada', 'tiada', 'tidak', 'bukan', 'sila', 'tolong',
    'terangkan', 'jelaskan', 'nyatakan', 'huraikan', 'ceritakan', 'sebutkan',
    'maksud', 'erti', 'definisi', 'pengarang'
  ]);

  function extractAskTokens(query) {
    const norm = normalizeSearchText(query).replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!norm) return { tokens: [], phrase: '' };
    const filtered = norm.split(/\s+/).filter(t => t.length >= 2 && !ASK_STOPWORDS.has(t));
    const tokens = filtered.length ? Array.from(new Set(filtered)) : Array.from(new Set(norm.split(/\s+/).filter(t => t.length >= 2)));
    return { tokens, phrase: norm };
  }

  function scoreAskTokens(tokens, phrase, normText, weight, phraseWeight = 0) {
    let score = 0;
    let hits = 0;
    if (phraseWeight && phrase.length >= 4 && normText.includes(phrase)) score += phraseWeight;
    for (const tok of tokens) {
      if (normText.includes(tok)) {
        score += weight;
        hits += 1;
      }
    }
    return { score, hits };
  }

  function retrieveAskPassages(query) {
    const { tokens, phrase } = extractAskTokens(query);
    if (!tokens.length && phrase.length < 2) return [];

    const subBoostMap = new Map();
    const addBoost = (chIdx, stIdx, extraScore, extraText) => {
      if (!Number.isInteger(chIdx) || !Number.isInteger(stIdx)) return;
      const key = `${chIdx}:${stIdx}`;
      const prev = subBoostMap.get(key) || { score: 0, texts: [] };
      prev.score += extraScore;
      if (extraText) prev.texts.push(extraText);
      subBoostMap.set(key, prev);
    };

    (DATA.modules || []).forEach(m => {
      const mNorm = normalizeSearchText(`${m.num || ''} ${m.title || ''} ${m.desc || ''}`);
      const res = scoreAskTokens(tokens, phrase, mNorm, 4, 8);
      if (res.score > 0) addBoost(m.targetCh, m.targetSt, res.score, `${m.num}: ${m.title} — ${m.desc || ''}`);
    });

    (DATA.infographics || []).forEach(inf => {
      const iNorm = normalizeSearchText(`${inf.title || ''} ${inf.caption || ''}`);
      const res = scoreAskTokens(tokens, phrase, iNorm, 3, 6);
      if (res.score > 0) addBoost(inf.targetCh, inf.targetSt, res.score, `Infografik (${inf.title}): ${inf.caption || ''}`);
    });

    const quoteMatches = [];
    (DATA.quotes || []).forEach(qt => {
      const qNorm = normalizeSearchText(`${qt.section || ''} ${qt.bm || ''} ${qt.ar || ''}`);
      const res = scoreAskTokens(tokens, phrase, qNorm, 4, 10);
      if (res.score > 0) {
        quoteMatches.push({
          score: res.score + res.hits * 2,
          section: qt.section || 'Mutiara Kata',
          bm: qt.bm || ''
        });
      }
    });

    const glossaryMatches = [];
    (DATA.glossary || []).forEach(g => {
      const gNorm = normalizeSearchText(`${g.term || ''} ${g.ar || ''} ${g.def || ''}`);
      const res = scoreAskTokens(tokens, phrase, gNorm, 5, 12);
      if (res.score > 0) {
        glossaryMatches.push({
          score: res.score + res.hits * 2,
          term: g.term || '',
          ar: g.ar || '',
          def: g.def || ''
        });
      }
    });

    const candidates = [];
    (DATA.chapters || []).forEach((ch, chIdx) => {
      const chLabel = ch.sectionLabel || ch.title || `Bab ${chIdx + 1}`;
      const chNorm = normalizeSearchText(`${chLabel} ${ch.title || ''} ${ch.arabicTitle || ''} ${ch.chapterSummary || ''}`);
      (ch.subtopics || []).forEach((st, stIdx) => {
        const stNorm = normalizeSearchText(`${st.title || ''} ${st.titleAr || ''}`);
        const sumNorm = normalizeSearchText(`${st.summary || ''} ${(st.keyPoints || []).join(' ')}`);
        const bmTexts = (st.blocks || []).map(b => b?.text || '').filter(Boolean);
        const arTexts = (st.arabicBlocks || []).map(b => b?.ar || '').filter(Boolean);
        const bodyNorm = normalizeSearchText(`${bmTexts.join(' ')} ${arTexts.join(' ')}`);

        let score = 0;
        let matched = 0;
        if (phrase.length >= 4) {
          if (stNorm.includes(phrase)) score += 16;
          if (sumNorm.includes(phrase)) score += 10;
          if (bodyNorm.includes(phrase)) score += 10;
        }
        for (const tok of tokens) {
          let hit = false;
          if (stNorm.includes(tok)) { score += 8; hit = true; }
          if (chNorm.includes(tok)) { score += 4; hit = true; }
          if (sumNorm.includes(tok)) { score += 5; hit = true; }
          if (bodyNorm.includes(tok)) {
            const occ = Math.min(4, bodyNorm.split(tok).length - 1);
            score += 2 + occ;
            hit = true;
          }
          if (hit) matched += 1;
        }

        const boost = subBoostMap.get(`${chIdx}:${stIdx}`);
        if (boost) score += boost.score;
        if (score <= 0) return;
        score += matched * 3;

        const scoredParas = bmTexts.map((txt, idx) => {
          const pNorm = normalizeSearchText(`${txt} ${arTexts[idx] || ''}`);
          let pScore = 0;
          for (const tok of tokens) {
            if (pNorm.includes(tok)) pScore += 1;
          }
          return { idx, txt, pScore };
        });

        const topParas = scoredParas
          .filter(p => p.pScore > 0)
          .sort((a, b) => b.pScore - a.pScore || a.idx - b.idx)
          .slice(0, 6)
          .sort((a, b) => a.idx - b.idx)
          .map(p => p.txt);

        const kpBlock = (st.keyPoints || []).length ? `Intisari: ${(st.keyPoints || []).join(' ')}` : (st.summary || '');
        const excerptPieces = [
          kpBlock,
          ...(topParas.length ? topParas : bmTexts.slice(0, 4)),
          ...(boost?.texts || [])
        ].filter(Boolean);

        const fullExcerpt = excerptPieces.join('\n').slice(0, 2300);
        const snippetSource = topParas[0] || boost?.texts?.[0] || bmTexts[0] || st.summary || '';
        const pageStr = st.page || st.pdfRange || ch.pageRange || '-';

        candidates.push({
          targetTab: 'reader',
          chIdx,
          stIdx,
          score,
          ref: `${chLabel} • ${st.title}, Hlm. ${pageStr}`,
          tag: `${chLabel} • ${st.title} (Hlm. ${pageStr})`,
          snippet: snippetSource.slice(0, 175) + (snippetSource.length > 175 ? '...' : ''),
          text: fullExcerpt
        });
      });
    });

    candidates.sort((a, b) => b.score - a.score);
    const results = candidates.slice(0, 4);

    if (glossaryMatches.length) {
      glossaryMatches.sort((a, b) => b.score - a.score);
      const topG = glossaryMatches.slice(0, 4);
      results.push({
        targetTab: 'glossary',
        chIdx: 0,
        stIdx: 0,
        score: topG[0].score,
        ref: `Glosari Istilah (${topG.map(g => g.term).join(', ')})`,
        tag: `Glosari Istilah (${topG.map(g => g.term).join(', ')})`,
        snippet: `${topG[0].term} (${topG[0].ar}): ${topG[0].def}`.slice(0, 175),
        text: topG.map(g => `${g.term} (${g.ar}): ${g.def}`).join('\n')
      });
    } else if (quoteMatches.length) {
      quoteMatches.sort((a, b) => b.score - a.score);
      const topQ = quoteMatches.slice(0, 3);
      results.push({
        targetTab: 'quotes',
        chIdx: 0,
        stIdx: 0,
        score: topQ[0].score,
        ref: `Mutiara Kata (${topQ[0].section})`,
        tag: `Mutiara Kata · ${topQ[0].section}`,
        snippet: topQ[0].bm.slice(0, 175),
        text: topQ.map(q => `[${q.section}] ${q.bm}`).join('\n')
      });
    }

    return results;
  }

  function formatAskAnswerHtml(rawText) {
    const safe = escHtml(rawText);
    const formatted = safe
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]\n]{4,120}(?:Hlm\.|Glosari|Mutiara|Bab|Juzuk|Mukadimah)[^\]\n]*)\]/gi, '<span class="ask-cite-tag">[$1]</span>');
    return formatted
      .split(/\n{2,}/)
      .map(para => `<p>${para.replace(/\n/g, '<br>')}</p>`)
      .join('');
  }

  async function submitAskQuestion() {
    const q = String(askState.question || '').trim();
    if (q.length < 3) {
      askState.error = 'Sila taip soalan sekurang-kurangnya 3 aksara.';
      renderAskView();
      return;
    }

    if (!navigator.onLine) {
      askState.error = 'Anda sedang berada di luar talian (offline). Ciri Tanya Buku (AI) memerlukan sambungan internet, namun anda masih boleh menggunakan Carian Pintar Dwibahasa (Ctrl+K) secara offline.';
      renderAskView();
      return;
    }

    const passages = retrieveAskPassages(q);
    askState.sources = passages;
    askState.answer = '';
    askState.usedMode = '';
    askState.error = '';
    askState.model = '';

    if (askState.answerMode === 'strict' && !passages.length) {
      askState.error = 'Tiada petikan kata kunci yang sepadan ditemui dalam buku bagi mod Teks Buku Sahaja. Cuba tukar ke mod "Buku + Huraian Luas (AI)" atau gunakan kata kunci lain.';
      renderAskView();
      return;
    }

    askState.loading = true;
    renderAskView();

    try {
      const resp = await fetch('./api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: askState.answerMode,
          question: q,
          passages: passages.map(p => ({ ref: p.ref, text: p.text }))
        })
      });

      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await resp.json().catch(() => null) : null;

      if (!resp.ok) {
        if (resp.status === 404 || resp.status === 405) {
          throw new Error('Endpoint /api/ask tidak ditemui di pelayan ini. Pastikan projek di-deploy ke Cloudflare Pages dengan folder functions/api/ask.js.');
        }
        throw new Error(data?.error || `Permintaan gagal (status ${resp.status}).`);
      }

      askState.answer = data?.answer || '';
      askState.model = data?.model || '';
      askState.usedMode = data?.mode || askState.answerMode;
      if (!askState.answer) {
        askState.error = 'Tiada jawapan diterima daripada AI. Sila cuba lagi.';
      }
    } catch (err) {
      askState.error = err?.message || 'Gagal menghubungi perkhidmatan AI buat masa ini.';
    } finally {
      askState.loading = false;
      renderAskView();
    }
  }

  function renderAskView() {
    const container = $('#askContainer');
    if (!container) return;

    const descEl = $('#askModeDesc');
    if (descEl) {
      descEl.textContent = askState.answerMode === 'hybrid'
        ? 'Mengutamakan petikan buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm (termasuk Glosari, Modul, Infografik & Mutiara Kata), diikuti huraian lanjutan & aplikasi semasa oleh AI secara berlabel.'
        : 'Menjawab 100% hanya berdasarkan petikan yang ditemui dalam buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm (termasuk Glosari, Modul & Mutiara Kata) tanpa tambahan luar.';
    }

    const samplePrompts = [
      'Apakah maksud ummatan wasatan dan enam wajah wasatiah dalam al-Quran?',
      'Bagaimana mengaplikasikan nilai wasatiah al-Quran dalam cabaran dunia moden?',
      'Bagaimanakah pendekatan wasatiah al-Quran dalam akidah, qada dan qadar?',
      'Apakah bentuk wasatiah dalam ibadah, akhlak dan syariat Islam?'
    ];

    const modeOptions = [
      { id: 'hybrid', label: 'Buku + Huraian Luas (AI)' },
      { id: 'strict', label: 'Teks Buku Sahaja (Ketat)' }
    ];

    const offlineNotice = !navigator.onLine
      ? `<div class="ask-status-banner info">Anda sedang berada di luar talian (offline). Sambungkan internet untuk menggunakan Tanya Buku (AI).</div>`
      : '';
    const errorHtml = askState.error
      ? `<div class="ask-status-banner error">${escHtml(askState.error)}</div>`
      : '';
    const loadingHtml = askState.loading
      ? `<div class="ask-status-banner info">Sedang menapis petikan buku &amp; menyusun jawapan daripada Gemini...</div>`
      : '';

    const answerTitle = (askState.usedMode || askState.answerMode) === 'strict'
      ? 'Jawapan Ketat Berasaskan Teks Buku'
      : 'Jawapan Berpaksikan Buku + Huraian AI';

    const answerHtml = askState.answer
      ? `<section class="ask-answer-card" aria-live="polite">
          <div class="ask-answer-header">
            <span class="ask-answer-title">${answerTitle}</span>
            ${askState.model ? `<span class="ask-model-badge">Model: ${escHtml(askState.model)}</span>` : ''}
          </div>
          <div class="ask-answer-body">${formatAskAnswerHtml(askState.answer)}</div>
        </section>`
      : '';

    const sourcesHtml = askState.sources.length
      ? `<section aria-label="Petikan Rujukan yang Dipadankan">
          <h3 class="ask-sources-heading">Petikan Buku yang Dirujuk (${askState.sources.length} padanan teratas — klik untuk buka sumber):</h3>
          <div class="ask-sources-grid">
            ${askState.sources.map(s => `
              <div class="ask-source-card" role="button" tabindex="0" data-ask-tab="${escHtml(s.targetTab || 'reader')}" data-ask-ch="${s.chIdx}" data-ask-st="${s.stIdx}">
                <div class="ask-source-tag">${escHtml(s.tag)}</div>
                <div class="ask-source-snippet">${escHtml(s.snippet)}</div>
              </div>
            `).join('')}
          </div>
        </section>`
      : (askState.answer && !askState.error
          ? `<div class="ask-status-banner info">Tiada petikan kata kunci langsung ditemui dalam buku bagi soalan ini; jawapan di atas dijana berdasarkan pengetahuan umum yang selari dengan manhaj wasaṭiyyah al-Quran.</div>`
          : '');

    container.innerHTML = `
      ${offlineNotice}
      <section class="ask-panel">
        <div class="ask-mode-row" role="group" aria-label="Mod Jawapan AI">
          <span class="ask-mode-label">Mod jawapan:</span>
          ${modeOptions.map(opt => `
            <button class="ask-mode-pill ${askState.answerMode === opt.id ? 'active' : ''}" data-ask-mode="${opt.id}" type="button" ${askState.loading ? 'disabled' : ''}>${escHtml(opt.label)}</button>
          `).join('')}
        </div>

        <div class="ask-chips" aria-label="Contoh Soalan">
          ${samplePrompts.map(sp => `
            <button class="ask-chip-btn" data-ask-sample="${escHtml(sp)}" type="button" ${askState.loading ? 'disabled' : ''}>${escHtml(sp)}</button>
          `).join('')}
        </div>

        <form id="askBookForm">
          <textarea
            id="askQuestionInput"
            class="ask-textarea"
            rows="3"
            maxlength="700"
            placeholder="Taip soalan anda tentang kandungan buku Al-Wasaṭiyyah fī al-Qur’ān al-Karīm atau aplikasi wasaṭiyyah masa kini..."
            ${askState.loading ? 'disabled' : ''}
          >${escHtml(askState.question)}</textarea>
          <div class="ask-form-actions">
            <div class="ask-btn-group">
              <button class="ctrl-btn primary" id="btnAskSubmit" type="submit" ${askState.loading ? 'disabled' : ''}>
                ${askState.loading ? 'Menjana Jawapan...' : 'Tanya Buku'}
              </button>
              <button class="ctrl-btn" id="btnAskClear" type="button" ${askState.loading ? 'disabled' : ''}>Kosongkan</button>
            </div>
            <span class="ask-hint">Tekan Ctrl+Enter untuk hantar • Klik kad rujukan di bawah untuk semak nas asal</span>
          </div>
        </form>
      </section>

      ${loadingHtml}
      ${errorHtml}
      ${answerHtml}
      ${sourcesHtml}
    `;

    const inputEl = $('#askQuestionInput');
    inputEl?.addEventListener('input', (e) => {
      askState.question = e.target.value;
    });
    inputEl?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !askState.loading) {
        e.preventDefault();
        submitAskQuestion();
      }
    });

    $('#askBookForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!askState.loading) submitAskQuestion();
    });

    $('#btnAskClear')?.addEventListener('click', () => {
      askState.question = '';
      askState.answer = '';
      askState.usedMode = '';
      askState.error = '';
      askState.model = '';
      askState.sources = [];
      renderAskView();
      $('#askQuestionInput')?.focus();
    });

    container.querySelectorAll('[data-ask-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        askState.answerMode = btn.dataset.askMode;
        renderAskView();
      });
    });

    container.querySelectorAll('[data-ask-sample]').forEach(btn => {
      btn.addEventListener('click', () => {
        askState.question = btn.dataset.askSample;
        renderAskView();
        $('#askQuestionInput')?.focus();
      });
    });

    container.querySelectorAll('.ask-source-card').forEach(el => {
      const openSrc = () => {
        const targetTab = el.dataset.askTab || 'reader';
        if (targetTab === 'glossary' || targetTab === 'quotes') {
          switchTab(targetTab);
          scrollToElementTop($('#main-content'));
        } else {
          jumpToSubtopic(Number(el.dataset.askCh), Number(el.dataset.askSt));
        }
      };
      el.addEventListener('click', openSrc);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openSrc();
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
