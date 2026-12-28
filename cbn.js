/* Česko bez nadváhy · skripty webu · build z repa oldfriend-digital/cesko-bez-nadvahy (obnova atributů, webflow/js/cms.js, pevné mezery (webflow/nbsp.py), vlna (CMS, právní text), webflow/js/map.js, design/web-v8/v8.js, webflow/js/pohyb-nacti.js, webflow/js/cookies.js) */

// ---- obnova atributů ----
{
document.querySelectorAll('[data-hidden]').forEach(el => { el.hidden = true; el.removeAttribute('data-hidden'); });
document.querySelectorAll('[data-required]').forEach(el => { el.required = true; el.removeAttribute('data-required'); });
/* Webflow počítá sizes ze šířky ve třídě a atribut nejde přepsat: skupina terapeutů v Proč jsme jiní se stahovala menší, než se zobrazuje, a byla rozmazaná */
document.querySelectorAll('.why-strip_person.is-group').forEach(i => { i.sizes = '(max-width: 767px) 100vw, (max-width: 1199px) 360px, 672px'; });
/* Webflow vkládá kolem &nbsp; prázdné komentáře (290<!-- -->&nbsp;<!-- -->Kč); text je pak ve třech uzlech a písmo
   se mezi nimi nevyrovná (širší o ~1 px). Komentáře pryč a sousední texty spojit jako v prototypu. */
{ const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT), kom = [];
  while (tw.nextNode()) if (!tw.currentNode.data.trim()) kom.push(tw.currentNode);
  const rodice = new Set(kom.map(k => k.parentNode)); kom.forEach(k => k.remove()); rodice.forEach(r => r && r.normalize()); }
}

