import {
  setupHamburgerMenu,
  setActiveNavLink,
  getFormattedLastModified,
} from "./utils.mjs";
import staticPortfolios from "./portfolios-data.mjs";

/* ======================================================
   CONSTANTS
====================================================== */
const PLACEHOLDER_IMAGE = "/images/project-images/no-image-placeholder.webp";
const PORTFOLIO_CACHE_KEY = "portfolio_cache_v1";
const PORTFOLIO_CACHE_FRESH_MS = 30 * 1000; // Skip redundant re-fetch within 30s
const PORTFOLIO_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24h max stale cache
let portfolios = [];
let portfolioSearchQuery = "";
let portfolioActiveCategory = "all";
let portfolioSearchInitialized = false;

function optimizeImageUrl(url) {
  if (!url || typeof url !== "string") return PLACEHOLDER_IMAGE;
  if (url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
    if (!url.includes("/f_auto") && !url.includes("/q_auto")) {
      return url.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_800,c_limit/");
    }
  }
  return url;
}

/* ======================================================
   AUTH
====================================================== */
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

function updateAuthLinks() {
  const user = getCurrentUser();
  const desktop = document.getElementById("login-link");
  const mobile = document.getElementById("mobile-login-link");

  const set = (el, text, href) => {
    if (!el) return;
    el.textContent = text;
    el.href = href;
  };

  if (!user) {
    set(desktop, "Login", "/pages/login.html");
    set(mobile, "Login", "/pages/login.html");
    return;
  }

  if (user.user_type === "Admin") {
    set(desktop, "Dashboard", "/pages/dashboard.html");
    set(mobile, "Dashboard", "/pages/dashboard.html");
    return;
  }

  set(desktop, "Profile", "/pages/profile.html");
  set(mobile, "Profile", "/pages/profile.html");
}

function setupLogout() {
  document.querySelectorAll("#logout-btn, #logout-btn-main").forEach((btn) => {
    btn.onclick = () => {
      localStorage.removeItem("user");
      window.location.href = "/pages/login.html";
    };
  });
}

function renderUserHeader() {
  const user = getCurrentUser();
  const nameEl = document.getElementById("user-name");
  const emailEl = document.getElementById("user-email");
  const typeEl = document.getElementById("user-type");

  if (!nameEl && !emailEl && !typeEl) return;

  if (!user) {
    if (nameEl) nameEl.textContent = "Guest";
    if (emailEl) emailEl.textContent = "";
    if (typeEl) typeEl.textContent = "";
    return;
  }

  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = user.email;
  if (typeEl) typeEl.textContent = user.user_type;
}

function createConfetti(num = 30) {
  const confettiWrapper = document.querySelector(".confetti-wrapper");
  const colors = [
    "#2196f3",
    "#64b5f6",
    "#42a5f5",
    "#1976d2",
    "#ffeb3b",
    "#ff5722",
  ];

  for (let i = 0; i < num; i++) {
    const confetti = document.createElement("div");
    confetti.classList.add("confetti");

    // Random start and drift positions
    confetti.style.setProperty("--x-start", `${Math.random() * 100}vw`);
    confetti.style.setProperty("--x-end", `${Math.random() * 50 - 25}vw`);

    // Random duration
    confetti.style.setProperty("--duration", `${Math.random() * 2 + 3}s`);

    // Random color
    confetti.style.backgroundColor =
      colors[Math.floor(Math.random() * colors.length)];

    confettiWrapper.appendChild(confetti);

    // Remove after animation
    confetti.addEventListener("animationend", () => confetti.remove());
  }
}

