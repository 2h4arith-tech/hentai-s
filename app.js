const STORAGE_KEYS = {
  AGE_VERIFIED: 'reader_age_verified_v1',
  TAG_WEIGHTS: 'reader_tag_weights_v1',
  PROGRESS_PREFIX: 'reader_progress_'
};

const FEATURED_WORK_CODES = ['1', '2', '3', '8', '5'];

const POPULAR_CATEGORIES = [
  'الكل',
  'مكتمل',
  'مستمر',
  'متوقف',
  'ملغي',
  'قيد الترجمة',
  'عربي',
  'مانجا',
  'مانهوا',
  'ويب تون',
  'ون-شوت',
  'أكشن',
  'دراما',
  'رومانسي',
  'غموض',
  'إثارة',
  'نفسي',
  'كوميديا',
  'خيال',
  'سحر',
  'تاريخي',
  'مدرسي',
  'طالبة مدرسة',
  'ملون',
  'بدون حجب',
  'حريم',
  'خادمة',
  'خيانة',
  'عمة',
  'لولي',
  'شوتا',
  'ميلف',
  'فوتا',
  'محارم',
  'مكان عام',
  'ناروتو',
  'ون بيس',
  'دراغون بول',
  'هجوم العمالقة',
  'يوري',
  'ياوي',
  'شيميل',
  'جنس شرجي',
  'حمل',
  'در',
  'شيطانة',
  'ألعاب جنسية',
  'إيلف',
  'استعباد',
  'تراب',
  'تصوير',
  'إذلال',
  'ابتزاز',
  'اغتصاب',
  'بشرة سمراء',
  'تحكم بالعقل',
  'تسوندري'
];

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    // تجاهل إذا كانت المعاينة تمنع التخزين
  }
}

function safeRemoveStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    // تجاهل
  }
}

function hideAgeModal(ageModal) {
  if (!ageModal) return;
  ageModal.classList.add('hidden');
  ageModal.style.display = 'none';
  ageModal.remove();
}

function initAgeGate() {
  const ageModal = document.getElementById('ageModal');
  const confirmAgeBtn = document.getElementById('confirmAgeBtn');
  const declineAgeBtn = document.getElementById('declineAgeBtn');

  if (!ageModal) return;

  if (safeGetStorage(STORAGE_KEYS.AGE_VERIFIED) === 'true') {
    hideAgeModal(ageModal);
    return;
  }

  ageModal.classList.remove('hidden');
  ageModal.style.display = 'flex';

  const onConfirm = function (event) {
    if (event) event.preventDefault();
    safeSetStorage(STORAGE_KEYS.AGE_VERIFIED, 'true');
    hideAgeModal(ageModal);
  };

  if (confirmAgeBtn) {
    confirmAgeBtn.onclick = onConfirm;
    confirmAgeBtn.addEventListener('click', onConfirm);
  }

  if (declineAgeBtn) {
    declineAgeBtn.onclick = function () {
      window.location.href = 'about:blank';
    };
  }
}

async function fetchWorksData() {
  const response = await fetch('./data.json', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('تعذر تحميل ملف data.json');
  }
  const raw = await response.json();
  return Array.isArray(raw) ? raw.map(normalizeWork) : [];
}

function normalizeWork(item) {
  const chapters =
    Array.isArray(item.chapters) && item.chapters.length > 0
      ? item.chapters.map((ch, idx) => ({
          id: ch.id || `ch-${idx + 1}`,
          title: ch.title || `الفصل ${idx + 1}`,
          pages: Array.isArray(ch.pages) ? ch.pages : []
        }))
      : [
          {
            id: 'ch-1',
            title: 'فصل واحد',
            pages: Array.isArray(item.pages) ? item.pages : []
          }
        ];

  const totalPages = chapters.reduce((acc, ch) => acc + ch.pages.length, 0);

  return {
    id: String(item.id || item.code || Math.random().toString(36).slice(2, 8)),
    code: String(item.code || item.id || '0000'),
    title: String(item.title || 'بدون عنوان'),
    alt_title: String(item.alt_title || ''),
    category: String(item.type || item.category || 'مانجا'),
    status: String(item.status || 'مكتمل'),
    language: String(item.language || 'عربي'),
    tags: Array.isArray(item.tags) ? item.tags : [],
    cover: String(item.cover || 'https://placehold.co/400x560/18181b/ffffff?text=Cover'),
    synopsis: String(item.story || item.synopsis || 'لا توجد نبذة متاحة لهذا العمل حالياً.'),
    chapters,
    totalPages
  };
}