// ---- webflow/js/cms.js ----
{
/* ČBN · Webflow: poskládá z CMS listů to, co Webflow neumí vnořit (komponenta nesmí držet CMS list a Oblasti nemají
   multi-referenci na Poradny). Zdroj: skrytý list Poraden ve slotu Navbaru [data-mega-pool], karty .mega_card
   s data-oblast (slug kraje) a data-label (Popisek v patičce). Běží před v8.js, ten pak obsluhuje megamenu jako v prototypu. */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const maFotku = i => !!i.getAttribute('src') && !i.classList.contains('w-dyn-bind-empty');
  const word = n => n === 1 ? 'poradna' : n < 5 ? 'poradny' : 'poraden';
  const pool = document.querySelector('[data-mega-pool]');
  const cards = pool ? $$('.mega_card', pool) : [];
  // Odkaz karty na stránku poradny: Webflow v seznamu dává „#“, cesta se skládá ze slugu (data-slug z CMS)
  cards.forEach(c => { const h = c.getAttribute('href'); if ((!h || h === '#') && c.dataset.slug) c.setAttribute('href', '/poradna/' + c.dataset.slug); });
  // Odkazy z CMS listů, které Webflow publikuje bez cíle („#“, nebo jen „/poradny“): vazba na stránku položky
  // přes API nejde. Cíl podle dat položky: kraj (data-rid, panel data-pane), poradna (data-slug dlaždice),
  // jinak podle místa poradny v textu odkazu („Brno“, „Praha 14“) z karet megamenu.
  {
    const bad = a => { const h = a.getAttribute('href'); return !h || h === '#' || h === '/poradny' || h === '/poradna'; };
    const byPlace = new Map(cards.map(c => [((c.querySelector('.mega_card-text b') || {}).textContent || '').trim(), c.getAttribute('href')]));
    $$('a').filter(bad).forEach(a => {
      const rid = a.dataset.rid || (a.closest('.mega_pane[data-pane]') || {}).dataset?.pane;
      const tile = a.closest('[data-slug]');
      if (a.matches('.mega_row, .mega_pane-head a') && rid) a.setAttribute('href', '/poradny/' + rid);
      else if (tile && !a.matches('[data-cookies-otevrit]')) a.setAttribute('href', '/poradna/' + tile.dataset.slug);
      else if (byPlace.has(a.textContent.trim())) a.setAttribute('href', byPlace.get(a.textContent.trim()));
    });
  }
  const inRegion = rid => cards.filter(c => c.dataset.oblast === rid);
  // Kraj → město → poradna (Vašek 26. 12. 2026). Město (v Praze městská část) = Místo poradny bez čtvrti („Praha 8 – Kobylisy“ → „Praha 8“).
  // Stránku /mesto/{slug} má jen město s víc než jednou poradnou: položku kolekce Města zakládá a ruší správa podle stejného pravidla
  // (sprava/src/lib/mesta.ts). Vašek 27. 12. 2026: kraj, menu, seznam i mapa vypisují rovnou jednotlivé poradny, stránka města je
  // cíl reklamy a z webu na ni vedou jen drobečky poradny.
  const mestoZ = misto => (misto || '').split(/\s+[–-]\s+/)[0].trim();
  const slugify = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const mistoKarty = c => ((c.querySelector('.mega_card-text b') || {}).textContent || '').trim();
  const poMestech = list => { // [{ mesto, slug, href, cards }] v pořadí, v jakém poradny stojí
    const m = new Map();
    list.forEach(c => { const mesto = mestoZ(mistoKarty(c)), slug = slugify(mesto) || c.dataset.slug;
      if (!m.has(slug)) m.set(slug, { mesto, slug, href: '/mesto/' + slug, cards: [] }); m.get(slug).cards.push(c); });
    return [...m.values()];
  };
  // Odkazy na poradny popsané městem: dvě ve stejném městě dostanou název poradny
  const rozlisStejnaMesta = links => {
    const mesta = links.map(a => mestoZ(a.textContent));
    links.forEach((a, i) => {
      const c = mesta.filter(m => m === mesta[i]).length > 1 && cards.find(x => x.getAttribute('href') === a.getAttribute('href'));
      if (c) a.textContent = c.querySelector('.mega_card-text > span').textContent.trim();
    });
  };
  // Praha podle čísla obvodu (Praha 1, 4, 6 …), ostatní kraje v pořadí z CMS
  const podleObvodu = (list, misto) => {
    const cislo = x => (/^\s*Praha (\d+)/.exec(misto(x) || '') || [])[1];
    return list.every(cislo) ? [...list].sort((a, b) => cislo(a) - cislo(b)) : list;
  };
  const addr = c => [(c.querySelector('.mega_card-text small') || {}).textContent, c.dataset.obec].filter(Boolean).map(x => x.trim()).join(', ');

  // Data pro mapu a formuláře (dřív poradny.js a začátek map.js): kraje z řádků megamenu, poradny z karet poolu.
  // Na mapě jen poradny se zapnutým „Zobrazit na mapě“ (prvek [data-na-mape] Webflow při vypnutém přepínači skryje).
  const num = v => (v && !isNaN(parseFloat(v)) ? parseFloat(v) : null);
  const rows = $$('.mega_row[data-rid]');
  window.CBN_REGIONS = rows.map(r => ({
    id: r.dataset.rid, name: (r.querySelector('.mega_row-text b') || r).textContent.trim(),
    lat: num(r.dataset.lat), lon: num(r.dataset.lon), zoom: num(r.dataset.zoom),
    list: inRegion(r.dataset.rid).filter(c => { const f = c.querySelector('[data-na-mape]'); return num(c.dataset.lat) !== null && (!f || !f.classList.contains('w-condition-invisible')); })
      .map(c => [c.querySelector('.mega_card-text > span').textContent.trim(), addr(c), num(c.dataset.lat), num(c.dataset.lon), c.dataset.slug, c.dataset.pin || ''])
  }));
  window.CBN_PORADNY = rows.flatMap(r => inRegion(r.dataset.rid).map((c, idx) => {
    const t = c.querySelector('.mega_card-text');
    return { rid: r.dataset.rid, region: window.CBN_REGIONS.find(x => x.id === r.dataset.rid).name,
      place: t.querySelector('b').textContent.trim(), name: t.querySelector(':scope > span').textContent.trim(),
      addr: addr(c), floor: c.dataset.floor || '', phone: c.dataset.phone || '', mhd: c.dataset.mhd || '',
      href: c.getAttribute('href'), slug: c.dataset.slug, mesto: mestoZ(t.querySelector('b').textContent), idx };
  }));

  // Megamenu: karty poraden do panelu kraje, počet do nadpisu panelu, provázání řádku a panelu (aria-controls)
  const panes = $$('.mega_pane[data-pane]');
  panes.forEach((pane, i) => {
    const rid = pane.dataset.pane, list = pane.querySelector('.mega_cards'), mine = inRegion(rid), n = mine.length;
    mine.forEach(c => { const li = document.createElement('li'); li.appendChild(c); list.appendChild(li); });
    const title = pane.querySelector('.mega_pane-title');
    if (title && !title.querySelector('span')) { const s = document.createElement('span'); s.textContent = `${n} ${word(n)}`; title.appendChild(s); }
    pane.id = 'mega-' + rid;
    const row = pane.parentElement.querySelector('.mega_row');
    if (row) {
      row.setAttribute('aria-controls', pane.id);
      const cnt = row.querySelector('.mega_row-count'); if (cnt) { cnt.textContent = n; cnt.setAttribute('role', 'img'); cnt.setAttribute('aria-label', `${n} ${word(n)}`); } // skutečný počet, ne ručně psané pole
      const on = i === 0; row.classList.toggle('is-active', on); row.setAttribute('aria-expanded', String(on)); pane.hidden = !on;
    }
  });
  // Megamenu jako v prototypu: řádky a panely krajů přímo v .mega_grid (mřížka je řadí do dvou sloupců).
  // Webflow je má v obalech CMS listu (w-dyn-list > w-dyn-items > w-dyn-item), ty se tu rozbalí.
  $$('.mega_grid').forEach(grid => {
    const list = grid.querySelector('.w-dyn-list .mega_row') && grid.querySelector('.mega_row').closest('.w-dyn-list');
    if (!list) return;
    let top = list; while (top.parentElement !== grid) top = top.parentElement;
    $$('.mega_row, .mega_pane', list).forEach(el => grid.insertBefore(el, top));
    const radku = $$('.mega_row', grid).length; if (radku > 6) grid.style.setProperty('--mega-radku', radku); // prototyp počítá se 6 kraji
    if (top === list) top.remove(); else { list.remove(); if (!top.querySelector('.mega_card, .mega_row')) top.hidden = true; }
  });

  // Seznam poraden po krajích (HP, zobrazení Seznam): řádky .pick_row pod hlavičku kraje [data-pane], počet do .pick_count
  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $$('.pick_head[data-pane]').forEach(head => {
    const mine = inRegion(head.dataset.pane), n = mine.length, cnt = head.querySelector('.pick_count');
    if (cnt) cnt.textContent = `${n}\u00a0${word(n)}`;
    let at = head;
    mine.forEach(c => {
      const t = c.querySelector('.mega_card-text'), a = document.createElement('a');
      a.className = 'pick_row'; a.href = c.getAttribute('href');
      a.innerHTML = `<span class="pick_text"><b></b><span class="pick_name"></span></span><span class="pick_go" aria-hidden="true">${ARROW}</span>`;
      a.querySelector('b').textContent = t.querySelector('b').textContent.trim();
      a.querySelector('.pick_name').textContent = t.querySelector(':scope > span').textContent.trim();
      at.after(a); at = a;
    });
  });

  // Počty v textech (úvod HP, nadpis mapy): [data-count="poradny"|"kraje"]
  $$('[data-count="poradny"]').forEach(el => { el.textContent = cards.length; });
  $$('[data-count="kraje"]').forEach(el => { el.textContent = rows.length; });

  // Patička: název kraje tam, kde ho Webflow nevyplnil (šablony), podle data-pane seznamu
  $$('.footer_group').forEach(g => {
    const t = g.querySelector('.footer_region'), ul = g.querySelector('.footer_list[data-pane]');
    const r = ul && window.CBN_REGIONS.find(x => x.id === ul.dataset.pane);
    if (t && r && !t.textContent.trim()) t.textContent = r.name;
  });
  // Patička: odkazy na poradny pod kraj (text = Popisek v patičce, jinak Místo), Praha podle čísla obvodu
  $$('.footer_list[data-pane]').forEach(ul => podleObvodu(inRegion(ul.dataset.pane), c => (c.querySelector('.mega_card-text b') || {}).textContent).forEach(c => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = c.getAttribute('href');
    a.textContent = c.dataset.label || (c.querySelector('.mega_card-text b') || c).textContent.trim();
    li.appendChild(a); ul.appendChild(li);
  }));
  // Patička jako v prototypu: kraj je odkaz na stránku oblasti a kraje jdou do tří sloupců po sobě
  // (rozdělení s nejnižším nejvyšším sloupcem: Praha | Jihočeský + Plzeňský | ostatní)
  $$('.footer_cols').forEach(cols => {
    const groups = [...cols.children].filter(g => g.classList.contains('footer_group'));
    if (!groups.length) return;
    groups.forEach(g => {
      const t = g.querySelector('.footer_region'), ul = g.querySelector('.footer_list[data-pane]');
      const a0 = t && ul && t.querySelector('a');
      if (a0 && ['', '#'].includes(a0.getAttribute('href') || '')) a0.setAttribute('href', '/poradny/' + ul.dataset.pane);
      if (t && ul && !a0) { const a = document.createElement('a'); a.href = '/poradny/' + ul.dataset.pane; a.textContent = t.textContent.trim(); t.textContent = ''; t.appendChild(a); }
    });
    const w = groups.map(g => 1 + g.querySelectorAll('li').length), n = Math.min(3, groups.length);
    let best = null;
    const tryCut = (start, k, acc) => {
      if (k === 1) { const parts = [...acc, [start, groups.length]]; const m = Math.max(...parts.map(([a, b]) => w.slice(a, b).reduce((s, x) => s + x, 0))); if (!best || m < best.m) best = { m, parts }; return; }
      for (let i = start + 1; i <= groups.length - k + 1; i++) tryCut(i, k - 1, [...acc, [start, i]]);
    };
    tryCut(0, n, []);
    cols.removeAttribute('role');
    best.parts.forEach(([a, b]) => {
      const col = document.createElement('div');
      groups.slice(a, b).forEach(g => { while (g.firstChild) col.appendChild(g.firstChild); g.remove(); });
      cols.appendChild(col);
    });
  });

  // Příběhy klientů (HP): tvar slova „měsíc“ podle čísla; bez příběhů se souhlasem se sekce skryje
  $$('[data-mesice]').forEach(el => {
    const n = parseInt(el.textContent, 10), w = el.parentElement.querySelector('[data-mesice-slovo]');
    if (w && !isNaN(n)) w.textContent = n === 1 ? 'měsíc' : (n >= 2 && n <= 4 ? 'měsíce' : 'měsíců');
  });
  // Karta příběhu má dvě podoby: čísla (Zhubnuto, cm, měsíce) a/nebo citace. Co v CMS chybí, z karty zmizí.
  $$('.story_item').forEach(it => {
    const q = it.querySelector('[data-citace]'), kg = it.querySelector('[data-kg]'), fig = it.querySelector('.story_fig');
    if (q) { const t = q.textContent.trim(); if (t) q.textContent = '„' + t.replace(/^[„"“]+|[“"”]+$/g, '') + '“'; else q.remove(); }
    if (fig && (!kg || !kg.textContent.trim())) fig.remove();
    if (q && q.isConnected) it.classList.add('is-citace');
    const meta = it.querySelector('.story_meta'); if (!meta) return;
    const vek = meta.querySelector('[data-vek]'), misto = meta.querySelector('[data-misto]');
    const sep = vek && vek.previousElementSibling, let_ = vek && vek.nextElementSibling; // „, “ a „ let · “
    const maVek = vek && vek.textContent.trim(), maMisto = misto && misto.textContent.trim();
    if (!maVek) { if (sep) sep.remove(); if (vek) vek.remove(); if (let_) let_.textContent = maMisto ? ' · ' : ''; }
    else if (!maMisto && let_) let_.textContent = ' let';
    if (!maMisto) { if (misto) misto.remove(); const c = meta.querySelector('.story_ctvrt'); if (c) c.remove(); }
  });
  $$('.section_pribehy').forEach(s => { if (!s.querySelector('.story_item')) s.style.display = 'none'; });

  // Časté dotazy: pořadová čísla 01, 02, … podle pořadí v listu
  $$('.faq_list').forEach(list => list.querySelectorAll('.faq_num').forEach((el, i) => { el.textContent = String(i + 1).padStart(2, '0'); }));

  // ---- Šablona poradny (/poradna/{slug}) ----
  // Hlavička: výřez terapeuta poradny z CMS přímo do <figure>; bez výřezu zůstane obecná fotka [data-zastupny]
  $$('[data-vyrez-list]').forEach(list => {
    const i = $$('img', list).find(maFotku);
    if (i) { $$('[data-zastupny]', list.parentElement).forEach(z => z.remove()); list.replaceWith(i); } else list.remove();
  });
  // Dotazy: vedle „Nenašli jste odpověď?“ stojí stejný terapeut jako v hlavičce (Vašek 28. 12.); poradna bez výřezu si nechá původní postavu
  const mistni = document.querySelector('.page-hero_figure:not([data-crew]) > img:not([data-zastupny])'), postava = document.querySelector('.faq_cta-person');
  if (mistni && postava && /^\/poradna\//.test(location.pathname)) {
    ['srcset', 'sizes'].forEach(a => postava.removeAttribute(a));
    postava.classList.add('is-mistni');
    postava.src = mistni.src;
  }
  // Odkazy na stránku oblasti: Webflow neumí odkaz na položku z jednoduché reference, slug kraje nese drobečková navigace
  const crumb = document.querySelector('[data-oblast-link][data-oblast]');
  const rid = crumb ? crumb.dataset.oblast : '';
  if (rid) $$('[data-oblast-link], [data-oblast-href]').forEach(a => a.setAttribute('href', '/poradny/' + rid));
  // Drobečky poradny: kraj / město / název poradny; město je odkaz, jen když má vlastní stránku
  if (rid) {
    const nav = crumb.closest('.breadcrumb'), cur = nav && nav.querySelector('[aria-current="page"]');
    const ja = (location.pathname.match(/^\/poradna\/([^/]+)/) || [])[1];
    const m = ja && poMestech(inRegion(rid)).find(x => x.cards.some(c => c.dataset.slug === ja));
    if (cur && m) {
      const el = document.createElement(m.cards.length > 1 ? 'a' : 'span'), sep = document.createElement('span');
      el.textContent = m.mesto; if (m.cards.length > 1) el.href = m.href;
      sep.textContent = '/';
      cur.before(el, sep);
      cur.textContent = m.cards.find(c => c.dataset.slug === ja).querySelector('.mega_card-text > span').textContent.trim();
    }
  }
  // Telefon: v CMS bez +420 („774 712 151“), odkaz tel: se skládá tady
  $$('a[data-tel]').forEach(a => {
    const d = a.textContent.replace(/\D/g, '');
    if (d.length >= 9) a.href = 'tel:+420' + d.slice(-9);
    else (a.closest('.form_foot-phone') || a).remove(); // bez telefonu v CMS se řádek „Raději voláte?“ ani odkaz neukazují
  });
  // Vlastní text z CMS (Úvodní text poradny, Krátce o mně) nahradí obecný text šablony; prázdný se zahodí
  $$('[data-uvod]').forEach(p => { if (p.textContent.trim()) { const n = p.nextElementSibling; if (n) n.remove(); } else p.remove(); });
  $$('[data-kratce]').forEach(p => { const n = p.parentElement.querySelector('[data-kratce-vychozi]'); if (p.textContent.trim()) { if (n) n.remove(); } else p.remove(); });
  // Jméno terapeuta v nadpisu: křestní jméno plně (tt-in), příjmení měkce (text-soft), jako v prototypu
  $$('[data-jmeno]').forEach(h => {
    const a = h.querySelector('.tt-in'), b = h.querySelector('.text-soft'); if (!a || !b) return;
    const w = a.textContent.trim().split(/\s+/); a.textContent = w.shift(); b.textContent = w.join(' '); b.before(document.createTextNode(' '));
  });
  // Poradny terapeuta: „Poradna“ / „Poradny“, aktuální poradna bez odkazu, oddělené čárkou
  $$('[data-poradny-terapeuta]').forEach(dd => {
    const links = $$('a', dd), lbl = dd.parentElement.querySelector('[data-poradny-label]');
    // Odkaz položky vnořeného listu Webflow publikuje jako „#“ (vazba na stránku poradny chybí): adresa podle místa z karet megamenu
    links.forEach(a => { if (a.getAttribute('href') === '#') { const c = cards.find(c => (c.querySelector('.mega_card-text b') || {}).textContent?.trim() === a.textContent.trim()); if (c) a.setAttribute('href', c.getAttribute('href')); } });
    if (lbl) lbl.textContent = links.length === 1 ? 'Poradna' : 'Poradny';
    // Dvě poradny v jednom městě: „Brno, Brno“ nic neříká, proto názvy poraden
    rozlisStejnaMesta(links);
    links.forEach((a, i) => {
      let el = a;
      if (a.pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '')) { el = document.createElement('span'); el.textContent = a.textContent; a.replaceWith(el); }
      if (i) el.before(document.createTextNode(', '));
    });
  });
  // Tým na úvodu (Vašek 28. 12. 2026): vedle Martina Spilky se střídají čtyři ze všech terapeutů ve správě („Zobrazit v týmu“).
  // List nese všechny, víc než čtyři skryje oprava.css. Čtveřice se losuje při každém načtení, každý má stejnou šanci.
  // Pořadí se nikam neukládá: před volbou v liště cookies web neukládá nic (souhlas.spec.ts). Číslo v odkazu na tým = lidé v listu + zakladatel.
  $$('.section_lide .k3t1_grid').forEach(grid => {
    const vsichni = $$(':scope > .k3t1_cell', grid), jmeno = c => (c.querySelector('h3') || c).textContent.trim();
    const tym = grid.closest('section').querySelector('.k3t1_note a');
    if (tym && vsichni.length > 4) tym.childNodes.forEach(n => { if (n.nodeType === 3) n.data = n.data.replace(/\d+(?=\s+lidí)/, vsichni.length + 1); });
    const sFotkou = vsichni.filter(c => $$('.k3t1_photo img', c).some(maFotku));
    if (sFotkou.length < 4) return;
    const zamichej = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // CBN_TYM: stálá čtveřice pro srovnání s prototypem (testy/tests/helpers.ts), na webu není
    const ted = (window.CBN_TYM || zamichej(sFotkou.map(jmeno))).slice(0, 4);
    vsichni.forEach(c => { if (!ted.includes(jmeno(c))) c.remove(); });
    ted.forEach(x => grid.appendChild(sFotkou.find(c => jmeno(c) === x)));
  });
  // Terapeut zatím bez poradny: špendlík bez místa se neukazuje
  $$('.k3t1_cell .crew_place').forEach(p => { if (!p.querySelector('a')) p.remove(); });
  // Terapeuti na úvodu: dvě poradny v jednom městě („Brno · Brno“) se rozliší názvem poradny
  $$('.crew_place').forEach(p => {
    const links = $$('a', p); rozlisStejnaMesta(links);
    // malá karta: „Praha 8“ bez čtvrti a „Kuklenská“ a „Kounicova“ bez Poliklinika a Mediclinic, jinak tři poradny zakryjí obličej i jméno
    links.forEach(a => { a.textContent = mestoZ(a.textContent).replace(/^Poliklinika\s+|\s+Mediclinic$/g, '').replace(/^Praha (?=\d)/, 'Praha\u00a0'); });
    if (links.length < 2) return;
    // víc poraden jako jeden text za špendlíkem, ať se na úzké kartě zalomí
    const s = document.createElement('span'), list = links[0].closest('.w-dyn-list');
    links.forEach((a, i) => { if (i) s.append('\u00a0· '); s.append(a); });
    (list || p).replaceWith(s);
  });
  // Adresa a údaje „Kde nás najdete“: prázdná pole z CMS se neukazují
  $$('[data-patro]').forEach(s => { if (!s.textContent.trim()) { const br = s.previousElementSibling; if (br && br.matches('br')) br.remove(); s.remove(); } });
  $$('[data-ulice]').forEach(s => { if (!s.textContent.trim()) { const c = s.nextElementSibling; if (c && c.hasAttribute('data-ulice-carka')) c.remove(); s.remove(); } });
  $$('[data-fakt]').forEach(row => { const dd = row.querySelector('dd'); if (dd && !dd.textContent.trim()) row.remove(); });
  $$('.where_facts').forEach(dl => { if (!dl.querySelector('div')) dl.remove(); });
  // Pomlčka v řádku MHD nezůstane sama na konci řádku (prototyp: pevná mezera před pomlčkou)
  $$('[data-mhd-radek] [data-mhd]').forEach(m => { m.textContent = m.textContent.replace(/\s+–\s+/g, '\u00a0– '); });
  $$('[data-mhd-radek]').forEach(p => { const m = p.querySelector('[data-mhd]'); if (m && !m.textContent.trim()) p.remove(); });
  $$('a[data-mail]').forEach(a => { if (!a.textContent.trim()) a.remove(); });
  $$('a[data-navigovat]').forEach(a => {
    const box = a.closest('.where_text'), t = s => ((box && box.querySelector(s)) || {}).textContent || '';
    const q = [t('[data-ulice]').trim(), t('[data-obec]').trim()].filter(Boolean).join(', ');
    if (q) a.href = 'https://mapy.cz/zakladni?q=' + encodeURIComponent(q);
  });
  // Galerie: pět pevných fotek z CMS, chybějící se vynechá. Bez jediné fotky celá sekce zmizí (zástupné fotky se neukazují,
  // Vašek 23. 12.) a bílé pásy za ní se prohodí, aby dvě sousední sekce neměly stejný podklad. Stejně to dělá prototyp (build.py).
  $$('[data-galerie]').forEach(g => {
    g.querySelectorAll('figure').forEach(f => { const i = f.querySelector('img'); if (!i || !maFotku(i)) f.remove(); });
    const alt = g.parentElement.querySelector('[data-galerie-zastupna]');
    if (alt) alt.remove();
    if (g.querySelector('figure')) return;
    const sekce = g.closest('section');
    for (let s = sekce.nextElementSibling; s; s = s.nextElementSibling) if (s.matches('section')) s.classList.toggle('is-band');
    sekce.remove();
  });
  // ---- Kontakt: rozcestník poraden po krajích ----
  // Řádky poraden z listu [data-kontakt-pool] do skupiny kraje (ul.contact_list[data-pane]); odkaz míří na formulář.
  // Prototyp tu ukazuje jen Místo („Praha 1“), bez čtvrti (21. 12. srovnání: „Praha 1 – Nové Město“ lámalo řádek).
  $$('.contact_row [data-ctvrt]').forEach(c => c.remove());
  $$('a[data-hash]').forEach(a => { if (!a.hash) a.hash = a.dataset.hash; });
  const kPool = document.querySelector('[data-kontakt-pool]');
  if (kPool) {
    $$('.contact_list[data-pane]').forEach(ul => {
      kPool.querySelectorAll(`.contact_row[data-oblast="${ul.dataset.pane}"]`).forEach(r => {
        const li = document.createElement('li'); li.className = 'contact_row';
        while (r.firstChild) li.appendChild(r.firstChild);
        ul.appendChild(li); r.remove();
      });
      if (!ul.children.length) ul.closest('.contact_group').remove();
    });
    kPool.remove();
  }

  // ---- Objednat: řádky poraden ze skrytého listu [data-pick-pool] do skupin krajů (.pick_group[data-pane]) ----
  // Musí proběhnout před v8.js: ten si řádky (.pick_grid [data-pick]) bere při načtení.
  const pPool = document.querySelector('[data-pick-pool]');
  if (pPool) {
    $$('.pick_group[data-pane]').forEach(g => {
      const mine = $$(`[data-oblast="${g.dataset.pane}"] .pick_row`, pPool);
      mine.forEach(b => {
        const c = b.querySelector('[data-ctvrt]'); if (c) c.remove(); // prototyp tu čtvrť neukazuje (jen v titulku poradny)
        g.appendChild(b);
      });
      const cnt = g.querySelector('[data-pick-count]'); if (cnt) cnt.textContent = `${mine.length}\u00a0${word(mine.length)}`;
      if (!mine.length) g.remove();
    });
    pPool.remove();
  }

  // ---- Šablona oblasti (/poradny/{slug}) ----
  // Dlaždice poraden: Webflow filtr „Oblast = tato oblast“ přes API nastavit nejde, list nese všechny poradny
  // a tady zůstanou jen ty z kraje ze slugu stránky
  const oblastSlug = (location.pathname.match(/^\/poradny\/([^/]+)/) || [])[1];
  if (oblastSlug) $$('.section_vyber .poradna-tile[data-oblast]').forEach(t => { if (t.dataset.oblast !== oblastSlug) t.remove(); });
  // Úvod kraje bývá psaný pro jedinou poradnu („Poradna je v Brně, přímo v …“). Jakmile přibude druhá, platí obecná věta jako u krajů s víc poradnami.
  if (oblastSlug && inRegion(oblastSlug).length > 1) $$('.section_page-hero p').forEach(p => {
    if (/^Poradna je\s/.test(p.textContent.trim())) p.textContent = 'Poradny najdete většinou přímo v poliklinikách. Vyberte tu, kam to máte nejblíž, a\u00a0my\u00a0se vám ozveme.';
  });
  // Stránka města (/mesto/{slug}) je stejná jako stránka kraje: z listu všech poraden zůstanou jen poradny města, v pořadí z CMS
  const mestoSlug = (location.pathname.match(/^\/mesto\/([^/]+)/) || [])[1];
  if (mestoSlug) {
    $$('.section_vyber .poradna-tile[data-misto]').forEach(t => { if (slugify(mestoZ(t.dataset.misto)) !== mestoSlug || (rid && t.dataset.oblast !== rid)) t.remove(); });
  }
  $$('.poradna-tile').forEach(t => {
    // Fotka vchodu z CMS. Dokud ji nemají všechny poradny v mřížce, fotky se neukazují (.poradna-grid:has(.photo-slot) ve v8.css)
    const m = t.querySelector('.poradna-tile_media');
    if (m) {
      const i = m.querySelector('img'), ok = i && i.getAttribute('src') && !i.classList.contains('w-dyn-bind-empty');
      if (ok) { m.classList.remove('photo-slot'); const l = m.querySelector('.photo-slot_label'); if (l) l.remove(); } else if (i) i.remove();
    }
    // Terapeut: první z poradny, role malým písmenem jako v prototypu; bez terapeuta řádek zmizí
    const per = t.querySelector('[data-tile-person]');
    if (per) {
      const it = per.querySelector('.poradna-tile_person');
      if (!it) per.remove();
      else {
        const av = it.querySelector('img'); if (av && (!av.getAttribute('src') || av.classList.contains('w-dyn-bind-empty'))) av.remove();
        const r = it.querySelector('[data-role]'); if (r) r.textContent = r.textContent.trim().toLowerCase();
      }
    }
  });
  // Hlavička kraje: skupina skutečných terapeutů (výřezy z CMS, pole Výřez) místo obecné fotky. Pravidlo z prototypu:
  // každý jednou, nejdřív kdo má v kraji nejvíc poraden, nejvýš tři; ze tří stojí nejčastější uprostřed.
  $$('.page-hero_figure[data-crew]').forEach(fig => {
    const crew = [];
    $$('.section_vyber .poradna-tile img[data-vyrez]').filter(maFotku).forEach(i => {
      const src = i.getAttribute('src'), t = crew.find(x => x.src === src);
      if (t) t.n++; else crew.push({ src, alt: i.alt, n: 1 });
    });
    let top = crew.sort((a, b) => b.n - a.n).slice(0, 3);
    if (top.length === 3) top = [top[1], top[0], top[2]];
    fig.removeAttribute('data-crew'); // bez výřezů zůstane obecná fotka
    if (!top.length) return;
    fig.replaceChildren(...top.map(t => { const i = new Image(); i.alt = t.alt; i.src = t.src; return i; }));
    fig.classList.add('is-group'); fig.dataset.n = top.length;
  });
  $$('img[data-vyrez]').forEach(i => i.remove());
  // Dlaždice i výběr ve formuláři (skládá se z nich níž) ve stejném pořadí
  podleObvodu($$('.section_vyber .poradna-tile'), t => (t.querySelector('p') || {}).textContent).forEach(t => t.parentNode.appendChild(t));
  // Počet poraden v kraji a tvar slova („1 poradna“, „3 poradny“, „5 poraden“)
  const vKraji = $$('.section_vyber .poradna-tile').length;
  $$('[data-count="kraj"]').forEach(el => { el.textContent = vKraji; });
  $$('[data-count-slovo]').forEach(el => { el.textContent = word(vKraji); });
  // Štítek sekce je v prototypu jeden text („6 poraden“); .sh_label je flex s mezerou, takže by počet
  // a slovo ve vlastních spanech od sebe odskočily. Sloučit do jednoho textu.
  $$('.sh_label').forEach(el => { if (el.querySelector('[data-count],[data-count-slovo]')) el.textContent = el.textContent; });
  // Totéž u odkazu: .text-link je inline-flex s mezerou, kusy textu z CMS ve spanech by se rozpadly na řádky
  $$('.text-link > span:not([class])').forEach(sp => sp.replaceWith(document.createTextNode(sp.textContent)));
  $$('.text-link').forEach(a => a.normalize());
  // 1. krok formuláře: tlačítko za každou poradnu kraje (před odkazem „Jiné místo“); obsluhu přidá v8.js
  $$('[data-places]').forEach(box => {
    const other = box.querySelector('.is-other');
    $$('.section_vyber .poradna-tile[data-tile]').forEach(t => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'form_place'; b.dataset.place = t.dataset.tile;
      b.innerHTML = `<span><b></b><span></span></span>${ARROW}`;
      b.querySelector('b').textContent = (t.querySelector('p') || {}).textContent ? t.querySelector('p').textContent.trim() : '';
      b.querySelector('b + span').textContent = t.dataset.tile;
      box.insertBefore(b, other);
    });
    const btns = $$('.form_place:not(.is-other)', box);
    // Kraj s jedinou poradnou: prototyp nemá výběr (1. krok), formulář je rovnou vyplněný jako na stránce poradny
    if (btns.length === 1) {
      const form = box.closest('[data-order-form]'), s1 = box.closest('[data-fstep="1"]'), s2 = form && form.querySelector('[data-fstep="2"]');
      if (form && s1 && s2) {
        const name = btns[0].dataset.place, p = (window.CBN_PORADNY || []).find(x => x.name === name);
        const fn = s2.querySelector('[data-fixed-name]'); if (fn) { fn.textContent = p ? p.name + ', ' + p.place : name; fn.removeAttribute('data-fixed-name'); }
        const fi = s2.querySelector('[data-fixed-input]'); if (fi) { fi.value = name; fi.removeAttribute('data-fixed-input'); }
        const back = s2.querySelector('[data-fstep-back]');
        if (back) { const a = document.createElement('a'); a.href = '/objednat'; a.textContent = back.textContent.trim(); back.replaceWith(a); }
        const line = form.querySelector('[data-form-phone]'), la = line && line.querySelector('a');
        if (la && p && p.phone) { la.textContent = p.phone; la.href = 'tel:+420' + p.phone.replace(/\s/g, ''); line.hidden = false; line.removeAttribute('data-hidden'); }
        s1.remove();
        // Dlaždice jediné poradny: bez „Vybrat tuto poradnu“ a s textem sekce jako v prototypu
        $$('.section_vyber [data-prefill]').forEach(b => b.remove());
        const side = document.querySelector('.section_vyber .sh_side p');
        if (side) side.textContent = 'Detail poradny: terapeut, fotky, jak\u00a0se\u00a0k\u00a0nám dostanete.';
        while (s2.firstChild) s2.parentNode.insertBefore(s2.firstChild, s2);
        s2.remove();
        return;
      }
    }
    const vse = other && other.querySelector('b + span'); if (vse && cards.length) vse.textContent = `Všech ${cards.length}\u00a0${word(cards.length)} v\u00a0Česku`;
  });

  // ---- O nás: tým z CMS (Terapeuti se „Zobrazit v týmu“) a tváře u výzvy ----
  // Jméno vede na poradnu. Kdo jich má víc, na první z nich v pořadí webu (CBN_PORADNY = pole Pořadí ze správy;
  // Vašek 28. 12. 2026: „Vždycky vybrat jednu“). Řazení skrytého listu [data-team-poradny] Webflow při publikaci nepoužije.
  // Bez poradny zůstane jméno bez odkazu.
  const poradiWebu = window.CBN_PORADNY.map(p => p.slug);
  $$('.team-grid_item').forEach(li => {
    const box = li.querySelector('[data-team-poradny]');
    const slugs = box ? $$('[data-slug]', box).map(x => x.dataset.slug).filter(x => poradiWebu.includes(x)).sort((a, b) => poradiWebu.indexOf(a) - poradiWebu.indexOf(b)) : [];
    if (box) box.remove();
    const h = li.querySelector('.team-grid_name');
    if (slugs.length && h && !h.querySelector('a')) {
      const a = document.createElement('a'); a.href = '/poradna/' + slugs[0]; a.textContent = h.textContent.trim();
      h.textContent = ''; h.appendChild(a);
    }
  });
  // Tváře: obrázky z listu přímo do .about-cta_faces (CSS počítá s img + img)
  $$('[data-faces]').forEach(f => {
    const fp = f.querySelector('[data-faces-pool]'); if (!fp) return;
    $$('img', fp).forEach(i => f.appendChild(i)); fp.remove();
  });

  // ---- Děkujeme: personalizace podle poradny (?p=Název poradny) ----
  // Poradna z CBN_PORADNY, terapeut ze skrytého listu [data-thanks-pool] (první terapeut poradny z CMS).
  // Poradnu nese ?p=, po odeslání formuláře Webflow (přesměruje na /dekujeme bez parametru) ji v8.js uloží do sessionStorage „cbn-poradna“.
  // Bez poradny nic nevymýšlíme: obecný text, karta s terapeutem, mapa, číslo a vizitka zmizí.
  // Atribut data-thanks-place se po zpracování odebere, aby blok v8.js (ukázková poradna z prototypu) nic nepřepsal.
  (() => {
    const place = document.querySelector('[data-thanks-place]'); if (!place) return;
    const q = s => document.querySelector(s);
    const set = (s, v) => { const el = q(s); if (el) el.textContent = v; };
    const tPool = q('[data-thanks-pool]');
    let stored = ''; try { stored = sessionStorage.getItem('cbn-poradna') || ''; } catch (e) {}
    const name = new URLSearchParams(location.search).get('p') || stored;
    const p = window.CBN_PORADNY.find(x => x.name === name || x.slug === name);
    place.removeAttribute('data-thanks-place');
    if (!p) { ['.thanks_card', '[data-thanks-phone-line]', '[data-thanks-vcard]'].forEach(s => { const el = q(s); if (el) el.remove(); }); if (tPool) tPool.remove(); return; }
    place.textContent = p.name + ', ' + p.place;
    set('[data-thanks-addr]', p.name + ', ' + p.addr + (p.floor ? ', ' + p.floor : '') + '.');
    const map = q('[data-thanks-map]'); if (map) map.dataset.poradna = p.slug;
    const item = tPool && [...tPool.querySelectorAll('[data-thanks-item]')].find(i => i.dataset.thanksItem === p.name);
    const th = item && item.querySelector('[data-short]');
    if (th && th.dataset.short) {
      const short = th.dataset.short.trim();
      set('[data-thanks-thera]', (th.dataset.thera || short).trim());
      set('[data-thanks-role]', (th.dataset.role || '').trim().toLowerCase());
      set('[data-thanks-name]', short);
      set('[data-thanks-initials]', short.split(/\s+/).map(w => w[0]).join(''));
    }
    if (tPool) tPool.remove();
    const card = q('[data-thanks-vcard]');
    if (!p.phone) { ['[data-thanks-phone-line]', '[data-thanks-vcard]'].forEach(s => { const el = q(s); if (el) el.remove(); }); return; }
    set('[data-thanks-phone]', p.phone);
    // Webflow ořízne mezeru před spanem s číslem („spolu.Číslo“); v prototypu je mezi větami mezera
    { const pl = q('[data-thanks-phone-line]'), pv = pl && pl.previousSibling;
      if (pv && pv.nodeType === 3 && !/\s$/.test(pv.textContent)) pv.textContent += ' '; }
    if (!card) return;
    // „Uložit číslo do kontaktů“: lidé neznámá čísla nezvedají → vizitka s názvem poradny (jako v prototypu)
    const vcf = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:Nutriční poradna ' + p.place + ' (Česko bez nadváhy)', 'ORG:Česko bez nadváhy;' + p.name,
      'TEL;TYPE=WORK,VOICE:+420' + p.phone.replace(/\s/g, ''), 'ADR;TYPE=WORK:;;' + p.addr + ';;;;CZ', 'URL:https://ceskobeznadvahy.cz', 'END:VCARD'].join('\r\n');
    card.href = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcf);
    card.download = 'nutricni-poradna-' + p.place.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + '.vcf';
  })();

  // Další poradny: jen ze stejného kraje a bez té, na které jsme; když žádná nezbude, sekce zmizí (jako v prototypu)
  $$('#dalsi-poradny').forEach(sec => {
    const me = (document.querySelector('.map-mini[data-poradna]') || { dataset: {} }).dataset.poradna;
    sec.querySelectorAll('.poradna-tile[data-oblast]').forEach(t => { if (t.dataset.oblast !== rid || t.dataset.slug === me) t.remove(); });
    if (!sec.querySelector('.poradna-tile')) sec.remove();
  });
})();
}

