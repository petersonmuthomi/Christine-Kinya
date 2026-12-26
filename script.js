document.addEventListener("DOMContentLoaded", () => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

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

  /* ---------- Scroll-reveal ---------- */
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

  /* ---------- Image lightbox ----------
     The photo zooms out of the thumbnail you tapped and shrinks back into it
     when closed (a "FLIP" animation), while the dark blurred background
     fades. Respects prefers-reduced-motion. */
  const dialog = $("#lightbox");
  if (dialog && typeof dialog.showModal === "function") {
    const big = $("img", dialog);
    const bg = $(".lb-bg", dialog);
    const closeBtn = $(".lb-close", dialog);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const REST = {
      transform: "translate(0px, 0px) scale(1)",
      clipPath: "inset(0px 0px 0px 0px round 12px)",
    };
    let current = null; // the thumbnail currently zoomed
    let busy = false;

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

    const openImage = async (thumb) => {
      if (busy) return;
      busy = true;
      current = thumb;
      big.src = thumb.currentSrc || thumb.src;
      big.alt = thumb.alt;
      try {
        await big.decode();
      } catch (e) {}

      // Measure the thumbnail without its hover-zoom
      thumb.style.transition = "none";
      thumb.style.transform = "none";
      const t = thumb.getBoundingClientRect();

      dialog.showModal();
      const f = big.getBoundingClientRect();
      thumb.style.visibility = "hidden"; // the zooming copy replaces it

      if (!reduceMotion.matches && onScreen(t)) {
        const from = frameFor(thumb, t, f);
        big.animate([from, REST], {
          duration: 480,
          easing: "cubic-bezier(0.22, 0.8, 0.25, 1)",
        });
        bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
        closeBtn.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 300,
          delay: 200,
          fill: "backwards",
        });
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
    };

    const closeImage = async () => {
      if (busy || !dialog.open) return;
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
            big.animate([REST, to], {
              duration: 400,
              easing: "cubic-bezier(0.4, 0, 0.2, 1)",
              ...fill,
            })
          );
        } else {
          anims.push(big.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, ...fill }));
        }
        anims.push(bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: "ease-in", ...fill }));
        anims.push(closeBtn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, ...fill }));
        await Promise.all(anims.map((a) => a.finished.catch(() => {})));
      }

      // Show the thumbnail and remove the viewer in the same moment: no flicker
      thumb.style.visibility = "";
      thumb.style.transition = "";
      thumb.style.transform = "";
      dialog.close();
      anims.forEach((a) => a.cancel());
      busy = false;
    };

    $$(".gallery img, .story-media img").forEach((img) => {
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

    dialog.addEventListener("click", closeImage);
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