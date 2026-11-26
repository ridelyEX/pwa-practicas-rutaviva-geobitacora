/**
 * RutaViva — Lógica CSR y PWA (Práctica 1)
 */

const STORAGE_FAVS_KEY = 'rutaviva_favorites_v1';
const STORAGE_THEME_KEY = 'rutaviva_theme_v1';

const state = {
  posts: [],
  favorites: new Set(JSON.parse(localStorage.getItem(STORAGE_FAVS_KEY) || '[]')),
  activeCategory: 'Todos',
  searchQuery: '',
  activeView: 'explore', // explore | favorites | pwa-status
  selectedPostId: null,
  deferredPrompt: null,
  swRegistration: null
};

const dom = {
  postsGrid: document.getElementById('postsGrid'),
  categoryChips: document.getElementById('categoryChips'),
  searchInput: document.getElementById('searchInput'),
  resultsCount: document.getElementById('resultsCount'),
  listTitle: document.getElementById('listTitle'),
  emptyState: document.getElementById('emptyState'),
  emptyTitle: document.getElementById('emptyTitle'),
  emptyDesc: document.getElementById('emptyDesc'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  featuredSpotlight: document.getElementById('featuredSpotlight'),
  favCountBadge: document.getElementById('favCountBadge'),
  metricTotalPosts: document.getElementById('metricTotalPosts'),
  metricSwState: document.getElementById('metricSwState'),
  metricCacheCount: document.getElementById('metricCacheCount'),
  networkBanner: document.getElementById('networkBanner'),
  networkMessage: document.getElementById('networkMessage'),
  installBtn: document.getElementById('installBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  navLinks: document.querySelectorAll('.nav-link'),
  heroSection: document.getElementById('heroSection'),
  exploreSection: document.getElementById('exploreSection'),
  pwaStatusSection: document.getElementById('pwaStatusSection'),
  diagnosticsGrid: document.getElementById('diagnosticsGrid'),
  cachedUrlsList: document.getElementById('cachedUrlsList'),
  refreshDiagnosticsBtn: document.getElementById('refreshDiagnosticsBtn'),
  clearRuntimeCacheBtn: document.getElementById('clearRuntimeCacheBtn'),
  articleModal: document.getElementById('articleModal'),
  modalCategory: document.getElementById('modalCategory'),
  modalBody: document.getElementById('modalBody'),
  modalFavBtn: document.getElementById('modalFavBtn'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  toast: document.getElementById('toast')
};

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    dom.toast.classList.add('hidden');
  }, 3000);
}

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  applyTheme(theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_THEME_KEY, theme);
  dom.themeToggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function updateNetworkStatus() {
  const isOnline = navigator.onLine;
  dom.networkBanner.classList.toggle('online', isOnline);
  dom.networkBanner.classList.toggle('offline', !isOnline);
  dom.networkMessage.textContent = isOnline
    ? 'Conectado a internet — Contenido actualizado y listo para lectura offline.'
    : 'Modo sin conexión activo — Estás leyendo RutaViva desde la caché del Service Worker.';
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    dom.metricSwState.textContent = 'No soportado';
    return;
  }

  try {
    const registration = await navigator.serviceWorker.register('./sw.js');
    state.swRegistration = registration;
    dom.metricSwState.textContent = registration.active ? 'Activo' : 'Instalado';

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          showToast('Nueva versión de RutaViva disponible. Recarga para actualizar.');
        }
        updateCacheMetrics();
      });
    });

    await navigator.serviceWorker.ready;
    dom.metricSwState.textContent = 'Activo';
    updateCacheMetrics();
  } catch (err) {
    console.error('Error registrando Service Worker:', err);
    dom.metricSwState.textContent = 'Error';
  }
}

async function getCachedUrls() {
  if (!('caches' in window)) return [];
  const names = await caches.keys();
  const urls = [];
  for (const name of names) {
    const cache = await caches.open(name);
    const requests = await cache.keys();
    for (const req of requests) {
      urls.push(`[${name}] ${new URL(req.url).pathname}`);
    }
  }
  return urls;
}

