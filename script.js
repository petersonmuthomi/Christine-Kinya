document.addEventListener("DOMContentLoaded", () => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- Preloader + butterfly reveal ----------
     1. Shows a progress ring while the page, fonts and first images load.
     2. When ready, a swarm of small butterflies flies across the screen
        while the black overlay lifts and the site appears underneath.
     Resolves (starting the page's reveal animations) as the overlay lifts. */
  const runPreloader = () =>
    new Promise((resolve) => {
      window.__plStarted = true;
      const pre = $("#preloader");
      if (!pre) return resolve();

      const num = $("#pl-num", pre);
      const bar = $(".pl-bar", pre);
      const center = $(".pl-center", pre);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const canFly =
        !reduce &&
        window.CSS &&
        CSS.supports &&
        CSS.supports("offset-path", 'path("M0 0 L1 1")');

      /* progress ring */
      const CIRC = 2 * Math.PI * 46;
      bar.style.strokeDasharray = CIRC;
      let shown = 0;
      let ready = false;
      const setPct = (v) => {
        shown = v;
        num.textContent = Math.round(v);
        bar.style.strokeDashoffset = CIRC * (1 - v / 100);
      };
      setPct(0);

      /* butterflies */
      const rand = (a, b) => a + Math.random() * (b - a);
      const COLORS = [
        ["#af7817", "#f3e7e7"],
        ["#d9a02c", "#fff3d6"],
        ["#c98a1a", "#f3e7e7"],
        ["#e8b84a", "#af7817"],
        ["#f3e7e7", "#af7817"],
      ];
      const SVG = (flap, wob) => `
        <svg class="bf" viewBox="0 0 40 40" aria-hidden="true" style="--flap:${flap}s;--wob:${wob}s">
          <g class="wing"><g>
            <path d="M20 19 C14 5 2 3 2 12 C2 19 10 22 20 21 Z"/>
            <path d="M20 22 C12 22 6 28 9 34 C12 38 19 33 20 22 Z"/>
            <circle cx="9" cy="12" r="2.2"/><circle cx="12" cy="30" r="1.6"/>
          </g></g>
          <g class="wing"><g transform="translate(40 0) scale(-1 1)">
            <path d="M20 19 C14 5 2 3 2 12 C2 19 10 22 20 21 Z"/>
            <path d="M20 22 C12 22 6 28 9 34 C12 38 19 33 20 22 Z"/>
            <circle cx="9" cy="12" r="2.2"/><circle cx="12" cy="30" r="1.6"/>
          </g></g>
          <ellipse class="body" cx="20" cy="21" rx="1.5" ry="9"/>
          <path class="feeler" d="M20 12 L16 4 M20 12 L24 4"/>
        </svg>`;

      // Smooth curve through points (Catmull-Rom converted to cubic Béziers)
      const smoothPath = (pts) => {
        let d = `M${pts[0][0]} ${pts[0][1]}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i - 1] || pts[i];
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const p3 = pts[i + 2] || p2;
          const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
          const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
          d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
        }
        return d;
      };

      const releaseButterflies = () => {
        const W = window.innerWidth;
        const H = window.innerHeight;
        const small = W < 700;
        const count = small ? 16 : 12; // calmer on desktop: fewer butterflies
        const edge = (side) =>
          side === 0 ? [-60, rand(0, H)]
          : side === 1 ? [W + 60, rand(0, H)]
          : side === 2 ? [rand(0, W), -60]
          : [rand(0, W), H + 60];

        const layer = document.createElement("div");
        layer.className = "bf-layer";
        layer.setAttribute("aria-hidden", "true");
        let longest = 0;

        for (let i = 0; i < count; i++) {
          const startSide = Math.floor(rand(0, 4));
          const endSide = (startSide + Math.floor(rand(1, 4))) % 4;
          const mids = Array.from({ length: small ? 3 : 2 }, () => [
            rand(W * 0.05, W * 0.95),
            rand(H * 0.05, H * 0.95),
          ]);
          const d = smoothPath([edge(startSide), ...mids, edge(endSide)]);

          const size = small ? rand(16, 30) : rand(22, 36);
          // Desktop: slower, gentler flight. Phones keep the quicker one.
          const dur = small ? rand(2.8, 4.6) : rand(6, 9);
          const delay = small
            ? i < 8 ? rand(0, 0.15) : rand(0.1, 0.8)
            : i < 4 ? rand(0, 0.2) : rand(0.2, 2.2); // a few launch at once, no empty gap
          const flap = small ? rand(0.18, 0.34) : rand(0.3, 0.46);
          const wob = small ? rand(0.5, 1.1) : rand(1.4, 2.4);
          const [c1, c2] = COLORS[Math.floor(rand(0, COLORS.length))];
          longest = Math.max(longest, dur + delay);

          const fly = document.createElement("div");
          fly.className = "bf-fly";
          fly.style.cssText = `--s:${size}px;--dur:${dur}s;--delay:${delay}s;--c1:${c1};--c2:${c2};--amp:${small ? 12 : 5}%;--rot:${small ? 9 : 4}deg;offset-path:path("${d}")`;
          fly.innerHTML = SVG(flap.toFixed(2), wob.toFixed(2));
          layer.appendChild(fly);
        }

        document.body.appendChild(layer);
        setTimeout(() => layer.remove(), (longest + 0.4) * 1000);
      };

      const finish = () => {
        center.classList.add("is-done");
        if (canFly) releaseButterflies();
        // The overlay lifts while the butterflies are mid-flight
        const lift = !canFly ? 50 : window.innerWidth < 700 ? 700 : 1100;
        setTimeout(() => {
          pre.setAttribute("aria-hidden", "true");
          pre.classList.add("is-leaving");
          resolve();
        }, lift);
        setTimeout(() => pre.remove(), lift + 1500);
      };

      const started = performance.now();
      const tick = (now) => {
        const t = now - started;
        const fake = 90 * (1 - Math.pow(1 - Math.min(t / 2600, 1), 3));
        const target = ready ? 100 : fake;
        setPct(shown + (target - shown) * 0.12);
        if (ready && shown > 99.4) {
          setPct(100);
          return finish();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);

      /* "ready" = page loaded + fonts ready (with a hard timeout), and a
         minimum display time so the loader never just flashes */
      const loaded = new Promise((r) =>
        document.readyState === "complete"
          ? r()
          : window.addEventListener("load", r, { once: true })
      );
      const fonts = document.fonts && document.fonts.ready
        ? document.fonts.ready.catch(() => {})
        : Promise.resolve();
      const giveUp = new Promise((r) => setTimeout(r, 6000));
      const minTime = new Promise((r) => setTimeout(r, reduce ? 300 : 1800));
      Promise.race([Promise.all([loaded, fonts]), giveUp])
        .then(() => minTime)
        .then(() => {
          ready = true;
        });
    });

  // Resolves when the overlay starts lifting (or immediately if there is none)
  const siteRevealed = runPreloader();

  /* ---------- Header line appears once scrolling starts ---------- */
  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const toggle = $(".hamburger");
  const nav = $("#site-nav");

  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };

  toggle.addEventListener("click", () =>
    setMenu(!nav.classList.contains("open"))
  );
  nav.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("click", (e) => {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMenu(false);
  });

  /* ---------- Highlight the nav link for the section in view ---------- */
  const links = $$('.site-nav a[href^="#"]');
  const sections = new Map();
  links.forEach((a) => {
    const section = document.getElementById(a.hash.slice(1));
    if (section) sections.set(section, a);
  });

  const setActive = (link) => {
    links.forEach((a) => {
      const on = a === link;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };

  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(sections.get(entry.target));
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((_, section) => spy.observe(section));
  }

  /* ---------- Scroll-reveal ---------- (starts once the preloader lifts) */
  const startReveals = () => {
    const reveals = $$(".reveal");
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -5% 0px" }
      );
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add("is-visible"));
    }
  };
  siteRevealed.then(startReveals);

  /* ---------- Image lightbox ----------
     The photo zooms out of the thumbnail you tapped and shrinks back into it
     when closed (a "FLIP" animation), while the dark blurred background
     fades. Prev/next buttons, arrow keys and swipes move between photos.
     Respects prefers-reduced-motion. */
  const dialog = $("#lightbox");
  if (dialog && typeof dialog.showModal === "function") {
    const big = $("img", dialog);
    const bg = $(".lb-bg", dialog);
    const closeBtn = $(".lb-close", dialog);
    const prevBtn = $(".lb-prev", dialog);
    const nextBtn = $(".lb-next", dialog);
    const counter = $(".lb-count", dialog);
    const chrome = [closeBtn, prevBtn, nextBtn, counter].filter(Boolean);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const photos = $$(".gallery img, .story-media img");
    const srcFor = (img) => img.dataset.full || img.currentSrc || img.src;
    // Resting frame; the corner radius follows the viewer image's own CSS
    const rest = () => ({
      transform: "translate(0px, 0px) scale(1)",
      clipPath: `inset(0px 0px 0px 0px round ${parseFloat(getComputedStyle(big).borderTopLeftRadius) || 0}px)`,
    });
    let current = null; // the thumbnail currently zoomed
    let busy = false;
    let navigating = false;
    let swipedAt = 0;

    // Hide / restore a thumbnail while its photo is shown in the viewer
    const claim = (thumb) => {
      thumb.style.transition = "none";
      thumb.style.transform = "none";
    };
    const hideThumb = (thumb) => {
      thumb.style.visibility = "hidden";
    };
    const release = (thumb) => {
      thumb.style.visibility = "";
      thumb.style.transition = "";
      thumb.style.transform = "";
    };

    const updateUi = () => {
      const many = photos.length > 1;
      [prevBtn, nextBtn, counter].forEach((el) => el && (el.hidden = !many));
      if (counter && current) counter.textContent = `${photos.indexOf(current) + 1} / ${photos.length}`;
    };

    const preloadNeighbours = () => {
      const i = photos.indexOf(current);
      [1, -1].forEach((d) => {
        const n = photos[(i + d + photos.length) % photos.length];
        if (n && n !== current) new Image().src = srcFor(n);
      });
    };

    // Where the full photo must sit (transform + crop) so it looks exactly
    // like the thumbnail, including the thumbnail's cover-crop.
    const frameFor = (thumb, t, f) => {
      const nW = big.naturalWidth;
      const nH = big.naturalHeight;
      const cs = getComputedStyle(thumb);
      const [px, py] = cs.objectPosition.split(" ").map((v) => parseFloat(v) / 100);
      let dW = t.width;
      let dH = t.height;
      if (cs.objectFit === "cover") {
        const sc = Math.max(t.width / nW, t.height / nH);
        dW = nW * sc;
        dH = nH * sc;
      }
      const offX = (dW - t.width) * (isNaN(px) ? 0.5 : px);
      const offY = (dH - t.height) * (isNaN(py) ? 0.5 : py);
      const s = dW / f.width;
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      return {
        transform: `translate(${t.left - offX - f.left}px, ${t.top - offY - f.top}px) scale(${s})`,
        clipPath: `inset(${offY / s}px ${(dW - t.width - offX) / s}px ${(dH - t.height - offY) / s}px ${offX / s}px round ${radius / s}px)`,
      };
    };

    const onScreen = (r) =>
      r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    const fullyOnScreen = (r) =>
      r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;

    const openImage = async (thumb) => {
      if (busy || navigating) return;
      busy = true;
      current = thumb;
      big.src = thumb.currentSrc || thumb.src;
      big.alt = thumb.alt;
      try {
        await big.decode();
      } catch (e) {}

      // Measure the thumbnail without its hover-zoom
      claim(thumb);
      const t = thumb.getBoundingClientRect();

      updateUi();
      dialog.showModal();
      const f = big.getBoundingClientRect();
      hideThumb(thumb); // the zooming copy replaces it

      if (!reduceMotion.matches && onScreen(t)) {
        const from = frameFor(thumb, t, f);
        big.animate([from, rest()], {
          duration: 480,
          easing: "cubic-bezier(0.22, 0.8, 0.25, 1)",
        });
        bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
        chrome.forEach((el) =>
          el.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 300,
            delay: 200,
            fill: "backwards",
          })
        );
      }
      busy = false;

      // Once the zoom is under way, quietly swap in the sharper full-screen version
      if (thumb.dataset.full) {
        const hi = new Image();
        hi.src = thumb.dataset.full;
        hi.decode()
          .then(() => {
            if (dialog.open && current === thumb) big.src = hi.src;
          })
          .catch(() => {});
      }
      preloadNeighbours();
    };

    // Move to the next / previous photo (wraps around)
    const go = async (dir) => {
      if (busy || navigating || !dialog.open || photos.length < 2) return;
      navigating = true;
      const from = current;
      const to = photos[(photos.indexOf(from) + dir + photos.length) % photos.length];
      const src = srcFor(to);

      const hi = new Image();
      hi.src = src;
      const loaded = hi.decode().catch(() => {});
      const animate = !reduceMotion.matches;
      let out;
      if (animate) {
        out = big.animate(
          [
            { opacity: 1, transform: "translateX(0)" },
            { opacity: 0, transform: `translateX(${-dir * 48}px)` },
          ],
          { duration: 180, easing: "ease-in", fill: "forwards" }
        );
      }
      await Promise.all([loaded, out ? out.finished.catch(() => {}) : null]);

      // Hand the "hidden thumbnail" role over to the new photo
      release(from);
      current = to;
      claim(to);
      hideThumb(to);
      // Make sure the close animation can land on it
      if (!fullyOnScreen(to.getBoundingClientRect())) {
        to.scrollIntoView({ block: "center", behavior: "instant" });
      }
      big.src = src;
      big.alt = to.alt;
      try {
        await big.decode();
      } catch (e) {}
      updateUi();

      if (animate) {
        big.animate(
          [
            { opacity: 0, transform: `translateX(${dir * 48}px)` },
            { opacity: 1, transform: "translateX(0)" },
          ],
          { duration: 320, easing: "cubic-bezier(0.22, 0.8, 0.25, 1)" }
        );
        out.cancel();
      }
      navigating = false;
      preloadNeighbours();
    };

    const closeImage = async () => {
      if (busy || navigating || !dialog.open) return;
      busy = true;
      const thumb = current;
      const t = thumb.getBoundingClientRect(); // re-measure: the page may have scrolled
      const f = big.getBoundingClientRect();
      const anims = [];

      if (!reduceMotion.matches) {
        const fill = { fill: "forwards" };
        if (onScreen(t)) {
          const to = frameFor(thumb, t, f);
          anims.push(
            big.animate([rest(), to], {
              duration: 400,
              easing: "cubic-bezier(0.4, 0, 0.2, 1)",
              ...fill,
            })
          );
        } else {
          anims.push(big.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, ...fill }));
        }
        anims.push(bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: "ease-in", ...fill }));
        chrome.forEach((el) => anims.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, ...fill })));
        await Promise.all(anims.map((a) => a.finished.catch(() => {})));
      }

      // Show the thumbnail and remove the viewer in the same moment: no flicker
      release(thumb);
      dialog.close();
      anims.forEach((a) => a.cancel());
      busy = false;
    };

    photos.forEach((img) => {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", `View larger: ${img.alt}`);
      img.addEventListener("click", () => openImage(img));
      img.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openImage(img);
        }
      });
    });

    prevBtn && prevBtn.addEventListener("click", () => go(-1));
    nextBtn && nextBtn.addEventListener("click", () => go(1));

    dialog.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      }
    });

    // Swipe left / right on touch screens
    let sx = 0;
    let sy = 0;
    dialog.addEventListener(
      "touchstart",
      (e) => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      },
      { passive: true }
    );
    dialog.addEventListener(
      "touchend",
      (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
          swipedAt = Date.now();
          go(dx < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );

    dialog.addEventListener("click", (e) => {
      if (e.target.closest(".lb-nav, .lb-count")) return;
      if (Date.now() - swipedAt < 400) return; // a swipe is not a tap
      closeImage();
    });
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault(); // Esc: animate out instead of vanishing
      closeImage();
    });
  }

  /* ---------- Contact form (web3forms, no page reload) ---------- */
  const form = $("#contact-form");
  const msg = $("#msg");

  if (form && msg) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submit = $('button[type="submit"]', form);
      submit.disabled = true;
      msg.className = "form-msg";
      msg.textContent = "Sending…";

      try {
        const res = await fetch(form.action, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message);

        msg.textContent = "Thank you! Your message has been sent.";
        msg.classList.add("ok");
        form.reset();
      } catch (err) {
        msg.textContent =
          "Sorry, that didn't go through. Please try again or email me directly.";
        msg.classList.add("err");
      } finally {
        submit.disabled = false;
      }
    });
  }

  /* ---------- PDF download ----------
     1. If Christine-Kinya-Portfolio.pdf sits next to index.html, download it.
     2. Otherwise fall back to the browser's print dialog ("Save as PDF"),
        which uses the print styles at the end of styles.css.
        Full-size photos are shrunk first (one at a time) so printing stays
        fast and light on memory. They are restored afterwards. */
  const PRINT_MAX_PX = 900;

  const shrinkImage = async (img) => {
    try {
      img.loading = "eager";
      await img.decode();
      const { naturalWidth: w, naturalHeight: h } = img;
      const scale = Math.min(1, PRINT_MAX_PX / Math.max(w, h));
      if (scale === 1) return;

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.82));
      canvas.width = canvas.height = 0; // free the bitmap right away
      if (!blob) return;

      img.dataset.fullSrc = img.currentSrc || img.src;
      img.removeAttribute("srcset");
      img.src = URL.createObjectURL(blob);
      await img.decode().catch(() => {});
    } catch (err) {
      /* canvas blocked (e.g. file://): keep the original image */
    }
  };

  const restoreImages = () =>
    $$("img[data-full-src]").forEach((img) => {
      const small = img.src;
      img.src = img.dataset.fullSrc;
      delete img.dataset.fullSrc;
      URL.revokeObjectURL(small);
    });
  window.addEventListener("afterprint", restoreImages);

  const printPortfolio = async (link) => {
    const label = $(".btn-label", link);
    const oldText = label ? label.textContent : "";
    link.setAttribute("aria-busy", "true");
    link.style.pointerEvents = "none";
    if (label) label.textContent = "Preparing…";

    for (const img of $$("img")) await shrinkImage(img); // sequential = low memory

    if (label) label.textContent = oldText;
    link.removeAttribute("aria-busy");
    link.style.pointerEvents = "";
    window.print();
  };

  $$(".js-pdf").forEach((link) => {
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        const res = await fetch(link.href, { method: "HEAD" });
        const type = res.headers.get("content-type") || "";
        if (!res.ok || !type.includes("pdf")) throw new Error("no pdf");
        const a = document.createElement("a");
        a.href = link.href;
        a.download = link.getAttribute("download") || "portfolio.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (err) {
        printPortfolio(link);
      }
    });
  });

  /* ---------- Footer year ---------- */
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
});