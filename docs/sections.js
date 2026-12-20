(() => {
  const boxes = [...document.querySelectorAll("article details.procedure")];
  if (!boxes.length) return;
  const link = document.querySelector("button.toggle-procedures");
  const update = () => {
    link.textContent = boxes.every(el => el.open) ? "補足をすべて閉じる" : "補足をすべて開く";
  };
  link.hidden = false;
  link.addEventListener("click", () => {
    const next = !boxes.every(el => el.open);
    boxes.forEach(el => el.open = next);
  });
  boxes.forEach(el => el.addEventListener("toggle",update));
  function reveal() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const dest = document.getElementById(id);
    const box = dest?.closest("details.procedure");
    if (box) { box.open = true; dest.scrollIntoView(); }
  }
  let previous;
  window.addEventListener("beforeprint", () => {
    previous = boxes.map(el => el.open);
    boxes.forEach(el => el.open = true);
  });
  window.addEventListener("afterprint", () => {
    if (previous) boxes.forEach((el,i) => el.open = previous[i]);
  });
  window.addEventListener("hashchange",reveal);
  reveal(); update();
})();