/* ======================================================
   PORTFOLIOS (Stale-While-Revalidate + Skeletons)
====================================================== */
function getCachedPortfolios() {
  try {
    const raw = localStorage.getItem(PORTFOLIO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data) || parsed.data.length === 0) return null;
    if (Date.now() - (parsed.timestamp || 0) > PORTFOLIO_CACHE_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setCachedPortfolios(data) {
  try {
    if (!Array.isArray(data) || data.length === 0) return;
    localStorage.setItem(
      PORTFOLIO_CACHE_KEY,
      JSON.stringify({ data, timestamp: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function getStaticFallbackPortfolios() {
  if (!Array.isArray(staticPortfolios) || staticPortfolios.length === 0) return [];
  return staticPortfolios.map((item, idx) => ({
    id: item.id || idx + 1,
    title: item.pTitle || item.title || "Project",
    description: item.description || "",
    category: item.category || "PROJECT",
    image_url: item.sourceImg || item.image_url || PLACEHOLDER_IMAGE,
    project_link: item.imageURL || item.project_link || "#",
    github_link: item.github_link || "",
    views: item.views || 0,
  }));
}

function renderPortfolioSkeletons(count = 3) {
  const container = document.getElementById("portfolio-carousel");
  if (!container) return;

  container.className = "carousel modern-carousel";
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <article class="card modern-portfolio-card portfolio-card skeleton-card" aria-hidden="true">
        <div class="card-media-wrapper skeleton-box"></div>
        <div class="databox modern-databox">
          <div class="card-info-wrap">
            <div class="skeleton-line skeleton-title"></div>
            <div class="skeleton-line skeleton-desc"></div>
            <div class="skeleton-line skeleton-desc short"></div>
          </div>
          <div class="card-actions-col">
            <div class="skeleton-line skeleton-btn"></div>
          </div>
        </div>
      </article>`
    )
    .join("");
}

function hasStructuralPortfolioChange(prevList, nextList) {
  if (!Array.isArray(prevList) || !Array.isArray(nextList)) return true;
  if (prevList.length !== nextList.length) return true;
  for (let i = 0; i < prevList.length; i++) {
    const a = prevList[i];
    const b = nextList[i];
    if (
      String(a.id) !== String(b.id) ||
      a.title !== b.title ||
      a.description !== b.description ||
      a.category !== b.category ||
      a.image_url !== b.image_url ||
      a.project_link !== b.project_link ||
      a.github_link !== b.github_link
    ) {
      return true;
    }
  }
  return false;
}

function updatePortfolioViewsInPlace(nextList) {
  const container = document.getElementById("portfolio-carousel");
  if (!container) return;
  nextList.forEach((p) => {
    const card = container.querySelector(`.portfolio-card[data-id="${p.id}"]`);
    const viewsEl = card?.querySelector(".views");
    if (viewsEl) {
      const n = Number(p.views) || 0;
      viewsEl.textContent = `${n} views`;
    }
  });
}

function renderAllPortfolioViews() {
  renderPortfolioCarousel();
  renderPortfolioDropdown();
  renderPortfolioEditor();
}

async function loadPortfolios() {
  const needsPortfolios = Boolean(
    document.getElementById("portfolio-carousel") ||
      document.getElementById("my-portfolios") ||
      document.getElementById("dynamic-product") ||
      document.getElementById("portfolio-selector")
  );
  if (!needsPortfolios) return;

  const cached = getCachedPortfolios();
  const hasCached = Boolean(cached);

  if (hasCached) {
    // 1. Instant render from localStorage cache
    portfolios = cached.data;
    renderAllPortfolioViews();

    // Skip network re-fetch if cache is still very fresh
    if (Date.now() - (cached.timestamp || 0) < PORTFOLIO_CACHE_FRESH_MS) {
      return;
    }
  } else {
    // Show skeleton loaders only when no cached data is available
    renderPortfolioSkeletons(3);
  }

  // 2. Stale-while-revalidate background fetch
  try {
    const res = await fetch("/api/get-portfolios");
    if (!res.ok) {
      console.warn("Portfolio fetch returned status:", res.status);
      if (!hasCached) {
        portfolios = getStaticFallbackPortfolios();
        renderAllPortfolioViews();
      }
      return;
    }

    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      setCachedPortfolios(data);
      if (!hasCached) {
        portfolios = data;
        renderAllPortfolioViews();
      } else if (hasStructuralPortfolioChange(portfolios, data)) {
        const container = document.getElementById("portfolio-carousel");
        const prevScroll = container ? container.scrollLeft : 0;
        portfolios = data;
        renderAllPortfolioViews();
        if (container) container.scrollLeft = prevScroll;
      } else {
        portfolios = data;
        updatePortfolioViewsInPlace(data);
      }
    } else if (!hasCached) {
      portfolios = getStaticFallbackPortfolios();
      renderAllPortfolioViews();
    }
  } catch (err) {
    console.error("❌ Portfolio load error:", err);
    if (!hasCached) {
      portfolios = getStaticFallbackPortfolios();
      renderAllPortfolioViews();
    }
  }
}

/* ---------- Views Formatter & Tracker ---------- */
function formatPortfolioViews(count) {
  const n = Number(count) || 0;
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M views";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k views";
  return `${n} view${n === 1 ? "" : "s"}`;
}

async function incrementProjectView(projectId, badgeEl) {
  try {
    const res = await fetch('/api/increment-portfolio-view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: projectId })
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof data.views === 'number') {
        const target = portfolios.find((p) => String(p.id) === String(projectId));
        if (target) {
          target.views = data.views;
          setCachedPortfolios(portfolios);
        }
        if (badgeEl) {
          const countSpan = badgeEl.querySelector?.('.views, .count, .views-count');
          if (countSpan && countSpan !== badgeEl) {
            countSpan.textContent = `${data.views} views`;
          } else {
            badgeEl.textContent = `${data.views} views`;
          }
        }
      }
    }
  } catch (err) {
    console.debug('View increment blip:', err);
  }
}

// Backward-compatibility alias
const incrementPortfolioView = incrementProjectView;

function trackPortfolioView(id, badgeEl) {
  if (!id) return;
  const key = `session_viewed_portfolio_${id}`;
  if (sessionStorage.getItem(key)) return;

  sessionStorage.setItem(key, "1");
  incrementProjectView(id, badgeEl);
}

// Wire event delegation onto portfolio cards and action buttons
document.addEventListener('click', (e) => {
  const actionBtn = e.target.closest('.portfolio-card a, .portfolio-card button');
  if (actionBtn) {
    const card = actionBtn.closest('[data-id]');
    if (!card) return;

    const projectId = card.dataset.id;
    const badgeEl = card.querySelector('.views, [class*="view"]');
    if (projectId) {
      incrementProjectView(projectId, badgeEl);
    }
    return;
  }

  // Also trigger when clicking or opening the project card itself
  const card = e.target.closest('.portfolio-card[data-id]');
  if (!card) return;

  const projectId = card.dataset.id;
  const badgeEl = card.querySelector('.views, [class*="view"]');
  if (projectId) {
    incrementProjectView(projectId, badgeEl);
  }
});

/* ---------- Search & Category Filtering ---------- */
function getFilteredPortfolios() {
  const query = portfolioSearchQuery.trim().toLowerCase();
  const activeCat = portfolioActiveCategory.trim().toLowerCase();

  return portfolios.filter((p) => {
    if (activeCat && activeCat !== "all") {
      const itemCat = (p.category || "").trim().toLowerCase();
      if (itemCat !== activeCat) return false;
    }

    if (!query) return true;

    const haystack = [
      p.title,
      p.description,
      p.category,
      p.github_link,
      p.project_link,
      p.live_url,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });
}

function updatePortfolioResultCount(filteredCount, totalCount) {
  const countEl = document.getElementById("portfolio-result-count");
  if (!countEl) return;

  const isFiltered =
    portfolioSearchQuery.trim() !== "" || portfolioActiveCategory !== "all";
  const noun = totalCount === 1 ? "project" : "projects";

  if (!totalCount) {
    countEl.textContent = "";
    return;
  }

  countEl.textContent = isFiltered
    ? `Showing ${filteredCount} of ${totalCount} ${noun}`
    : `Showing ${totalCount} ${noun}`;
}

function renderPortfolioCategoryPills() {
  const pillsContainer = document.getElementById("portfolio-category-pills");
  if (!pillsContainer || !Array.isArray(portfolios) || portfolios.length === 0) return;

  const seen = new Set();
  const categories = [];
  portfolios.forEach((p) => {
    const raw = (p.category || "").trim();
    const key = raw.toLowerCase();
    if (raw && !seen.has(key)) {
      seen.add(key);
      categories.push(raw);
    }
  });

  if (
    portfolioActiveCategory !== "all" &&
    !seen.has(portfolioActiveCategory.toLowerCase())
  ) {
    portfolioActiveCategory = "all";
  }

  const allActive = portfolioActiveCategory === "all";
  pillsContainer.innerHTML =
    `<button type="button" class="category-pill ${allActive ? "active" : ""}" data-category="all" aria-pressed="${allActive}">All</button>` +
    categories
      .map((cat) => {
        const isActive =
          portfolioActiveCategory.toLowerCase() === cat.toLowerCase();
        return `<button type="button" class="category-pill ${isActive ? "active" : ""}" data-category="${cat}" aria-pressed="${isActive}">${cat}</button>`;
      })
      .join("");

  pillsContainer.querySelectorAll(".category-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      portfolioActiveCategory = pill.dataset.category || "all";
      renderPortfolioCategoryPills();
      renderPortfolioCarousel();
    });
  });
}

function resetPortfolioFilters() {
  portfolioSearchQuery = "";
  portfolioActiveCategory = "all";

  const searchInput = document.getElementById("portfolio-search");
  const clearBtn = document.getElementById("portfolio-search-clear");
  const searchBox = searchInput?.closest(".portfolio-search-box");

  if (searchInput) searchInput.value = "";
  if (clearBtn) clearBtn.hidden = true;
  if (searchBox) searchBox.classList.remove("has-query");

  renderPortfolioCategoryPills();
  renderPortfolioCarousel();
}

function initPortfolioSearch() {
  if (portfolioSearchInitialized) return;
  const searchInput = document.getElementById("portfolio-search");
  if (!searchInput) return;

  portfolioSearchInitialized = true;
  const clearBtn = document.getElementById("portfolio-search-clear");
  const searchBox = searchInput.closest(".portfolio-search-box");
  let debounceTimer = null;

  const syncClearUI = (val) => {
    const hasVal = val.trim().length > 0;
    if (clearBtn) clearBtn.hidden = !hasVal;
    if (searchBox) searchBox.classList.toggle("has-query", hasVal);
  };

  searchInput.addEventListener("input", () => {
    const val = searchInput.value;
    syncClearUI(val);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      portfolioSearchQuery = val;
      renderPortfolioCarousel();
    }, 120);
  });

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      clearTimeout(debounceTimer);
      searchInput.value = "";
      portfolioSearchQuery = "";
      syncClearUI("");
      renderPortfolioCarousel();
      searchInput.focus();
    });
  }

  document.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    const isTypingElsewhere =
      (activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        document.activeElement?.isContentEditable) &&
      document.activeElement !== searchInput;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }

    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isTypingElsewhere && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
      return;
    }

    if (e.key === "Escape" && document.activeElement === searchInput) {
      if (searchInput.value) {
        clearTimeout(debounceTimer);
        searchInput.value = "";
        portfolioSearchQuery = "";
        syncClearUI("");
        renderPortfolioCarousel();
      } else {
        searchInput.blur();
      }
    }
  });
}

/* ---------- Modern Carousel & View Tracking ---------- */
function renderPortfolioCarousel() {
  const container = document.getElementById("portfolio-carousel");
  if (!container) return;

  initPortfolioSearch();
  renderPortfolioCategoryPills();

  container.className = "carousel modern-carousel";
  container.innerHTML = "";

  const select = document.getElementById("my-portfolios");
  if (select) {
    select.innerHTML = `<option value="">Select a portfolio</option>`;
  }

  const dotsContainer = document.getElementById("carousel-dots");
  if (dotsContainer) dotsContainer.innerHTML = "";

  if (!portfolios || portfolios.length === 0) {
    updatePortfolioResultCount(0, 0);
    container.innerHTML = `
      <div style="padding: 2rem; color: #94a3b8; text-align: center; width: 100%;">
        No portfolio projects found.
      </div>
    `;
    return;
  }

  const filteredPortfolios = getFilteredPortfolios();
  updatePortfolioResultCount(filteredPortfolios.length, portfolios.length);

  if (filteredPortfolios.length === 0) {
    container.innerHTML = `
      <div class="portfolio-empty-state" id="portfolio-empty-state">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <p>No projects match your search</p>
        <p class="portfolio-empty-subtext">Try another keyword or clear your active category filter.</p>
        <button type="button" class="reset-filters-btn" id="reset-portfolio-filters">Reset Filters</button>
      </div>
    `;
    const resetBtn = document.getElementById("reset-portfolio-filters");
    resetBtn?.addEventListener("click", resetPortfolioFilters);
    initPortfolioViewToggle();
    return;
  }

  // Impression observer for view tracking
  const viewObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          const card = entry.target;
          const id = card.dataset.id;
          const badgeEl = card.querySelector(".view-count-badge") || card.querySelector(".views-badge");

          if (id && !sessionStorage.getItem(`session_viewed_portfolio_${id}`)) {
            const timer = setTimeout(() => {
              trackPortfolioView(id, badgeEl);
            }, 750);
            card._viewTimer = timer;
          }
        } else {
          if (entry.target._viewTimer) {
            clearTimeout(entry.target._viewTimer);
            entry.target._viewTimer = null;
          }
        }
      });
    },
    { threshold: 0.55 }
  );

  filteredPortfolios.forEach((p, idx) => {
    // Populate fallback select if present
    if (select) {
      select.insertAdjacentHTML(
        "beforeend",
        `<option value="${p.title}">${p.title}</option>`,
      );
    }

    const card = document.createElement("article");
    card.className = "card modern-portfolio-card portfolio-card";
    card.setAttribute("data-id", p.id);
    card.setAttribute("data-title", p.title);
    card.setAttribute("tabindex", "0");

    const formattedViews = formatPortfolioViews(p.views ?? 0);
    const categoryBadge = p.category
      ? `<span class="category-badge" style="color: #ffffff; font-weight: 700;">${p.category}</span>`
      : "";
    const githubBtn = p.github_link
      ? `
        <a href="${p.github_link}" target="_blank" rel="noopener noreferrer" class="btn-action btn-secondary" aria-label="View source code on GitHub" style="color: #ffffff;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
          </svg>
          <span>Code</span>
        </a>
      `
      : "";

    const imgSrc = optimizeImageUrl(p.image_url || PLACEHOLDER_IMAGE);
    const imgLoading = idx < 2 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';

    card.innerHTML = `
      <div class="card-media-wrapper">
        <a href="${p.project_link || '#'}" target="_blank" rel="noopener noreferrer" class="card-image-link" aria-label="Visit ${p.title}">
          <img src="${imgSrc}" alt="${p.title}" ${imgLoading} decoding="async" width="400" height="240" class="portfolio-card-img" />
          <div class="card-image-overlay"></div>
        </a>
      </div>

      <div class="databox modern-databox">
        <div class="card-info-wrap">
          <h3 class="card-title" style="color: #ffffff; font-weight: 700; font-size: 1.25rem; margin-bottom: 0.6rem;">${p.title}</h3>
          <p class="card-desc" style="color: #cbd5e1; font-size: 0.92rem; line-height: 1.55;">${p.description || "Interactive web application crafted with modern web standards and responsive layout."}</p>
        </div>
        
        <div class="card-actions-col">
          <div class="card-actions portfolio-actions">
            <a href="${p.project_link || '#'}" target="_blank" rel="noopener noreferrer" class="btn-action btn-primary" aria-label="Live Demo for ${p.title}">
              <span>Live Demo</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>
            ${githubBtn}
          </div>

          <div class="card-footer-meta">
            <span class="stats-badge">
              <svg class="eye-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              <span class="views">${p.views || 0} views</span>
            </span>
            <span class="category-tag">${p.category || 'PROJECT'}</span>
          </div>
        </div>
      </div>
    `;

    container.appendChild(card);
    viewObserver.observe(card);

    // Create pagination dot
    if (dotsContainer) {
      const dot = document.createElement("button");
      dot.className = `carousel-dot ${idx === 0 ? "active" : ""}`;
      dot.setAttribute("data-index", idx);
      dot.setAttribute("aria-label", `Go to project ${idx + 1}: ${p.title}`);
      dot.addEventListener("click", () => {
        card.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        });
      });
      dotsContainer.appendChild(dot);
    }
  });

  if (select) {
    select.onchange = () => {
      const targetCard = container.querySelector(`[data-title="${select.value}"]`);
      targetCard?.scrollIntoView({ behavior: "smooth", inline: "center" });
    };
  }

  setupModernCarouselControls(container, dotsContainer);
  initPortfolioViewToggle();
}

function setupModernCarouselControls(container, dotsContainer) {
  const btnPrev = document.querySelector(".carousel-btn.prev");
  const btnNext = document.querySelector(".carousel-btn.next");

  const getScrollDistance = () => {
    const firstCard = container.querySelector(".card");
    if (!firstCard) return 350;
    const style = window.getComputedStyle(container);
    const gap = parseInt(style.gap) || 24;
    return firstCard.offsetWidth + gap;
  };

  if (btnPrev) {
    btnPrev.onclick = () => {
      container.scrollBy({ left: -getScrollDistance(), behavior: "smooth" });
    };
  }

  if (btnNext) {
    btnNext.onclick = () => {
      container.scrollBy({ left: getScrollDistance(), behavior: "smooth" });
    };
  }

  // Kinetic active dot sync on scroll
  if (dotsContainer) {
    let isTicking = false;
    container.addEventListener(
      "scroll",
      () => {
        if (!isTicking) {
          window.requestAnimationFrame(() => {
            const cards = container.querySelectorAll(".modern-portfolio-card");
            const dots = dotsContainer.querySelectorAll(".carousel-dot");
            const containerRect = container.getBoundingClientRect();
            const containerCenter = containerRect.left + containerRect.width / 2;

            let closestIndex = 0;
            let minDistance = Infinity;

            cards.forEach((card, idx) => {
              const cardRect = card.getBoundingClientRect();
              const cardCenter = cardRect.left + cardRect.width / 2;
              const distance = Math.abs(containerCenter - cardCenter);
              if (distance < minDistance) {
                minDistance = distance;
                closestIndex = idx;
              }
            });

            dots.forEach((dot, idx) => {
              dot.classList.toggle("active", idx === closestIndex);
            });

            isTicking = false;
          });
          isTicking = true;
        }
      },
      { passive: true }
    );
  }
}

/* ---------- Layout View Switcher (Carousel / Grid / List) ---------- */
function initPortfolioViewToggle() {
  const section = document.querySelector(".portfolio-showcase-section");
  const container = document.getElementById("portfolio-carousel");
  const toolbar = document.querySelector(".portfolio-view-toolbar");
  if (!section || !container || !toolbar) return;

  const buttons = toolbar.querySelectorAll(".view-toggle-btn");
  const subtext = document.querySelector(".showcase-subtext");

  const subtextMap = {
    carousel: "Swipe or scroll horizontally to explore projects and track live metrics.",
    grid: "Browse featured projects in a responsive multi-column grid layout.",
    list: "Browse detailed project records in a structured row overview.",
  };

  const applyViewMode = (mode, persist = true) => {
    const validModes = ["carousel", "grid", "list"];
    const activeMode = validModes.includes(mode) ? mode : "carousel";

    if (persist) {
      try {
        localStorage.setItem("portfolio_view_mode", activeMode);
      } catch (err) {}
    }

    buttons.forEach((btn) => {
      const isActive = btn.dataset.view === activeMode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-checked", isActive ? "true" : "false");
    });

    if (subtext && subtextMap[activeMode]) {
      subtext.textContent = subtextMap[activeMode];
    }

    container.classList.add("view-transitioning");
    setTimeout(() => {
      section.classList.remove("mode-carousel", "mode-grid", "mode-list");
      section.classList.add(`mode-${activeMode}`);

      container.classList.remove("view-carousel", "view-grid", "view-list");
      container.classList.add(`view-${activeMode}`);

      container.classList.remove("view-transitioning");

      if (activeMode === "carousel") {
        container.scrollTo({ left: 0, behavior: "smooth" });
      }
    }, 120);
  };

  buttons.forEach((btn) => {
    btn.onclick = () => applyViewMode(btn.dataset.view);
  });

  let savedMode = "carousel";
  try {
    savedMode = localStorage.getItem("portfolio_view_mode") || "carousel";
  } catch (err) {}

  applyViewMode(savedMode, false);
}

/* ---------- Dropdown ---------- */
function renderPortfolioDropdown() {
  const dropdown = document.getElementById("dynamic-product");
  const portfolioDisplay = document.getElementById("portfolio-display");

  if (!dropdown) return;

  const previousValue = dropdown.value;
  dropdown.innerHTML =
    `<option value="" disabled ${previousValue ? "" : "selected"}>Select a portfolio...</option>` +
    portfolios
      .map((p) => `<option value="${p.id}">${p.title}</option>`)
      .join("");

  if (previousValue && portfolios.some((p) => String(p.id) === String(previousValue))) {
    dropdown.value = previousValue;
  }

  if (!dropdown.dataset.reviewBound) {
    dropdown.onchange = () => {
      const p = portfolios.find((x) => String(x.id) === dropdown.value);
      if (portfolioDisplay) portfolioDisplay.style.display = "block";
      if (p) loadPortfolioIntoForm(p);
    };
  }
}

/* ---------- Admin Editor ---------- */
function renderPortfolioEditor() {
  const selector = document.getElementById("portfolio-selector");
  if (!selector) return;

  selector.innerHTML =
    `<option value="new">➕ Create New Portfolio</option>` +
    portfolios
      .map((p) => `<option value="${p.id}">✏️ ${p.title}</option>`)
      .join("");

  selector.onchange = () => {
    if (selector.value === "new") {
      resetPortfolioForm();
      return;
    }

    const p = portfolios.find((x) => String(x.id) === selector.value);
    if (p) loadPortfolioIntoForm(p);
  };
}

/* ---------- Load / Reset Form ---------- */
function loadPortfolioIntoForm(p) {
  const form = document.getElementById("portfolio-form");
  const preview = document.getElementById("image-preview");
  const statusEl = document.getElementById("status");
  const statusEl2 = document.getElementById("status2");
  if (!form) return;

  if (!p) {
    // New portfolio
    form.reset();
    delete form.dataset.editingId;
    delete form.dataset.existingImage;

    if (preview) {
      preview.src = PLACEHOLDER_IMAGE;
      preview.style.display = "block";
    }

    if (statusEl) statusEl.textContent = "➕ Creating a new portfolio";
    if (statusEl2) statusEl2.textContent = "➕ Creating a new portfolio";
    return;
  }

  // Editing existing portfolio
  form.dataset.editingId = p.id || "new";
  form.dataset.existingImage = p.image_url || "";

  form.name.value = p.title || "";
  form.description.value = p.description || "";

  const categoryVal = (p.category || "").trim();
  if (categoryVal && form.category) {
    const hasOption = Array.from(form.category.options).some(
      (opt) => opt.value === categoryVal
    );
    if (!hasOption) {
      const opt = document.createElement("option");
      opt.value = categoryVal;
      opt.textContent = categoryVal;
      form.category.appendChild(opt);
    }
    form.category.value = categoryVal;
  } else if (form.category) {
    form.category.value = "";
  }

  form.url.value = p.project_link && p.project_link !== "#" ? p.project_link : "";
  form.github.value = p.github_link && p.github_link !== "#" ? p.github_link : "";

  if (preview) {
    preview.src = p.image_url || PLACEHOLDER_IMAGE;
    preview.style.display = "block";
  }

  if (statusEl)
    statusEl.textContent = p.id
      ? `✏️ Editing: ${p.title}`
      : "➕ Creating a new portfolio";
  if (statusEl2)
    statusEl2.textContent = p.id
      ? `✏️ Editing: ${p.title}`
      : "➕ Creating a new portfolio";
}

function resetPortfolioForm() {
  const form = document.getElementById("portfolio-form");
  if (!form) return;

  form.reset();
  delete form.dataset.editingId;
  delete form.dataset.existingImage;

  const preview = document.getElementById("image-preview");
  if (preview) {
    preview.src = "/images/project-images/no-image-placeholder.webp";
    preview.alt = "No Image";
    preview.style.display = "block";
  }

  const fileInput = document.getElementById("portfolio-image");
  if (fileInput) fileInput.value = "";

  const statusEl = document.getElementById("status");
  const statusEl2 = document.getElementById("status2");
  if (statusEl) statusEl.textContent = "➕ Creating a new portfolio";
  if (statusEl2) statusEl2.textContent = "➕ Creating a new portfolio";
}

// ----- Add New Portfolio Button -----
function setupAddNewPortfolioButton() {
  const addNewBtn = document.getElementById("add-new-project");
  addNewBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    // Redirect to new-project page with a query param
    window.location.href = "/pages/new-project.html?new=true";
  });
}

/* ======================================================
   MODALS
====================================================== */
function setupModals() {
  const modalConfigs = [
    ["get-quote-btn", "quote-modal", "quote-backdrop"],
    ["login-btn", "login-modal", "login-backdrop"],
    ["signup-btn", "signup-modal", "signup-backdrop"],
  ];

  modalConfigs.forEach(([btnId, modalId, backdropId]) => {
    const btn = document.getElementById(btnId);
    const modal = document.getElementById(modalId);
    const backdrop = document.getElementById(backdropId);
    const close = modal?.querySelector(".close");
    if (!btn || !modal || !backdrop) return;

    const hide = () => {
      modal.classList.add("hidden");
      modal.classList.remove("active", "open");
      modal.style.display = "none";
      backdrop.classList.add("hidden");
      backdrop.classList.remove("active", "open");
      backdrop.style.display = "none";
      document.body.style.overflow = "";
    };

    const show = () => {
      modal.classList.remove("hidden");
      modal.classList.add("active", "open");
      modal.style.display = "flex";
      backdrop.classList.remove("hidden");
      backdrop.classList.add("active", "open");
      backdrop.style.display = "block";
      document.body.style.overflow = "hidden";
    };

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      show();
    });

    close?.addEventListener("click", (e) => {
      e.preventDefault();
      hide();
    });

    backdrop.addEventListener("click", hide);

    // Dismiss if clicking directly on modal background area outside modal-content
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        hide();
      }
    });
  });

  // Resilient global delegated click listener for any quote button or link
  const quoteModal =
    document.getElementById("quote-modal") ||
    document.querySelector(".quote-modal-backdrop");
  const quoteBackdrop =
    document.getElementById("quote-backdrop") ||
    document.querySelector(".quote-backdrop, .modal-backdrop");

  if (quoteModal) {
    document.addEventListener("click", (e) => {
      if (
        e.target.closest(
          "#get-quote-btn, .get-quote-btn, a[href='#quote'], a[href='#get-quote']"
        )
      ) {
        e.preventDefault();
        quoteModal.classList.remove("hidden");
        quoteModal.classList.add("active", "open");
        quoteModal.style.display = "flex";
        if (quoteBackdrop) {
          quoteBackdrop.classList.remove("hidden");
          quoteBackdrop.classList.add("active", "open");
          quoteBackdrop.style.display = "block";
        }
        document.body.style.overflow = "hidden";
      }
    });
  }

  // Global Escape key listener to dismiss open modals
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal.active, .modal.open, .modal:not(.hidden)").forEach((m) => {
        m.classList.add("hidden");
        m.classList.remove("active", "open");
        m.style.display = "none";
      });
      document.querySelectorAll(".backdrop.active, .backdrop.open, .backdrop:not(.hidden)").forEach((b) => {
        b.classList.add("hidden");
        b.classList.remove("active", "open");
        b.style.display = "none";
      });
      document.body.style.overflow = "";
    }
  });
}

// ----- Quote Form Submission Handler -----
function setupQuoteForm() {
  const quoteForm = document.getElementById("quoteForm");
  if (!quoteForm) return;

  const errorDiv = document.getElementById("quote-error-message");
  const submitBtn =
    quoteForm.querySelector("#submit-enquiry") ||
    quoteForm.querySelector('button[type="submit"]');

  quoteForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (errorDiv) {
      errorDiv.style.display = "none";
      errorDiv.textContent = "";
    }

    const nameInput = quoteForm.querySelector('[name="name"]');
    const emailInput = quoteForm.querySelector('[name="email"]');
    const phoneInput = quoteForm.querySelector('[name="phone"]');
    const messageInput =
      quoteForm.querySelector('[name="message"]') ||
      quoteForm.querySelector('[name="question"]');
    const faxInput = quoteForm.querySelector('[name="company_fax"]');
    const tokenInput = quoteForm.querySelector('[name="extra_security_token"]');
    const botInput = quoteForm.querySelector('[name="bot-field"]');

    const name = nameInput ? nameInput.value.trim() : "";
    const email = emailInput ? emailInput.value.trim() : "";
    const phone = phoneInput ? phoneInput.value.trim() : "";
    const question = messageInput ? messageInput.value.trim() : "";
    const company_fax = faxInput ? faxInput.value.trim() : "";
    const extra_security_token = tokenInput ? tokenInput.value.trim() : "";
    const botField = botInput ? botInput.value.trim() : "";

    if (!name || !email) {
      if (errorDiv) {
        errorDiv.textContent = "Please fill in all required fields (Name and Email).";
        errorDiv.style.display = "block";
      }
      return;
    }

    const originalBtnText = submitBtn ? submitBtn.textContent : "Submit Enquiry";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting Quote...";
    }

    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          phone,
          question,
          message: question,
          company_fax,
          extra_security_token,
          "bot-field": botField,
        }),
      });

      if (res.ok) {
        window.location.href = "/pages/thanks.html";
      } else {
        const data = await res.json().catch(() => ({}));
        if (errorDiv) {
          errorDiv.textContent =
            data.error || "Failed to submit quote request. Please try again.";
          errorDiv.style.display = "block";
        }
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
      }
    } catch (err) {
      console.error("Error submitting quote:", err);
      if (errorDiv) {
        errorDiv.textContent =
          "Network error. Please check your connection and try again.";
        errorDiv.style.display = "block";
      }
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }
  });
}

/* ======================================================
   FOOTER
====================================================== */
function initDate() {
  const lastModifiedEl = document.getElementById("lastModified");
  if (lastModifiedEl) lastModifiedEl.textContent = getFormattedLastModified();

  const currentYearEl = document.getElementById("currentyear");
  if (currentYearEl)
    currentYearEl.innerHTML = `<span class="highlight">${new Date().getFullYear()}</span>`;
}

// ===== Analytics Visitor ID Management =====
function getVisitorId() {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  if (!user?.email) return null;

  const storedEmail = localStorage.getItem("analytics_visitor_email");
  let visitorId = localStorage.getItem("analytics_visitor_id");

  // If no ID exists or the email has changed, generate a new visitor ID
  if (!visitorId || storedEmail !== user.email) {
    visitorId = crypto.randomUUID(); // generate new UUID
    localStorage.setItem("analytics_visitor_id", visitorId);
    localStorage.setItem("analytics_visitor_email", user.email);
    console.log("✅ New analytics visitor ID generated:", visitorId);
  }

  return visitorId;
}

/* ======================================================
   ANALYTICS
====================================================== */

// ===== Track Admin Activity Toggle =====

function trackAdmin() {
  const trackAdminCheckbox =
    document.querySelector(
      'input[type="checkbox"]#track-admin, #track-admin-activity, #trackAdmin, #track-admin-checkbox'
    ) || document.getElementById("trackAdmin");

  if (!trackAdminCheckbox) {
    return (
      localStorage.getItem("track_admin_activity") === "true" ||
      localStorage.getItem("trackAdmin") === "true"
    );
  }

  // Initialize checkbox state from localStorage
  const isEnabled =
    localStorage.getItem("track_admin_activity") === "true" ||
    localStorage.getItem("trackAdmin") === "true";

  trackAdminCheckbox.checked = isEnabled;

  // Update localStorage when user toggles
  trackAdminCheckbox.addEventListener("change", (e) => {
    const val = e.target.checked ? "true" : "false";
    localStorage.setItem("track_admin_activity", val);
    localStorage.setItem("trackAdmin", val);
  });

  return trackAdminCheckbox.checked;
}

// ===== Track Page View =====

// Example usage when tracking an event
function trackPageView() {
  const visitorId = getVisitorId();
  if (!visitorId) return;

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userType = user.user_type?.toLowerCase() || "guest";
  const trackAdminEnabled = trackAdmin(); // checkbox value

  // Decide whether to send event
  const shouldTrack =
    (userType === "admin" && trackAdminEnabled) ||
    userType === "client" ||
    userType === "guest"; // <-- now guests are tracked

  if (!shouldTrack) return;

  fetch("/api/track-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      visitor_id: visitorId,
      name: user.name,
      email: user.email,
      user_agent: navigator.userAgent,
      page_url: window.location.href,
      page_title: document.title,
      referrer_url: document.referrer,
      screen_width: window.screen.width,
      screen_height: window.screen.height,
      language: navigator.language,
      event_type: "pageview",
      event_payload: null,
      trackAdmin: userType === "admin" && trackAdminEnabled,
      allowAdminTracking: trackAdminEnabled,
      visitor_type: userType, // include type explicitly
    }),
  }).catch(console.error);
}

// ===== Automatic Global Event Capture =====
function captureAnalyticsEvent(eventName = "pageview", eventType = "navigation") {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userRole = localStorage.getItem("user_role") || localStorage.getItem("user_type") || user.user_type || "";
  const userName = localStorage.getItem("user_name") || user.name || "";
  const isAdmin =
    (userRole && userRole.toLowerCase() === "admin") ||
    userName === "James" ||
    (userName && userName.toLowerCase().includes("james"));
  const allowAdminTracking =
    localStorage.getItem("track_admin_activity") === "true" ||
    localStorage.getItem("trackAdmin") === "true";

  // Do not track admin activity by default unless explicitly opted in
  if (isAdmin && !allowAdminTracking) {
    return;
  }

  const isMobile = /Mobi|Android/i.test(navigator.userAgent);
  const payload = {
    name: userName || "Anonymous",
    role: userRole || "Guest",
    allowAdminTracking: allowAdminTracking,
    type: eventType,
    page: window.location.pathname,
    event: eventName,
    referrer: document.referrer || "Direct",
    device: isMobile ? "Mobile" : "Desktop",
  };

  fetch("/api/record-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch((err) => console.debug("Analytics log error:", err));
}

// ===== Global Page Visit Tracking & Footer Visitors Counter =====
const VISIT_SESSION_KEY = "site_visit_counted_v1";

function ensureFooterVisitorsElement() {
  let el = document.getElementById("footer-visitors");
  if (el) return el;

  const footerBottom = document.querySelector(".footer-bottom");
  if (!footerBottom) return null;

  el = document.createElement("div");
  el.id = "footer-visitors";
  el.className = "footer-visitors";
  el.setAttribute("aria-live", "polite");
  el.innerHTML = `
    <svg class="footer-visitors-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>
    <span class="footer-visitors-count" id="global-visitor-count"></span>
  `;
  footerBottom.appendChild(el);
  return el;
}

function renderGlobalVisitorCount(count) {
  const numericCount = Number(count);
  if (!Number.isFinite(numericCount) || numericCount < 0) return;

  const dashboardCountEl = document.getElementById("visit-count");
  if (dashboardCountEl) {
    dashboardCountEl.textContent = numericCount.toLocaleString("en-US");
  }

  const wrapper = ensureFooterVisitorsElement();
  const countSpan = wrapper?.querySelector("#global-visitor-count") || document.getElementById("global-visitor-count");
  if (wrapper && countSpan) {
    const label = numericCount === 1 ? "Visitor" : "Visitors";
    countSpan.textContent = `${numericCount.toLocaleString("en-US")} ${label}`;
    wrapper.classList.add("is-visible");
  }
}

async function trackVisit() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const userRole = localStorage.getItem("user_role") || localStorage.getItem("user_type") || user.user_type || "";
    const userName = localStorage.getItem("user_name") || user.name || "";
    const isAdmin =
      (userRole && userRole.toLowerCase() === "admin") ||
      userName === "James" ||
      (userName && userName.toLowerCase().includes("james"));
    const allowAdminTracking =
      localStorage.getItem("track_admin_activity") === "true" ||
      localStorage.getItem("trackAdmin") === "true";

    const alreadyCounted = sessionStorage.getItem(VISIT_SESSION_KEY) === "1";
    const shouldSuppressAdmin = isAdmin && !allowAdminTracking;

    if (!alreadyCounted && !shouldSuppressAdmin) {
      sessionStorage.setItem(VISIT_SESSION_KEY, "1");
      const res = await fetch("/api/record-visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page: window.location.pathname,
          name: userName || "Anonymous",
          role: userRole || "Guest",
          allowAdminTracking,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.count === "number") {
          renderGlobalVisitorCount(data.count);
          return;
        }
      }
    }

    // Fetch latest global total even when this session has already been counted
    const res = await fetch("/api/get-visit-count", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (typeof data.count === "number") {
        renderGlobalVisitorCount(data.count);
      }
    }
  } catch (err) {
    console.warn("Visit tracking blip:", err);
  }
}

// ===== Clear Analytics =====

function clearAnalytics() {
  const clearBtn = document.getElementById("clearAnalyticsBtn");
  if (!clearBtn) return;

  clearBtn.addEventListener("click", async () => {
    if (!confirm("Are you sure you want to clear all analytics events?"))
      return;

    try {
      const res = await fetch("/api/analytics", {
        method: "DELETE",
      });
      const data = await res.json();

      if (res.ok) {
        alert(data.message || "Analytics cleared successfully.");
        // Reset visit count on dashboard
        const visitCountEl = document.getElementById("visit-count");
        if (visitCountEl) visitCountEl.textContent = 0;
        const eventsCountEl = document.getElementById("events-count");
        if (eventsCountEl) eventsCountEl.textContent = 0;
        const tbody = document.getElementById("analytics-body");
        if (tbody) {
          tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">No analytics data yet.</td></tr>`;
        }
      } else {
        alert(data.error || "Failed to clear analytics.");
      }
    } catch (err) {
      console.error("Error clearing analytics:", err);
      alert("Error clearing analytics events.");
    }
  });
}

// ===== New Leads =====

async function loadNewLeads() {
  const container = document.getElementById("new-leads-count");
  if (!container) return; // Prevent dashboard-specific polling/fetch if not on dashboard

  try {
    const res = await fetch("/api/new-leads");
    if (!res.ok) return;
    const data = await res.json();

    const el = document.getElementById("new-leads-count");
    if (el) {
      el.textContent = data.newLeads || 0;
    }
  } catch (err) {
    console.warn("Could not load new leads:", err.message);
  }
}

// ===== Last Project =====

async function loadLastProject() {
  const titleEl = document.getElementById("last-project-title");
  const dateEl = document.getElementById("last-project-date");
  if (!titleEl && !dateEl) return; // Prevent fetch if not on dashboard

  try {
    const res = await fetch("/api/last-project");
    if (!res.ok) return;
    const data = await res.json();

    const elTitle = document.getElementById("last-project-title");
    const elDate = document.getElementById("last-project-date");

    if (!data || !data.project) {
      if (elTitle) {
        elTitle.textContent = "No projects yet";
      }
      return;
    }

    if (elTitle) {
      elTitle.textContent = data.project.title || "No projects yet";
    }

    if (data.project.created_at && elDate) {
      elDate.textContent =
        "Added on " + new Date(data.project.created_at).toLocaleDateString();
    }
  } catch (err) {
    console.warn("Could not load last project:", err.message);
  }
}

// ===== System Status =====

async function loadSystemStatus() {
  const statusEl = document.getElementById("system-status-text");
  if (!statusEl) return; // Prevent fetch if not on dashboard

  try {
    const res = await fetch("/api/system-status");
    if (!res.ok) throw new Error("Status endpoint error");
    const data = await res.json();

    const el = document.getElementById("system-status-text");
    if (el) {
      if (data.status === "operational") {
        el.textContent = "Active within the last 24 hours ✅";
        el.className = "status-ok";
      } else {
        el.textContent = "System degraded ⚠️";
        el.className = "status-warn";
      }
    }
  } catch {
    const el = document.getElementById("system-status-text");
    if (el) {
      el.textContent = "System unavailable ❌";
      el.className = "status-error";
    }
  }
}

/* ======================================================
   INIT
====================================================== */
async function init() {
  setupHamburgerMenu();
  updateAuthLinks();
  renderUserHeader();
  trackAdmin(); // wire checkbox listener first
  trackPageView(); // now it reads correct checkbox value
  setupLogout();
  setActiveNavLink();
  initDate();
  setupModals();
  setupQuoteForm();
  trackVisit();
  captureAnalyticsEvent();
  loadPortfolios();
  const params = new URLSearchParams(window.location.search);
  if (params.get("new") === "true") resetPortfolioForm();
  setupAddNewPortfolioButton();
  clearAnalytics();
  const confettiWrapper = document.querySelector(".confetti-wrapper");
  if (confettiWrapper) {
    createConfetti(50);
  }
  loadNewLeads();
  loadLastProject();
  loadSystemStatus();
}

document.addEventListener("DOMContentLoaded", init);
