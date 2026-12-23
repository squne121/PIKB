// Static pages and Quartz navigation both use the current document.
(() => {
  const site = "https://squne121.github.io/PIKB/"
  function canonical(panel) {
    const slug = document.body.dataset.slug
    if (!/^wiki\/(playbook|reference)\/[a-z0-9-]+$/.test(slug) ||
        panel.dataset.article !== slug) return
    const path = location.pathname
    if (!(path.endsWith("/" + slug) || path.endsWith("/" + slug + ".html"))) return
    const links = document.querySelectorAll("main article a.md-source")
    const alts = document.head.querySelectorAll('link[rel~="alternate"][type="text/markdown"]')
    if (links.length !== 1 || !panel.contains(links[0]) || alts.length !== 1) return
    const relative = "../../md/" + slug + ".md"
    const url = site + "md/" + slug + ".md"
    if (alts[0].getAttribute("href") !== relative ||
        ![relative, url].includes(links[0].getAttribute("href"))) return
    if (alts[0].href !== new URL(relative, location.href).href ||
        ![alts[0].href, url].includes(links[0].href)) return
    return url
  }
  function setup() {
    const panel = document.querySelector("main article .reader-tools")
    if (!panel || panel.dataset.ready) return
    panel.dataset.ready = "true"
    const button = panel.querySelector("button")
    const status = panel.querySelector('[role="status"]')
    const mismatch = "記事とMarkdownの対応を確認できないため、コピーを中止しました。"
    const manual = "自動コピーできません。「Markdown 原文」を右クリックまたは長押ししてリンクをコピーしてください。"
    if (!canonical(panel)) { status.textContent = mismatch; return }
    button.hidden = false
    button.addEventListener("click", async event => {
      if (!event.isTrusted || button.hasAttribute("aria-busy")) return
      status.textContent = ""
      const url = canonical(panel)
      if (!url) { status.textContent = mismatch; return }
      button.setAttribute("aria-busy", "true")
      try {
        await navigator.clipboard.writeText(url)
        if (panel.isConnected && canonical(panel) === url)
          status.textContent = "Markdown URLをコピーしました。"
      } catch {
        if (!panel.isConnected || canonical(panel) !== url) return
        // Manual copying must work even on an isolated preview host.
        panel.querySelector("a.md-source").href = url
        status.textContent = manual
      } finally {
        button.removeAttribute("aria-busy")
      }
    })
  }
  setup()
  document.addEventListener("nav", setup)
})()
