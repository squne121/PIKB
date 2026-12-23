// The canonical page is static. Fetch only after the reader opens the disclosure.
(() => {
  const box = document.querySelector("details.supplement")
  if (!box) return
  const link = box.querySelector(".supplement-source")
  const note = box.querySelector("[role=status]")
  const body = box.querySelector(".supplement-body")
  const summary = box.querySelector("summary")
  const close = box.querySelector("button")
  let fetching = false
  close.onclick = () => {
    box.open = false
    summary.focus({preventScroll:true})
    summary.scrollIntoView({block:"center"})
  }
  box.addEventListener("toggle", async () => {
    if (!box.open || fetching || body.childElementCount) return
    fetching = true
    note.textContent = "補足記事を読み込んでいます…"
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12000)
    try {
      const url = new URL(link.href)
      if (url.origin !== location.origin || !url.pathname.endsWith("/wiki/playbook/exawatcher-vulnerability")) throw Error()
      const result = await fetch(url, {mode:"same-origin", credentials:"omit", redirect:"error",
        integrity:box.dataset.integrity, signal:controller.signal,referrerPolicy:"no-referrer"})
      if (!result.ok || !result.headers.get("content-type")?.includes("text/html")) throw Error()
      const html = await result.text()
      const match = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/)
      if (!match) throw Error()
      const article = new DOMParser().parseFromString(match[0],"text/html").querySelector("article .markdown-preview-view")
      if (!article || !article.querySelector("h1") || article.querySelector("script,iframe,form,object,embed,style,link,img,base")) throw Error()
      article.querySelectorAll(".crumb,.jump,.reader-tools,.md-source,h1,a[role=anchor],.heading-alias").forEach(el=>el.remove())
      const ids = new Map()
      for (const el of article.querySelectorAll("[id]")){
        ids.set(el.id,"supplement-"+el.id)
        el.id=ids.get(el.id)
      }
      for (const el of article.querySelectorAll("*")) {
        el.removeAttribute("style")
        for (const attr of el.getAttributeNames()) {
          if (/^(on|style$|src|xlink)/i.test(attr)) throw Error()
          if (["aria-labelledby","aria-describedby"].includes(attr)) el.setAttribute(attr,el.getAttribute(attr).split(" ").map(k=>ids.get(k)||k).join(" "))
        }
        if (!el.hasAttribute("href")) continue
        const raw=el.getAttribute("href")
        if(raw.startsWith("#")){
          const id=ids.get(decodeURIComponent(raw.slice(1)))
          if(!id) throw Error()
          el.setAttribute("href","#"+id)
        } else {
          const target=new URL(raw,url)
          if(target.protocol!=="https:") throw Error()
          el.setAttribute("href",target.href)
        }
      }
      body.replaceChildren(...article.childNodes)
      note.textContent = "補足記事を表示中"
      close.hidden = false
    } catch (error) {
      note.textContent = "補足を読み込めませんでした。上のリンクで別記事を開くか、閉じて再度お試しください。"
    } finally {
      clearTimeout(timer)
      fetching=false
    }
  })
})();