// ---- pevné mezery (webflow/nbsp.py) ----
{
const M = {"span:6 poraden": [1], "b:Praha 8 – Kobylisy": [7], "span:3 poradny": [1], "span:Poliklinika u sv. Anny": [13], "small:sídl. U Nádraží 1098": [7], "span:1 poradna": [1], "b:Najít nejbližší na mapě": [18], "a:O nás": [1], "p:Terapeut se vám ozve s nejbližšími volnými termíny. Teď se nemusíte o nic starat.": [11, 22, 58, 69], "p:Ozve se vám": [7], "h2:Ozveme se s volnými termíny": [9, 11], "p:Filip Štěpánek se vám ozve do 24 hodin v pracovní dny a termín vyberete spolu. Číslo poradny: 777 151 284.": [17, 29, 40, 55], "a:Uložit číslo do kontaktů": [15], "p:Pak vám pošleme krátký dotazník o stravě a režimu a údaje k platbě.": [33, 42, 51, 59], "h2:Přijdete na konzultaci": [11], "p:Žádanku od lékaře, pokud ji máte, a seznam léků, které berete. Na měření přijďte asi dvě hodiny po jídle.": [10, 35, 98], "p:Specializované nutriční poradny pro řešení nadváhy a obezity.": [35, 52], "a:Praha 4 – Poliklinika Spořilov": [7], "a:Praha 6 – Poliklinika Petřiny": [7], "a:Praha 8 – Kobylisy – Poliklinika Čumpelíkova": [7, 18], "a:Praha 10 – Poliklinika Malešice": [8], "a:Praha 14 – Poliklinika Černý Most": [8], "a:České Budějovice – Poliklinika Vltava": [16], "a:Tábor – Poliklinika Tábor": [5], "a:Jindřichův Hradec – Poliklinika u sv. Anny": [17, 33], "a:Plzeň – Poliklinika Slovany": [5], "a:Brno – Poliklinika Kuklenská": [4], "p:Česko bez nadváhy s.r.o.": [9], "p:© 2026 Česko bez nadváhy": [16], "span:Zhubněte s nutričním terapeutem.": [10], "span:Bez hladu, doplňků a injekcí.": [20], "p:Specializované nutriční poradny pro řešení nadváhy a obezity. Většinou přímo v poliklinice blízko vás.": [35, 52, 78], "span:nutričních poraden v 6 krajích": [20, 22], "b:290 Kč": [3], "span:se žádankou od lékaře zdarma": [2, 14], "p:13 poraden v 6 krajích. Kliknutím jdete rovnou do poradny a k objednání.": [2, 12, 14, 49, 59, 61], "p:Hubnutí s odborníkem, ne s prodavačem.": [9, 24, 26], "p:Ne prodejce ani kouč. V každé poradně sedí terapeut s vysokoškolským nebo vyšším odborným vzděláním.": [15, 23, 53], "h3:Žádné doplňky, léky ani injekce": [23], "p:Nic vám nebudeme prodávat. Pracujeme s běžným jídlem, které si koupíte v obchodě.": [38, 72], "p:Tohle není dieta. Jídelníček je nastavený tak, aby tělo přestalo mít hlad, a přesto hubnete.": [76], "h3:Nejste na to sami": [9], "p:Pravidelné kontroly a měření v poradně. A mezi nimi můžete terapeutovi kdykoli napsat.": [21, 30, 41], "p:„Nelíbím se sám sobě a nejsou mi věci.“": [11, 22], "blockquote:„Jsem pořád unavená a chci se konečně naučit jíst.“": [21, 29], "blockquote:„Zkoušel jsem doplňky. Váha se vrátila i s úroky.“": [30, 40, 42], "p:Terapeut vás nejdřív vyslechne. Ne obecný jídelníček ze šablony, ale plán podle toho, jak žijete.": [34, 55, 89], "small:Poradna Brno se ozve": [15], "small:s volnými termíny": [1], "small:Jídelníček na míru": [13], "span:Kontrola v poradně": [10], "h3:Vyberete poradnu a pošlete formulář": [18], "p:Do 24 hodin se vám ozveme s volnými termíny a jeden si vyberete.": [14, 27, 45], "p:Vyslechneme vás, změříme na analyzátoru a projdeme vaši stravu a režim.": [27, 41, 64], "h3:Jídelníček na míru a kontroly": [13, 20], "p:Jíte normální jídlo, nemáte hlad a na kontrolách vidíte, jak ubývá tuk.": [34, 37, 60], "p:290 Kč": [3], "p:se žádankou od lékaře zdarma": [2, 14], "span:Vyslechneme vás a zjistíme, co dosud nefungovalo": [17], "span:Změříme tuk, svaly a vodu na analyzátoru": [20, 28], "span:Projdeme vaši stravu a režim": [22], "p:Terapeut se vám ozve s volnými termíny.": [11, 22], "p:Skutečné výsledky lidí, kteří u nás hubli.": [31], "span:−12 kg": [3], "span:−9 cm": [2], "span:a −9 cm v pase za 5 měsíců": [4, 9, 17, 19], "p:Jana K., 46 let · Tábor": [11], "span:−18 kg": [3], "span:−14 cm": [3], "span:a −14 cm v pase za 8 měsíců": [5, 10, 18, 20], "p:Petr M., 52 let · Brno": [11], "span:−7 kg": [2], "span:−6 cm": [2], "span:a −6 cm v pase za 3 měsíce": [4, 9, 17], "p:Lucie D., 38 let · Praha 4 – Spořilov": [12, 26], "p:Metodika Martina Spilky, nutričního specialisty od roku 2000. Předáváme ji vystudovaným terapeutům, které pečlivě vybíráme.": [50], "p:Zakladatel Česko bez nadváhy": [20], "p:Otázky a odpovědi": [8], "h3:Dáváte injekce nebo prášky na hubnutí?": [29], "p:Ne. Injekce ani léky nepředepisujeme a doplňky stravy neprodáváme. Hubnete s jídlem, které vám chutná, a naučíte se jíst tak, aby výsledek vydržel.": [15, 38, 76, 104, 115], "p:Ne. Nic vám nebudeme prodávat. Pracujeme s běžným jídlem, které si koupíte v obchodě.": [42, 76], "p:Úvodní konzultace stojí 290 Kč. Se žádankou od lékaře je zdarma. Další spolupráci a její cenu s vámi terapeut probere na konzultaci.": [27, 46, 83, 95, 120], "h3:Potřebuju žádanku od lékaře?": [20], "h3:Už jsem hubnul/a mnohokrát. Má to smysl?": [16], "p:Terapeut se nejdřív zeptá, co nefungovalo a proč, a plán postaví podle toho, jak žijete.": [11, 43, 51, 80], "p:Chcete se objednat? Nejrychlejší je formulář vybrané poradny. Terapeut se vám ozve s volnými termíny.": [9, 73, 84], "p:Každá poradna má vlastní formulář i telefon. Objednávky nevyřizujeme přes centrální e-mail.": [35], "p:Média, spolupráce, fakturace a ostatní dotazy": [30], "b:Česko bez nadváhy s.r.o.": [9], "p:IČ: 24614076Zapsáno: C 444173 vedená u Městského soudu v Praze": [38, 56], "p:Vystudovaní nutriční terapeuti, kteří vás vyslechnou a provedou hubnutím bez doplňků a bez hladu.": [54, 76, 86, 90], "p:Systematická prevence nadváhy a obezity prostřednictvím sítě specializovaných nutričních poraden po celé České republice, ve kterých pracují vystudovaní nutriční terapeuti s dlouhodobou praxí.": [31, 99, 124, 173], "p:Česko bez nadváhy je dlouhodobý projekt zaměřený na prevenci, podporu zdravého životního stylu a dostupnou odbornou péči. Vzniká jako odpověď na rostoucí výskyt nadváhy a obezity v české populaci.": [9, 51, 96, 144, 170, 180], "span:od tohoto roku se Martin věnuje hubnutí": [2, 17], "span:k síti poraden": [1], "p:Nadváha není selhání jednotlivce. Proto nikoho nesoudíme a netlačíme.": [58], "p:Martin Spilka se jako nutriční specialista věnuje hubnutí od roku 2000. Z jeho praxe vznikla metodika, kterou dnes předáváme terapeutům v celé síti.": [16, 60, 73, 137], "p:Česko bez nadváhy buduje a provozuje síť vlastních nutričních poraden. Všechny fungují pod jednou značkou a podle stejných odborných postupů a pracují v nich jen vystudovaní nutriční terapeuti s dlouhodobou praxí. Hledáme řešení, které se dá zvládnout a vydrží, ne rychlý výsledek na pár týdnů.": [9, 26, 90, 107, 142, 152, 161, 194, 238, 253, 283], "p:Každého terapeuta vybíráme v několika kolech pohovorů.": [28], "h3:Jídelníček na míru, bez hladu": [13, 23], "h3:Měříme tuk a obvody": [12], "p:Ne jen kila. Rychlý pokles na váze bývá voda a svaly.": [6, 29, 46], "h3:Žádné doplňky ani injekce": [17], "p:Fungují na chvíli. My chceme, abyste jíst uměli sami.": [10], "span:Poradna v každém": [9], "p:Chceme, aby odbornou pomoc s hubnutím měl každý blízko domova. Bez zázračných řešení, za kterými bychom si nemohli stát.": [28, 88], "dd:poraden pod jednou značkou": [11], "p:Krok 1 ze 2": [9], "p:Vyberte poradnu. V dalším kroku vyplníte jméno a telefon a terapeut se vám ozve s volnými termíny.": [18, 48, 58, 70, 81], "p:Úvodní konzultace 290 Kč · se žádankou od lékaře zdarma": [21, 29, 41], "p:Krok 2 ze 2": [9], "h2:Už jen jméno a telefon": [6, 14], "p:Zabere to půl minuty. Pak se vám ozve terapeut z vybrané poradny.": [28, 48], "small:290 Kč · se žádankou od lékaře zdarma": [3, 11, 23], "label:Jméno a příjmení": [7], "p:Ozveme se jen kvůli termínu.": [9, 13], "label:E-mail pro dotazník": [10], "textarea:Mám zájem se k Vám objednat na úvodní konzultaci. Prosím, kontaktujte mě s nabídkou volných termínů. Děkuji.": [12, 14, 30, 74], "b:Mám žádanku od lékaře": [14], "li:Ozveme se do 24 hodin v pracovní dny": [9, 12, 23], "p:Poradny najdete většinou přímo v poliklinikách. Vyberte tu, kam to máte nejblíž, a my se vám ozveme.": [32, 82, 85, 88], "span:Žádné doplňky, léky ani injekce": [23], "span:Jídelníček, u kterého nemáte hlad": [13], "span:Všech 13 poraden v Česku": [8, 18], "p:3 poradny": [1], "span:v Jihočeském kraji": [1], "p:Adresa, spojení a terapeut každé poradny. Vybranou vám doplníme do formuláře nahoře.": [17, 66], "p:MHD: Bus 5, 9, 14, 59 – Vltava střed": [21], "p:MHD: zastávka MHD do 5 minut pěšky": [20, 22], "a:Poliklinika u sv. Anny": [13], "p:MHD: Bus – sídliště U Nádraží": [8, 21], "span:na úvodní konzultaci": [2], "small:Dotazník o jídle": [10], "h3:Změříme vás na analyzátoru": [14], "p:Tuk, svaly a voda v těle. Výsledek je víc než číslo na váze.": [12, 19, 45, 54], "h3:Projdeme stravu a režim": [17], "p:Z dotazníku, který vyplníte předem, najdeme hlavní chyby.": [1], "p:Řekneme vám, jak bude hubnutí s námi vypadat a co vás čeká.": [16, 31, 46], "dd:45 minut": [2], "dt:S sebou": [1], "dd:žádanku od lékaře, pokud ji máte": [10], "p:Poradna je v Brně, přímo v Poliklinice Kuklenská. Vyplňte formulář a terapeut se vám ozve.": [12, 26, 68, 80], "p:1 poradna": [1], "span:v Jihomoravském kraji": [1], "p:Detail poradny: terapeut, fotky, jak se k nám dostanete.": [36, 39, 41], "p:MHD: Tram 8 a 9, bus 64 – Geislerova": [13, 23], "p:Poradna je v Jihlavě, v Domě zdraví. Vyplňte formulář a terapeut se vám ozve.": [12, 23, 55, 67], "span:v Kraji Vysočina": [1], "p:MHD: Trolejbus B, H – Dům zdraví": [19], "p:Poradna je v Prostějově, na Žižkově náměstí. Vyplňte formulář a terapeut se vám ozve.": [12, 27, 63, 75], "span:v Olomouckém kraji": [1], "p:Poradna je v Plzni, přímo v Poliklinice Slovany. Vyplňte formulář a terapeut se vám ozve.": [12, 27, 67, 79], "span:v Plzeňském kraji": [1], "p:MHD: Bus 29, 30 – Poliklinika Slovany · tram 2 – Radnice Slovany": [15, 46], "p:6 poraden": [1], "span:v Praze": [1], "p:MHD: Metro B – Náměstí Republiky · tram 3, 8, 14, 24 – Bílá labuť": [12, 52], "p:MHD: Bus 135, 136, 138, 170, 213 – Lešanská": [32], "p:MHD: Bus 108, 164, 216 – Poliklinika Petřiny · tram 1, 2, 7, 18 – Vojenská nemocnice": [22, 63], "p:Praha 8 – Kobylisy": [7], "p:MHD: Tram 1, 10, 25 – Střelničná · bus 102, 166": [19], "p:MHD: Bus 155, 228 – Poliklinika Malešice": [17], "p:MHD: Metro B – Černý Most nebo Rajská zahrada": [12], "p:Pomůžeme vám zhubnout zdravě, bez hladovění a bez prodeje zázračných doplňků.": [33, 45, 49], "span:poraden v ČR": [9], "p:Nejdřív si vás poslechnu a zjistím, co vám dosud nefungovalo. Jídelníček postavíme z jídel, která máte rádi, a na kontrolách ho spolu upravujeme.": [26, 84, 110, 113], "span:Jak to u nás": [8], "dd:hlavním vchodem, výtahem nahoru, poradna je vpravo od výtahu": [53], "dd:Tram 8 a 9, bus 64 – Geislerova": [8, 18], "dd:parkoviště u budovy": [12], "p:Nejrychlejší je formulář. Ozveme se vám.": [35], "dd:Bus 5, 9, 14, 59 – Vltava střed": [16], "a:Všechny poradny v Jihočeském kraji": [17], "dd:Trolejbus B, H – Dům zdraví": [14], "b:Poliklinika u sv. Anny, Jindřichův Hradec": [13], "b:Poliklinika u sv. Anny": [13], "span:Poliklinika u sv. Annysídl. U Nádraží 1098, Jindřichův Hradec1. patro, dveře 214": [13, 29], "dd:Bus – sídliště U Nádraží": [3, 16], "dd:Bus 29, 30 – Poliklinika Slovany · tram 2 – Radnice Slovany": [10, 41], "dd:mezi hotelem Imperial a OD Bílá labuť": [23], "dd:Metro B – Náměstí Republiky · tram 3, 8, 14, 24 – Bílá labuť": [7, 47], "a:Všechny poradny v Praze": [17], "span:Praha 8 – Kobylisy": [7], "a:Praha 8 – Kobylisy": [7], "dd:Bus 155, 228 – Poliklinika Malešice": [12], "dd:Metro B – Černý Most nebo Rajská zahrada": [7], "dd:Bus 135, 136, 138, 170, 213 – Lešanská": [27], "span:Poliklinika PetřinyStamicova 1968/21, Praha 62. patro, vpravo na konci chodby, dveře 214": [64], "dd:Bus 108, 164, 216 – Poliklinika Petřiny · tram 1, 2, 7, 18 – Vojenská nemocnice": [17, 58], "span:Nutriční poradna Praha 8 – Kobylisy": [24], "b:Poliklinika Čumpelíkova, Praha 8 – Kobylisy": [32], "dd:Praha 6, Praha 8 – Kobylisy, Praha 10": [16], "dd:Tram 1, 10, 25 – Střelničná · bus 102, 166": [14], "dd:zastávka MHD do 5 minut pěšky": [15, 17], "dd:boční vchod od autobusové zastávky, po schodech dolů (za zdravotnickými potřebami)": [14, 38, 56], "*:Praha 8 – Kobylisy": [7], "*:Poliklinika u sv. Anny": [13], "*:sídl. U Nádraží 1098": [7], "*:Najít nejbližší na mapě": [18], "*:O nás": [1], "*:Terapeut se vám ozve s nejbližšími volnými termíny. Teď se nemusíte o nic starat.": [11, 22, 58, 69], "*:Ozve se vám": [7], "*:Ozveme se s volnými termíny": [9, 11], "*:Filip Štěpánek se vám ozve do 24 hodin v pracovní dny a termín vyberete spolu. Číslo poradny: 777 151 284.": [17, 29, 40, 55], "*:Uložit číslo do kontaktů": [15], "*:Pak vám pošleme krátký dotazník o stravě a režimu a údaje k platbě.": [33, 42, 51, 59], "*:Přijdete na konzultaci": [11], "*:Žádanku od lékaře, pokud ji máte, a seznam léků, které berete. Na měření přijďte asi dvě hodiny po jídle.": [10, 35, 98], "*:Specializované nutriční poradny pro řešení nadváhy a obezity.": [35, 52], "*:Praha 4 – Poliklinika Spořilov": [7], "*:Praha 6 – Poliklinika Petřiny": [7], "*:Praha 8 – Kobylisy – Poliklinika Čumpelíkova": [7, 18], "*:Praha 10 – Poliklinika Malešice": [8], "*:Praha 14 – Poliklinika Černý Most": [8], "*:České Budějovice – Poliklinika Vltava": [16], "*:Tábor – Poliklinika Tábor": [5], "*:Jindřichův Hradec – Poliklinika u sv. Anny": [17, 33], "*:Plzeň – Poliklinika Slovany": [5], "*:Brno – Poliklinika Kuklenská": [4], "*:Česko bez nadváhy s.r.o.": [9], "*:© 2026 Česko bez nadváhy": [16], "*:Zhubněte s nutričním terapeutem.": [10], "*:Bez hladu, doplňků a injekcí.": [20], "*:Specializované nutriční poradny pro řešení nadváhy a obezity. Většinou přímo v poliklinice blízko vás.": [35, 52, 78], "*:nutričních poraden v 6 krajích": [20, 22], "*:290 Kč": [3], "*:se žádankou od lékaře zdarma": [2, 14], "*:13 poraden v 6 krajích. Kliknutím jdete rovnou do poradny a k objednání.": [2, 12, 14, 49, 59, 61], "*:Hubnutí s odborníkem, ne s prodavačem.": [9, 24, 26], "*:Ne prodejce ani kouč. V každé poradně sedí terapeut s vysokoškolským nebo vyšším odborným vzděláním.": [15, 23, 53], "*:Žádné doplňky, léky ani injekce": [23], "*:Nic vám nebudeme prodávat. Pracujeme s běžným jídlem, které si koupíte v obchodě.": [38, 72], "*:Tohle není dieta. Jídelníček je nastavený tak, aby tělo přestalo mít hlad, a přesto hubnete.": [76], "*:Nejste na to sami": [9], "*:Pravidelné kontroly a měření v poradně. A mezi nimi můžete terapeutovi kdykoli napsat.": [21, 30, 41], "*:„Nelíbím se sám sobě a nejsou mi věci.“": [11, 22], "*:„Jsem pořád unavená a chci se konečně naučit jíst.“": [21, 29], "*:„Zkoušel jsem doplňky. Váha se vrátila i s úroky.“": [30, 40, 42], "*:Terapeut vás nejdřív vyslechne. Ne obecný jídelníček ze šablony, ale plán podle toho, jak žijete.": [34, 55, 89], "*:Poradna Brno se ozve": [15], "*:s volnými termíny": [1], "*:Jídelníček na míru": [13], "*:Kontrola v poradně": [10], "*:Vyberete poradnu a pošlete formulář": [18], "*:Do 24 hodin se vám ozveme s volnými termíny a jeden si vyberete.": [14, 27, 45], "*:Vyslechneme vás, změříme na analyzátoru a projdeme vaši stravu a režim.": [27, 41, 64], "*:Jídelníček na míru a kontroly": [13, 20], "*:Jíte normální jídlo, nemáte hlad a na kontrolách vidíte, jak ubývá tuk.": [34, 37, 60], "*:Vyslechneme vás a zjistíme, co dosud nefungovalo": [17], "*:Změříme tuk, svaly a vodu na analyzátoru": [20, 28], "*:Projdeme vaši stravu a režim": [22], "*:Terapeut se vám ozve s volnými termíny.": [11, 22], "*:Skutečné výsledky lidí, kteří u nás hubli.": [31], "*:−12 kg": [3], "*:−9 cm": [2], "*:a −9 cm v pase za 5 měsíců": [4, 9, 17, 19], "*:Jana K., 46 let · Tábor": [11], "*:−18 kg": [3], "*:−14 cm": [3], "*:a −14 cm v pase za 8 měsíců": [5, 10, 18, 20], "*:Petr M., 52 let · Brno": [11], "*:−7 kg": [2], "*:−6 cm": [2], "*:a −6 cm v pase za 3 měsíce": [4, 9, 17], "*:Lucie D., 38 let · Praha 4 – Spořilov": [12, 26], "*:Metodika Martina Spilky, nutričního specialisty od roku 2000. Předáváme ji vystudovaným terapeutům, které pečlivě vybíráme.": [50], "*:Zakladatel Česko bez nadváhy": [20], "*:Otázky a odpovědi": [8], "*:Dáváte injekce nebo prášky na hubnutí?": [29], "*:Ne. Injekce ani léky nepředepisujeme a doplňky stravy neprodáváme. Hubnete s jídlem, které vám chutná, a naučíte se jíst tak, aby výsledek vydržel.": [15, 38, 76, 104, 115], "*:Ne. Nic vám nebudeme prodávat. Pracujeme s běžným jídlem, které si koupíte v obchodě.": [42, 76], "*:Úvodní konzultace stojí 290 Kč. Se žádankou od lékaře je zdarma. Další spolupráci a její cenu s vámi terapeut probere na konzultaci.": [27, 46, 83, 95, 120], "*:Potřebuju žádanku od lékaře?": [20], "*:Už jsem hubnul/a mnohokrát. Má to smysl?": [16], "*:Terapeut se nejdřív zeptá, co nefungovalo a proč, a plán postaví podle toho, jak žijete.": [11, 43, 51, 80], "*:Chcete se objednat? Nejrychlejší je formulář vybrané poradny. Terapeut se vám ozve s volnými termíny.": [9, 73, 84], "*:Každá poradna má vlastní formulář i telefon. Objednávky nevyřizujeme přes centrální e-mail.": [35], "*:Média, spolupráce, fakturace a ostatní dotazy": [30], "*:IČ: 24614076Zapsáno: C 444173 vedená u Městského soudu v Praze": [38, 56], "*:Vystudovaní nutriční terapeuti, kteří vás vyslechnou a provedou hubnutím bez doplňků a bez hladu.": [54, 76, 86, 90], "*:Systematická prevence nadváhy a obezity prostřednictvím sítě specializovaných nutričních poraden po celé České republice, ve kterých pracují vystudovaní nutriční terapeuti s dlouhodobou praxí.": [31, 99, 124, 173], "*:Česko bez nadváhy je dlouhodobý projekt zaměřený na prevenci, podporu zdravého životního stylu a dostupnou odbornou péči. Vzniká jako odpověď na rostoucí výskyt nadváhy a obezity v české populaci.": [9, 51, 96, 144, 170, 180], "*:od tohoto roku se Martin věnuje hubnutí": [2, 17], "*:k síti poraden": [1], "*:Nadváha není selhání jednotlivce. Proto nikoho nesoudíme a netlačíme.": [58], "*:Martin Spilka se jako nutriční specialista věnuje hubnutí od roku 2000. Z jeho praxe vznikla metodika, kterou dnes předáváme terapeutům v celé síti.": [16, 60, 73, 137], "*:Česko bez nadváhy buduje a provozuje síť vlastních nutričních poraden. Všechny fungují pod jednou značkou a podle stejných odborných postupů a pracují v nich jen vystudovaní nutriční terapeuti s dlouhodobou praxí. Hledáme řešení, které se dá zvládnout a vydrží, ne rychlý výsledek na pár týdnů.": [9, 26, 90, 107, 142, 152, 161, 194, 238, 253, 283], "*:Každého terapeuta vybíráme v několika kolech pohovorů.": [28], "*:Jídelníček na míru, bez hladu": [13, 23], "*:Měříme tuk a obvody": [12], "*:Ne jen kila. Rychlý pokles na váze bývá voda a svaly.": [6, 29, 46], "*:Žádné doplňky ani injekce": [17], "*:Fungují na chvíli. My chceme, abyste jíst uměli sami.": [10], "*:Poradna v každém": [9], "*:Chceme, aby odbornou pomoc s hubnutím měl každý blízko domova. Bez zázračných řešení, za kterými bychom si nemohli stát.": [28, 88], "*:poraden pod jednou značkou": [11], "*:Krok 1 ze 2": [9], "*:Vyberte poradnu. V dalším kroku vyplníte jméno a telefon a terapeut se vám ozve s volnými termíny.": [18, 48, 58, 70, 81], "*:Úvodní konzultace 290 Kč · se žádankou od lékaře zdarma": [21, 29, 41], "*:Krok 2 ze 2": [9], "*:Už jen jméno a telefon": [6, 14], "*:Zabere to půl minuty. Pak se vám ozve terapeut z vybrané poradny.": [28, 48], "*:290 Kč · se žádankou od lékaře zdarma": [3, 11, 23], "*:Jméno a příjmení": [7], "*:Ozveme se jen kvůli termínu.": [9, 13], "*:E-mail pro dotazník": [10], "*:Mám zájem se k Vám objednat na úvodní konzultaci. Prosím, kontaktujte mě s nabídkou volných termínů. Děkuji.": [12, 14, 30, 74], "*:Mám žádanku od lékaře": [14], "*:Ozveme se do 24 hodin v pracovní dny": [9, 12, 23], "*:Poradny najdete většinou přímo v poliklinikách. Vyberte tu, kam to máte nejblíž, a my se vám ozveme.": [32, 82, 85, 88], "*:Jídelníček, u kterého nemáte hlad": [13], "*:Všech 13 poraden v Česku": [8, 18], "*:v Jihočeském kraji": [1], "*:Adresa, spojení a terapeut každé poradny. Vybranou vám doplníme do formuláře nahoře.": [17, 66], "*:MHD: Bus 5, 9, 14, 59 – Vltava střed": [21], "*:MHD: zastávka MHD do 5 minut pěšky": [20, 22], "*:MHD: Bus – sídliště U Nádraží": [8, 21], "*:na úvodní konzultaci": [2], "*:Dotazník o jídle": [10], "*:Změříme vás na analyzátoru": [14], "*:Tuk, svaly a voda v těle. Výsledek je víc než číslo na váze.": [12, 19, 45, 54], "*:Projdeme stravu a režim": [17], "*:Z dotazníku, který vyplníte předem, najdeme hlavní chyby.": [1], "*:Řekneme vám, jak bude hubnutí s námi vypadat a co vás čeká.": [16, 31, 46], "*:45 minut": [2], "*:S sebou": [1], "*:žádanku od lékaře, pokud ji máte": [10], "*:Poradna je v Brně, přímo v Poliklinice Kuklenská. Vyplňte formulář a terapeut se vám ozve.": [12, 26, 68, 80], "*:v Jihomoravském kraji": [1], "*:Detail poradny: terapeut, fotky, jak se k nám dostanete.": [36, 39, 41], "*:MHD: Tram 8 a 9, bus 64 – Geislerova": [13, 23], "*:Poradna je v Jihlavě, v Domě zdraví. Vyplňte formulář a terapeut se vám ozve.": [12, 23, 55, 67], "*:v Kraji Vysočina": [1], "*:MHD: Trolejbus B, H – Dům zdraví": [19], "*:Poradna je v Prostějově, na Žižkově náměstí. Vyplňte formulář a terapeut se vám ozve.": [12, 27, 63, 75], "*:v Olomouckém kraji": [1], "*:Poradna je v Plzni, přímo v Poliklinice Slovany. Vyplňte formulář a terapeut se vám ozve.": [12, 27, 67, 79], "*:v Plzeňském kraji": [1], "*:MHD: Bus 29, 30 – Poliklinika Slovany · tram 2 – Radnice Slovany": [15, 46], "*:v Praze": [1], "*:MHD: Metro B – Náměstí Republiky · tram 3, 8, 14, 24 – Bílá labuť": [12, 52], "*:MHD: Bus 135, 136, 138, 170, 213 – Lešanská": [32], "*:MHD: Bus 108, 164, 216 – Poliklinika Petřiny · tram 1, 2, 7, 18 – Vojenská nemocnice": [22, 63], "*:MHD: Tram 1, 10, 25 – Střelničná · bus 102, 166": [19], "*:MHD: Bus 155, 228 – Poliklinika Malešice": [17], "*:MHD: Metro B – Černý Most nebo Rajská zahrada": [12], "*:Pomůžeme vám zhubnout zdravě, bez hladovění a bez prodeje zázračných doplňků.": [33, 45, 49], "*:poraden v ČR": [9], "*:Nejdřív si vás poslechnu a zjistím, co vám dosud nefungovalo. Jídelníček postavíme z jídel, která máte rádi, a na kontrolách ho spolu upravujeme.": [26, 84, 110, 113], "*:Jak to u nás": [8], "*:hlavním vchodem, výtahem nahoru, poradna je vpravo od výtahu": [53], "*:Tram 8 a 9, bus 64 – Geislerova": [8, 18], "*:parkoviště u budovy": [12], "*:Nejrychlejší je formulář. Ozveme se vám.": [35], "*:Bus 5, 9, 14, 59 – Vltava střed": [16], "*:Všechny poradny v Jihočeském kraji": [17], "*:Trolejbus B, H – Dům zdraví": [14], "*:Poliklinika u sv. Anny, Jindřichův Hradec": [13], "*:Poliklinika u sv. Annysídl. U Nádraží 1098, Jindřichův Hradec1. patro, dveře 214": [13, 29], "*:Bus – sídliště U Nádraží": [3, 16], "*:Bus 29, 30 – Poliklinika Slovany · tram 2 – Radnice Slovany": [10, 41], "*:mezi hotelem Imperial a OD Bílá labuť": [23], "*:Metro B – Náměstí Republiky · tram 3, 8, 14, 24 – Bílá labuť": [7, 47], "*:Všechny poradny v Praze": [17], "*:Bus 155, 228 – Poliklinika Malešice": [12], "*:Metro B – Černý Most nebo Rajská zahrada": [7], "*:Bus 135, 136, 138, 170, 213 – Lešanská": [27], "*:Poliklinika PetřinyStamicova 1968/21, Praha 62. patro, vpravo na konci chodby, dveře 214": [64], "*:Bus 108, 164, 216 – Poliklinika Petřiny · tram 1, 2, 7, 18 – Vojenská nemocnice": [17, 58], "*:Nutriční poradna Praha 8 – Kobylisy": [24], "*:Poliklinika Čumpelíkova, Praha 8 – Kobylisy": [32], "*:Praha 6, Praha 8 – Kobylisy, Praha 10": [16], "*:Tram 1, 10, 25 – Střelničná · bus 102, 166": [14], "*:zastávka MHD do 5 minut pěšky": [15, 17], "*:boční vchod od autobusové zastávky, po schodech dolů (za zdravotnickými potřebami)": [14, 38, 56]};
const SKIP = /^(SCRIPT|STYLE|svg|TEMPLATE|NOSCRIPT)$/i;
for (const el of document.body.querySelectorAll('*')) {
  if (SKIP.test(el.nodeName) || el.closest('svg')) continue;
  const tc = el.textContent; if (tc.length < 3 || tc.length > 700) continue;
  const nodes = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('script,style,svg,template,noscript') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  let n; while ((n = tw.nextNode())) nodes.push(n);
  // normalizovaný text: běh bílých znaků = jedna mezera; ke každé mezeře klíče si pamatovat znaky běhu
  let key = '', runs = [], cur = null;
  for (const t of nodes) for (let i = 0; i < t.data.length; i++) {
    const ch = t.data[i];
    if (/[\s\u00a0]/.test(ch)) { if (!cur) { cur = []; if (key) { runs.push([key.length, cur]); key += ' '; } } cur.push([t, i]); }
    else { cur = null; key += ch; }
  }
  key = key.replace(/ $/, '');
  const pos = M[el.nodeName.toLowerCase() + ':' + key] || M['*:' + key]; if (!pos) continue;
  const edits = new Map();
  for (const p of pos) { const r = runs.find(x => x[0] === p); if (!r) continue;
    r[1].forEach(([t, i], k) => { if (!edits.has(t)) edits.set(t, []); edits.get(t).push([i, k === 0 ? '\u00a0' : '']); }); }
  edits.forEach((list, t) => { let d = t.data.split(''); list.forEach(([i, c]) => { d[i] = c; }); t.data = d.join(''); });
}
}

