/* Știri preferate: citește și scrie preferate.txt în repository prin API-ul GitHub.
   Tokenul se păstrează doar în browserul tău (localStorage), niciodată în repository. */
(function () {
  const REPO = "Moise147/moise147.github.io", BRANCH = "main", PATH = "preferate.txt", TOKEN_KEY = "ghToken";
  const API = "https://api.github.com/repos/" + REPO + "/contents/" + PATH;

  const css = document.createElement("style");
  css.textContent =
    ".fav{background:none;border:1px solid var(--border);color:var(--muted);border-radius:6px;padding:0 8px;font:inherit;font-size:.85rem;cursor:pointer}" +
    ".fav:hover{border-color:var(--accent);color:var(--accent)}.fav.on{color:#d1242f;border-color:#d1242f}.fav:disabled{opacity:.5;cursor:wait}";
  document.head.append(css);

  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } };
  function askToken() {
    const t = (prompt(
      "Pentru a salva știrile preferate în repository, lipește un token GitHub (fine-grained) doar pentru acest repository, " +
      "cu permisiunea Contents: Read and write.\nRămâne doar în acest browser.") || "").trim();
    if (t) { try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {} }
    return t;
  }

  const one = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  function parse(text) {
    const out = [];
    String(text || "").split(/\r?\n\s*\r?\n/).forEach(block => {
      const it = {};
      block.split(/\r?\n/).forEach(line => {
        const m = line.match(/^(Titlu|Rezumat|Sursa|Data|Link): ?(.*)$/);
        if (m) it[{ Titlu: "title", Rezumat: "text", Sursa: "source", Data: "date", Link: "link" }[m[1]]] = m[2].trim();
      });
      if (it.link && it.title) out.push(it);
    });
    return out;
  }
  const serialize = items => items.map(i =>
    "Titlu: " + one(i.title) + "\nRezumat: " + one(i.text) + "\nSursa: " + one(i.source) +
    "\nData: " + one(i.date) + "\nLink: " + one(i.link)).join("\n\n") + (items.length ? "\n" : "");

  const b64 = s => { let b = ""; new TextEncoder().encode(s).forEach(x => b += String.fromCharCode(x)); return btoa(b); };
  const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));
  const headers = tok => ({ Accept: "application/vnd.github+json", Authorization: "Bearer " + tok });

  // returnează { items, sha }
  async function read() {
    const tok = getToken();
    if (tok) {
      const r = await fetch(API + "?ref=" + BRANCH + "&t=" + Date.now(), { headers: headers(tok), cache: "no-store" });
      if (r.status === 404) return { items: [], sha: null };
      if (!r.ok) throw new Error(r.status === 401 ? "Token invalid sau expirat." : "GitHub: HTTP " + r.status);
      const j = await r.json();
      return { items: parse(unb64(j.content)), sha: j.sha };
    }
    const r = await fetch(PATH + "?t=" + Date.now(), { cache: "no-store" });
    return { items: r.ok ? parse(await r.text()) : [], sha: null };
  }

  async function mutate(fn) {
    let tok = getToken() || askToken();
    if (!tok) throw new Error("Fără token nu se poate salva.");
    for (let k = 0; k < 3; k++) {
      const cur = await read();
      const items = fn(cur.items.slice());
      const body = { message: "știri preferate", content: b64(serialize(items)), branch: BRANCH };
      if (cur.sha) body.sha = cur.sha;
      const r = await fetch(API, { method: "PUT", headers: Object.assign({ "Content-Type": "application/json" }, headers(tok)), body: JSON.stringify(body) });
      if (r.ok) return items;
      if (r.status !== 409 && r.status !== 422) throw new Error(r.status === 401 || r.status === 403 || r.status === 404
        ? "Tokenul nu are voie să scrie în repository (Contents: Read and write)." : "GitHub: HTTP " + r.status);
    }
    throw new Error("Fișierul s-a schimbat între timp. Încearcă din nou.");
  }

  let links = new Set(), loaded = false;
  const ready = read().then(r => { links = new Set(r.items.map(i => i.link)); loaded = true; return r.items; }).catch(() => []);

  async function toggle(item) {
    const liked = links.has(item.link);
    const items = await mutate(list => liked
      ? list.filter(i => i.link !== item.link)
      : list.some(i => i.link === item.link) ? list : list.concat([{
          title: item.title, text: item.text || "", source: item.source || "", date: item.date, link: item.link }]));
    links = new Set(items.map(i => i.link));
    return !liked;
  }

  function button(item, onChange) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "fav";
    const paint = () => { const on = links.has(item.link); b.className = "fav" + (on ? " on" : ""); b.textContent = on ? "♥ Preferată" : "♡ Like"; };
    paint();
    ready.then(paint);
    b.onclick = async () => {
      b.disabled = true;
      try { await toggle(item); if (onChange) onChange(links.has(item.link)); }
      catch (e) { alert(e.message); }
      b.disabled = false; paint();
    };
    return b;
  }

  window.Fav = { ready, read, button, has: l => links.has(l), getToken, askToken,
                 clearToken: () => { try { localStorage.removeItem(TOKEN_KEY); } catch (e) {} } };
})();