function matchesCategory(work, categoryName) {
  if (!categoryName || categoryName === 'الكل') return true;
  if (work.status === categoryName) return true;
  if (work.language === categoryName) return true;
  if (work.category === categoryName) return true;
  if (Array.isArray(work.tags) && work.tags.includes(categoryName)) return true;
  return false;
}

function countWorksInCategory(works, categoryName) {
  if (categoryName === 'الكل') return works.length;
  return works.filter((w) => matchesCategory(w, categoryName)).length;
}

function getWorkProgress(workId) {
  const saved = safeGetStorage(`${STORAGE_KEYS.PROGRESS_PREFIX}${workId}`);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch (e) {
    return null;
  }
}

function saveWorkProgress(workId, data) {
  safeSetStorage(`${STORAGE_KEYS.PROGRESS_PREFIX}${workId}`, JSON.stringify(data));
}

function trackUserTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return;
  try {
    const weights = JSON.parse(safeGetStorage(STORAGE_KEYS.TAG_WEIGHTS) || '{}');
    tags.forEach((tag) => {
      weights[tag] = (weights[tag] || 0) + 1;
    });
    safeSetStorage(STORAGE_KEYS.TAG_WEIGHTS, JSON.stringify(weights));
  } catch (e) {
    // تجاهل
  }
}

function getTopPreferredTag() {
  try {
    const weights = JSON.parse(safeGetStorage(STORAGE_KEYS.TAG_WEIGHTS) || '{}');
    const entries = Object.entries(weights).sort((a, b) => b[1] - a[1]);
    return entries.length > 0 && entries[0][1] > 0 ? entries[0][0] : '-';
  } catch (e) {
    return '-';
  }
}

