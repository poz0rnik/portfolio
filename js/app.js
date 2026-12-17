/* ==========================================================================
   STEPAN GOLOV — ARCHITECTURAL MONOGRAPH INTERACTIVE ENGINE
   ========================================================================== */

(function () {
  'use strict';

  const I18N = window.PORTFOLIO_I18N;
  const PROJECTS = window.PORTFOLIO_PROJECTS;
  const COVER_PLATES = window.COVER_PLATES;

  const state = {
    lang: localStorage.getItem('sg_portfolio_lang') === 'en' ? 'en' : 'ru',
    filter: 'all',
    coverIdx: 0,
    coverTimer: null,
    activeCaseId: null,
    activeCaseTab: 'all',
    lightboxItems: [],
    lightboxIdx: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragOriginX: 0,
    dragOriginY: 0
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || key;
  const loc = (obj) => (typeof obj === 'string' ? obj : (obj[state.lang] || obj.ru || ''));

  /* ------------------------------------------------------------------------
     PORTRAIT GRACEFUL FALLBACK
     ------------------------------------------------------------------------ */
  function initPortrait() {
    const img = document.getElementById('portraitImg');
    const placeholder = document.getElementById('portraitPlaceholder');
    if (!img || !placeholder) return;

    const showPlaceholder = () => {
      img.classList.add('is-hidden');
      placeholder.classList.add('is-visible');
    };
    const showPhoto = () => {
      img.classList.remove('is-hidden');
      placeholder.classList.remove('is-visible');
    };

    img.addEventListener('error', showPlaceholder);
    img.addEventListener('load', () => {
      if (img.naturalWidth > 0) showPhoto();
      else showPlaceholder();
    });

    if (img.complete) {
      if (img.naturalWidth === 0) showPlaceholder();
      else showPhoto();
    }
  }

  /* ------------------------------------------------------------------------
     COVER PLATE ROTATOR
     ------------------------------------------------------------------------ */
  function initCoverRotator() {
    const dotsWrap = document.getElementById('coverPlateDots');
    if (!dotsWrap) return;

    dotsWrap.innerHTML = COVER_PLATES.map((_, idx) =>
      `<button type="button" class="cover-plate__dot${idx === 0 ? ' is-active' : ''}" data-dot="${idx}" aria-label="Slide ${idx + 1}"></button>`
    ).join('');

    dotsWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dot]');
      if (!btn) return;
      setCoverSlide(Number(btn.dataset.dot));
      restartCoverTimer();
    });

    setCoverSlide(0);
    restartCoverTimer();
  }

  function setCoverSlide(idx) {
    state.coverIdx = idx;
    document.querySelectorAll('.cover-plate__img').forEach((img, i) => {
      img.classList.toggle('is-active', i === idx);
    });
    document.querySelectorAll('.cover-plate__dot').forEach((dot, i) => {
      dot.classList.toggle('is-active', i === idx);
    });
    const numEl = document.getElementById('coverPlateNum');
    const nameEl = document.getElementById('coverPlateName');
    const plate = COVER_PLATES[idx];
    if (numEl) numEl.textContent = `FIG. 0${idx + 1}`;
    if (nameEl && plate) nameEl.textContent = plate[state.lang];
  }

  function restartCoverTimer() {
    if (state.coverTimer) clearInterval(state.coverTimer);
    state.coverTimer = setInterval(() => {
      setCoverSlide((state.coverIdx + 1) % COVER_PLATES.length);
    }, 4600);
  }

  /* ------------------------------------------------------------------------
     RENDER CONTENTS / INDEX (SPREAD 03)
     ------------------------------------------------------------------------ */
  function renderIndex() {
    const list = document.getElementById('contentsList');
    if (!list) return;

    list.innerHTML = PROJECTS.map((p, idx) => {
      const filteredOut = state.filter !== 'all' && p.category !== state.filter;
      return `
        <li class="contents-item${filteredOut ? ' is-filtered-out' : ''}" data-category="${p.category}">
          <a href="#project-${p.id}" class="contents-row${idx === 0 ? ' is-current' : ''}"
             style="--proj-accent: ${p.accent}" data-preview-id="${p.id}">
            <span class="contents-num">${p.num}.</span>
            <span class="contents-info">
              <span class="contents-name">${loc(p.title)}</span>
              <span class="contents-sub">${loc(p.typology)} · ${loc(p.location)}</span>
            </span>
            <span class="contents-right">
              <span class="mono-tag">${p.year} · Pg.${p.pg}</span>
              <span class="contents-arrow" aria-hidden="true">→</span>
            </span>
          </a>
        </li>
      `;
    }).join('');

    const firstVisible = PROJECTS.find((p) => state.filter === 'all' || p.category === state.filter) || PROJECTS[0];
    updateIndexPreview(firstVisible);

    list.querySelectorAll('.contents-row').forEach((row) => {
      const activate = () => {
        const proj = PROJECTS.find((p) => p.id === row.dataset.previewId);
        if (!proj) return;
        list.querySelectorAll('.contents-row').forEach((r) => r.classList.remove('is-current'));
        row.classList.add('is-current');
        updateIndexPreview(proj);
      };
      row.addEventListener('mouseenter', activate);
      row.addEventListener('focus', activate);
    });
  }

  function updateIndexPreview(proj) {
    if (!proj) return;
    const img = document.getElementById('indexPreviewImg');
    const cat = document.getElementById('indexPreviewCat');
    const yr = document.getElementById('indexPreviewYear');
    const epi = document.getElementById('indexPreviewEpigraph');
    const locEl = document.getElementById('indexPreviewLoc');
    if (img) {
      img.src = proj.spreadPlates.hero.src;
      img.alt = loc(proj.title);
    }
    if (cat) cat.textContent = loc(proj.typology);
    if (yr) yr.textContent = proj.year;
    if (epi) epi.textContent = loc(proj.epigraph);
    if (locEl) locEl.textContent = loc(proj.location);
  }

  /* ------------------------------------------------------------------------
     RENDER ALL 7 PROJECT MONOGRAPH SPREADS (SPREADS 04–10)
     ------------------------------------------------------------------------ */
  function renderProjectSpreads() {
    const container = document.getElementById('projects');
    if (!container) return;

    container.innerHTML = PROJECTS.map((p) => {
      const filteredOut = state.filter !== 'all' && p.category !== state.filter;
      const heroIdx = Math.max(0, p.gallery.findIndex((g) => g.src === p.spreadPlates.hero.src));
      const subHtml = p.spreadPlates.sub.map((item, sIdx) => {
        const gIdx = Math.max(0, p.gallery.findIndex((g) => g.src === item.src));
        const mediaCls = item.isDrawing
          ? 'plate-figure__media plate-figure__media--white plate-figure__media--contain'
          : 'plate-figure__media';
        return `
          <figure class="plate-figure" data-open-lb="${p.id}" data-lb-idx="${gIdx}">
            <div class="${mediaCls}">
              <img src="${item.src}" alt="${loc(item.caption)}" loading="lazy">
            </div>
            <figcaption class="plate-figure__caption">
              <span class="plate-badge">${sIdx + 2}</span>
              <span>${loc(item.caption)}</span>
            </figcaption>
          </figure>
        `;
      }).join('');

      let elevationHtml = '';
      if (p.spreadPlates.elevation) {
        const el = p.spreadPlates.elevation;
        const eIdx = Math.max(0, p.gallery.findIndex((g) => g.src === el.src));
        elevationHtml = `
          <figure class="plate-figure plate-elevation" data-open-lb="${p.id}" data-lb-idx="${eIdx}">
            <div class="plate-figure__media">
              <img src="${el.src}" alt="${loc(el.caption)}" loading="lazy">
            </div>
            <figcaption class="plate-figure__caption">
              <span class="plate-badge">${p.spreadPlates.sub.length + 2}</span>
              <span>${loc(el.caption)}</span>
              <span class="plate-leader" aria-hidden="true"></span>
              <span class="mono-tag">ZOOM ↗</span>
            </figcaption>
          </figure>
        `;
      }

      const boardBtnHtml = p.boardImage
        ? `<button type="button" class="btn-open-board" data-open-board="${p.id}">${t('ui.openBoard')} ↗</button>`
        : '';

      const specsHtml = p.specs.map((s) => `
        <div class="spec-cell">
          <span class="spec-cell__label">${loc(s.label)}</span>
          <span class="spec-cell__val">${loc(s.value)}</span>
        </div>
      `).join('');

      return `
        <article class="spread project-spread${filteredOut ? ' is-filtered-out' : ''}"
                 id="project-${p.id}"
                 style="--proj-accent: ${p.accent}"
                 data-pg="${p.pg}"
                 data-section-ru="${p.numPad}. ${p.title.ru}"
                 data-section-en="${p.numPad}. ${p.title.en}">
          <div class="spread__container">
            <div class="spread-topbar">
              <span class="mono-tag">${p.numPad} / ${loc(p.title)}</span>
              <span class="mono-tag">${loc(p.typology)} · ${p.year}</span>
            </div>

            <div class="project-spread__grid">
              <!-- Left Monograph Rail -->
              <div class="project-rail">
                <div class="project-rail__top">
                  <div class="project-concept-row">
                    <div class="project-diagram" aria-hidden="true">${p.diagramSvg}</div>
                    <div class="project-meta-stack">
                      <div class="project-meta-line">
                        <span>${t('ui.location')}</span>
                        <span>${loc(p.location)}</span>
                      </div>
                      <div class="project-meta-line">
                        <span>${t('ui.typology')}</span>
                        <span>${loc(p.typology)}</span>
                      </div>
                      <div class="project-meta-line">
                        <span>${t('ui.year')}</span>
                        <span>${p.year}</span>
                      </div>
                      <div class="project-meta-line">
                        <span>${t('ui.format')}</span>
                        <span>${loc(p.format)}</span>
                      </div>
                    </div>
                  </div>

                  <div class="project-title-group">
                    <p class="project-epigraph">${loc(p.epigraph)}</p>
                    <h2 class="project-title">${loc(p.title)}</h2>
                    <p class="project-subtitle">${loc(p.subtitle)}</p>
                  </div>

                  <p class="project-narrative">${loc(p.narrative)}</p>

                  <div class="project-specs">${specsHtml}</div>
                </div>

                <div class="project-rail__bottom">
                  <span class="project-chapter-num" aria-hidden="true">${p.num}</span>
                  <div class="project-rail__actions">
                    <button type="button" class="btn-open-case" data-open-case="${p.id}">
                      <span>${t('ui.openStudy')} (${p.gallery.length})</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    ${boardBtnHtml}
                  </div>
                </div>
              </div>

              <!-- Right Visual Canvas -->
              <div class="project-canvas">
                <figure class="plate-figure" data-open-lb="${p.id}" data-lb-idx="${heroIdx}">
                  <div class="plate-figure__media plate-figure__hero">
                    <img src="${p.spreadPlates.hero.src}" alt="${loc(p.spreadPlates.hero.caption)}" loading="lazy">
                  </div>
                  <figcaption class="plate-figure__caption">
                    <span class="plate-badge">1</span>
                    <span>${loc(p.spreadPlates.hero.caption)}</span>
                    <span class="plate-leader" aria-hidden="true"></span>
                    <span class="mono-tag">ZOOM ↗</span>
                  </figcaption>
                </figure>

                <div class="plate-subgrid">${subHtml}</div>
                ${elevationHtml}
              </div>
            </div>

            <div class="spread-bottombar">
              <span class="mono-tag">${loc(p.credits)}</span>
              <span class="page-folio">Pg. ${p.pg}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  /* ------------------------------------------------------------------------
     CASE STUDY DRAWER MODAL
     ------------------------------------------------------------------------ */
  function openCaseStudy(projId) {
    const proj = PROJECTS.find((p) => p.id === projId);
    if (!proj) return;
    state.activeCaseId = projId;
    state.activeCaseTab = 'all';

    renderCaseStudyBody(proj);

    const modal = document.getElementById('caseModal');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    document.getElementById('caseModalBody').scrollTop = 0;
  }

  function closeCaseStudy() {
    const modal = document.getElementById('caseModal');
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    state.activeCaseId = null;
    if (!document.getElementById('lightbox').classList.contains('is-open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function renderCaseStudyBody(proj) {
    document.getElementById('caseModalNum').textContent = proj.numPad;
    document.getElementById('caseModalTitle').textContent = loc(proj.title);

    const hasDrawings = proj.gallery.some((g) => g.type === 'drawing');
    const hasBoard = proj.gallery.some((g) => g.type === 'board');

    const tabs = [
      { id: 'all', label: `${t('ui.tabAll')} (${proj.gallery.length})` },
      { id: 'render', label: `${t('ui.tabRenders')} (${proj.gallery.filter((g) => g.type === 'render').length})` }
    ];
    if (hasDrawings) {
      tabs.push({ id: 'drawing', label: `${t('ui.tabDrawings')} (${proj.gallery.filter((g) => g.type === 'drawing').length})` });
    }
    if (hasBoard) {
      tabs.push({ id: 'board', label: t('ui.tabBoard') });
    }

    const filteredGallery = proj.gallery
      .map((item, origIdx) => ({ ...item, origIdx }))
      .filter((item) => state.activeCaseTab === 'all' || item.type === state.activeCaseTab);

    const principlesHtml = (proj.principles[state.lang] || []).map((line, i) => `
      <li>
        <span class="plate-badge">${i + 1}</span>
        <span>${line}</span>
      </li>
    `).join('');

    const specsHtml = proj.specs.map((s) => `
      <div class="spec-cell">
        <span class="spec-cell__label">${loc(s.label)}</span>
        <span class="spec-cell__val">${loc(s.value)}</span>
      </div>
    `).join('');

    const galleryHtml = filteredGallery.map((item, i) => {
      const isDrawingOrBoard = item.type === 'drawing' || item.type === 'board';
      const wideCls = item.wide || filteredGallery.length === 1 ? ' case-gallery__item--wide' : '';
      return `
        <figure class="case-gallery__item${wideCls}" data-open-lb="${proj.id}" data-lb-idx="${item.origIdx}">
          <div class="case-gallery__frame${isDrawingOrBoard ? ' case-gallery__frame--drawing' : ''}">
            <img src="${item.src}" alt="${loc(item.caption)}" loading="lazy">
          </div>
          <figcaption class="case-gallery__cap">
            <span class="plate-badge">${i + 1}</span>
            <span>${loc(item.caption)}</span>
            <span class="plate-leader" aria-hidden="true"></span>
            <span class="mono-tag">ZOOM ↗</span>
          </figcaption>
        </figure>
      `;
    }).join('');

    const body = document.getElementById('caseModalBody');
    body.style.setProperty('--proj-accent', proj.accent);
    body.innerHTML = `
      <div class="case-hero-grid">
        <div>
          <p class="project-epigraph">${loc(proj.epigraph)}</p>
          <h2 class="case-title-big">${loc(proj.title)}</h2>
          <p class="project-subtitle">${loc(proj.subtitle)}</p>
          <p class="case-lead-p">${loc(proj.narrative)}</p>
          <div class="case-credits">
            <span class="mono-tag" style="display:block;margin-bottom:4px;">${t('ui.credits')}</span>
            ${loc(proj.credits)}
          </div>
        </div>
        <div>
          <span class="mono-tag" style="display:block;margin-bottom:14px;">${t('ui.principles')}</span>
          <ul class="case-principles">${principlesHtml}</ul>
          <span class="mono-tag" style="display:block;margin-bottom:10px;">${t('ui.specs')}</span>
          <div class="project-specs">${specsHtml}</div>
        </div>
      </div>

      <div class="case-tabs" role="tablist">
        ${tabs.map((tb) => `
          <button type="button" class="case-tab${state.activeCaseTab === tb.id ? ' is-active' : ''}" data-case-tab="${tb.id}">
            ${tb.label}
          </button>
        `).join('')}
      </div>

      <div class="case-gallery">${galleryHtml}</div>
    `;
  }

  /* ------------------------------------------------------------------------
     PAN & ZOOM ARCHITECTURAL LIGHTBOX
     ------------------------------------------------------------------------ */
  function openLightbox(projId, idx) {
    const proj = PROJECTS.find((p) => p.id === projId);
    if (!proj) return;
    state.lightboxItems = proj.gallery;
    state.lightboxIdx = Math.max(0, Math.min(idx, proj.gallery.length - 1));
    resetZoom();
    renderLightboxSlide();

    const lb = document.getElementById('lightbox');
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeLightbox() {
    const lb = document.getElementById('lightbox');
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    resetZoom();
    if (!state.activeCaseId) {
      document.body.classList.remove('modal-open');
    }
  }

  function renderLightboxSlide() {
    const item = state.lightboxItems[state.lightboxIdx];
    if (!item) return;
    const img = document.getElementById('lightboxImg');
    img.src = item.src;
    img.alt = loc(item.caption);
    document.getElementById('lightboxCaption').textContent = loc(item.caption);
    document.getElementById('lightboxCounter').textContent =
      `${String(state.lightboxIdx + 1).padStart(2, '0')} / ${String(state.lightboxItems.length).padStart(2, '0')}`;
  }

  function applyTransform() {
    const img = document.getElementById('lightboxImg');
    const canvas = document.getElementById('lightboxCanvas');
    img.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    document.getElementById('lbZoomVal').textContent = `${Math.round(state.zoom * 100)}%`;
    canvas.classList.toggle('is-zoomed', state.zoom > 1.01);
  }

  function setZoom(nextZoom) {
    state.zoom = Math.max(1, Math.min(3.5, nextZoom));
    if (state.zoom <= 1.01) {
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
    }
    applyTransform();
  }

  function resetZoom() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    applyTransform();
  }

  function initLightboxEvents() {
    document.getElementById('lbClose').addEventListener('click', closeLightbox);
    document.getElementById('lbZoomIn').addEventListener('click', () => setZoom(state.zoom + 0.45));
    document.getElementById('lbZoomOut').addEventListener('click', () => setZoom(state.zoom - 0.45));
    document.getElementById('lbZoomReset').addEventListener('click', resetZoom);

    document.getElementById('lbPrev').addEventListener('click', () => {
      state.lightboxIdx = (state.lightboxIdx - 1 + state.lightboxItems.length) % state.lightboxItems.length;
      resetZoom();
      renderLightboxSlide();
    });
    document.getElementById('lbNext').addEventListener('click', () => {
      state.lightboxIdx = (state.lightboxIdx + 1) % state.lightboxItems.length;
      resetZoom();
      renderLightboxSlide();
    });

    const stage = document.getElementById('lightboxStage');
    const canvas = document.getElementById('lightboxCanvas');

    stage.addEventListener('wheel', (e) => {
      if (!document.getElementById('lightbox').classList.contains('is-open')) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom(state.zoom + delta);
    }, { passive: false });

    canvas.addEventListener('dblclick', () => {
      setZoom(state.zoom > 1.2 ? 1 : 2.1);
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (state.zoom <= 1.01) return;
      state.dragging = true;
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
      state.dragOriginX = state.panX;
      state.dragOriginY = state.panY;
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      state.panX = state.dragOriginX + (e.clientX - state.dragStartX);
      state.panY = state.dragOriginY + (e.clientY - state.dragStartY);
      applyTransform();
    });

    const endDrag = () => {
      state.dragging = false;
      canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  /* ------------------------------------------------------------------------
     BILINGUAL LANGUAGE SWITCHER
     ------------------------------------------------------------------------ */
  function applyLanguage(lang) {
    state.lang = lang;
    localStorage.setItem('sg_portfolio_lang', lang);
    document.documentElement.lang = lang;

    document.querySelectorAll('.lang-switch__btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.lang === lang);
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      const val = I18N[lang][key];
      if (val !== undefined) el.innerHTML = val;
    });

    document.querySelectorAll('.cover-plate__img').forEach((img, i) => {
      if (COVER_PLATES[i]) img.alt = COVER_PLATES[i][lang];
    });
    const sketchImg = document.querySelector('.cover-sketch img');
    if (sketchImg) {
      sketchImg.alt = lang === 'en' ? 'Author landscape concept sketch' : 'Авторский эскиз благоустройства';
    }

    setCoverSlide(state.coverIdx);
    renderIndex();
    renderProjectSpreads();
    updateRunningHeader();

    if (state.activeCaseId) {
      const proj = PROJECTS.find((p) => p.id === state.activeCaseId);
      if (proj) renderCaseStudyBody(proj);
    }
    if (document.getElementById('lightbox').classList.contains('is-open')) {
      renderLightboxSlide();
    }
  }

  /* ------------------------------------------------------------------------
     SCROLL PROGRESS & LIVE MONOGRAPH RUNNING HEADER
     ------------------------------------------------------------------------ */
  function updateRunningHeader() {
    const spreads = Array.from(document.querySelectorAll('[data-pg]')).filter(
      (el) => !el.classList.contains('is-filtered-out')
    );
    const markerY = window.scrollY + window.innerHeight * 0.35;
    let active = spreads[0];
    for (const sp of spreads) {
      if (sp.offsetTop <= markerY) active = sp;
    }
    if (active) {
      const pgEl = document.getElementById('runningPg');
      const titleEl = document.getElementById('runningTitle');
      if (pgEl) pgEl.textContent = `PG. ${active.dataset.pg}`;
      if (titleEl) {
        titleEl.textContent = state.lang === 'en' ? active.dataset.sectionEn : active.dataset.sectionRu;
      }
    }

    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
    const bar = document.getElementById('scrollProgress');
    if (bar) bar.style.width = `${pct}%`;
  }

  /* ------------------------------------------------------------------------
     COPY TO CLIPBOARD TOAST
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('copyToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
  }

  /* ------------------------------------------------------------------------
     GLOBAL EVENT DELEGATION & INIT
     ------------------------------------------------------------------------ */
  function initEvents() {
    // Language buttons
    document.querySelectorAll('.lang-switch__btn').forEach((btn) => {
      btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
    });

    // Mobile menu
    const menuBtn = document.getElementById('mobileMenuBtn');
    const mobileNav = document.getElementById('mobileNav');
    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!open));
      mobileNav.hidden = open;
    });
    mobileNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        menuBtn.setAttribute('aria-expanded', 'false');
        mobileNav.hidden = true;
      });
    });

    // Typology Filter Pills
    document.getElementById('filterPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      state.filter = btn.dataset.filter;
      document.querySelectorAll('.filter-pill').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.filter === state.filter);
      });
      renderIndex();
      renderProjectSpreads();
      updateRunningHeader();
    });

    // Click delegation for Case Study, Lightbox, Full Board, Copy
    document.addEventListener('click', (e) => {
      const openCaseBtn = e.target.closest('[data-open-case]');
      if (openCaseBtn) {
        openCaseStudy(openCaseBtn.dataset.openCase);
        return;
      }

      const openBoardBtn = e.target.closest('[data-open-board]');
      if (openBoardBtn) {
        const proj = PROJECTS.find((p) => p.id === openBoardBtn.dataset.openBoard);
        if (proj) {
          const bIdx = proj.gallery.findIndex((g) => g.type === 'board');
          openLightbox(proj.id, bIdx >= 0 ? bIdx : 0);
        }
        return;
      }

      const lbTrigger = e.target.closest('[data-open-lb]');
      if (lbTrigger) {
        openLightbox(lbTrigger.dataset.openLb, Number(lbTrigger.dataset.lbIdx || 0));
        return;
      }

      const caseTab = e.target.closest('[data-case-tab]');
      if (caseTab && state.activeCaseId) {
        state.activeCaseTab = caseTab.dataset.caseTab;
        const proj = PROJECTS.find((p) => p.id === state.activeCaseId);
        if (proj) renderCaseStudyBody(proj);
        return;
      }

      if (e.target.closest('[data-close-case]')) {
        closeCaseStudy();
        return;
      }

      const copyEl = e.target.closest('[data-copy]');
      if (copyEl) {
        const text = copyEl.dataset.copy;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => showToast(`${t('ui.copied')} ${text}`)).catch(() => {});
        } else {
          showToast(`${t('ui.copied')} ${text}`);
        }
      }
    });

    // Case study Prev / Next navigation
    document.getElementById('casePrevBtn').addEventListener('click', () => {
      if (!state.activeCaseId) return;
      const idx = PROJECTS.findIndex((p) => p.id === state.activeCaseId);
      const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
      openCaseStudy(prev.id);
    });
    document.getElementById('caseNextBtn').addEventListener('click', () => {
      if (!state.activeCaseId) return;
      const idx = PROJECTS.findIndex((p) => p.id === state.activeCaseId);
      const next = PROJECTS[(idx + 1) % PROJECTS.length];
      openCaseStudy(next.id);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const lbOpen = document.getElementById('lightbox').classList.contains('is-open');
      if (lbOpen) {
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowLeft') document.getElementById('lbPrev').click();
        else if (e.key === 'ArrowRight') document.getElementById('lbNext').click();
        else if (e.key === '+' || e.key === '=') setZoom(state.zoom + 0.4);
        else if (e.key === '-') setZoom(state.zoom - 0.4);
        else if (e.key === '0') resetZoom();
        return;
      }
      if (state.activeCaseId && e.key === 'Escape') {
        closeCaseStudy();
      }
    });

    // Scroll listener (throttled via rAF)
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          updateRunningHeader();
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  // Boot
  initPortrait();
  initCoverRotator();
  initLightboxEvents();
  initEvents();
  applyLanguage(state.lang);
})();
