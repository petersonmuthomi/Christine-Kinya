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

  /* ---------- Image lightbox ---------- */
  const dialog = $("#lightbox");
  if (dialog && typeof dialog.showModal === "function") {
    const big = $("img", dialog);

    const openImage = (img) => {
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      dialog.showModal();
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

    // Click anywhere except the image closes it
    dialog.addEventListener("click", (e) => {
      if (e.target !== big) dialog.close();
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