// ---- vlna (CMS, právní text) ----
{
document.querySelectorAll('.w-dyn-item, .w-richtext, .section_legal, .section_vyber, .section_dalsi').forEach(box => {
  const tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode; if (t.parentElement.closest('script,style,svg')) continue;
    /* (?=\S|$): i „a “ na konci uzlu, když další slovo začíná v sousedním spanu (Lumír: „a −8 cm“) */
    const re = /(^|[\s(„])([vszkouaiVSZKOUAI]) (?=\S|$)/g, v = t.data.replace(re, '$1$2\u00a0').replace(re, '$1$2\u00a0'); /* 2×: „a v těle“ */
    if (v !== t.data) t.data = v; }
});
/* Právní text: na konci řádku nezůstanou ani delší předložky (na, ze, od…) */
document.querySelectorAll('.section_legal').forEach(box => {
  const tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode, v = t.data.replace(/(^|[\s(„])(na|do|od|za|po|ze|ve|ke|ku|pro|při|bez|nad|pod|před) (?=\S|$)/gi, '$1$2\u00a0');
    if (v !== t.data) t.data = v; }
});
}

// ---- webflow/js/map.js ----
{
// Česko bez nadváhy · komponenta Map · skutečná mapa (Vašek 1. 12.: „asi potřebujeme reálnou, jako má osmo“)
// MapLibre GL + OpenFreeMap (bez klíče). Pro Webflow lze vyměnit za Mapbox GL (stejné API) s tokenem na účtu OFS.
// Data jako v CMS: Oblasti → Poradny (název, adresa, poloha). Názvy a pořadí podle schválených wireframů.
// Polohy 1. 12. ověřené podle adres (Mapbox Geocoding + OpenStreetMap; Poliklinika Vltava jen OSM). Vašek: „něco jiného v adrese a něco jiného na mapě“.
// Webflow: kraje a poradny skládá z CMS webflow/js/cms.js (window.CBN_REGIONS), tady se už nedefinují.
window.CBN_REGIONS = window.CBN_REGIONS || [];

// Hledání míst bez Mapboxu: tabulka obcí a všech PSČ (webflow/mista.json, skládá ji webflow/mista.py) leží vedle skriptu
// a stáhne se až při prvním hledání. Když se nestáhne, zůstane krátký seznam měst (TOWNS).
const CBN_MISTA_URL = ((document.currentScript || {}).src || '').replace(/[^/]*$/, '') + 'mista.json';
let CBN_MISTA = null;
const cbnMista = () => CBN_MISTA || (CBN_MISTA = fetch(CBN_MISTA_URL).then(r => r.ok ? r.json() : null).catch(() => null).then(d => { if (!d) CBN_MISTA = null; return d; }));
document.addEventListener('focusin', e => { if (e.target.closest && e.target.closest('[data-map-find],[data-pick-find]')) cbnMista(); }, { once: true });

// Město nebo PSČ → poloha. Mimo komponentu mapy, protože ho používá i /objednat, kde mapa není (v8.js, [data-pick-find]).
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const TOWNS = { praha: [50.08, 14.43], brno: [49.195, 16.61], ostrava: [49.835, 18.29], plzen: [49.747, 13.378], liberec: [50.767, 15.056], olomouc: [49.594, 17.251], 'ceske budejovice': [48.975, 14.474], 'hradec kralove': [50.209, 15.833], pardubice: [50.038, 15.779], zlin: [49.226, 17.667], jihlava: [49.396, 15.591], tabor: [49.414, 14.658], pisek: [49.309, 14.148], pelhrimov: [49.431, 15.223], 'jindrichuv hradec': [49.144, 15.003], prostejov: [49.472, 17.107], kladno: [50.147, 14.103] };
const mestoZ = raw => { const q = norm(raw); const k = TOWNS[q] ? q : q.length > 2 && Object.keys(TOWNS).find(t => t.startsWith(q)); return k ? { ll: TOWNS[k], name: raw.trim(), sub: '' } : null; };
const local = async raw => {
  const t = await cbnMista(), cisla = raw.replace(/\s/g, ''), q = norm(raw).replace(/-/g, ' ');
  if (!t) return mestoZ(raw);
  const zPsc = p => ({ ll: [p[2], p[3]], name: p[1], sub: `PSČ ${p[0].slice(0, 3)} ${p[0].slice(3)}`, odhad: !!p[4] });
  if (/^\d+$/.test(cisla)) { if (cisla.length < 3 || cisla.length > 5) return null;
    const p = t.psc.find(p => p[0] === cisla) || t.psc.find(p => p[0].startsWith(cisla.slice(0, 3))); return p ? zPsc(p) : null; }
  const n = x => norm(x).replace(/-/g, ' '), zObce = m => ({ ll: [m[1], m[2]], name: m[0], sub: m[0] === 'Praha' ? '' : t.kraje[m[3]] });
  const presne = t.mesta.filter(m => n(m[0]) === q);
  // stejnojmenné obce: město, které má vlastní hlavní poštu (PSČ končí 01), jinak první
  if (presne.length) return zObce(presne.find(m => t.psc.some(p => p[0].endsWith('01') && p[2] === m[1] && p[3] === m[2])) || presne[0]);
  const posta = t.psc.find(p => n(p[1]) === q); if (posta) return { ...zPsc(posta), sub: '' };
  const m = mestoZ(raw); if (m) { const c = t.mesta.find(x => n(x[0]).startsWith(q) && Math.abs(x[1] - m.ll[0]) < 0.05 && Math.abs(x[2] - m.ll[1]) < 0.05); return c ? zObce(c) : m; }
  return q.length > 2 ? (c => c ? zObce(c) : null)(t.mesta.filter(m => n(m[0]).startsWith(q)).sort((a, b) => a[0].length - b[0].length)[0]) : null; };
window.CBN_NAJDI = async raw => local(raw);

// Skloňování názvů míst (Vašek 1. 12.: „místo 14 km od místa Vysoký Újezd, by bylo 14 km od Vysokého Újezdu“).
// Pravidla pro běžné tvary (přídavné jméno + podstatné, -ice, -ec, -ov, -ín, -a, -o); co nepozná, vrátí null a text zůstane bez skloňování.
// Pro výrobu: vlastní tabulka PSČ → obec i s 2. a 3. pádem (bez poplatků za Geocoding).
window.CBN_CASE = (() => {
  const PREP = /^(nad|pod|u|v|ve|na|při|za)$/i;
  const noun = (w, c) => { // c: 'g' 2. pád, 'd' 3. pád; vrací [tvar, rod: m|f|n|p]
    if (/\d/.test(w)) return [w, null];
    if (/ice$/.test(w)) return [c === 'g' ? w.slice(0, -1) : w.slice(0, -1) + 'ím', 'p'];
    if (/ec$/.test(w)) return [c === 'g' ? w.slice(0, -2) + 'ce' : w.slice(0, -2) + 'ci', 'm'];
    if (/any$/.test(w)) return [c === 'g' ? w.slice(0, -1) : w.slice(0, -1) + 'ům', 'p'];
    if (/isy$/.test(w)) return [c === 'g' ? w.slice(0, -1) : w.slice(0, -1) + 'ům', 'p'];
    if (/eň$/.test(w)) return [w.slice(0, -2) + (c === 'g' ? 'ně' : 'ni'), 'f'];
    if (/ň$/.test(w)) return [w + (c === 'g' ? 'ě' : 'i'), 'f'].map((x, i) => i ? x : x.replace(/ňě$/, 'ně').replace(/ňi$/, 'ni'));
    if (/(c|av|ev)$/.test(w)) return [w + (c === 'g' ? (/c$/.test(w) ? 'e' : 'i') : 'i'), 'f'];
    if (/í$/.test(w)) return [w, 'n'];
    if (/ek$/.test(w)) return [w.slice(0, -2) + 'ku', 'm'];
    if (/(ov|ín|ín|ník)$/.test(w)) return [w + (c === 'g' ? 'a' : 'u'), 'm'];
    if (/[bcčdďfghjklmnňprřsštťvzž]$/.test(w)) return [w + 'u', 'm'];
    if (/a$/.test(w)) { if (c === 'g') return [w.slice(0, -1) + (/[cčjřšžď]a$/.test(w) ? 'e' : 'y'), 'f'];
      const b = w.slice(0, -1); return [/h$/.test(b) ? b.slice(0, -1) + 'ze' : /ch$/.test(b) ? b.slice(0, -2) + 'še' : /k$/.test(b) ? b.slice(0, -1) + 'ce' : /r$/.test(b) ? b.slice(0, -1) + 'ře' : /[lszcčšžřj]$/.test(b) ? b + 'e' : b + 'ě', 'f']; }
    if (/o$/.test(w)) return [w.slice(0, -1) + (c === 'g' ? 'a' : 'u'), 'n'];
    return null; };
  const adj = (w, c, g) => {
    if (/ý$/.test(w)) return w.slice(0, -1) + (c === 'g' ? 'ého' : 'ému');
    if (/á$/.test(w)) return w.slice(0, -1) + 'é';
    if (/é$/.test(w)) return g === 'p' ? w.slice(0, -1) + (c === 'g' ? 'ých' : 'ým') : w.slice(0, -1) + (c === 'g' ? 'ého' : 'ému');
    if (/í$/.test(w)) return g === 'f' ? w : g === 'p' ? w + (c === 'g' ? 'ch' : 'm') : w + (c === 'g' ? 'ho' : 'mu');
    if (/ův$/.test(w)) return w.slice(0, -2) + (c === 'g' ? 'ova' : 'ovu');
    if (/ova$/.test(w)) return w.slice(0, -1) + (c === 'g' ? 'y' : 'ě');
    if (/ovo$/.test(w)) return w.slice(0, -1) + (c === 'g' ? 'a' : 'u');
    return null; };
  const decline = (name, c) => {
    if (!name) return null;
    const [head, ...rest] = name.split(','); const words = head.trim().split(/\s+/);
    let stop = words.findIndex((w, i) => i > 0 && PREP.test(w)); if (stop < 0) stop = words.length;
    const core = words.slice(0, stop), tail = words.slice(stop);
    let ni = core.length - 1; while (ni > 0 && /^\d+$/.test(core[ni])) ni--;
    // „Hradec Králové“: podstatné jméno je první slovo
    if (ni > 0 && /é$/.test(core[ni]) && !/[áéíý]$|ův$|ova$|ovo$/.test(core[0])) ni = 0;
    const n = noun(core[ni], c); if (!n) return null;
    const out = core.map((w, i) => i === ni ? n[0] : i < ni ? adj(w, c, n[1]) : w);
    if (out.some(w => w === null)) return null;
    return [...out, ...tail].join(' ') + (rest.length ? ',' + rest.join(',') : ''); };
  return { gen: n => decline(n, 'g'), dat: n => decline(n, 'd') };
})();

// Mapa česky (Vašek 28. 12. 2026: „jsou tam české názvy měst, ale je tam třeba Prague, nebo Czechia“): styl OpenFreeMap dává přednost
// name_en, dlaždice přitom nesou i name:cs. Cizí místo bez českého názvu zůstane v místním jazyce latinkou. Texty ovládání jdou přes locale.
const CBN_LOCALE = { 'Map.Title': 'Mapa poraden', 'Marker.Title': 'Značka na mapě', 'NavigationControl.ZoomIn': 'Přiblížit', 'NavigationControl.ZoomOut': 'Oddálit',
  'AttributionControl.ToggleAttribution': 'Zdroje mapy', 'AttributionControl.MapFeedback': 'Nahlásit chybu v mapě', 'LogoControl.Title': 'Logo MapLibre', 'Popup.Close': 'Zavřít',
  'CooperativeGesturesHandler.WindowsHelpText': 'Mapu přiblížíte kolečkem myši se stisknutou klávesou Ctrl', 'CooperativeGesturesHandler.MacHelpText': 'Mapu přiblížíte posouváním se stisknutou klávesou ⌘',
  'CooperativeGesturesHandler.MobileHelpText': 'Mapu posunete dvěma prsty' };
const CBN_CESKY = map => map.on('style.load', () => map.getStyle().layers.forEach(l => { // style.load: ještě před prvním vykreslením, anglický název neproblikne
  if (/"name:latin"/.test(JSON.stringify((l.layout || {})['text-field'] || ''))) map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:cs'], ['get', 'name:latin'], ['get', 'name']]); }));
const CBN_TINT = map => map.on('load', () => { // světlý styl dobarvený do modré značky
  map.getStyle().layers.forEach(l => {
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', '#f4f6fd');
      else if (/water/.test(l.id) && l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', '#c9d4ff');
      else if (/water/.test(l.id) && l.type === 'line') map.setPaintProperty(l.id, 'line-color', '#b9c8ff');
      else if (/park|landcover|landuse/.test(l.id) && l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', '#eaeff9');
      else if (/boundary/.test(l.id) && l.type === 'line') map.setPaintProperty(l.id, 'line-color', '#9fb0ea');
      else if (/poi|transit/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    } catch (e) {}
  });
});
// Citace podkladů jen jako malé „i“ (Vašek 1. 12.: „čím míň externího brandingu, tím líp“); logo Mapboxu podmínky vyžadují.
// „Data from“ dodává poskytovatel dlaždic; přepíše se dřív, než citaci vykreslí ovládací prvek (proto posluchač před addControl).
const CBN_ATTR = (GL, map) => map.on('sourcedata', e => { if (e.sourceDataType === 'metadata' && e.source && map.getSource(e.sourceId)?.attribution) { const z = map.getSource(e.sourceId); z.attribution = z.attribution.replace('Data from', 'Data z'); } }).addControl(new GL.AttributionControl({ compact: true, customAttribution: 'Místa: GeoNames' }), 'bottom-right');

const CBN_MAP_INIT = (GL, STYLE, root) => {
  root = root || document.querySelector('[data-map]'); if (!root) return;
  const HREF = root.dataset.href || '#';
  const emit = () => document.dispatchEvent(new CustomEvent('cbn:state', { detail: S }));
  const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Jen oblasti, které mají na mapě aspoň jednu poradnu: nová oblast z panelu bez polohy by jinak shodila celou mapu (střed NaN).
  // Přiblížení vždy podle poraden (fitBounds, nejvýš 12); „Mapa: střed“ a „Mapa: přiblížení“ z CMS mapa nepoužívá.
  const R = window.CBN_REGIONS.filter(r => r.list.length), ALL = [];
  R.forEach(r => { r.items = r.list.map(([n, a, lat, lon]) => { const o = { n, a, lat, lon, r }; ALL.push(o); return o; });
    r.c = [r.items.reduce((s, o) => s + o.lon, 0) / r.items.length, r.items.reduce((s, o) => s + o.lat, 0) / r.items.length]; });
  const word = n => n === 1 ? 'poradna' : n < 5 ? 'poradny' : 'poraden';
  const CZ = [[12.09, 48.55], [18.86, 51.06]];
  // Režimy: bez výběru = kraje s počtem · kraj = poradny kraje · hledání (PSČ, místo, poloha) = všechny poradny podle vzdálenosti
  // Vašek 1. 12.: „chci vidět, že to ví, že jsem ve Vysokém újezdu a vyjede mi to seznam ordinací podle vzdálenosti … nezajímá mě už vlastně kraj - jenom jako info v adrese“
  const S = { act: null, foc: null, you: null, place: null, sel: null, all: false };
  const byDist = () => [...ALL].sort((a, b) => a.d - b.d);
  const ordered = r => S.you ? [...r.items].sort((a, b) => a.d - b.d) : r.items;
  const ARROW = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // Karta hledání leží na mapě (Vašek 1. 12.): výsledky se centrují do volné části vpravo od karty, ne pod kartu.
  const panel = root.querySelector('.map_panel');
  const pad = base => { const p = { top: base, bottom: base, left: base, right: base };
    if (panel && getComputedStyle(panel).position === 'absolute') { p.left = panel.offsetLeft + panel.offsetWidth + base; p.right = base + 140; } // vpravo místo na jména u teček
    return p; };
  const map = new GL.Map({ container: root.querySelector('.map_canvas'), style: STYLE, bounds: CZ, fitBoundsOptions: { padding: pad(40) }, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: false, language: 'cs', locale: CBN_LOCALE });
  map.addControl(new GL.NavigationControl({ showCompass: false }), 'top-right'); CBN_ATTR(GL, map);
  CBN_TINT(map); CBN_CESKY(map);
  // nápověda k přiblížení uprostřed volné části mapy, ne pod kartou hledání
  map.on('cooperativegestureprevented', () => { const n = root.querySelector('.maplibregl-cooperative-gesture-screen'); if (n) n.style.paddingLeft = pad(16).left + 'px'; });

  // značky: kraje s počtem (bez výběru), tečky poraden (kraj nebo hledání), „vy“
  const regionMk = R.map(r => { const el = document.createElement('button'); el.type = 'button'; const n = r.items.length, k = matchMedia('(max-width:767px)').matches ? .7 : 1, s = Math.round((n >= 6 ? 64 : n >= 3 ? 54 : 44) * k);
    el.className = 'map_cluster'; el.style.width = el.style.height = s + 'px'; el.textContent = n; el.setAttribute('aria-label', `${n} ${word(n)}: ${r.name}`); /* jméno začíná viditelným číslem (axe label-content-name-mismatch) */
    el.addEventListener('click', e => { e.stopPropagation(); pick(r.id); });
    return { r, mk: new GL.Marker({ element: el }).setLngLat(r.c) }; });
  let pinMk = [], youMk = null;
  const pins = () => S.you ? ALL : S.act ? R.find(r => r.id === S.act).items : [];
  const drawMarkers = () => {
    regionMk.forEach(({ r, mk }) => { if (S.you || r.id === S.act) mk.remove(); else mk.addTo(map); });
    pinMk.forEach(m => m.remove()); pinMk = [];
    pins().forEach(o => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'map_pin' + ((S.sel || S.foc) === o ? ' is-active' : ''); el.setAttribute('aria-label', o.n);
      // jméno u tečky: v kraji u všech, po hledání u 3 nejbližších, jinak při najetí (Vašek 1. 12.: „aspoň … jméno pobočky pro lepší orientaci“)
      const named = S.act || (S.you && byDist().indexOf(o) < 3) || S.sel === o; el.innerHTML = `<span class="map_pin_label${named ? ' is-shown' : ''}">${o.n}</span>`;
      el.addEventListener('click', e => { e.stopPropagation(); select(o); }); el.addEventListener('pointerenter', () => { if (!S.sel) focus(o, true); });
      o.el = el; pinMk.push(new GL.Marker({ element: el }).setLngLat([o.lon, o.lat]).addTo(map));
    });
    if (youMk) youMk.remove(); youMk = null;
    if (S.you) { const el = document.createElement('div'); el.className = 'map_you'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Vaše místo'); youMk = new GL.Marker({ element: el }).setLngLat([S.you[1], S.you[0]]).addTo(map); }
  };
  const fly = () => {
    const opt = { padding: pad(70), duration: STILL ? 0 : 900, maxZoom: 12 };
    if (!S.act && !S.you) { map.fitBounds(CZ, { ...opt, padding: pad(40) }); return; }
    const pts = S.you ? [[S.you[1], S.you[0]], ...byDist().slice(0, 3).map(o => [o.lon, o.lat])] : R.find(r => r.id === S.act).items.map(o => [o.lon, o.lat]);
    const b = pts.reduce((b, p) => b.extend(p), new GL.LngLatBounds(pts[0], pts[0])); map.fitBounds(b, opt);
  };

  // seznam vedle mapy
  const list = root.querySelector('.map_list');
  const kmTxt = d => d < 2 ? 'do 2 km' : `${S.place?.odhad ? 'asi ' : ''}${Math.round(d)} km`; /* odhad = poloha PSČ podle okolních PSČ (mista.py) */
  const fromTxt = () => { const n = S.place?.name; if (!n || n === 'vaše poloha') return 'vaší polohy'; const g = window.CBN_CASE.gen(n); return g || `místa ${n}`; };
  const toTxt = () => { const n = S.place?.name; if (!n || n === 'vaše poloha') return 'vaší poloze'; const d = window.CBN_CASE.dat(n); return d ? `k ${d}` : `k místu ${n}`; };
  const card = o => `<article class="map_row${S.foc === o ? ' is-active' : ''}" data-k="${ALL.indexOf(o)}" tabindex="0"><span class="map_row_name">${o.n}</span><span class="map_row_addr">${o.a}${S.you ? ` · ${o.r.name}` : ''}</span>${S.you ? `<span class="map_row_dist">${kmTxt(o.d)}</span>` : ''}</article>`;
  const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  // horní lišta karty: o krok zpět (popisek říká kam) a zrušit celé hledání
  const bar = (back, cancel) => `<div class="map_bar">${back ? `<button type="button" class="map_back" data-back>${BACK}<span>${back}</span></button>` : '<span></span>'}${cancel ? `<button type="button" class="map_cancel" data-cancel>Zrušit${X}</button>` : ''}</div>`;
  const drawList = () => {
    // po výběru (hledání, kraj, tečka) se pole hledání schová: člověk si vybral, věříme mu (Vašek 1. 12.)
    if (panel) panel.classList.toggle('is-result', !!(S.you || S.act || S.sel));
    if (S.sel) { // klik na tečku nebo řádek: jen vybraná poradna
      const o = S.sel, rr = S.act && R.find(x => x.id === S.act);
      list.innerHTML = bar(S.you ? `Nejblíž ${toTxt()}` : rr ? `${rr.name}: ${rr.items.length} ${word(rr.items.length)}` : 'Všechny kraje', !!(S.you || S.act))
        + `<div class="map_pick"><h3 class="heading-style-h4">${o.n}</h3><p class="map_pick_addr">${o.a}</p>${S.you ? `<p class="map_pick_dist">${kmTxt(o.d)} od ${fromTxt()}</p>` : ''}<a class="button" href="${((window.CBN_PORADNY || []).find(x => x.name === o.n) || {}).href || HREF}">Pokračovat k objednání${ARROW}</a><p class="map_pick_hint">Kontakt vyplníte až na stránce poradny.</p></div>`;
      list.querySelector('[data-back]').addEventListener('click', () => { S.sel = null; drawMarkers(); drawList(); scrollCard(o); });
      list.querySelector('[data-cancel]')?.addEventListener('click', clear);
      list.scrollTop = 0; return;
    }
    if (S.you) {
      const p = S.place || { name: 'vaše poloha', sub: '' };
      const rows = S.all ? byDist() : byDist().slice(0, 5);
      list.innerHTML = `<div class="map_head"><div class="map_bar is-title"><h3 class="heading-style-h4">Nejblíž ${toTxt()}</h3><button type="button" class="map_cancel" data-cancel>Zrušit${X}</button></div><p class="text-size-small text-color-muted">${p.sub ? `${p.sub} · ` : ''}vzdušnou čarou</p></div><div class="map_rows">${rows.map(card).join('')}</div>${S.all ? '' : `<button type="button" class="text-link" data-all style="align-self:flex-start;border:0">Zobrazit všech ${ALL.length} poraden</button>`}`;
      list.querySelector('[data-cancel]').addEventListener('click', clear);
      list.querySelector('[data-all]')?.addEventListener('click', () => { S.all = true; drawList(); });
    } else if (!S.act) {
      list.innerHTML = `<h3 class="heading-style-h4">Nebo vyberte kraj</h3><div>${R.map(r => `<button type="button" class="list_row" data-r="${r.id}" style="padding:12px 0"><span class="text-size-regular text-weight-semibold" style="grid-column:1/11">${r.name}</span><span class="text-size-regular text-color-accent text-weight-semibold" style="grid-column:11/13;justify-self:end">${r.items.length}</span></button>`).join('')}</div>`;
      list.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => pick(b.dataset.r)));
      return;
    } else {
      const r = R.find(x => x.id === S.act), n = r.items.length;
      list.innerHTML = bar('Všechny kraje', false) + `<div class="map_head"><h3 class="heading-style-h4">${r.name}</h3><p class="text-size-small text-color-muted">${n} ${word(n)}</p></div><div class="map_rows">${r.items.map(card).join('')}</div>`;
      list.querySelector('[data-back]').addEventListener('click', () => pick(null));
    }
    list.querySelectorAll('.map_row[data-k]').forEach(c => { c.addEventListener('pointerenter', () => focus(ALL[c.dataset.k])); c.addEventListener('click', () => select(ALL[c.dataset.k])); c.addEventListener('keydown', e => { if (e.key === 'Enter') select(ALL[c.dataset.k]); }); });
    list.scrollTop = 0;
  };
  const render = () => { drawMarkers(); drawList(); fly(); emit(); };
  const pick = id => { S.act = id; S.sel = null; S.all = false; S.you = null; S.place = null; S.foc = id ? R.find(r => r.id === id).items[0] : null; render(); if (out) out.innerHTML = ''; };
  const clear = () => { S.you = null; S.place = null; S.act = null; S.foc = null; S.sel = null; render(); if (out) out.innerHTML = ''; document.querySelectorAll('[data-map-find] input').forEach(i => i.value = ''); };
  const scrollCard = o => { const c = list.querySelector(`.map_row[data-k="${ALL.indexOf(o)}"]`); if (!c || list.scrollHeight <= list.clientHeight + 4) return;
    list.scrollTo({ top: c.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop - 16, behavior: STILL ? 'auto' : 'smooth' }); };
  const focus = (o, scroll) => { S.foc = o;
    pinMk.forEach(m => m.getElement().classList.toggle('is-active', m.getElement() === o.el));
    list.querySelectorAll('.map_row').forEach(c => c.classList.toggle('is-active', ALL[c.dataset.k] === o));
    if (scroll) scrollCard(o); };
  const select = o => { if (!S.you) S.act = o.r.id; /* kraj vybrané poradny, jinak by zůstalo kolečko kraje místo tečky poradny */ S.sel = o; S.foc = o; drawMarkers(); drawList(); map.flyTo({ center: [o.lon, o.lat], zoom: Math.max(map.getZoom(), 17), padding: pad(60), curve: 1.6, speed: 1.1, ...(STILL ? { duration: 0 } : {}) }); // Vašek 1. 12. (Osmo store locator): „napřed odzoomuje, pak přejede a pak zazoomuje“ → flyTo místo easeTo // Vašek 1. 12.: „při výběru konkrétní ordinace větší zoom … musí to posloužit orientaci“, „můžeš jít ještě blíž, tak 17-18“
    if (matchMedia('(max-width:991px)').matches) list.scrollIntoView({ block: 'nearest', behavior: STILL ? 'auto' : 'smooth' }); emit(); };

  // hledání: Mapbox Geocoding (PSČ → obec, poloha → obec), bez tokenu zkrácená tabulka
  const TOKEN = GL === window.mapboxgl ? (window.CBN_MAPBOX_TOKEN || window.MAPBOX_TOKEN) : null;
  const placeFrom = f => { const p = f.properties, c = p.context || {}, reg = c.region?.name;
    if (p.feature_type === 'postcode') return { name: c.locality?.name && c.place?.name === 'Praha' ? `${c.place.name}, ${c.locality.name}` : (c.place?.name || p.name), sub: [`PSČ ${p.name}`, reg].filter(Boolean).join(' · ') };
    if (p.feature_type === 'locality') return { name: p.name, sub: [c.place?.name, reg].filter(Boolean).join(' · ') };
    return { name: p.name, sub: reg || '' }; };
  const geocode = async raw => {
    if (!TOKEN) return local(raw);
    const digits = raw.replace(/\s/g, ''), isPsc = /^\d{3,5}$/.test(digits);
    const q = isPsc && digits.length === 5 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : raw.trim();
    try { const r = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(q)}&country=cz&language=cs&limit=1&types=${isPsc ? 'postcode' : 'place,locality,postcode,address'}&access_token=${TOKEN}`);
      const f = (await r.json()).features?.[0]; if (!f) return null; const [lon, lat] = f.geometry.coordinates; return { ll: [lat, lon], ...placeFrom(f) };
    } catch (e) { return local(raw); } };
  const reverse = async (lat, lon) => { if (!TOKEN) return { name: 'vaše poloha', sub: '' };
    try { const r = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?longitude=${lon}&latitude=${lat}&language=cs&limit=1&types=locality,place&access_token=${TOKEN}`);
      const f = (await r.json()).features?.[0]; return f ? placeFrom(f) : { name: 'vaše poloha', sub: '' }; } catch (e) { return { name: 'vaše poloha', sub: '' }; } };
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const out = root.querySelector('[data-map-result]') || document.querySelector('[data-map-result]');
  const locate = (ll, place) => { S.you = ll; S.place = place; S.act = null; S.sel = null; S.all = false; ALL.forEach(o => o.d = km(ll, [o.lat, o.lon])); const near = byDist()[0]; S.foc = near; render();
    if (out) out.innerHTML = ''; };
  document.querySelectorAll('[data-map-find]').forEach(f => {
    f.addEventListener('submit', async e => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return;
      if (out) out.textContent = 'Hledám…'; const hit = await geocode(v);
      if (hit) locate(hit.ll, { name: hit.name, sub: hit.sub, odhad: hit.odhad }); else if (out) out.textContent = 'Tohle místo neznáme. Zkuste PSČ, třeba 390 01, nebo vyberte kraj.'; });
    f.querySelector('[data-geo]')?.addEventListener('click', () => { if (out) out.textContent = 'Zjišťuji polohu…';
      navigator.geolocation?.getCurrentPosition(async p => locate([p.coords.latitude, p.coords.longitude], await reverse(p.coords.latitude, p.coords.longitude)), () => { if (out) out.textContent = 'Polohu se nepodařilo zjistit. Napište město nebo PSČ.'; }, { timeout: 8000 }); });
  });

  drawMarkers(); drawList();
  const QS = new URLSearchParams(location.search); map.once('load', async () => { if (QS.get('q')) { const h = await geocode(QS.get('q')); if (h) locate(h.ll, { name: h.name, sub: h.sub, odhad: h.odhad }); } else if (QS.get('kraj')) pick(QS.get('kraj')); });
  window.CBN_MAP = { pick, locate, clear, select, map, S, ALL, kmTxt, ordered, byDist, lib: GL === window.mapboxgl ? 'mapbox' : 'maplibre' };
  document.dispatchEvent(new Event('cbn:map'));
};

// Malá mapa (stránka oblasti, poradny, děkovací): data-map="mini" + data-region="praha" nebo data-poradna="jmk:0"
// Klik na tečku pošle událost cbn:pin { name } (stránka oblasti předvyplní poradnu ve formuláři).
const CBN_MINI_INIT = (GL, STYLE, el) => {
  const R = window.CBN_REGIONS; let items = [];
  if (el.dataset.region === 'all') items = R.flatMap(r => r.list.map(([n, a, lat, lon]) => ({ n, a, lat, lon })));
  else if (el.dataset.region) { const r = R.find(x => x.id === el.dataset.region); items = r.list.map(([n, a, lat, lon]) => ({ n, a, lat, lon })); }
  if (el.getAttribute('aria-label') && !el.getAttribute('role')) el.setAttribute('role', 'region');
  const labels = el.dataset.labels !== 'off';
  if (el.dataset.poradna) { const hit = R.flatMap(x => x.list).find(x => x[4] === el.dataset.poradna); if (hit) { const [n, a, lat, lon] = hit; items = [{ n, a, lat, lon }]; } } // Webflow: data-poradna = slug poradny
  if (!items.length) return;
  const one = items.length === 1, b = items.reduce((b, o) => b.extend([o.lon, o.lat]), new GL.LngLatBounds([items[0].lon, items[0].lat], [items[0].lon, items[0].lat]));
  const map = new GL.Map({ container: el, style: STYLE, ...(one ? { center: [items[0].lon, items[0].lat], zoom: 15 } : { bounds: b, fitBoundsOptions: { padding: labels ? { top: 48, bottom: 48, left: 48, right: 180 } : 40 } }), cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: false, language: 'cs', locale: CBN_LOCALE });
  map.addControl(new GL.NavigationControl({ showCompass: false }), 'top-right'); CBN_ATTR(GL, map); CBN_TINT(map); CBN_CESKY(map);
  const els = items.map(o => { const p = document.createElement(one ? 'div' : 'button'); if (!one) p.type = 'button';
    p.className = 'map_pin' + (one ? ' is-active' : ''); if (one) p.setAttribute('role', 'img'); p.setAttribute('aria-label', o.n); p.innerHTML = `<span class="map_pin_label${labels ? ' is-shown' : ''}">${o.n}</span>`;
    if (!one) p.addEventListener('click', () => { els.forEach(x => x.classList.toggle('is-active', x === p)); document.dispatchEvent(new CustomEvent('cbn:pin', { detail: { name: o.n } })); });
    new GL.Marker({ element: p }).setLngLat([o.lon, o.lat]).addTo(map); return p; });
  document.addEventListener('cbn:pick', e => els.forEach((x, i) => x.classList.toggle('is-active', items[i].n === e.detail.name)));
};

// Načtení knihovny: s tokenem Mapbox (jako Osmo), bez tokenu MapLibre + OpenFreeMap. Token: window.CBN_MAPBOX_TOKEN z hlavičky webu.
(() => {
  if (!document.querySelector('[data-map]')) return;
  /* Marker.addTo() přepíše aria-label na „Map marker“; vlastní popisky (poradna, kraj s počtem) musí zůstat */
  const keepLabels = GL => { if (!GL.Marker || GL.Marker.prototype.__cbnLabel) return; const add = GL.Marker.prototype.addTo;
    GL.Marker.prototype.addTo = function (m) { const el = this.getElement(), lab = el.getAttribute('aria-label'); const r = add.call(this, m); if (lab) el.setAttribute('aria-label', lab); return r; };
    GL.Marker.prototype.__cbnLabel = true; };
  const initAll = (GL, STYLE) => keepLabels(GL) || document.querySelectorAll('[data-map]').forEach(el => el.dataset.map === 'mini' ? CBN_MINI_INIT(GL, STYLE, el) : CBN_MAP_INIT(GL, STYLE, el));
  const load = (css, js) => new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); const s = document.createElement('script'); s.src = js; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const maplibre = () => load('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css', 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js').then(() => initAll(window.maplibregl, 'https://tiles.openfreemap.org/styles/positron'));
  // Webflow: veřejný token Mapboxu (omezený na doménu) se zapne v hlavičce webu: <script>window.CBN_MAPBOX_TOKEN='pk…'</script>. Bez něj MapLibre + OpenFreeMap.
  // Knihovna mapy (175 kB a půl vteřiny práce telefonu) se načte, až když je potřeba: při prvním posunu, dotyku nebo klávese,
  // když je mapa skoro ve výřezu, nebo když adresa nese hledání (?q=, ?kraj=). Hledání odeslané dřív, než je mapa hotová, se po načtení zopakuje.
  // Malá mapa (poradna, Děkujeme) čeká jen na výřez: bývá až dole a většina lidí k ní nedojede.
  const start = () => Promise.resolve(window.CBN_MAPBOX_TOKEN || null).then(t => {
    if (!t) return maplibre();
    return load('https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.css', 'https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.js')
      .then(() => { window.mapboxgl.accessToken = t; initAll(window.mapboxgl, 'mapbox://styles/mapbox/light-v11'); })
      .catch(maplibre);
  });
  let bezi = null, hotovo = false;
  const EV = ['scroll', 'pointerdown', 'pointermove', 'touchstart', 'keydown', 'focusin'];
  const spust = () => { if (bezi) return bezi; EV.forEach(e => removeEventListener(e, spust, true)); io && io.disconnect();
    return (bezi = start().catch(() => {}).then(() => { hotovo = true; })); };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) spust(); }, { rootMargin: '600px 0px' }) : null;
  if (document.querySelector('[data-map]:not([data-map="mini"])')) EV.forEach(e => addEventListener(e, spust, { capture: true, passive: true }));
  document.addEventListener('submit', e => { const f = e.target.closest('[data-map-find]'); if (hotovo || !f) return;
    e.preventDefault(); e.stopImmediatePropagation(); spust().then(() => f.requestSubmit()); }, true);
  document.addEventListener('click', e => { const g = e.target.closest('[data-map-find] [data-geo]'); if (hotovo || !g) return;
    e.preventDefault(); e.stopImmediatePropagation(); spust().then(() => g.click()); }, true);
  if (/[?&](q|kraj)=/.test(location.search) || !io) spust();
  else document.querySelectorAll('[data-map]').forEach(el => io.observe(el));
})();
}

