import { SLIDES } from "./slides/index.js";
import { SECTION_LABELS, SHORT_ROUTE_HIDDEN } from "./meta.js";
import { renderMarkdown } from "./markdown.js";
import { DECK_TITLE } from "./layout.js";

const $ = id => document.getElementById(id);
const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sectionOf = n => { const s = SLIDES[n - 1]; return s ? (SECTION_LABELS[s.section] || s.section) : ""; };

function parse(md) {
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const sections = [];
  let cur = null;
  const push = () => { if (cur) { cur.body = cur.body.join("\n").trim(); sections.push(cur); cur = null; } };
  let title = DECK_TITLE.replace(/\n/g, " ");
  let apx = 0;

  for (const line of lines) {
    let m;
    if ((m = line.match(/^#\s+(.+)$/))) { title = m[1].trim(); continue; }
    if ((m = line.match(/^###\s+Slide\s+(\d+)\s*:\s*(.+)$/i))) {
      push();
      cur = { id: `slide-${m[1]}`, kind: "slide", slide: Number(m[1]), heading: m[2].trim(), body: [] };
      continue;
    }
    if ((m = line.match(/^##\s+(.+)$/))) {
      push();
      const h = m[1].trim();
      cur = { id: `apx-${++apx}-${slug(h)}`, kind: "appendix", heading: h, body: [] };
      continue;
    }
    if (cur) cur.body.push(line);
    else {
      if (!sections.length || sections[0].kind !== "intro") sections.unshift({ id: "intro", kind: "intro", heading: title, body: [line] });
      else sections[0].body += "\n" + line;
    }
  }
  push();
  return { title, sections };
}

function build(data) {
  const intro = data.sections.find(s => s.kind === "intro");
  const body = data.sections.filter(s => s.kind !== "intro");

  const tocHtml = body.map(s => {
    const hidden = s.kind === "slide" && SHORT_ROUTE_HIDDEN.includes(s.slide);
    const label = s.kind === "slide" ? `${String(s.slide).padStart(2, "0")}. ${s.heading}` : `§ ${s.heading}`;
    return `<a href="#${s.id}" class="${s.kind === "appendix" ? "apx" : ""}" data-hidden="${hidden}">${label}</a>`;
  }).join("");

  const sectionsHtml = body.map(s => {
    const optional = s.kind === "slide" && SHORT_ROUTE_HIDDEN.includes(s.slide);
    const meta = s.kind === "slide"
      ? `Bloco: ${sectionOf(s.slide)}${optional ? " · opcional na rota curta" : ""}`
      : "Apêndice";
    const h = s.kind === "slide" ? `Slide ${s.slide} · ${s.heading}` : s.heading;
    const fala = s.kind === "slide" && s.body.match(/\*\*FALA\*\*\s*\n\s*(".*?")(?=\n\s*\n|$)/s);
    const speaker = s.kind === "slide" && s.body.match(/^\[([^\]]+)\]/m);
    const falaHtml = fala ? `<div class="fala-label">FALA DO APRESENTADOR</div><div class="fala-texto">${renderMarkdown(fala[1].replace(/^"|"$/g, ""))}</div>` : "";
    return `<section id="${s.id}" class="cola-section" data-optional="${optional}">
      <h2>${h}</h2>
      <p class="cola-meta">${meta}</p>
      <div class="prompt-speaker">${speaker ? renderMarkdown(speaker[1]) : ""}</div>
      <div class="cola-md">${renderMarkdown(s.body)}</div>
      <div class="prompt-content">${falaHtml}</div>
    </section>`;
  }).join("");

  $("cola").innerHTML = `
    ${intro ? `<p class="cola-intro">${renderMarkdown(intro.body)}</p>` : ""}
    <nav class="cola-toc cola-no-print" aria-label="Índice do roteiro">${tocHtml}</nav>
    ${sectionsHtml}`;

}

function init() {
  $("btn-print").addEventListener("click", () => window.print());
  let current = 0, timer = null, font = 36;
  const slides = () => [...document.querySelectorAll(".cola-section[id^='slide-']")];
  function showSlide(index) {
    const all = slides();
    if (!all.length) return;
    current = Math.max(0, Math.min(index, all.length - 1));
    all.forEach((slide, i) => slide.classList.toggle("prompt-current", i === current));
    $("prompt-count").textContent = `Slide ${current + 1} de ${all.length}`;
    $("prompt-prev").disabled = current === 0;
    $("prompt-next").disabled = current === all.length - 1;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function stopScroll() {
    clearInterval(timer); timer = null;
    $("prompt-scroll").textContent = "▶ Rolar";
    $("prompt-scroll").setAttribute("aria-pressed", "false");
  }
  $("btn-prompt").addEventListener("click", () => {
    const on = document.body.classList.toggle("prompt-mode");
    $("btn-prompt").textContent = on ? "Sair do teleprompter" : "Modo teleprompter";
    $("btn-prompt").setAttribute("aria-pressed", String(on));
    $("prompt-controls").hidden = !on;
    stopScroll();
    if (on) showSlide(current);
  });
  $("prompt-prev").addEventListener("click", () => { stopScroll(); showSlide(current - 1); });
  $("prompt-next").addEventListener("click", () => { stopScroll(); showSlide(current + 1); });
  $("prompt-smaller").addEventListener("click", () => { font = Math.max(24, font - 4); document.documentElement.style.setProperty("--prompt-size", font + "px"); });
  $("prompt-larger").addEventListener("click", () => { font = Math.min(64, font + 4); document.documentElement.style.setProperty("--prompt-size", font + "px"); });
  $("prompt-scroll").addEventListener("click", () => {
    if (timer) { stopScroll(); return; }
    $("prompt-scroll").textContent = "❚❚ Pausar";
    $("prompt-scroll").setAttribute("aria-pressed", "true");
    timer = setInterval(() => window.scrollBy(0, Number($("prompt-speed").value)), 50);
  });
  document.addEventListener("keydown", e => {
    if (!document.body.classList.contains("prompt-mode") || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === "ArrowRight") { e.preventDefault(); stopScroll(); showSlide(current + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stopScroll(); showSlide(current - 1); }
  });

  fetch("content/cola.md")
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(txt => build(parse(txt)))
    .then(() => { if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); } })
    .catch(() => {
      $("cola").innerHTML = `<div class="cola-error">Não foi possível carregar o roteiro. Rode um servidor local (ex.: <code>python -m http.server</code>) em vez de abrir o arquivo direto.</div>`;
    });

  if (location.search.includes("check")) import("./check.js");
}

document.addEventListener("DOMContentLoaded", init);
