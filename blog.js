document.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  const header = document.querySelector(".about-header");
  const list = document.querySelector(".post-list");
  const toolbar = document.querySelector(".blog-toolbar");
  let applyExternalFilter = null;

  function initHeader() {
    if (!header) return;
    const update = () => header.classList.toggle("is-scrolled", window.scrollY > 0);
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  function initTheme() {
    const buttons = [...document.querySelectorAll("[data-theme-toggle]")];
    const metaTheme = document.getElementById("theme-color-meta");
    const mql = window.matchMedia?.("(prefers-color-scheme: light)");

    const currentTheme = () => (root.dataset.theme === "light" ? "light" : "dark");

    function syncUI(theme) {
      const isLight = theme === "light";
      buttons.forEach((btn) => {
        btn.setAttribute("aria-pressed", String(isLight));
        btn.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
        const lbl = btn.querySelector(".theme-toggle-label");
        if (lbl) lbl.textContent = isLight ? "Dark" : "Light";
      });
      if (metaTheme) metaTheme.content = isLight ? "#f7f3ee" : "#020102";
      const giscusFrame = document.querySelector("iframe.giscus-frame");
      if (giscusFrame?.contentWindow) {
        giscusFrame.contentWindow.postMessage(
          { giscus: { setConfig: { theme: isLight ? "light" : "dark" } } },
          "https://giscus.app"
        );
      }
    }

    function applyTheme(theme, persist) {
      root.dataset.theme = theme;
      if (persist) {
        try { localStorage.setItem("theme", theme); } catch {}
      }
      syncUI(theme);
      window.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
    }

    buttons.forEach((btn) =>
      btn.addEventListener("click", () => {
        applyTheme(currentTheme() === "light" ? "dark" : "light", true);
      })
    );

    mql?.addEventListener("change", (e) => {
      let saved = null;
      try { saved = localStorage.getItem("theme"); } catch {}
      if (saved === "light" || saved === "dark") return;
      applyTheme(e.matches ? "light" : "dark", false);
    });

    syncUI(currentTheme());
  }

  function initList() {
    const items = [...list.querySelectorAll(".post-item")];
    const search = toolbar.querySelector(".blog-search");
    const tagsBox = toolbar.querySelector(".blog-tags");
    const activeChip = toolbar.querySelector(".blog-active-filter");
    const noResults = document.querySelector(".blog-no-results");
    const status = document.getElementById("blog-status");
    const allTags = [...new Set(items.flatMap((i) => (i.dataset.tags || "").split(/\s+/).filter(Boolean)))].sort();
    const params = new URLSearchParams(location.search);
    const urlTag = params.get("tag");
    const urlCat = params.get("category") || "";
    const urlSeries = params.get("series") || "";
    const state = {
      tag: allTags.includes(urlTag) ? urlTag : "",
      category: urlCat.toLowerCase(),
      series: urlSeries.toLowerCase(),
      query: "",
    };
    const chips = [];

    toolbar.hidden = false;

    function makeChip(label, value) {
      const chip = document.createElement("button");
      chip.className = "blog-tag";
      chip.type = "button";
      chip.textContent = label;
      chip.addEventListener("click", () => {
        state.tag = value;
        apply(true);
      });
      chip.dataset.value = value;
      chips.push(chip);
      tagsBox.append(chip);
    }

    if (allTags.length > 1) {
      makeChip("All", "");
      allTags.forEach((t) => makeChip(t, t));
    } else {
      tagsBox.hidden = true;
    }

    function syncUrl() {
      const url = new URL(location.href);
      if (url.pathname !== "/blog/") return;
      if (state.tag) url.searchParams.set("tag", state.tag);
      else url.searchParams.delete("tag");
      if (state.category) url.searchParams.set("category", state.category);
      else url.searchParams.delete("category");
      if (state.series) url.searchParams.set("series", state.series);
      else url.searchParams.delete("series");
      if (url.href !== location.href) history.replaceState(history.state, "", url);
    }

    function updateActiveChip() {
      if (!activeChip) return;
      const parts = [];
      if (state.category) parts.push(`Category: ${state.category}`);
      if (state.series) parts.push(`Series: ${state.series}`);
      if (parts.length) {
        activeChip.textContent = `${parts.join(" · ")} ×`;
        activeChip.hidden = false;
      } else {
        activeChip.hidden = true;
      }
    }

    // announce is false at start-up, so that a screen reader does not read the count on each page load
    function apply(announce) {
      const terms = state.query.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      items.forEach((item) => {
        const tags = (item.dataset.tags || "").split(/\s+/);
        const cat = (item.dataset.category || "").toLowerCase();
        const ser = (item.dataset.series || "").toLowerCase();
        const text = item.dataset.search || "";
        const match =
          (!state.tag || tags.includes(state.tag)) &&
          (!state.category || cat === state.category) &&
          (!state.series || ser === state.series) &&
          terms.every((t) => text.includes(t));
        item.hidden = !match;
        if (match) shown++;
      });
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.value === state.tag)));
      updateActiveChip();
      noResults.hidden = shown > 0;
      if (announce) status.textContent = shown === 0 ? "No posts match" : shown === 1 ? "1 post" : `${shown} posts`;
      syncUrl();
    }

    activeChip?.addEventListener("click", () => {
      state.category = "";
      state.series = "";
      apply(true);
    });

    search.addEventListener("input", () => {
      state.query = search.value;
      apply(true);
    });

    noResults.querySelector(".blog-clear").addEventListener("click", () => {
      state.tag = "";
      state.category = "";
      state.series = "";
      state.query = "";
      search.value = "";
      apply(true);
      search.focus();
    });

    applyExternalFilter = ({ tag = "", category = "", series = "" }) => {
      state.tag = allTags.includes(tag) ? tag : "";
      state.category = category.toLowerCase();
      state.series = series.toLowerCase();
      apply(true);
    };

    apply(false);
  }

  function initViewToggle() {
    const buttons = [...toolbar.querySelectorAll(".blog-view-button")];
    const show = (view) => {
      root.dataset.blogView = view;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
    };
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        show(b.dataset.view);
        try { localStorage.setItem("blog-view", b.dataset.view); } catch {}
      })
    );
    show(root.dataset.blogView === "compact" ? "compact" : "comfy");
  }

  // 8x8 Bayer matrix, same recursion as dither.js
  function bayer8() {
    let m = [[0]];
    while (m.length < 8) {
      const n = m.length;
      const next = [];
      for (let y = 0; y < 2 * n; y++) {
        next.push([]);
        for (let x = 0; x < 2 * n; x++) {
          next[y].push(4 * m[y % n][x % n] + [0, 2, 3, 1][(y >= n ? 2 : 0) + (x >= n ? 1 : 0)]);
        }
      }
      m = next;
    }
    return m;
  }

  function initCovers() {
    const matrix = bayer8();
    const SCALE = 3;
    const redrawHandlers = [];

    function readTones() {
      const css = getComputedStyle(root);
      return ["--dither-0", "--dither-2", "--dither-3", "--glow"].map((name, i) => {
        const hex = css.getPropertyValue(name).trim() || ["#020102", "#4a372d", "#7a604f", "#ffcda5"][i];
        const n = parseInt(hex.slice(1), 16);
        return [n >> 16, (n >> 8) & 255, n & 255];
      });
    }

    let tones = readTones();

    function draw(img, canvas) {
      const box = img.parentElement.getBoundingClientRect();
      if (!box.width || !img.naturalWidth) return;
      const w = Math.ceil(box.width / SCALE);
      const h = Math.ceil(box.height / SCALE);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      // object-fit: cover math
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      let data;
      try {
        data = ctx.getImageData(0, 0, w, h);
      } catch {
        canvas.remove();
        return false;
      }
      const px = data.data;
      const lum = new Float32Array(w * h);
      let lo = 255;
      let hi = 0;
      for (let i = 0; i < lum.length; i++) {
        const l = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2];
        lum[i] = l;
        if (l < lo) lo = l;
        if (l > hi) hi = l;
      }
      const range = Math.max(1, hi - lo);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const v = ((lum[i] - lo) / range) * 3; // 0..3 across 4 tones
          const base = Math.floor(v);
          const level = Math.min(3, base + (v - base > (matrix[y % 8][x % 8] + 0.5) / 64 ? 1 : 0));
          const c = tones[level];
          px[i * 4] = c[0];
          px[i * 4 + 1] = c[1];
          px[i * 4 + 2] = c[2];
          px[i * 4 + 3] = 255;
        }
      }
      ctx.putImageData(data, 0, 0);
      return true;
    }

    list.querySelectorAll(".post-cover img").forEach((img) => {
      const canvas = document.createElement("canvas");
      canvas.className = "post-cover-dither";
      canvas.setAttribute("aria-hidden", "true");
      let frame = 0;
      let ready = false;
      const redraw = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          // Cover is hidden in compact view, so it has no size to draw
          if (!ready || !img.parentElement.offsetWidth) return;
          if (draw(img, canvas) === false) observer.disconnect();
        });
      };
      const observer = new ResizeObserver(redraw);
      const start = () => {
        ready = true;
        img.parentElement.append(canvas);
        observer.observe(img.parentElement);
        redraw();
      };
      redrawHandlers.push(redraw);
      if (img.complete && img.naturalWidth) start();
      else img.addEventListener("load", start, { once: true });
    });

    window.addEventListener("themechange", () => {
      tones = readTones();
      redrawHandlers.forEach((fn) => fn());
    });
  }

  function initDrawer() {
    const dialog = document.getElementById("blog-drawer");
    if (!dialog) return;
    const content = dialog.querySelector(".blog-drawer-content");
    const progress = dialog.querySelector(".blog-drawer-progress");
    const statusEl = dialog.querySelector(".blog-drawer-status");
    const copyButton = dialog.querySelector(".blog-drawer-copy");
    const stepButtons = [...dialog.querySelectorAll(".blog-drawer-step")];
    const LIST_TITLE = "Blog — OBVIATE";
    const POST_RE = /^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/;
    const EMBED_RE = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/;
    let mastodonId = 0;
    const mastodonFrames = () => content.querySelectorAll('iframe[data-embed-kind="mastodon"]');
    const cache = new Map();
    let current = "";
    let returnFocus = null;
    let token = 0;
    let statusTimer = 0;
    let lightbox = null;
    let lightboxImgs = [];
    let lightboxIdx = 0;
    let tocObserver = null;
    let mermaidLoader = null;
    let mermaidSeq = 0;

    const slugOf = (url) => {
      const u = new URL(url, location.href);
      return u.origin === location.origin ? POST_RE.exec(u.pathname)?.[1] || "" : "";
    };
    const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

    function flash(message) {
      statusEl.textContent = message;
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => (statusEl.textContent = ""), 1500);
    }

    async function copy(text, label = "Link copied") {
      try {
        await navigator.clipboard.writeText(text);
        flash(label);
        return true;
      } catch {
        flash("Copy failed");
        return false;
      }
    }

    function fetchPost(slug) {
      if (!cache.has(slug)) {
        const job = fetch(`/blog/${slug}/`)
          .then((r) => {
            if (!r.ok) throw new Error(r.status);
            return r.text();
          })
          .then((html) => {
            const doc = new DOMParser().parseFromString(html, "text/html");
            const article = doc.querySelector("article.post");
            if (!article) throw new Error("no article");
            return { article, title: doc.title };
          });
        job.catch(() => cache.delete(slug));
        cache.set(slug, job);
      }
      return cache.get(slug);
    }

    function updateProgress() {
      const max = content.scrollHeight - content.clientHeight;
      progress.style.setProperty("--progress", max > 0 ? Math.min(1, content.scrollTop / max) : 0);
    }

    function scrollToHash() {
      const id = decodeURIComponent(location.hash.slice(1));
      const target = id && document.getElementById(id);
      if (target && content.contains(target)) target.scrollIntoView();
      else content.scrollTop = 0;
      updateProgress();
    }

    function updateControls() {
      stepButtons.forEach((b) => {
        b.hidden = false;
        b.disabled = !content.querySelector(`.post-pager-link--${b.dataset.step}`);
      });
      copyButton.hidden = false;
    }

    function setupToc() {
      tocObserver?.disconnect();
      tocObserver = null;
      const toc = content.querySelector(".post-toc");
      if (!toc) return;
      if (window.matchMedia("(min-width: 1100px)").matches) {
        toc.open = true;
      }
      const links = [...toc.querySelectorAll(".post-toc-link")];
      if (!links.length) return;
      const map = new Map();
      const targets = [];
      links.forEach((a) => {
        const id = a.getAttribute("href")?.slice(1);
        const h = id && content.querySelector(`#${CSS.escape(id)}`);
        if (h) {
          map.set(h, a);
          targets.push(h);
        }
      });
      if (!targets.length) return;

      const setActive = (link) => {
        links.forEach((a) => {
          const active = a === link;
          a.classList.toggle("is-active", active);
          if (active) a.setAttribute("aria-current", "location");
          else a.removeAttribute("aria-current");
        });
      };
      setActive(links[0]);

      if ("IntersectionObserver" in window) {
        tocObserver = new IntersectionObserver(
          (entries) => {
            const visible = entries
              .filter((e) => e.isIntersecting)
              .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
            if (visible.length) {
              const link = map.get(visible[0].target);
              if (link) setActive(link);
            }
          },
          { root: content, rootMargin: "-8% 0px -75% 0px", threshold: 0 }
        );
        targets.forEach((t) => tocObserver.observe(t));
      }
    }

    function loadMermaid() {
      if (window.mermaid) return Promise.resolve(window.mermaid);
      if (!mermaidLoader) {
        mermaidLoader = new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "/assets/mermaid.min.js";
          s.onload = () => resolve(window.mermaid);
          s.onerror = reject;
          document.head.append(s);
        });
      }
      return mermaidLoader;
    }

    async function renderMermaidBlocks() {
      const blocks = [...content.querySelectorAll(".mermaid-block[data-mermaid]")];
      if (!blocks.length) return;
      try {
        const mermaid = await loadMermaid();
        const isLight = root.dataset.theme === "light";
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          themeVariables: isLight
            ? {
                background: "#fffcf8",
                primaryColor: "#efe8df",
                primaryBorderColor: "#9f4419",
                primaryTextColor: "#1c1614",
                lineColor: "#5c4e46",
                secondaryColor: "#f7f3ee",
                tertiaryColor: "#ebe3da",
                fontFamily: "Ancizar Sans, sans-serif",
              }
            : {
                background: "#0e0c0e",
                primaryColor: "#17120f",
                primaryBorderColor: "#ffcda5",
                primaryTextColor: "#fdf0ea",
                lineColor: "#cdbfb6",
                secondaryColor: "#0e0c0e",
                tertiaryColor: "#241a17",
                fontFamily: "Ancizar Sans, sans-serif",
              },
        });
        for (const el of blocks) {
          const src = el.dataset.mermaid || "";
          if (!src) continue;
          const id = `obv-mermaid-${++mermaidSeq}`;
          const { svg } = await mermaid.render(id, src);
          el.innerHTML = svg;
        }
      } catch {
        // Leave readable fallback code block intact if script fails to load
      }
    }

    function activateTab(group, tab) {
      const tabs = [...group.querySelectorAll('[role="tab"]')];
      const panels = [...group.querySelectorAll('[role="tabpanel"]')];
      tabs.forEach((t, idx) => {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        t.tabIndex = selected ? 0 : -1;
        if (panels[idx]) panels[idx].hidden = !selected;
      });
    }

    function setupTabs() {
      let pref = "";
      try { pref = localStorage.getItem("blog-tab-pref") || ""; } catch {}
      const groups = [...content.querySelectorAll(".post-tabs")];
      if (pref) {
        groups.forEach((g) => {
          const match = [...g.querySelectorAll('[role="tab"]')].find((t) => t.dataset.tabLabel === pref);
          if (match) activateTab(g, match);
        });
      }
      groups.forEach((g) => {
        g.addEventListener("click", (e) => {
          const tab = e.target.closest('[role="tab"]');
          if (!tab) return;
          activateTab(g, tab);
          const label = tab.dataset.tabLabel;
          if (label) {
            try { localStorage.setItem("blog-tab-pref", label); } catch {}
            groups.forEach((other) => {
              if (other === g) return;
              const match = [...other.querySelectorAll('[role="tab"]')].find((t) => t.dataset.tabLabel === label);
              if (match) activateTab(other, match);
            });
          }
        });
        g.addEventListener("keydown", (e) => {
          const tab = e.target.closest('[role="tab"]');
          if (!tab) return;
          const tabs = [...g.querySelectorAll('[role="tab"]')];
          const idx = tabs.indexOf(tab);
          let next = -1;
          if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
          else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = tabs.length - 1;
          if (next === -1) return;
          e.preventDefault();
          activateTab(g, tabs[next]);
          tabs[next].focus();
        });
      });
    }

    function setupIslands(slug) {
      // Charts: hover/focus tooltip
      content.querySelectorAll('.post-island[data-island="chart"]').forEach((chart) => {
        const tip = chart.querySelector(".post-chart-tooltip");
        if (!tip) return;
        const showDatum = (d) => {
          tip.textContent = `${d.dataset.label}: ${d.dataset.value}`;
        };
        chart.querySelectorAll(".chart-datum").forEach((d) => {
          d.addEventListener("mouseenter", () => showDatum(d));
          d.addEventListener("focus", () => showDatum(d));
          d.addEventListener("click", () => showDatum(d));
        });
      });

      // Playgrounds: live HTML/CSS/JS sandbox
      content.querySelectorAll('.post-island[data-island="playground"]').forEach((pg) => {
        const dataEl = pg.querySelector("script.island-data");
        if (!dataEl) return;
        let initial;
        try { initial = JSON.parse(dataEl.textContent || "{}"); } catch { return; }
        const state = { html: initial.html || "", css: initial.css || "", js: initial.js || "" };
        const langs = ["html", "css", "js"].filter((k) => state[k] !== undefined);
        let active = langs.find((k) => state[k].trim()) || "html";

        const bar = pg.querySelector(".post-playground-bar");
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "post-playground-reset";
        resetBtn.textContent = "Reset";
        bar?.append(resetBtn);

        const tabsRow = document.createElement("div");
        tabsRow.className = "post-playground-tabs";
        const editor = document.createElement("textarea");
        editor.className = "post-playground-editor";
        editor.setAttribute("aria-label", `${pg.dataset.title || "Playground"} code editor`);
        editor.spellcheck = false;

        const preview = document.createElement("iframe");
        preview.className = "post-playground-preview";
        preview.sandbox = "allow-scripts";
        preview.title = `${pg.dataset.title || "Playground"} preview`;

        const renderPreview = () => {
          preview.srcdoc =
            `<!doctype html><html><head><style>body{font-family:system-ui,sans-serif;margin:12px;color:#111}${state.css}</style></head>` +
            `<body>${state.html}<script>${state.js.replace(/<\/script/gi, "<\\/script")}<\/script></body></html>`;
        };

        const tabBtns = langs.map((lang) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "post-playground-tab";
          btn.textContent = lang.toUpperCase();
          btn.setAttribute("aria-pressed", String(lang === active));
          btn.addEventListener("click", () => {
            active = lang;
            editor.value = state[active];
            tabBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(langs[i] === active)));
          });
          tabsRow.append(btn);
          return btn;
        });

        let timer = 0;
        editor.value = state[active];
        editor.addEventListener("input", () => {
          state[active] = editor.value;
          clearTimeout(timer);
          timer = setTimeout(renderPreview, 200);
        });

        resetBtn.addEventListener("click", () => {
          state.html = initial.html || "";
          state.css = initial.css || "";
          state.js = initial.js || "";
          editor.value = state[active];
          renderPreview();
        });

        pg.append(tabsRow, editor, preview);
        renderPreview();
      });

      // Polls
      content.querySelectorAll('.post-island[data-island="poll"]').forEach((poll) => {
        const dataEl = poll.querySelector("script.island-data");
        if (!dataEl) return;
        let cfg;
        try { cfg = JSON.parse(dataEl.textContent || "{}"); } catch { return; }
        const options = Array.isArray(cfg.options) ? cfg.options : [];
        if (!options.length) return;
        const key = `blog-poll:${slug}:${cfg.id || "poll"}`;
        const box = document.createElement("div");
        box.className = "post-poll-options";
        const foot = document.createElement("div");
        foot.className = "post-poll-foot";
        const countEl = document.createElement("span");
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "post-poll-reset";
        resetBtn.textContent = "Reset vote";
        foot.append(countEl, resetBtn);
        poll.append(box, foot);

        const readState = () => {
          try {
            const parsed = JSON.parse(localStorage.getItem(key) || "null");
            if (parsed && Array.isArray(parsed.votes) && parsed.votes.length === options.length) return parsed;
          } catch {}
          return { picked: -1, votes: options.map(() => 0) };
        };

        const renderPoll = () => {
          const st = readState();
          const total = st.votes.reduce((a, b) => a + b, 0);
          box.replaceChildren();
          options.forEach((label, idx) => {
            const pct = total > 0 ? Math.round((st.votes[idx] / total) * 100) : 0;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `post-poll-option${st.picked === idx ? " is-picked" : ""}`;
            const fill = document.createElement("span");
            fill.className = "post-poll-fill";
            fill.style.width = st.picked >= 0 ? `${pct}%` : "0%";
            const lbl = document.createElement("span");
            lbl.className = "post-poll-label";
            lbl.textContent = label;
            const pctEl = document.createElement("span");
            pctEl.className = "post-poll-pct";
            pctEl.textContent = st.picked >= 0 ? `${pct}%` : "";
            btn.append(fill, lbl, pctEl);
            btn.addEventListener("click", () => {
              const cur = readState();
              if (cur.picked >= 0) cur.votes[cur.picked] = Math.max(0, cur.votes[cur.picked] - 1);
              cur.picked = idx;
              cur.votes[idx] = (cur.votes[idx] || 0) + 1;
              try { localStorage.setItem(key, JSON.stringify(cur)); } catch {}
              renderPoll();
            });
            box.append(btn);
          });
          countEl.textContent = total === 1 ? "1 local vote" : `${total} local votes`;
          resetBtn.hidden = st.picked < 0;
        };

        resetBtn.addEventListener("click", () => {
          try { localStorage.removeItem(key); } catch {}
          renderPoll();
        });
        renderPoll();
      });

      // Custom local islands
      content.querySelectorAll('.post-island[data-island="custom"][data-module]').forEach((el) => {
        const modUrl = el.dataset.module || "";
        if (!modUrl.startsWith(`/blog/${slug}/`)) return;
        let cfg = {};
        try { cfg = JSON.parse(el.dataset.config || "{}"); } catch {}
        import(modUrl).then((m) => m.mount?.(el, cfg)).catch(() => {});
      });
    }

    function setupGiscus() {
      const box = content.querySelector(".post-comments[data-giscus-repo]");
      if (!box) return;
      const mount = box.querySelector(".post-comments-mount");
      if (!mount || mount.hasChildNodes()) return;
      const s = document.createElement("script");
      s.src = "https://giscus.app/client.js";
      s.async = true;
      s.crossOrigin = "anonymous";
      s.setAttribute("data-repo", box.dataset.giscusRepo);
      s.setAttribute("data-repo-id", box.dataset.giscusRepoId);
      if (box.dataset.giscusCategory) s.setAttribute("data-category", box.dataset.giscusCategory);
      s.setAttribute("data-category-id", box.dataset.giscusCategoryId);
      s.setAttribute("data-mapping", box.dataset.giscusMapping || "pathname");
      s.setAttribute("data-strict", "0");
      s.setAttribute("data-reactions-enabled", box.dataset.giscusReactions || "1");
      s.setAttribute("data-emit-metadata", "0");
      s.setAttribute("data-input-position", "top");
      s.setAttribute("data-theme", root.dataset.theme === "light" ? "light" : "dark");
      s.setAttribute("data-lang", "en");
      mount.append(s);
    }

    function setupArticle(slug) {
      content.querySelectorAll(".post-body h2[id], .post-body h3[id], .post-body h4[id]").forEach((h) => {
        const a = document.createElement("a");
        a.className = "heading-anchor";
        a.href = `#${h.id}`;
        a.setAttribute("aria-label", `Copy link to section: ${h.textContent.trim()}`);
        a.textContent = "#";
        h.append(a);
      });
      content.querySelectorAll(".post-body figure:not(.post-compare) img, .post-hero img").forEach((img) => {
        if (img.closest("a")) return;
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", "View image full size");
      });
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        content.querySelectorAll(".post-video-loop").forEach((v) => v.pause());
      }
      const shareNative = content.querySelector(".post-share-native");
      if (shareNative && typeof navigator.share === "function") {
        shareNative.hidden = false;
      }
      const title = content.querySelector(".post-title");
      if (title) title.tabIndex = -1;
      updateControls();
      setupToc();
      setupTabs();
      setupIslands(slug);
      renderMermaidBlocks();
      setupGiscus();
      mastodonFrames().forEach((frame) => {
        const id = (frame.dataset.embedId = String(++mastodonId));
        const ask = () => frame.contentWindow?.postMessage({ type: "setHeight", id }, new URL(frame.src).origin);
        // Ask again every 500 ms: an early ask can get no reply when the embed page is cached
        const poll = (left = 20) => {
          if (frame.dataset.sized === "1" || !frame.isConnected || left <= 0) return;
          ask();
          setTimeout(poll, 500, left - 1);
        };
        poll();
        frame.addEventListener("load", () => {
          delete frame.dataset.sized;
          poll();
        });
      });
    }

    // Mastodon embeds report their height; accept only from our own frames
    window.addEventListener("message", (e) => {
      const d = e.data;
      if (!d || typeof d !== "object" || d.type !== "setHeight" || !Number.isFinite(d.height) || d.height <= 0) return;
      for (const frame of mastodonFrames()) {
        if (frame.contentWindow === e.source && e.origin === new URL(frame.src).origin) {
          // Add the frame border: the reported height is the content height only
          frame.style.height = Math.ceil(d.height) + frame.offsetHeight - frame.clientHeight + "px";
          frame.dataset.sized = "1";
          return;
        }
      }
    });

    function render(slug, data) {
      content.replaceChildren(document.importNode(data.article, true));
      setupArticle(slug);
    }

    // Pausing is not enough for an iframe, so the article is built again from the cache
    function stopMedia() {
      content.querySelectorAll("video, audio").forEach((m) => m.pause());
      if (!content.querySelector(".post-embed iframe") || !current) return;
      const top = content.scrollTop;
      cache.get(current)?.then((data) => {
        render(current, data);
        content.scrollTop = top;
      });
    }

    function enter() {
      root.classList.add("blog-drawer-open");
      header?.classList.add("is-dialog-open");
    }

    async function openPost(slug, { push, opener } = {}) {
      const mine = ++token;
      content.setAttribute("aria-busy", "true");
      let data;
      try {
        data = await fetchPost(slug);
      } catch {
        location.assign(`/blog/${slug}/`);
        return;
      }
      if (mine !== token) return;
      if (!dialog.open) {
        const from = opener || document.activeElement;
        returnFocus = from && from !== document.body ? from : null;
      }
      content.querySelectorAll("video, audio").forEach((m) => m.pause());
      current = slug;
      render(slug, data);
      content.removeAttribute("aria-busy");
      document.title = data.title;
      if (push) {
        const prev = history.state;
        const depth = prev?.slug ? (prev.depth || 0) + 1 : 1;
        history.pushState({ slug, depth, fromList: prev?.slug ? prev.fromList : true }, "", `/blog/${slug}/`);
      }
      if (!dialog.open) dialog.showModal();
      enter();
      scrollToHash();
      const h1 = content.querySelector(".post-title");
      h1?.focus({ preventScroll: true });
    }

    function finishClose() {
      token++;
      tocObserver?.disconnect();
      tocObserver = null;
      stopMedia();
      if (dialog.open) dialog.close();
      cleanup();
      const card = list.querySelector(`.post-link[href="/blog/${current}/"]`) || list.querySelector(".post-link");
      const target = returnFocus?.isConnected ? returnFocus : card;
      returnFocus = null;
      target?.focus();
    }

    // Safe to run twice: it only removes state
    function cleanup() {
      root.classList.remove("blog-drawer-open");
      header?.classList.remove("is-dialog-open");
      document.title = LIST_TITLE;
    }

    function closeDrawer(filterQuery = null) {
      const s = history.state;
      if (filterQuery) {
        history.pushState({}, "", `/blog/${filterQuery}`);
        finishClose();
        return;
      }
      if (s?.slug && s.fromList && s.depth > 0) {
        history.go(-s.depth); // popstate closes the drawer
      } else {
        history.pushState({}, "", "/blog/");
        finishClose();
      }
    }

    // Drawer
    dialog.querySelector(".blog-drawer-close").addEventListener("click", (e) => {
      e.preventDefault();
      closeDrawer();
    });
    // A browser-forced close must not leave the page scroll-locked
    dialog.addEventListener("close", () => {
      if (!dialog.open) cleanup();
    });
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeDrawer();
    });
    dialog.addEventListener("click", (e) => {
      if (e.target !== dialog) return;
      if (!window.matchMedia("(max-width: 700px)").matches) return closeDrawer();
      // The modal makes the bottom bar inert on phones: close first, then pass the tap on to the link under it.
      finishClose();
      const link = document.elementFromPoint(e.clientX, e.clientY)?.closest(".about-header a");
      if (link) link.click();
      else closeDrawer();
    });
    window.addEventListener("popstate", () => {
      const slug = slugOf(location.href);
      if (slug) openPost(slug, { push: false });
      else if (location.pathname === "/blog/") {
        token++; // drops a fetch that is still running
        if (dialog.open) finishClose();
      }
    });

    // Open in place
    document.addEventListener("click", (e) => {
      const link = e.target.closest?.(".post-link, .post-pager-link, .post-related-link, .post-series-link, .link-card--internal");
      if (!link || e.defaultPrevented || !plainClick(e)) return;
      const slug = slugOf(link.href);
      if (!slug) return;
      e.preventDefault();
      openPost(slug, { push: true, opener: link.matches(".post-link") ? link : undefined });
    });
    list.querySelectorAll(".post-link").forEach((link) => {
      const slug = slugOf(link.href);
      const prefetch = () => slug && fetchPost(slug).catch(() => {});
      link.addEventListener("pointerenter", prefetch);
      link.addEventListener("focus", prefetch);
    });
    stepButtons.forEach((b) =>
      b.addEventListener("click", () => {
        const slug = slugOf(content.querySelector(`.post-pager-link--${b.dataset.step}`)?.href || "");
        if (slug) openPost(slug, { push: true });
      })
    );
    copyButton.addEventListener("click", () => copy(`${location.origin}/blog/${current}/`));
    content.addEventListener("scroll", updateProgress, { passive: true });

    window.addEventListener("themechange", () => {
      if (dialog.open && content.querySelector(".mermaid-block")) renderMermaidBlocks();
    });

    // Heading anchors, code copy, embeds, share, taxonomy filters, lightbox
    content.addEventListener("click", (e) => {
      const anchor = e.target.closest(".heading-anchor");
      if (anchor) {
        e.preventDefault();
        const id = anchor.getAttribute("href").slice(1);
        copy(`${location.origin}/blog/${current}/#${id}`);
        history.replaceState(history.state, "", `/blog/${current}/#${id}`);
        anchor.parentElement.scrollIntoView();
        return;
      }

      const hashLink = e.target.closest('a[href^="#"]');
      if (hashLink && !hashLink.classList.contains("heading-anchor")) {
        const id = decodeURIComponent(hashLink.getAttribute("href").slice(1));
        const target = id && content.querySelector(`#${CSS.escape(id)}`);
        if (target) {
          e.preventDefault();
          target.scrollIntoView();
          history.replaceState(history.state, "", `/blog/${current}/#${id}`);
          return;
        }
      }

      const taxLink = e.target.closest('a[href^="/blog/?"]');
      if (taxLink && plainClick(e) && applyExternalFilter) {
        e.preventDefault();
        const u = new URL(taxLink.href, location.origin);
        applyExternalFilter({
          tag: u.searchParams.get("tag") || "",
          category: u.searchParams.get("category") || "",
          series: u.searchParams.get("series") || "",
        });
        closeDrawer(u.search);
        return;
      }

      const codeCopy = e.target.closest(".code-copy");
      if (codeCopy) {
        const codeEl = codeCopy.closest(".code-block")?.querySelector("pre code");
        if (codeEl) {
          const text = codeEl.textContent.replace(/\n$/, "");
          copy(text, "Code copied").then((ok) => {
            if (!ok) return;
            const prev = codeCopy.textContent;
            codeCopy.textContent = "Copied";
            setTimeout(() => { codeCopy.textContent = prev; }, 1500);
          });
        }
        return;
      }

      const shareCopy = e.target.closest(".post-share-copy");
      if (shareCopy) {
        copy(`${location.origin}/blog/${current}/`);
        return;
      }

      const shareNative = e.target.closest(".post-share-native");
      if (shareNative && typeof navigator.share === "function") {
        const title = content.querySelector(".post-title")?.textContent || document.title;
        navigator.share({ title, url: `${location.origin}/blog/${current}/` }).catch(() => {});
        return;
      }

      const facade = e.target.closest(".post-embed-facade");
      if (facade && plainClick(e)) {
        const src = facade.dataset.embedSrc || "";
        if (EMBED_RE.test(src)) {
          e.preventDefault();
          const frame = document.createElement("iframe");
          frame.src = src;
          frame.title = facade.dataset.embedTitle || "Embedded content";
          frame.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media";
          frame.allowFullscreen = true;
          frame.loading = "lazy";
          facade.replaceWith(frame);
          frame.focus();
          return;
        }
      }

      const img = e.target.closest("img[role=button]");
      if (img) openLightbox(img);
    });

    content.addEventListener("input", (e) => {
      const range = e.target.closest(".post-compare-range");
      if (range) {
        range.closest(".post-compare")?.style.setProperty("--split", `${range.value}%`);
      }
    });

    content.addEventListener("keydown", (e) => {
      const img = e.target.closest?.("img[role=button]");
      if (img && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openLightbox(img);
      }
    });

    function showLightboxIndex(idx) {
      if (!lightbox || !lightboxImgs.length) return;
      lightboxIdx = (idx + lightboxImgs.length) % lightboxImgs.length;
      const img = lightboxImgs[lightboxIdx];
      const big = lightbox.querySelector("img");
      const caption = lightbox.querySelector("p");
      const countEl = lightbox.querySelector(".blog-lightbox-count");
      const prevBtn = lightbox.querySelector('[data-lb="prev"]');
      const nextBtn = lightbox.querySelector('[data-lb="next"]');
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      caption.textContent = img.closest("figure")?.querySelector("figcaption")?.textContent || "";
      caption.hidden = !caption.textContent;
      const multi = lightboxImgs.length > 1;
      prevBtn.hidden = !multi;
      nextBtn.hidden = !multi;
      countEl.textContent = multi ? `${lightboxIdx + 1} / ${lightboxImgs.length}` : "";
    }

    function openLightbox(img) {
      lightboxImgs = [...content.querySelectorAll("img[role=button]")];
      if (!lightbox) {
        lightbox = document.createElement("dialog");
        lightbox.className = "blog-lightbox";
        lightbox.setAttribute("aria-label", "Image viewer");
        const big = document.createElement("img");
        const caption = document.createElement("p");
        const bar = document.createElement("div");
        bar.className = "blog-lightbox-bar";
        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "blog-lightbox-btn";
        prevBtn.dataset.lb = "prev";
        prevBtn.textContent = "‹ Prev";
        const countEl = document.createElement("span");
        countEl.className = "blog-lightbox-count";
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "blog-lightbox-btn";
        nextBtn.dataset.lb = "next";
        nextBtn.textContent = "Next ›";
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "blog-lightbox-btn";
        closeBtn.dataset.lb = "close";
        closeBtn.textContent = "Close";
        bar.append(prevBtn, countEl, nextBtn, closeBtn);
        lightbox.append(big, caption, bar);

        lightbox.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-lb]");
          if (btn) {
            e.stopPropagation();
            if (btn.dataset.lb === "prev") showLightboxIndex(lightboxIdx - 1);
            else if (btn.dataset.lb === "next") showLightboxIndex(lightboxIdx + 1);
            else lightbox.close();
            return;
          }
          if (e.target === lightbox || e.target === big) lightbox.close();
        });
        // Handle Esc and arrow navigation here, so keys do not leak to the drawer
        lightbox.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            lightbox.close();
          } else if (e.key === "ArrowLeft" && lightboxImgs.length > 1) {
            e.preventDefault();
            showLightboxIndex(lightboxIdx - 1);
          } else if (e.key === "ArrowRight" && lightboxImgs.length > 1) {
            e.preventDefault();
            showLightboxIndex(lightboxIdx + 1);
          }
        });
        document.body.append(lightbox);
      }
      showLightboxIndex(Math.max(0, lightboxImgs.indexOf(img)));
      lightbox.addEventListener("close", () => lightboxImgs[lightboxIdx]?.focus(), { once: true });
      lightbox.showModal();
    }

    // Deep link: the server markup has the dialog open without a modal
    if (dialog.hasAttribute("open")) {
      const slug = content.querySelector("article.post")?.dataset.slug || slugOf(location.href);
      current = slug;
      // Cache the clean article before the anchors are added
      cache.set(slug, Promise.resolve({ article: content.querySelector("article.post").cloneNode(true), title: document.title }));
      dialog.classList.add("is-instant");
      dialog.close();
      dialog.showModal();
      requestAnimationFrame(() => requestAnimationFrame(() => dialog.classList.remove("is-instant")));
      setupArticle(slug);
      enter();
      history.replaceState({ slug, entry: true }, "");
      scrollToHash();
    }
  }

  initHeader();
  initTheme();
  if (!list) return;
  initList();
  initViewToggle();
  initCovers();
  initDrawer();
});