// ---- design/web-v8/v8.js ----
{
// Česko bez nadváhy · web v8 · chování stránek (mapa, motiv a hledání jsou v ../system/)
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
// posun na místo na stránce: s plynulým posouváním přes pohyb.js (pod menu, 1,2 s), jinak prohlížeč
const skoc = el => window.cbnSkoc ? window.cbnSkoc(el) : el ? el.scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' }) : window.scrollTo({ top: 0, behavior: STILL ? 'auto' : 'smooth' });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PORADNY = window.CBN_PORADNY || [];
// šířka stránky bez posuvníku: modrá plocha úvodu má od okrajů stejných 12 px jako na hlavní stránce (100vw počítá i posuvník)
(() => { const set = () => document.documentElement.style.setProperty('--vw', document.documentElement.clientWidth + 'px'); set(); addEventListener('resize', set); })();
const byName = n => PORADNY.find(p => p.name === n);

// 01 Úvod: značka přes celou šířku panelu, lidé ji překrývají (Vašek 1. 12.)
(() => {
  const brand = $('.hero_brand'), panel = $('.hero_panel'); if (!brand || !panel) return;
  const text = $('.hero_brand_text', brand);
  const fit = () => {
    brand.style.setProperty('--brand-size', '100px');
    const cs = getComputedStyle(brand), avail = brand.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const size = Math.floor(100 * avail / text.getBoundingClientRect().width * 100) / 100 - 0.2;
    brand.style.setProperty('--brand-size', size + 'px');
    document.documentElement.style.setProperty('--brand-size', size + 'px'); // v15: Závěr nikdy větší než značka (spec 6.3 bod 4)
    panel.style.setProperty('--people-top', (parseFloat(cs.paddingTop) + size * 0.44) + 'px'); // hlavy sahají do spodní poloviny písmen
    panel.style.setProperty('--people-pull', (size * 0.22) + 'px');
  };
  fit();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  new ResizeObserver(fit).observe(panel);
})();

// 02 Mapa | Seznam (mobil začíná seznamem) a seznam v pohledu Seznam
(() => {
  const sec = $('#poradny'), box = $('#poradnyList'); if (!sec || !box) return;
  const btns = $$('.view-toggle button', sec);
  const view = v => { sec.dataset.view = v; btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); };
  btns.forEach(b => b.addEventListener('click', () => view(b.dataset.view)));
  view(matchMedia('(max-width:767px)').matches ? 'list' : 'map');
  const word = n => n === 1 ? 'poradna' : n < 5 ? 'poradny' : 'poraden';
  let st = { act: null, you: null };
  const plain = box.innerHTML;
  const items = r => (window.CBN_MAP && r.items) ? r.items : r.list.map(([n, a]) => ({ n, a, r }));
  // Vašek 1. 12.: „Objednat sem může někoho strašit … půjdeme na stránku ordinace“ → „Pokračovat k objednání“
  const card = (o, dist) => `<a class="map_row" href="${(byName(o.n) || {}).href || '#'}"><span class="map_row_name">${o.n}</span><span class="map_row_addr">${o.a}${dist ? ` · ${o.r.name}` : ''}</span><span class="map_row_dist">${dist ? window.CBN_MAP.kmTxt(o.d) : 'Pokračovat k objednání →'}</span></a>`;
  const render = () => {
    if (st.you && window.CBN_MAP) {
      const p = st.place || { name: 'vaše poloha', sub: '' };
      box.innerHTML = `<div class="poradny_dist"><div><p class="text-size-small text-color-muted">Poradny podle vzdálenosti od</p><h3 class="heading-style-h3">${p.name}</h3>${p.sub ? `<p class="text-size-small text-color-muted">${p.sub}</p>` : ''}<button type="button" class="text-link margin-top margin-small" data-clear style="border:0">Zrušit hledání</button></div><div class="map_rows">${window.CBN_MAP.byDist().map(o => card(o, true)).join('')}</div></div>`;
      $('[data-clear]', box).addEventListener('click', () => window.CBN_MAP.clear());
      return;
    }
    box.innerHTML = plain; // kolo 4b: dva sloupce po krajích z generátoru (jako /objednat), bez rozbalování
  };
  document.addEventListener('cbn:state', e => { st = { act: e.detail.act, you: e.detail.you, place: e.detail.place }; render(); });
  render();
})();