function getPersonalizedWorks(works, fallbackCount = 6) {
  if (!Array.isArray(works) || works.length === 0) return [];
  try {
    const weights = JSON.parse(safeGetStorage(STORAGE_KEYS.TAG_WEIGHTS) || '{}');
    const hasWeights = Object.keys(weights).length > 0;

    if (hasWeights) {
      const scored = works
        .map((work) => {
          const score = work.tags.reduce((sum, tag) => sum + (weights[tag] || 0), 0);
          return { work, score };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, fallbackCount)
        .map((entry) => entry.work);

      if (scored.length > 0) return scored;
    }

    const featured = FEATURED_WORK_CODES
      .map((code) => works.find((w) => String(w.code) === code || String(w.id) === `work-${code}`))
      .filter(Boolean);

    return featured.length > 0 ? featured : works.slice(0, fallbackCount);
  } catch (e) {
    return works.slice(0, fallbackCount);
  }
}

function getSimilarWorks(currentWork, allWorks, limit = 4) {
  return allWorks
    .filter((w) => w.id !== currentWork.id)
    .map((work) => {
      const shared = work.tags.filter((t) => currentWork.tags.includes(t));
      const sameCategory = work.category === currentWork.category ? 1 : 0;
      return { work, score: shared.length * 2 + sameCategory };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.work);
}

function preloadNextPages(pages, currentIndex, count = 2) {
  for (let i = 1; i <= count; i++) {
    const nextIdx = currentIndex + i;
    if (nextIdx >= 0 && nextIdx < pages.length) {
      const img = new Image();
      img.decoding = 'async';
      img.src = pages[nextIdx];
    }
  }
}

function buildWorkCardHTML(work) {
  const progress = getWorkProgress(work.id);
  let progressPercent = 0;
  let badgeText = `${work.totalPages} ص`;

  if (progress && work.totalPages > 0) {
    const chIdx = Math.max(0, work.chapters.findIndex((c) => c.id === progress.chapterId));
    const pagesBefore = work.chapters
      .slice(0, chIdx)
      .reduce((acc, c) => acc + c.pages.length, 0);
    const currentOverallPage = pagesBefore + (progress.pageIndex || 0) + 1;
    progressPercent = Math.min(100, Math.round((currentOverallPage / work.totalPages) * 100));
    badgeText = `ص ${currentOverallPage}/${work.totalPages}`;
  }

  const tagsHtml = work.tags
    .slice(0, 3)
    .map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`)
    .join('');

  return `
    <a href="gallery.html?id=${encodeURIComponent(work.id)}" class="work-card">
      <div class="cover-wrap">
        <img src="${escapeAttr(work.cover)}" alt="${escapeAttr(work.title)}" loading="lazy" />
        <span class="badge-top-right">${escapeHtml(work.language)}</span>
        <span class="badge-bottom-left">${escapeHtml(badgeText)}</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width: ${progressPercent}%;"></div>
      </div>
      <div class="card-body">
        <div class="card-meta">
          <span class="card-code">#${escapeHtml(work.code)}</span>
          <span>${escapeHtml(work.category)} · ${escapeHtml(work.status)}</span>
        </div>
        <div class="card-title">${escapeHtml(work.title)}</div>
        <div class="card-tags">${tagsHtml}</div>
      </div>
    </a>
  `;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}

/* =========================================================
   1. منطق الصفحة الرئيسية (index.html)
   ========================================================= */
if (document.getElementById('mainWorksGrid')) {
  initAgeGate();

  const openDrawerBtn = document.getElementById('openDrawerBtn');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const sideDrawer = document.getElementById('sideDrawer');
  const drawerCategoriesEl = document.getElementById('drawerCategories');
  const statTotalWorksEl = document.getElementById('statTotalWorks');
  const statStartedWorksEl = document.getElementById('statStartedWorks');
  const statTopTagEl = document.getElementById('statTopTag');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');

  const searchInput = document.getElementById('searchInput');
  const randomBtn = document.getElementById('randomBtn');
  const unifiedCategoriesBarEl = document.getElementById('unifiedCategoriesBar');
  const tagsStripEl = document.getElementById('tagsStrip');
  const recSection = document.getElementById('recommendedSection');
  const recGrid = document.getElementById('recommendedGrid');
  const mainGrid = document.getElementById('mainWorksGrid');
  const resultsCountEl = document.getElementById('resultsCount');

  let allWorks = [];
  let activeCategory = 'الكل';

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('tag')) {
    activeCategory = urlParams.get('tag');
  }

  function openDrawer() {
    sideDrawer?.classList.add('open');
    drawerBackdrop?.classList.remove('hidden');
  }

  function closeDrawer() {
    sideDrawer?.classList.remove('open');
    drawerBackdrop?.classList.add('hidden');
  }

  if (openDrawerBtn) openDrawerBtn.onclick = openDrawer;
  if (closeDrawerBtn) closeDrawerBtn.onclick = closeDrawer;
  if (drawerBackdrop) drawerBackdrop.onclick = closeDrawer;

  function getUnifiedCategoriesList() {
    const dynamicTags = [];
    allWorks.forEach((w) => {
      w.tags.forEach((t) => {
        if (!POPULAR_CATEGORIES.includes(t) && !dynamicTags.includes(t)) {
          dynamicTags.push(t);
        }
      });
    });
    return {
      popular: POPULAR_CATEGORIES,
      extraTags: dynamicTags
    };
  }

  function renderUnifiedCategories() {
    const { popular, extraTags } = getUnifiedCategoriesList();

    if (unifiedCategoriesBarEl) {
      unifiedCategoriesBarEl.innerHTML = popular
        .map((cat) => {
          const count = countWorksInCategory(allWorks, cat);
          const activeClass = activeCategory === cat ? 'active' : '';
          return `<button type="button" class="chip ${activeClass}" data-cat="${escapeAttr(cat)}">${escapeHtml(cat)} (${count})</button>`;
        })
        .join('');

      unifiedCategoriesBarEl.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.onclick = function () {
          const clicked = btn.getAttribute('data-cat') || 'الكل';
          activeCategory = activeCategory === clicked && clicked !== 'الكل' ? 'الكل' : clicked;
          renderUnifiedCategories();
          renderDrawerStatsAndCategories();
          applyFilters();
        };
      });
    }

    if (tagsStripEl) {
      if (extraTags.length === 0) {
        tagsStripEl.innerHTML = '';
      } else {
        tagsStripEl.innerHTML = extraTags
          .map((tag) => {
            const count = countWorksInCategory(allWorks, tag);
            const activeClass = activeCategory === tag ? 'active' : '';
            return `<button type="button" class="chip ${activeClass}" data-tag-cat="${escapeAttr(tag)}">${escapeHtml(tag)} (${count})</button>`;
          })
          .join('');

        tagsStripEl.querySelectorAll('[data-tag-cat]').forEach((btn) => {
          btn.onclick = function () {
            const clicked = btn.getAttribute('data-tag-cat');
            activeCategory = activeCategory === clicked ? 'الكل' : clicked;
            renderUnifiedCategories();
            renderDrawerStatsAndCategories();
            applyFilters();
          };
        });
      }
    }
  }

  function renderDrawerStatsAndCategories() {
    if (statTotalWorksEl) {
      statTotalWorksEl.textContent = String(allWorks.length);
    }

    if (statStartedWorksEl) {
      const startedCount = allWorks.filter((w) => getWorkProgress(w.id) !== null).length;
      statStartedWorksEl.textContent = String(startedCount);
    }

    if (statTopTagEl) {
      statTopTagEl.textContent = getTopPreferredTag();
    }

    if (drawerCategoriesEl) {
      drawerCategoriesEl.innerHTML = POPULAR_CATEGORIES
        .map((cat) => {
          const count = countWorksInCategory(allWorks, cat);
          const activeClass = activeCategory === cat ? 'active' : '';
          return `<button type="button" class="chip ${activeClass}" data-drawer-cat="${escapeAttr(cat)}">${escapeHtml(cat)} (${count})</button>`;
        })
        .join('');

      drawerCategoriesEl.querySelectorAll('[data-drawer-cat]').forEach((btn) => {
        btn.onclick = function () {
          activeCategory = btn.getAttribute('data-drawer-cat') || 'الكل';
          renderUnifiedCategories();
          renderDrawerStatsAndCategories();
          applyFilters();
          closeDrawer();
        };
      });
    }
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.onclick = function () {
      allWorks.forEach((w) => safeRemoveStorage(`${STORAGE_KEYS.PROGRESS_PREFIX}${w.id}`));
      safeRemoveStorage(STORAGE_KEYS.TAG_WEIGHTS);
      renderDrawerStatsAndCategories();
      renderRecommended();
      applyFilters();
    };
  }

  function renderRecommended() {
    if (!recSection || !recGrid) return;
    const recommended = getPersonalizedWorks(allWorks, 6);
    if (recommended.length === 0) {
      recSection.classList.add('hidden');
      recGrid.classList.remove('rec-carousel');
      return;
    }
    recSection.classList.remove('hidden');
    recGrid.classList.add('rec-carousel');
    recGrid.innerHTML = recommended.map(buildWorkCardHTML).join('');
  }

  function applyFilters() {
    const query = (searchInput?.value || '').trim().toLowerCase();

    const filtered = allWorks.filter((work) => {
      if (!matchesCategory(work, activeCategory)) {
        return false;
      }

      if (query) {
        const inTitle = work.title.toLowerCase().includes(query);
        const inAlt = work.alt_title.toLowerCase().includes(query);
        const inCode = work.code.toLowerCase().includes(query);
        const inLang = work.language.toLowerCase().includes(query);
        const inCategory = work.category.toLowerCase().includes(query);
        const inStatus = work.status.toLowerCase().includes(query);
        const inTags = work.tags.some((t) => t.toLowerCase().includes(query));
        if (!inTitle && !inAlt && !inCode && !inLang && !inCategory && !inStatus && !inTags) {
          return false;
        }
      }

      return true;
    });

    if (resultsCountEl) {
      resultsCountEl.textContent = `${filtered.length} عمل`;
    }

    if (filtered.length === 0) {
      mainGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; gap: 12px;">
          <div>لا توجد أعمال مطابقة لتصنيف "${escapeHtml(activeCategory)}" حالياً.</div>
          <button type="button" id="resetCatBtn" class="btn btn-primary">عرض كل الأعمال</button>
        </div>
      `;
      document.getElementById('resetCatBtn')?.addEventListener('click', () => {
        activeCategory = 'الكل';
        if (searchInput) searchInput.value = '';
        renderUnifiedCategories();
        renderDrawerStatsAndCategories();
        applyFilters();
      });
    } else {
      mainGrid.innerHTML = filtered.map(buildWorkCardHTML).join('');
    }
  }

  if (searchInput) {
    searchInput.oninput = applyFilters;
  }

  if (randomBtn) {
    randomBtn.onclick = function () {
      if (allWorks.length === 0) return;
      const randomItem = allWorks[Math.floor(Math.random() * allWorks.length)];
      window.location.href = `gallery.html?id=${encodeURIComponent(randomItem.id)}`;
    };
  }

  fetchWorksData()
    .then((works) => {
      allWorks = works;
      renderUnifiedCategories();
      renderDrawerStatsAndCategories();
      renderRecommended();
      applyFilters();
    })
    .catch((err) => {
      mainGrid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${escapeHtml(err.message)}</div>`;
    });
}

/* =========================================================
   2. منطق صفحة التفاصيل والمعرض (gallery.html)
   ========================================================= */
if (document.getElementById('galleryContainer')) {
  const galleryContainer = document.getElementById('galleryContainer');
  const similarGrid = document.getElementById('similarGrid');
  const params = new URLSearchParams(window.location.search);
  const workId = params.get('id');

  fetchWorksData()
    .then((works) => {
      const work = works.find((w) => w.id === workId || w.code === workId) || works[0];
      if (!work) {
        galleryContainer.innerHTML = `<div class="empty-state">العمل غير موجود.</div>`;
        return;
      }

      document.title = `${work.title} (#${work.code})`;
      trackUserTags(work.tags);

      const savedProgress = getWorkProgress(work.id);
      const startChId = savedProgress?.chapterId || work.chapters[0]?.id || 'ch-1';
      const startPageIdx = savedProgress?.pageIndex || 0;
      const readLabel = savedProgress
        ? `متابعة القراءة (ص ${startPageIdx + 1})`
        : 'بدء القراءة';

      const readUrl = `reader.html?id=${encodeURIComponent(work.id)}&ch=${encodeURIComponent(startChId)}&page=${startPageIdx}`;

      const tagsHtml = work.tags
        .map(
          (tag) =>
            `<a href="index.html?tag=${encodeURIComponent(tag)}" class="clickable-tag">${escapeHtml(tag)}</a>`
        )
        .join('');

      const chaptersHtml = work.chapters
        .map(
          (ch) => `
            <a href="reader.html?id=${encodeURIComponent(work.id)}&ch=${encodeURIComponent(ch.id)}&page=0" class="chapter-item">
              <span>${escapeHtml(ch.title)}</span>
              <span class="section-count">${ch.pages.length} ص</span>
            </a>
          `
        )
        .join('');

      let selectedPreviewChIdx = 0;

      function renderChapterPreviewSection(chIdx) {
        selectedPreviewChIdx = Math.max(0, Math.min(chIdx, work.chapters.length - 1));
        const activeCh = work.chapters[selectedPreviewChIdx] || { id: 'ch-1', title: 'الفصل 1', pages: [] };

        const switcherButtonsHtml = work.chapters
          .map((ch, idx) => {
            const activeCls = idx === selectedPreviewChIdx ? 'chip active' : 'chip';
            return `<button type="button" class="${activeCls}" data-preview-ch="${idx}">${escapeHtml(ch.title)} (${ch.pages.length})</button>`;
          })
          .join('');

        const thumbsHtml = activeCh.pages
          .map(
            (pageUrl, idx) => `
              <a href="reader.html?id=${encodeURIComponent(work.id)}&ch=${encodeURIComponent(activeCh.id)}&page=${idx}" class="thumb-card">
                <img src="${escapeAttr(pageUrl)}" alt="صفحة ${idx + 1}" loading="lazy" />
                <div class="thumb-num">صفحة ${idx + 1}</div>
              </a>
            `
          )
          .join('');

        return `
          <div class="section-header">
            <h2 class="section-title">معاينة الصفحات (${escapeHtml(activeCh.title)})</h2>
            <span class="section-count">${activeCh.pages.length} صفحة · اضغط لفتحها</span>
          </div>
          <div class="quick-filters" style="margin-bottom: 12px;">${switcherButtonsHtml}</div>
          <div class="thumbs-grid">${thumbsHtml || '<div class="empty-state" style="grid-column: 1 / -1;">لا توجد صفحات متاحة لهذا الفصل.</div>'}</div>
        `;
      }

      galleryContainer.innerHTML = `
        <section class="gallery-hero">
          <div class="gallery-cover">
            <img src="${escapeAttr(work.cover)}" alt="${escapeAttr(work.title)}" />
          </div>
          <div class="gallery-info">
            <div class="card-meta">
              <span class="card-code">كود العمل: #${escapeHtml(work.code)}</span>
              <span>${escapeHtml(work.category)}</span>
            </div>
            <h1 class="gallery-title">${escapeHtml(work.title)}</h1>
            ${work.alt_title ? `<div class="gallery-alt">${escapeHtml(work.alt_title)}</div>` : ''}

            <div class="info-badges">
              <span class="info-badge">اللغة: <strong>${escapeHtml(work.language)}</strong></span>
              <span class="info-badge">الحالة: <strong>${escapeHtml(work.status)}</strong></span>
              <span class="info-badge">الفصول: <strong>${work.chapters.length}</strong></span>
              <span class="info-badge">الصفحات: <strong>${work.totalPages}</strong></span>
            </div>

            <div class="synopsis-box">${escapeHtml(work.synopsis)}</div>

            <div>
              <div class="section-count" style="margin-bottom: 6px;">الوسوم:</div>
              <div class="clickable-tags">${tagsHtml}</div>
            </div>

            <div class="reader-actions" style="margin-top: 6px;">
              <a href="${readUrl}" class="btn btn-primary">${escapeHtml(readLabel)}</a>
              <a href="index.html" class="btn">العودة للمكتبة</a>
            </div>
          </div>
        </section>

        <section>
          <div class="section-header">
            <h2 class="section-title">الفصول المتاحة</h2>
            <span class="section-count">${work.chapters.length} فصل</span>
          </div>
          <div class="chapters-list">${chaptersHtml}</div>
        </section>

        <section id="chapterPreviewSection">
          ${renderChapterPreviewSection(0)}
        </section>
      `;

      const previewSectionEl = document.getElementById('chapterPreviewSection');
      function bindPreviewSwitcher() {
        previewSectionEl?.querySelectorAll('[data-preview-ch]').forEach((btn) => {
          btn.onclick = function () {
            const idx = parseInt(btn.getAttribute('data-preview-ch') || '0', 10);
            if (previewSectionEl) {
              previewSectionEl.innerHTML = renderChapterPreviewSection(idx);
              bindPreviewSwitcher();
            }
          };
        });
      }
      bindPreviewSwitcher();

      const similar = getSimilarWorks(work, works, 4);
      if (similarGrid) {
        if (similar.length === 0) {
          similarGrid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">لا توجد أعمال مشابهة حالياً.</div>`;
        } else {
          similarGrid.innerHTML = similar.map(buildWorkCardHTML).join('');
        }
      }
    })
    .catch((err) => {
      galleryContainer.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
    });
}

/* =========================================================
   3. منطق صفحة القارئ (reader.html)
   ========================================================= */
if (document.getElementById('readerStage')) {
  const params = new URLSearchParams(window.location.search);
  const workId = params.get('id');
  const requestedChId = params.get('ch');
  const requestedPage = parseInt(params.get('page') || '0', 10);

  const workTitleEl = document.getElementById('readerWorkTitle');
  const chSubEl = document.getElementById('readerChSub');
  const backGalleryLink = document.getElementById('backGalleryLink');
  const prevChapterBtn = document.getElementById('prevChapterBtn');
  const nextChapterBtn = document.getElementById('nextChapterBtn');
  const modeBtn = document.getElementById('modeToggleBtn');
  const readerStage = document.getElementById('readerStage');
  const singleBar = document.getElementById('singlePageControls');
  const prevBtn = document.getElementById('prevPageBtn');
  const nextBtn = document.getElementById('nextPageBtn');
  const pageCounterEl = document.getElementById('pageCounter');

  let currentWork = null;
  let currentChapterIndex = 0;
  let currentChapter = null;
  let pages = [];
  let currentIndex = Number.isNaN(requestedPage) || requestedPage < 0 ? 0 : requestedPage;
  let isSinglePageMode = false;

  function persistPosition() {
    if (!currentWork || !currentChapter) return;
    saveWorkProgress(currentWork.id, {
      chapterId: currentChapter.id,
      pageIndex: currentIndex,
      updatedAt: Date.now()
    });
  }

  function updateChapterButtons() {
    if (!currentWork) return;
    if (prevChapterBtn) {
      prevChapterBtn.disabled = currentChapterIndex <= 0;
    }
    if (nextChapterBtn) {
      nextChapterBtn.disabled = currentChapterIndex >= currentWork.chapters.length - 1;
    }
  }

  function loadChapterByIndex(newChIdx, startPageIdx = 0) {
    if (!currentWork || newChIdx < 0 || newChIdx >= currentWork.chapters.length) return;
    currentChapterIndex = newChIdx;
    currentChapter = currentWork.chapters[currentChapterIndex];
    pages = currentChapter?.pages || [];
    currentIndex = Math.max(0, Math.min(startPageIdx, Math.max(0, pages.length - 1)));

    chSubEl.textContent = `${currentChapter?.title || ''} · #${currentWork.code}`;
    updateChapterButtons();
    persistPosition();
    renderReaderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goToPage(newIndex) {
    if (newIndex < 0 || newIndex >= pages.length) return;
    currentIndex = newIndex;
    persistPosition();
    preloadNextPages(pages, currentIndex, 2);
    renderSinglePage();
  }

  function renderSinglePage() {
    if (!pages.length) return;
    if (currentIndex >= pages.length) currentIndex = pages.length - 1;
    if (currentIndex < 0) currentIndex = 0;

    pageCounterEl.textContent = `${currentIndex + 1} / ${pages.length}`;
    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex === pages.length - 1;

    readerStage.className = 'pages-single';
    readerStage.innerHTML = `
      <div class="stage-wrap">
        <img src="${escapeAttr(pages[currentIndex])}" alt="صفحة ${currentIndex + 1}" />
        <div class="tap-zone-prev tap-zone-right" title="الصفحة السابقة"></div>
        <div class="tap-zone-next tap-zone-left" title="الصفحة التالية"></div>
      </div>
    `;

    const rightZone = readerStage.querySelector('.tap-zone-right');
    const leftZone = readerStage.querySelector('.tap-zone-left');
    if (rightZone) rightZone.onclick = () => goToPage(currentIndex - 1);
    if (leftZone) leftZone.onclick = () => goToPage(currentIndex + 1);
  }

  function renderVerticalPages() {
    readerStage.className = 'pages-vertical';
    readerStage.innerHTML = pages
      .map(
        (url, idx) =>
          `<img src="${escapeAttr(url)}" alt="صفحة ${idx + 1}" loading="lazy" data-page-idx="${idx}" />`
      )
      .join('');
  }

  function renderReaderView() {
    if (isSinglePageMode) {
      modeBtn.textContent = 'الوضع: صفحة واحدة';
      singleBar.classList.remove('hidden');
      renderSinglePage();
    } else {
      modeBtn.textContent = 'الوضع: عمودي';
      singleBar.classList.add('hidden');
      renderVerticalPages();
    }
    preloadNextPages(pages, currentIndex, 2);
  }

  if (prevChapterBtn) {
    prevChapterBtn.onclick = function () {
      loadChapterByIndex(currentChapterIndex - 1, 0);
    };
  }

  if (nextChapterBtn) {
    nextChapterBtn.onclick = function () {
      loadChapterByIndex(currentChapterIndex + 1, 0);
    };
  }

  if (modeBtn) {
    modeBtn.onclick = function () {
      isSinglePageMode = !isSinglePageMode;
      renderReaderView();
    };
  }

  if (prevBtn) prevBtn.onclick = () => goToPage(currentIndex - 1);
  if (nextBtn) nextBtn.onclick = () => goToPage(currentIndex + 1);

  fetchWorksData()
    .then((works) => {
      currentWork = works.find((w) => w.id === workId || w.code === workId) || works[0];
      if (!currentWork) {
        readerStage.innerHTML = `<div class="empty-state">لم يتم العثور على العمل.</div>`;
        return;
      }

      const foundIdx = currentWork.chapters.findIndex((c) => c.id === requestedChId);
      currentChapterIndex = foundIdx >= 0 ? foundIdx : 0;
      currentChapter = currentWork.chapters[currentChapterIndex];
      pages = currentChapter?.pages || [];

      if (currentIndex >= pages.length) {
        currentIndex = 0;
      }

      document.title = `قراءة: ${currentWork.title}`;
      workTitleEl.textContent = currentWork.title;
      chSubEl.textContent = `${currentChapter?.title || ''} · #${currentWork.code}`;
      if (backGalleryLink) {
        backGalleryLink.href = `gallery.html?id=${encodeURIComponent(currentWork.id)}`;
      }

      updateChapterButtons();
      trackUserTags(currentWork.tags);
      persistPosition();
      renderReaderView();
    })
    .catch((err) => {
      readerStage.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
    });
}