async function updateCacheMetrics() {
  try {
    const urls = await getCachedUrls();
    dom.metricCacheCount.textContent = String(urls.length);
  } catch {
    dom.metricCacheCount.textContent = '0';
  }
}

async function loadPosts() {
  try {
    const response = await fetch('./data/posts.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.posts = await response.json();
    dom.metricTotalPosts.textContent = String(state.posts.length);
    renderCategories();
    renderFeatured();
    renderPosts();
    updateFavBadge();
  } catch (error) {
    console.error('No se pudieron cargar los artículos:', error);
    dom.postsGrid.innerHTML = '';
    dom.emptyState.classList.remove('hidden');
    dom.emptyTitle.textContent = 'No se pudieron cargar los artículos';
    dom.emptyDesc.textContent = 'Verifica tu conexión o vuelve a cargar la página una vez en línea para almacenarlos en caché.';
  }
}

function renderFeatured() {
  const featured = state.posts.find((p) => p.featured) || state.posts[0];
  if (!featured) return;

  dom.featuredSpotlight.innerHTML = `
    <article class="featured-card">
      <img src="${featured.image}" alt="${featured.title}" width="640" height="360" />
      <div class="featured-card-body">
        <span class="tag">Destacado · ${featured.category}</span>
        <h3>${featured.title}</h3>
        <p>${featured.excerpt}</p>
        <button type="button" class="btn btn-primary btn-sm" data-open-post="${featured.id}">
          Leer crónica completa →
        </button>
      </div>
    </article>
  `;
}

function renderCategories() {
  const categories = ['Todos', ...new Set(state.posts.map((p) => p.category))];
  dom.categoryChips.innerHTML = categories
    .map(
      (cat) => `
      <button
        type="button"
        class="chip ${cat === state.activeCategory ? 'active' : ''}"
        data-category="${cat}"
        role="tab"
        aria-selected="${cat === state.activeCategory}"
      >${cat}</button>`
    )
    .join('');
}

function getFilteredPosts() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.posts.filter((post) => {
    if (state.activeView === 'favorites' && !state.favorites.has(post.id)) {
      return false;
    }
    if (state.activeCategory !== 'Todos' && post.category !== state.activeCategory) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      post.title,
      post.country,
      post.region,
      post.category,
      post.excerpt,
      ...(post.tags || [])
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function renderPosts() {
  const items = getFilteredPosts();
  dom.listTitle.textContent =
    state.activeView === 'favorites' ? 'Tus destinos favoritos (guardados localmente)' : 'Últimas crónicas de viaje';
  dom.resultsCount.textContent = `${items.length} ${items.length === 1 ? 'artículo' : 'artículos'}`;

  if (items.length === 0) {
    dom.postsGrid.innerHTML = '';
    dom.emptyState.classList.remove('hidden');
    if (state.activeView === 'favorites' && state.favorites.size === 0) {
      dom.emptyTitle.textContent = 'Aún no tienes artículos guardados';
      dom.emptyDesc.textContent = 'Pulsa el botón ☆ en cualquier crónica para conservarla en tu lista de favoritos.';
    } else {
      dom.emptyTitle.textContent = 'No encontramos artículos con ese filtro';
      dom.emptyDesc.textContent = 'Intenta con otra búsqueda o selecciona la categoría "Todos".';
    }
    return;
  }

  dom.emptyState.classList.add('hidden');
  dom.postsGrid.innerHTML = items
    .map((post) => {
      const isFav = state.favorites.has(post.id);
      return `
        <article class="post-card">
          <div class="post-cover">
            <img src="${post.image}" alt="${post.title}" loading="lazy" width="600" height="360" />
            <button
              type="button"
              class="post-fav-btn ${isFav ? 'saved' : ''}"
              data-toggle-fav="${post.id}"
              aria-label="${isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}"
              title="${isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}"
            >${isFav ? '★' : '☆'}</button>
          </div>
          <div class="post-content">
            <div class="post-meta">
              <span class="tag">${post.category}</span>
              <span>${post.country} · ${post.readTime}</span>
            </div>
            <h3 class="post-title">${post.title}</h3>
            <p class="post-excerpt">${post.excerpt}</p>
            <div class="post-footer">
              <span>Por ${post.author}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-open-post="${post.id}">
                Leer más
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function toggleFavorite(postId) {
  if (state.favorites.has(postId)) {
    state.favorites.delete(postId);
    showToast('Artículo eliminado de favoritos.');
  } else {
    state.favorites.add(postId);
    showToast('Artículo guardado en favoritos para lectura rápida.');
  }
  localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify([...state.favorites]));
  updateFavBadge();
  renderPosts();

  if (state.selectedPostId === postId) {
    updateModalFavButton(postId);
  }
}

function updateFavBadge() {
  dom.favCountBadge.textContent = String(state.favorites.size);
}

function updateModalFavButton(postId) {
  const isFav = state.favorites.has(postId);
  dom.modalFavBtn.textContent = isFav ? '★ Guardado' : '☆ Guardar';
}

function openPostModal(postId) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) return;

  state.selectedPostId = postId;
  dom.modalCategory.textContent = `${post.category} · ${post.country}`;
  updateModalFavButton(postId);

  const paragraphs = post.content.map((p) => `<p>${p}</p>`).join('');
  const tips = post.tips.map((t) => `<li>${t}</li>`).join('');

  dom.modalBody.innerHTML = `
    <img class="modal-hero-img" src="${post.image}" alt="${post.title}" />
    <h2 id="modalTitle">${post.title}</h2>
    <div class="article-meta-bar">
      <span>✍️ ${post.author}</span>
      <span>📅 ${post.date}</span>
      <span>⏱️ ${post.readTime}</span>
      <span>📍 ${post.coordinates}</span>
    </div>
    ${paragraphs}
    <div class="tips-box">
      <h3>Consejos prácticos para el viajero</h3>
      <ul>${tips}</ul>
    </div>
  `;

  dom.articleModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePostModal() {
  dom.articleModal.classList.add('hidden');
  document.body.style.overflow = '';
  state.selectedPostId = null;
}

async function renderDiagnostics() {
  const isSecure = window.isSecureContext;
  const hasSw = 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller || state.swRegistration);
  const displayMode = window.matchMedia('(display-mode: standalone)').matches ? 'Standalone (Instalada)' : 'Navegador Web';
  const cachedUrls = await getCachedUrls();

  let manifestOk = false;
  let manifestInfo = 'No verificado';
  try {
    const res = await fetch('./manifest.json');
    if (res.ok) {
      const m = await res.json();
      manifestOk = Boolean(m.name && m.display === 'standalone' && Array.isArray(m.icons) && m.icons.length >= 2);
      manifestInfo = `${m.short_name} · display: ${m.display} · ${m.icons.length} iconos`;
    }
  } catch {
    manifestInfo = 'No disponible';
  }

  const checks = [
    {
      title: '1. Contexto Seguro (HTTPS / Localhost)',
      ok: isSecure,
      detail: isSecure ? `Contexto seguro activo (${window.location.protocol})` : 'Requiere HTTPS para despliegue en producción.'
    },
    {
      title: '2. Manifiesto Web (manifest.json)',
      ok: manifestOk,
      detail: manifestInfo
    },
    {
      title: '3. Service Worker & App Shell',
      ok: hasSw,
      detail: hasSw ? 'Service Worker registrado e interceptando peticiones.' : 'Service Worker aún no controla la página.'
    },
    {
      title: '4. Caché Offline (Cache Storage)',
      ok: cachedUrls.length > 0,
      detail: `${cachedUrls.length} recursos precacheados y listos para modo sin conexión.`
    },
    {
      title: '5. Modo de Visualización',
      ok: true,
      detail: `Actual: ${displayMode}. Estado de red: ${navigator.onLine ? 'Online' : 'Offline'}.`
    }
  ];

  dom.diagnosticsGrid.innerHTML = checks
    .map(
      (c) => `
      <div class="diag-card">
        <span class="${c.ok ? 'pill-ok' : 'pill-warn'}">${c.ok ? '✓ Cumple' : '⚠ Revisar'}</span>
        <h3>${c.title}</h3>
        <p>${c.detail}</p>
      </div>
    `
    )
    .join('');

  dom.cachedUrlsList.innerHTML =
    cachedUrls.length > 0
      ? cachedUrls.map((u) => `<li>${u}</li>`).join('')
      : '<li>Aún no hay recursos en Cache Storage.</li>';
}

function switchView(view) {
  state.activeView = view;
  dom.navLinks.forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));

  const isStatus = view === 'pwa-status';
  dom.heroSection.classList.toggle('hidden', isStatus || view === 'favorites');
  dom.exploreSection.classList.toggle('hidden', isStatus);
  dom.pwaStatusSection.classList.toggle('hidden', !isStatus);

  if (isStatus) {
    renderDiagnostics();
  } else {
    renderPosts();
  }
}

function setupEventListeners() {
  dom.themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  dom.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderPosts();
  });

  dom.categoryChips.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-category]');
    if (!chip) return;
    state.activeCategory = chip.dataset.category;
    renderCategories();
    renderPosts();
  });

  dom.resetFiltersBtn.addEventListener('click', () => {
    state.activeCategory = 'Todos';
    state.searchQuery = '';
    dom.searchInput.value = '';
    if (state.activeView === 'favorites') {
      switchView('explore');
    } else {
      renderCategories();
      renderPosts();
    }
  });

  dom.navLinks.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-post]');
    if (openBtn) {
      openPostModal(openBtn.dataset.openPost);
      return;
    }

    const favBtn = e.target.closest('[data-toggle-fav]');
    if (favBtn) {
      toggleFavorite(favBtn.dataset.toggleFav);
      return;
    }

    if (e.target.closest('[data-close-modal="true"]')) {
      closePostModal();
    }
  });

  dom.closeModalBtn.addEventListener('click', closePostModal);
  dom.modalFavBtn.addEventListener('click', () => {
    if (state.selectedPostId) toggleFavorite(state.selectedPostId);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.articleModal.classList.contains('hidden')) {
      closePostModal();
    }
  });

  dom.refreshDiagnosticsBtn.addEventListener('click', () => {
    renderDiagnostics();
    updateCacheMetrics();
    showToast('Diagnóstico PWA actualizado.');
  });

  dom.clearRuntimeCacheBtn.addEventListener('click', async () => {
    if ('caches' in window) {
      await caches.delete('rutaviva-runtime-v1');
      await renderDiagnostics();
      await updateCacheMetrics();
      showToast('Caché dinámica eliminada. El App Shell sigue disponible.');
    }
  });

  window.addEventListener('online', () => {
    updateNetworkStatus();
    showToast('Conexión a internet restablecida.');
  });

  window.addEventListener('offline', () => {
    updateNetworkStatus();
    showToast('Sin conexión: navegando en modo offline.');
  });

  // Instalación PWA
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    dom.installBtn.classList.remove('hidden');
  });

  dom.installBtn.addEventListener('click', async () => {
    if (!state.deferredPrompt) return;
    state.deferredPrompt.prompt();
    const { outcome } = await state.deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('¡RutaViva instalada en tu dispositivo!');
    }
    state.deferredPrompt = null;
    dom.installBtn.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    dom.installBtn.classList.add('hidden');
    showToast('Aplicación instalada correctamente.');
  });
}

// Inicialización
initTheme();
updateNetworkStatus();
setupEventListeners();
registerServiceWorker();
loadPosts();

// Soporte para shortcuts del manifest (#favoritos)
if (window.location.hash === '#favoritos') {
  switchView('favorites');
}