// Hledání z úvodu: posunout k mapě
$$('form[data-scroll]').forEach(f => {
  const go = () => skoc($('#poradny'));
  f.addEventListener('submit', e => { e.preventDefault(); const q = $('#q-find'); if (q) q.value = $('input', f).value; go(); });
  const geo = $('[data-geo]', f); if (geo) geo.addEventListener('click', go);
});

// 03 peek-list
(() => {
  const box = $('[data-peek]'); if (!box) return;
  const rows = $$('[data-peek-to]', box), imgs = $$('[data-peek-for]', box);
  const set = i => { rows.forEach(r => r.classList.toggle('is-active', r.dataset.peekTo === i)); imgs.forEach(m => { m.hidden = m.dataset.peekFor !== i; }); };
  rows.forEach(r => ['pointerenter', 'focus', 'click'].forEach(ev => r.addEventListener(ev, () => set(r.dataset.peekTo))));
})();

// Formulář objednání: kontrola a přechod na děkovací stránku (prototyp nic neodesílá)
const fieldOk = i => { const v = i.value.trim(); return i.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) : i.type === 'tel' ? v.replace(/\D/g, '').length >= 9 : !!v; };
// při odchodu z pole fajfka u správně vyplněného; chyby až při odeslání (ne agresivně při psaní, cro form.md)
$$('[data-order-form] .form_float input').forEach(i => i.addEventListener('blur', () => {
  const ok = !!i.value.trim() && fieldOk(i);
  i.closest('.form_float').classList.toggle('is-valid', ok); if (ok) i.setAttribute('aria-invalid', 'false');
}));
const FIELD_MSG = { jmeno: ['jméno', 'Napište prosím jméno, ať terapeut ví, koho volá.', 'Napište prosím jméno, ať terapeut ví, koho volá.'],
  telefon: ['telefon', 'Doplňte prosím telefon, ať vám můžeme zavolat s termíny.', 'Zkontrolujte prosím telefon, číslo má mít 9 číslic (např. 777 123 456).'],
  email: ['e-mail', 'Doplňte prosím e-mail, pošleme na něj dotazník.', 'Zkontrolujte prosím e-mail, například jana.novakova@seznam.cz.'] };
