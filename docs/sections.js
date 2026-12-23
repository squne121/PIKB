(() => {
  const boxes = [...document.querySelectorAll("article details.procedure")];
  const link = document.querySelector("button.toggle-procedures");
  if (boxes.length && link) {
    const update = () => {
      link.textContent = boxes.every(el => el.open) ? "補足をすべて閉じる" : "補足をすべて開く";
    };
    link.hidden = false;
    link.addEventListener("click", () => {
      const next = !boxes.every(el => el.open);
      boxes.forEach(el => el.open = next);
    });
    boxes.forEach(el => el.addEventListener("toggle", update));
    update();
  }

  // Keep native fragment history. Resolve only IDs in the current article.
  function reveal() {
    if (!location.hash) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const dest = document.getElementById(id);
    if (!dest?.closest("article")) return;
    const pane = dest.closest("#ol-select .compare > section");
    if (pane && getComputedStyle(pane).display === "none") {
      const both = pane.closest("#ol-select").querySelector("input#both[type=radio]");
      if (both) both.checked = true;
    }

    // A legacy marker may precede a heading or a disclosure, or sit just
    // after its summary. Align with the actual content, even for empty spans.
    let target = dest;
    if (dest.matches("span:empty")) {
      const next = dest.nextElementSibling;
      if (next?.matches("h2,h3,h4,details.procedure,a")) target = next;
      else if (dest.previousElementSibling?.matches("summary")) target = dest.parentElement;
    }
    for (let node = target; node; node = node.parentElement) {
      if (node.matches("details")) node.open = true;
    }
    if (target.matches("details")) target = target.querySelector(":scope > summary") || target;
    target.scrollIntoView({block: "start", behavior: "instant"});
  }

  let frame;
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(reveal);
  }
  window.addEventListener("hashchange", schedule);
  window.addEventListener("pageshow", schedule);
  window.addEventListener("popstate", schedule);
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest?.("a[href]");
    if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
    // A second activation of the same fragment does not fire hashchange.
    if (a.hash && a.href === location.href) schedule();
  });
  schedule();

  let previous;
  window.addEventListener("beforeprint", () => {
    previous ??= boxes.map(el => el.open);
    boxes.forEach(el => el.open = true);
  });
  window.addEventListener("afterprint", () => {
    if (previous) boxes.forEach((el, i) => el.open = previous[i]);
    previous = undefined;
  });
})();