$$('[data-order-form]').forEach(f => f.addEventListener('submit', e => {
  const err = $('[data-form-error]', f), bad = [];
  $$('[required]', f).forEach(i => {
    const ok = fieldOk(i);
    i.setAttribute('aria-invalid', String(!ok)); if (!ok) bad.push(i);
  });
  const field = f.querySelector('[name=poradna]'), poradna = field ? field.value : '';
  if (!poradna) bad.unshift(field);
  if (bad.length) {
    // chyba říká, co chybí a jak to opravit (cro form.md, ux-copy); vyplněné se nemaže
    const empty = bad.filter(i => i.type !== 'hidden' && !i.value.trim()).map(i => FIELD_MSG[i.name][0]);
    err.textContent = !poradna ? 'Vyberte prosím poradnu.'
      : empty.length > 1 ? 'Doplňte prosím ' + empty.slice(0, -1).join(', ') + ' a ' + empty[empty.length - 1] + '.'
      : FIELD_MSG[bad[0].name][bad[0].value.trim() ? 2 : 1];
    if (bad[0] && bad[0].type !== 'hidden') bad[0].focus();
    e.preventDefault(); e.stopImmediatePropagation(); // Webflow odesílá delegovaně z document, takže nic neodejde
    return;
  }
  // odešle Webflow (přesměrování /dekujeme v nastavení formuláře), poradnu si Děkujeme vezme ze sessionStorage (cms.js)
  try { sessionStorage.setItem('cbn-poradna', poradna); sessionStorage.setItem('cbn-odeslano', poradna || ''); } catch (x) {} // cbn-odeslano: měření (cookies.js)
  const card = f.closest('.form_component'); if (card) card.setAttribute('aria-busy', 'true');
}));
// „Raději voláte? …“ podle vybrané poradny (oblast krok 2, /objednat krok 2)
const formPhone = (form, p) => {
  const line = $('[data-form-phone]', form); if (!line || !p) return;
  const a = $('a', line); a.textContent = p.phone; a.href = 'tel:+420' + p.phone.replace(/\s/g, ''); line.hidden = false;
};

// Stránka oblasti: 1. krok formuláře = výběr poradny (všechny na očích místo rozbalovacího seznamu), 2. krok = kontakt
(() => {
  const form = $('[data-order-form]'); if (!form || !$('[data-fstep="1"]', form)) return;
  const s1 = $('[data-fstep="1"]', form), s2 = $('[data-fstep="2"]', form);
  const mark = name => $$('[data-tile]').forEach(t => t.classList.toggle('is-picked', t.dataset.tile === name));
  const pick = (name, scroll) => {
    const p = byName(name); if (!p) return;
    $('[data-fixed-name]', form).textContent = p.name + ', ' + p.place;
    $('[data-fixed-input]', form).value = p.name;
    formPhone(form, p);
    s1.hidden = true; s2.hidden = false; mark(name);
    if (scroll) skoc($('#formular'));
    setTimeout(() => { const j = $('#f-jmeno'); if (j) j.focus({ preventScroll: true }); }, scroll && !STILL ? 600 : 0);
  };
  $$('[data-place]', form).forEach(b => b.addEventListener('click', () => pick(b.dataset.place, false)));
  $('[data-fstep-back]', form).addEventListener('click', () => { s2.hidden = true; s1.hidden = false; mark(''); const f = $('[data-place]', form); if (f) f.focus(); });
  $$('[data-prefill]').forEach(b => b.addEventListener('click', () => pick(b.dataset.prefill, true)));
})();

// /objednat: krok 1 výběr poradny (i podle polohy), krok 2 formulář
(() => {
  const rows = $$('.pick_grid [data-pick]'); if (!rows.length) return;
  const hero = $('.section_page-hero');
  const step = n => { $$('[data-step]').forEach(el => { el.hidden = el.dataset.step !== String(n); }); hero.classList.toggle('is-form', n === 2); hero.classList.toggle('is-simple', n !== 2); skoc(0); };
  const choose = name => {
    const p = byName(name);
    $('[data-step-name]').textContent = p.name + ', ' + p.place;
    $('[data-step-input]').value = p.name;
    formPhone($('[data-order-form]'), p);
    step(2);
    setTimeout(() => { const h = $('[data-step="2"] h2'); if (h) h.focus(); }, 50);
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) choose(b.dataset.pick); });
  const back = $('[data-step-back]'); if (back) back.addEventListener('click', () => step(1));
  const out = $('[data-near-result]'), R = window.CBN_REGIONS || [], near = $('[data-near-list]');
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const kmTxt = d => d < 2 ? 'do 2 km' : Math.round(d) + ' km';
  // Hledání podle města nebo PSČ i podle polohy ukáže totéž; platí jen poslední dotaz (poloha může přijít až po napsaném PSČ)
  let dotaz = 0;
  const smaz = text => { rows.forEach(r => { $('[data-dist]', r).textContent = ''; }); near.hidden = true; out.textContent = text; };
  const ukaz = (me, misto) => {
    const txt = d => (misto && misto.odhad && d >= 2 ? 'asi ' : '') + kmTxt(d);
    const all = R.flatMap(r => r.list.map(x => ({ n: x[0], d: km(me, [x[2], x[3]]) }))).filter(x => byName(x.n) && rows.some(r => r.dataset.pick === x.n)).sort((a, b) => a.d - b.d);
    if (!all.length) { smaz('Vyberte poradnu ze seznamu.'); return; }
    rows.forEach(r => { const hit = all.find(x => x.n === r.dataset.pick); $('[data-dist]', r).textContent = hit ? txt(hit.d) : ''; }); // poradna bez polohy v CMS: bez vzdálenosti
    // Nejblíž vám: 3 nejbližší nahoře, první označený (méně voleb, jasné doporučení)
    $('.pick_near-rows', near).innerHTML = all.slice(0, 3).map((x, i) => { const r = rows.find(el => el.dataset.pick === x.n).cloneNode(true); r.classList.toggle('is-near', i === 0); return r.outerHTML; }).join('');
    near.hidden = false;
    const p = byName(all[0].n);
    out.innerHTML = '<span data-near-misto></span> to máte do poradny <b>' + p.name + '</b>, ' + p.place + ' (' + txt(all[0].d) + ').<br><button class="button pick_choose" type="button" data-pick="' + p.name + '">Pokračovat s touto poradnou</button>';
    $('[data-near-misto]', out).textContent = misto ? misto.name + ': nejblíž' : 'Nejblíž'; // místo v 1. pádu: je vidět, co jsme našli, a neskloňuje se (CBN_CASE některá města komolí)
  };
  const find = $('[data-pick-find]');
  if (find) find.addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('input', find).value.trim(); if (!q) { $('input', find).focus(); return; }
    const muj = ++dotaz; out.textContent = 'Hledám…';
    const hit = await window.CBN_NAJDI(q).catch(() => null); if (muj !== dotaz) return;
    if (hit) ukaz(hit.ll, hit); else smaz('Tohle místo neznáme. Zkuste PSČ, třeba 390 01, nebo vyberte poradnu ze seznamu.');
  });
  const btn = $('[data-near]');
  if (btn) btn.addEventListener('click', () => {
    const muj = ++dotaz, nejde = () => { if (muj === dotaz) smaz('Polohu se nepodařilo zjistit. Napište město nebo PSČ, nebo vyberte poradnu ze seznamu.'); };
    out.textContent = 'Zjišťuji polohu…';
    if (!navigator.geolocation) { nejde(); return; }
    navigator.geolocation.getCurrentPosition(pos => { if (muj === dotaz) { if (find) $('input', find).value = ''; ukaz([pos.coords.latitude, pos.coords.longitude]); } }, nejde, { timeout: 8000 });
  });
})();

// Děkovací stránka: personalizace podle poradny (?p=)
(() => {
  const place = $('[data-thanks-place]'); if (!place) return;
  const given = byName(new URLSearchParams(location.search).get('p') || '');
  const p = given || byName('Poliklinika Kuklenská'); if (!p) return;
  if (given) {
    place.textContent = p.name + ', ' + p.place;
    $('[data-thanks-addr]').textContent = p.name + ', ' + p.addr + (p.floor ? ', ' + p.floor : '') + '.';
    $('[data-thanks-phone]').textContent = p.phone;
    $('[data-thanks-map]').dataset.poradna = p.rid + ':' + p.idx;
    if (p.thera) {
      $('[data-thanks-thera]').textContent = p.thera; $('[data-thanks-role]').textContent = p.role;
      $('[data-thanks-name]').textContent = p.theraShort;
      $('[data-thanks-initials]').textContent = p.theraShort.split(' ').map(w => w[0]).join('');
    }
  }
  // „Uložit číslo do kontaktů“: lidé neznámá čísla nezvedají (P2 z auditu poradny) → vizitka s názvem poradny
  const card = $('[data-thanks-vcard]'); if (!card) return;
  const vcf = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:Nutriční poradna ' + p.place + ' (Česko bez nadváhy)', 'ORG:Česko bez nadváhy;' + p.name,
    'TEL;TYPE=WORK,VOICE:+420' + p.phone.replace(/\s/g, ''), 'ADR;TYPE=WORK:;;' + p.addr + ';;;;CZ', 'URL:https://ceskobeznadvahy.cz', 'END:VCARD'].join('\r\n');
  card.href = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcf);
  card.download = 'nutricni-poradna-' + p.place.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-') + '.vcf';
})();

// Místo fotky vchodu: výřez mapy u adresy poradny (skutečné místo, ne AI), dokud poradna nedodá fotku
(() => {
  const slots = $$('[data-static-map]'); if (!slots.length) return;
  const find = n => { for (const r of window.CBN_REGIONS || []) for (const x of r.list) if (x[0] === n) return x; return null; };
  let tries = 0;
  const go = () => {
    const t = window.CBN_MAPBOX_TOKEN || window.MAPBOX_TOKEN; if (!t) { if (++tries < 40) setTimeout(go, 100); return; }
    slots.forEach(el => {
      const x = find(el.dataset.staticMap); if (!x) return;
      const lat = x[2], lon = x[3];
      // v15 (spec 4.12): bez modrého kapkovitého špendlíku; poradnu značí navy tečka uprostřed výřezu jako na mapě Kde nás najdete (v8.css)
      el.style.backgroundImage = 'url("https://api.mapbox.com/styles/v1/mapbox/light-v11/static/' + lon + ',' + lat + ',15.2,0/640x400@2x?access_token=' + t + '")';
      el.classList.add('has-map');
    });
  };
  go();
})();

// Navigace: stín po odscrollování, aktuální stránka, menu na mobilu
(() => {
  const bar = $('[data-nav]'); if (!bar) return;
  const onScroll = () => bar.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
  // v15 (spec 4.5, 6.4 bod 1): tlačítko v liště je v úvodu obrysové, plné až po odjetí úvodu (na výšku obrazovky jedno plné tlačítko).
  // Stránka bez modrého úvodu (O nás) nemá v první obrazovce jiné plné tlačítko, lišta je tam plná od začátku.
  const hero = $('.section_hero, .section_page-hero');
  if (!hero || !('IntersectionObserver' in window)) bar.classList.add('is-past-hero');
  else new IntersectionObserver(([e]) => bar.classList.toggle('is-past-hero', !e.isIntersecting && e.boundingClientRect.top < 0),
    { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` }).observe(hero);
  const page = location.pathname.replace(/^\/+/, '') || 'index.html';
  const cur = /^(oblast|poradn|mesto|objednat)/.test(page) ? 'poradny' : page.indexOf('o-nas') === 0 ? 'o-nas' : null;
  $$('[data-nav-link]', bar).forEach(a => { if (a.dataset.navLink === cur) { if (a.tagName === 'A') a.setAttribute('aria-current', 'page'); else a.classList.add('is-current'); } });
  const btn = $('.navbar_toggle', bar), text = $('.navbar_toggle-text', bar);
  const set = open => { bar.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); text.textContent = open ? 'Zavřít' : 'Menu'; btn.setAttribute('aria-label', text.textContent); };
  btn.setAttribute('aria-label', 'Menu');
  btn.addEventListener('click', () => set(!bar.classList.contains('is-open')));
  // odkaz menu zavře; klepnutí, které jen rozbalí kraj (megamenu, preventDefault), ho nechá otevřené
  $('#menu', bar).addEventListener('click', e => { if (!e.defaultPrevented && e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('is-open')) { set(false); btn.focus(); } });
})();

// Výška lišt nahoře (štítek verze + navigace), aby úvod s formulářem měl přesně výšku obrazovky
(() => {
  const set = () => { const l = $('.label'), n = $('[data-nav]');
    // v15: lepivé kolony se lepí pod navigaci (štítek prototypu odjede), proto zvlášť výška samotné navigace
    document.documentElement.style.setProperty('--nav-h', (n ? n.offsetHeight : 64) + 'px');
    if (window.scrollY > 8) return;
    document.documentElement.style.setProperty('--top-h', ((l ? l.offsetHeight : 0) + (n ? n.offsetHeight : 0)) + 'px'); };
  set(); window.addEventListener('resize', set);
})();

// Megamenu Poradny (směr A): najetí/fokus na kraj ukáže jeho poradny, klik otevře stránku kraje; prstem (mobil i tablet) první klepnutí rozbalí
(() => {
  const btn = $('.navbar_mega-toggle'), panel = $('#mega'); if (!btn || !panel) return;
  const item = btn.parentElement, HOVER = matchMedia('(hover:hover) and (min-width:768px)'), MOBILE = matchMedia('(max-width:767px)');
  const rows = $$('.mega_row', panel), panes = $$('.mega_pane', panel);
  let t = 0, r = 0, najetim = false, stopa = [];
  const set = open => { najetim = false; panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); item.classList.toggle('is-open', open); };
  const activate = rid => { rows.forEach(x => { const on = x.dataset.rid === rid; x.classList.toggle('is-active', on); x.setAttribute('aria-expanded', String(on)); }); panes.forEach(p => { p.hidden = p.dataset.pane !== rid; }); };
  // Menu otevřené najetím první kliknutí na Poradny nezavře (otevřelo se samo těsně předtím), zavře ho až další
  btn.addEventListener('click', () => { clearTimeout(t); if (najetim) { najetim = false; return; } set(panel.hidden); });
  item.addEventListener('mouseenter', () => { if (!HOVER.matches) return; clearTimeout(t); t = setTimeout(() => { if (panel.hidden) { set(true); najetim = true; } }, 120); });
  // Od tlačítka vpravo ke krajům vlevo vede cesta lištou mimo nabídku: v liště se s zavřením čeká déle
  item.addEventListener('mouseleave', e => { if (!HOVER.matches) return; clearTimeout(t); t = setTimeout(() => set(false), item.closest('[data-nav]').contains(e.relatedTarget) ? 700 : 260); });
  // Cesta myší šikmo ke kartám vede přes další kraje: dokud kurzor míří k panelu poraden, kraj se nepřepíná.
  // Směr se bere z posledních 300 ms pohybu; když se kurzor zastaví nebo zahne, kraj pod ním se vybere.
  const cerstve = () => { const ted = performance.now(); stopa = stopa.filter(z => ted - z.t < 300); return stopa; };
  panel.addEventListener('mousemove', e => { cerstve().push({ x: e.clientX, y: e.clientY, t: performance.now() }); });
  const kPanelu = (x, y) => {
    const p = panes.find(q => !q.hidden), z = cerstve()[0]; if (!p || !z || x <= z.x) return false;
    const b = p.getBoundingClientRect(), kde = y + (y - z.y) / (x - z.x) * (b.left - x); // kde dráha protne levou hranu panelu
    return kde >= b.top - 40 && kde <= b.bottom + 40;
  };
  const vyber = (row, x, y) => { clearTimeout(r); r = setTimeout(() => {
    const z = cerstve().slice(-1)[0];
    if (z && kPanelu(z.x, z.y)) vyber(row, z.x, z.y); else activate(row.dataset.rid);
  }, kPanelu(x, y) ? 120 : 70); };
  panes.forEach(p => p.addEventListener('mouseenter', () => clearTimeout(r)));
  rows.forEach(row => {
    let prstem = false, byl = false; // stav před dotykem: fokus kraj vybere dřív, než přijde click
    row.addEventListener('pointerdown', e => { prstem = e.pointerType !== 'mouse'; byl = row.classList.contains('is-active'); });
    row.addEventListener('mouseenter', e => { if (HOVER.matches) vyber(row, e.clientX, e.clientY); });
    row.addEventListener('focus', () => { if (!MOBILE.matches) activate(row.dataset.rid); });
    row.addEventListener('click', e => {
      const dotyk = prstem && e.detail > 0, rozbaleny = dotyk ? byl : row.classList.contains('is-active'); prstem = false;
      if ((dotyk || MOBILE.matches) && !rozbaleny) { e.preventDefault(); clearTimeout(r); activate(row.dataset.rid); }
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (!panel.hidden && !item.contains(e.target)) set(false); });
})();

// Úvod s formulářem: místo v nadpisu co největší na šířku sloupce, strop podle výšky okna (--fit-max), dlouhé názvy na dva řádky
(() => {
  const els = $$('[data-fit]'); if (!els.length) return;
  const px = (el, v) => { el.style.fontSize = v; return parseFloat(getComputedStyle(el).fontSize); };
  const fit = () => els.forEach(el => {
    const max = px(el, 'var(--fit-max)'), min = px(el, 'var(--fit-min)');
    const probe = el.cloneNode(true); probe.removeAttribute('data-fit');
    Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', fontSize: '100px', maxWidth: 'none' });
    el.parentElement.appendChild(probe);
    const w = t => { probe.textContent = t; return probe.getBoundingClientRect().width; };
    const avail = el.parentElement.clientWidth * 0.96, text = el.textContent.trim().replace(/ +/g, ' '); // nezlomitelná mezera za „v“ zůstává
    let size = 100 * avail / w(text), wrap = false;
    if (getComputedStyle(el).getPropertyValue('--fit-mode').trim() === 'wrap') { size = Math.min(max, 100 * avail / Math.max(...text.split(' ').map(w))); wrap = true; }
    else if (size < min && text.includes(' ')) { size = Math.min(100 * avail / Math.max(...text.split(' ').map(w)), max * 0.72); wrap = true; }
    probe.remove();
    el.style.whiteSpace = wrap ? 'normal' : 'nowrap';
    el.style.fontSize = Math.floor(Math.min(size, max) * 10) / 10 + 'px';
  });
  fit();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 80); });
})();

// v15 (spec 4.20, 6.15): odkrytí obsahu sekcí jednou, opacity 0 → 1 a posun 16 px → 0 za 800 ms (časy v pohyb.css, na mobilu bez posunu), v řadě (kroky, Příběhy,
// dotazy, dlaždice, tým, galerie) zpoždění 60 ms mezi položkami. Bez parallaxu. Co je při načtení v okně (první obrazovka),
// je vidět hned. Při prefers-reduced-motion se nic neschovává. Automatizovaný prohlížeč (navigator.webdriver: snímky shoot.js,
// testy šířek) dostane rovnou konečný stav, jinak by snímek celé stránky zachytil obsah v půlce odkrytí.
(() => {
  if (STILL || navigator.webdriver || !('IntersectionObserver' in window)) return;
  const ONE = '.sh,.why-strip,.map_component,.voices_big,.voices_notes,.voices_answer,.price,.founder_photo,.founder_note,.faq_cta,.zaver_panel,.where_text,.where_map,.thera_main,.thera_photo,.about-story,.about-aim,.about-cta,.k3t1_note,.prepare,.company_item';
  const ROW = '.k3j2_strip>.howto_media,.k3j2_step,.story_item,.k3t1_lead,.k3t1_cell,.team-grid_item,.contact_group,.pick_group,.faq_item,.poradna-tile,.gallery_item,.about-how>li,.next_steps>li';
  const all = $$('main section').filter(s => !s.matches('.section_hero,.section_page-hero')).flatMap(s => $$(ONE + ',' + ROW, s)).concat($$('.page-hero_below .next_steps>li')).filter(el => !el.matches('.m-on')); // m-on: o ten prvek se stará pohyb.js
  const set = new Set(all), h = innerHeight;
  const els = all.filter(el => { for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false; return el.getBoundingClientRect().top > h; });
  const done = el => { el.classList.remove('rv', 'is-in'); el.style.removeProperty('--i'); };
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const el = e.target; io.unobserve(el); el.classList.add('is-in');
    const i = +el.style.getPropertyValue('--i') || 0; let t = 0;
    const end = ev => { if (ev && (ev.target !== el || ev.propertyName !== 'opacity')) return; clearTimeout(t); el.removeEventListener('transitionend', end); done(el); };
    el.addEventListener('transitionend', end); t = setTimeout(end, 1000 + i * 60);
  }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(el => {
    if (el.matches(ROW)) { const sib = [...el.parentElement.children].filter(x => x.matches(ROW)); el.style.setProperty('--i', Math.min(sib.indexOf(el), 7)); }
    el.classList.add('rv'); io.observe(el);
  });
})();

// v15 (spec 6.16): mapa poraden na HP. Přehled celé ČR vyplní plochu vpravo od karty hledání: okraj 40 px a vlevo navíc karta.
// map.js (mimo soubory dávky) nechává vpravo +140 px na jména u teček, která přehled krajů nemá; upraví se jen přehled ČR.
(() => {
  const root = $('.map_component.is-overlay[data-map]'); if (!root) return;
  const CZ = [[12.09, 48.55], [18.86, 51.06]], panel = $('.map_panel', root);
  const isCZ = b => Array.isArray(b) && Array.isArray(b[0]) && b[0][0] === CZ[0][0] && b[0][1] === CZ[0][1] && b[1][0] === CZ[1][0] && b[1][1] === CZ[1][1];
  const pad = () => { const p = { top: 40, bottom: 40, left: 40, right: 40 };
    if (panel && getComputedStyle(panel).position === 'absolute') p.left = panel.offsetLeft + panel.offsetWidth + 40; return p; };
  const hook = () => {
    const M = window.CBN_MAP; if (!M || !M.map) { document.addEventListener('cbn:map', hook, { once: true }); return; }
    const map = M.map, fit = map.fitBounds.bind(map);
    map.fitBounds = (b, o) => fit(b, isCZ(b) ? { ...(o || {}), padding: pad() } : o);
    const overview = () => { if (!M.S.act && !M.S.you && !M.S.sel) map.fitBounds(CZ, { duration: 0 }); };
    if (map.loaded()) overview(); else map.once('load', overview);
  };
  hook();
})();

// v15 varianta B8 (spec 8.1, jen v přepínači): kraje v patičce na mobilu jako rozbalovací řádky 48 px (details/summary).
// Odkaz na stránku kraje je první položkou rozbaleného seznamu. Na ≥768 se patička vrátí do podoby A.
(() => {
  if (!document.body.classList.contains('v15-b8')) return;
  const MQ = matchMedia('(max-width:767px)');
  const groups = $$('.footer_region').map(p => ({ p, ul: p.nextElementSibling, a: $('a', p) })).filter(g => g.ul && g.a);
  let on = false;
  const build = () => groups.forEach(g => {
    const d = document.createElement('details'); d.className = 'footer_acc';
    d.innerHTML = `<summary class="footer_acc-sum"><span>${g.a.textContent}</span><svg aria-hidden="true"><use href="#chev"/></svg></summary>`;
    const li = document.createElement('li'); li.className = 'footer_acc-region'; li.appendChild(g.a);
    g.p.replaceWith(d); d.appendChild(g.ul); g.ul.prepend(li); g.d = d; g.li = li;
  });
  const unbuild = () => groups.forEach(g => { g.p.appendChild(g.a); g.li.remove(); g.d.replaceWith(g.p); g.p.after(g.ul); });
  const sync = () => { if (MQ.matches && !on) { build(); on = true; } else if (!MQ.matches && on) { unbuild(); on = false; } };
  MQ.addEventListener('change', sync); sync();
})();

// v15 kolo 4 (Vašek 14. 12., bod 4: „ty malé info bannery na fotkách by bylo super, kdyby se onscroll animovaly“):
// chip na fotce kroku se zvedne a zaostří, až je fotka z poloviny v okně; pruhy složení těla dorostou, jídla se odškrtnou.
// Jednou, v pořadí kroků po 150 ms. Při prefers-reduced-motion a v automatizovaném prohlížeči (snímky, testy) zůstává konečný stav.
(() => {
  const cards = $$('.howto_card');
  if (!cards.length || STILL || navigator.webdriver || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const c = e.target.querySelector('.howto_card'); if (!c) return;
    c.classList.add('chip-in');
    setTimeout(() => c.classList.remove('chip-wait', 'chip-in'), 2200 + (parseFloat(c.style.getPropertyValue('--d')) || 0) * 1000);
  }), { threshold: .5 });
  cards.forEach(c => {
    const media = c.parentElement, row = [...media.parentElement.children].filter(x => x.querySelector('.howto_card'));
    c.style.setProperty('--d', (Math.max(row.indexOf(media), 0) * .15) + 's');
    [...c.querySelectorAll('.howto_bars li, .howto_meals li')].forEach((li, j) => li.style.setProperty('--j', j));
    if (media.getBoundingClientRect().top < innerHeight * .5) return;
    c.classList.add('chip-wait'); io.observe(media);
  });
})();

/* Y38 · patička se odkryje pod poslední sekcí (Vašek 14. 12.: „patičku dej tak, že se objeví po vyrolování poslední sekce“).
   Jen když se patička celá vejde na obrazovku; jinak by její horní část nikdo neviděl. --main-top drží vrstevnice obsahu v zákrytu s podkladem. */
(() => {
  const f = document.querySelector('.footer_component'), m = document.querySelector('.main-wrapper');
  if (!f || !m) return;
  const fit = () => {
    document.body.style.setProperty('--main-top', m.offsetTop + 'px');
    document.body.classList.toggle('footer-reveal', f.offsetHeight + 24 < innerHeight);
  };
  fit(); addEventListener('resize', fit); addEventListener('load', fit);
})();
}

// ---- webflow/js/pohyb-nacti.js ----
{
// Knihovny pohybu (cbn-pohyb.js: GSAP, ScrollTrigger, SplitText, Lenis, pohyb.js) až po skriptech webu, ať nezdrží první vykreslení.
// Počítač a tablet hned (v hlavičce webu je přednačtení), mobil až po načtení stránky: tam jsou potřeba jen pro skok na místo na stránce.
(() => {
  if (navigator.webdriver || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const zdroj = [...document.scripts].map(s => s.src).find(s => /\/cbn(\.min)?\.js(\?|$)/.test(s)); if (!zdroj) return;
  const nacti = () => { const s = document.createElement('script'); s.src = zdroj.replace(/\/cbn(\.min)?\.js/, '/cbn-pohyb$1.js'); document.head.append(s); };
  if (matchMedia('(min-width:768px)').matches) nacti();
  else if (document.readyState === 'complete') setTimeout(nacti, 1000);
  else addEventListener('load', () => setTimeout(nacti, 1000), { once: true });
})();
}

// ---- webflow/js/cookies.js ----
{
// Cookie lišta a měření (OFS postup ofs-cookies 0.1.0, vzor MiniMedica; Vašek 22. 12. 2026: „cookies listu nahid, mame na to v ofs postup“).
// Proti šabloně navíc: měření přes GTM místo gtag.js (Vašek: „Staci asi gtm“), druhá kategorie Marketing s panelem Nastavit
// (Google Ads a Meta, bod A16 od Ondry) a události pro měření poptávek.
//
// Základní režim Consent Mode: dokud návštěvník nic nepovolí, od Googlu se nenačte nic.
// Volba je v localStorage „cbn-souhlas“: {v, id, ts, analytika, marketing}. Souhlas 12 měsíců, odmítnutí 6 měsíců,
// jiná verze textu lišty = zeptat se znovu. Do evidence (Google tabulka klienta, webflow/pravni/souhlasy-apps-script.gs) jde
// sendBeacon s kódem volby, časem, volbou, verzí a cestou stránky; bez IP a bez údajů o prohlížeči.
// Test (*.webflow.io, localhost): lišta běží celá, GTM se jen vypíše do konzole, ať testy nekazí data; ?cookies-ga=test ho načte.
// Ostrá doména: dokud není KONFIG.ostre true, skript tam nedělá nic (lišta zůstane skrytá, neměří se).
//
// Markup je ve Webflow v komponentě Footer (texty se upravují tam): [data-cookies-lista], [data-cookies-volba="prijmout|odmitnout|nastavit"],
// [data-cookies-kategorie="analytika|marketing"] (přepínače), [data-cookies-nastaveni] (panel), [data-cookies-stav], [data-cookies-otevrit] (odkaz).
const KONFIG = {
  verze: '2026-12-22',      // datum textu lišty; změna textu = nová verze = všichni se zeptají znovu
  gtm: 'GTM-M4RG3R5M',
  evidence: '',             // URL /exec Apps Scriptu klienta; doplní se, až ho klient nasadí
  ostre: false,             // true až po schválení textů klientem a souhlasu Vaška s ostrým spuštěním
  ostraDomena: /(^|\.)ceskobeznadvahy\.cz$/,
  klic: 'cbn-souhlas', dnyAno: 365, dnyNe: 182,
};
const host = location.hostname, ostra = KONFIG.ostraDomena.test(host);
if (!ostra || KONFIG.ostre) {
  const mereniTest = !ostra && /[?&]cookies-ga=test\b/.test(location.search);
  const lista = document.querySelector('[data-cookies-lista]');
  if (lista && lista.parentNode !== document.body) document.body.append(lista); // z patičky do body, ať ji nezakryje obsah
  const cast = s => lista ? [...lista.querySelectorAll(s)] : [];
  const ma = v => !!(v && (v.analytika || v.marketing));

  const nacti = () => { try {
    const s = JSON.parse(localStorage.getItem(KONFIG.klic) || 'null');
    if (!s || s.v !== KONFIG.verze || typeof s.analytika !== 'boolean' || typeof s.marketing !== 'boolean' || !s.id || !s.ts) return null;
    const stari = Date.now() - Date.parse(s.ts);
    return stari >= 0 && stari <= (ma(s) ? KONFIG.dnyAno : KONFIG.dnyNe) * 864e5 ? s : null;
  } catch (e) { return null; } };
  const noveId = () => { if (crypto.randomUUID) return crypto.randomUUID();
    const h = [...crypto.getRandomValues(new Uint8Array(16))].map(x => (x + 256).toString(16).slice(1)).join('');
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };

  // Consent Mode v2 a GTM (support.google.com/tagmanager/answer/14847097): default → update → start → gtm.js
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const souhlas = v => { const a = v.analytika ? 'granted' : 'denied', m = v.marketing ? 'granted' : 'denied';
    return { analytics_storage: a, ad_storage: m, ad_user_data: m, ad_personalization: m }; };
  window.gtag('consent', 'default', souhlas({}));
  let nacteno = false;
  const spust = v => {
    if (!ma(v)) return;
    window.gtag('consent', 'update', souhlas(v));
    if (nacteno) return; nacteno = true;
    if (!ostra && !mereniTest) { console.info('[cookies] test: ' + KONFIG.gtm + ' by se teď načetl (souhlas). Na testu se nenačítá, ?cookies-ga=test ho načte.'); return; }
    window.gtag('js', new Date());
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + KONFIG.gtm; document.head.append(s);
  };
  // Odvolání: smazat, co uložila statistika (Google Analytics) a marketing (Google Ads, Meta), na všech úrovních domény
  const smaz = () => { const h = host.split('.'), domeny = ['', ...h.map((_, i) => '; domain=.' + h.slice(i).join('.'))];
    document.cookie.split('; ').map(c => c.split('=')[0]).filter(n => /^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/.test(n))
      .forEach(n => domeny.forEach(d => { document.cookie = `${n}=; max-age=0; path=/${d}`; })); };

  const zapisEvidenci = (s, akce) => {
    const url = (lista && lista.getAttribute('data-cookies-evidence')) || KONFIG.evidence;
    if (!url || !navigator.sendBeacon) { if (!ostra) console.info('[cookies] evidence: URL zatím není, nic se neposílá', JSON.stringify(s), akce); return; }
    try { navigator.sendBeacon(url, new Blob([JSON.stringify({ id: s.id, cas: s.ts, analytika: s.analytika, marketing: s.marketing, verze: s.v, akce, stranka: location.pathname, test: ostra ? 0 : 1 })], { type: 'text/plain;charset=utf-8' })); } catch (e) {}
  };

  let volba = nacti(), predchozi = null;
  const panel = cast('[data-cookies-nastaveni]')[0], vic = cast('[data-cookies-volba="nastavit"]')[0], prepinace = cast('[data-cookies-kategorie]');
  const textVic = vic ? vic.textContent : '';
  const rozbal = ano => { if (!panel || !vic) return; panel.hidden = !ano; vic.setAttribute('aria-expanded', String(ano)); vic.textContent = ano ? (vic.getAttribute('data-ulozit') || 'Uložit výběr') : textVic; };
  const vyska = () => { if (lista && lista.classList.contains('is-open')) document.documentElement.style.setProperty('--cookies-h', lista.offsetHeight + 'px'); };
  // Na <html> nikdy třídu se slovem cookies: blokátory (Fanboy Annoyances: ##.cookies-open:not(body)) by schovaly celou stránku (23. 12.)
  const otevri = rucne => {
    if (!lista) return;
    const stav = cast('[data-cookies-stav]')[0];
    if (stav) { stav.hidden = !(volba && rucne);
      if (volba && rucne) { const d = new Date(volba.ts), co = [volba.analytika && 'statistika', volba.marketing && 'marketing'].filter(Boolean);
        stav.textContent = `Teď: ${co.length ? 'povoleno ' + co.join(' a\u00a0') : 'jen nezbytné'}, od\u00a0${d.getDate()}.\u00a0${d.getMonth() + 1}.\u00a0${d.getFullYear()}. Kód vaší volby: ${volba.id.slice(0, 8)}.`; } }
    prepinace.forEach(b => b.setAttribute('aria-checked', String(!!(volba && volba[b.dataset.cookiesKategorie]))));
    rozbal(!!rucne);
    lista.hidden = false; lista.classList.add('is-open'); document.documentElement.dataset.lista = 'otevrena'; vyska();
    if (rucne) { predchozi = document.activeElement; lista.tabIndex = -1; lista.focus({ preventScroll: true }); }
  };
  const zavri = () => { lista.classList.remove('is-open'); lista.hidden = true; delete document.documentElement.dataset.lista; document.documentElement.style.removeProperty('--cookies-h');
    if (predchozi && predchozi.focus) predchozi.focus({ preventScroll: true }); predchozi = null; };
  const zvol = v => {
    const driv = volba;
    volba = { v: KONFIG.verze, id: (driv && driv.id) || noveId(), ts: new Date().toISOString(), analytika: !!v.analytika, marketing: !!v.marketing };
    try { localStorage.setItem(KONFIG.klic, JSON.stringify(volba)); } catch (e) {}
    const stejne = driv && driv.analytika === volba.analytika && driv.marketing === volba.marketing;
    zapisEvidenci(volba, driv ? (stejne ? 'potvrzeni' : 'zmena') : 'prvni');
    zavri();
    // Odebraný souhlas: smazat uložené a načíst stránku znovu, už běžící měření jinak vypnout nejde
    if (driv && ((driv.analytika && !volba.analytika) || (driv.marketing && !volba.marketing))) { smaz(); location.reload(); return; }
    spust(volba);
  };
  window.ofsCookies = { otevri: () => otevri(true), stav: nacti, verze: KONFIG.verze };

  if (volba) spust(volba); else smaz();

  // Události pro GTM, jen se souhlasem se statistikou a bez osobních a zdravotních údajů: generate_lead (odeslaná poptávka,
  // jednou na /dekujeme), klik_telefon, klik_email
  const udalost = (event, data) => { if (volba && volba.analytika) window.dataLayer.push({ event, ...data }); };
  if (/^\/dekujeme\/?$/.test(location.pathname)) {
    let odeslano = null; try { odeslano = sessionStorage.getItem('cbn-odeslano'); sessionStorage.removeItem('cbn-odeslano'); } catch (e) {}
    if (odeslano !== null) udalost('generate_lead', { poradna: odeslano || 'neurčeno' });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="tel:"],a[href^="mailto:"]'); if (!a) return;
    udalost(a.protocol === 'tel:' ? 'klik_telefon' : 'klik_email', { kontakt: decodeURIComponent(a.pathname), stranka: location.pathname });
  }, true);

  if (lista) {
    lista.querySelectorAll('button').forEach(b => { b.type = 'button'; });
    lista.addEventListener('click', e => {
      const p = e.target.closest('[data-cookies-kategorie]'); if (p) { p.setAttribute('aria-checked', String(p.getAttribute('aria-checked') !== 'true')); return; }
      const b = e.target.closest('[data-cookies-volba]'); if (!b) return; e.preventDefault();
      const co = b.getAttribute('data-cookies-volba');
      if (co === 'prijmout') zvol({ analytika: true, marketing: true });
      else if (co === 'odmitnout') zvol({});
      else if (panel.hidden) { rozbal(true); vyska(); }
      else zvol(Object.fromEntries(prepinace.map(x => [x.dataset.cookiesKategorie, x.getAttribute('aria-checked') === 'true'])));
    });
    // Escape zavře jen lištu otevřenou znovu z odkazu; při první návštěvě je potřeba vybrat
    lista.addEventListener('keydown', e => { if (e.key === 'Escape' && volba) { e.preventDefault(); zavri(); } });
    addEventListener('resize', vyska);
    // první návštěva: až po načtení, ať lišta nezdržuje první pohled
    if (!volba) { const start = () => setTimeout(() => { if (!volba) otevri(false); }, 600); document.readyState === 'complete' ? start() : addEventListener('load', start, { once: true }); }
  }
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-cookies-otevrit]'); if (!a || !lista) return; e.preventDefault(); otevri(true); });
}
}
