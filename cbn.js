/* Česko bez nadváhy · skripty webu · build z repa oldfriend-digital/cesko-bez-nadvahy (webflow/js/cms.js, webflow/js/map.js, design/web-v8/v8.js) */

// ---- webflow/js/cms.js ----
{
/* ČBN · Webflow: poskládá z CMS listů to, co Webflow neumí vnořit (komponenta nesmí držet CMS list a Oblasti nemají
   multi-referenci na Poradny). Zdroj: skrytý list Poraden ve slotu Navbaru [data-mega-pool], karty .mega_card
   s data-oblast (slug kraje) a data-label (Popisek v patičce). Běží před v8.js, ten pak obsluhuje megamenu jako v prototypu. */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const word = n => n === 1 ? 'poradna' : n < 5 ? 'poradny' : 'poraden';
  const pool = document.querySelector('[data-mega-pool]');
  const cards = pool ? $$('.mega_card', pool) : [];
  const inRegion = rid => cards.filter(c => c.dataset.oblast === rid);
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
      href: c.getAttribute('href'), slug: c.dataset.slug, idx };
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
      const cnt = row.querySelector('.mega_row-count'); if (cnt) cnt.setAttribute('aria-label', `${n} ${word(n)}`);
      const on = i === 0; row.classList.toggle('is-active', on); row.setAttribute('aria-expanded', String(on)); pane.hidden = !on;
    }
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

  // Patička: odkazy na poradny pod kraj (text = Popisek v patičce, jinak Místo)
  $$('.footer_list[data-pane]').forEach(ul => inRegion(ul.dataset.pane).forEach(c => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = c.getAttribute('href');
    a.textContent = c.dataset.label || (c.querySelector('.mega_card-text b') || c).textContent.trim();
    li.appendChild(a); ul.appendChild(li);
  }));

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
  // Odkazy na stránku oblasti: Webflow neumí odkaz na položku z jednoduché reference, slug kraje nese drobečková navigace
  const crumb = document.querySelector('[data-oblast-link][data-oblast]');
  const rid = crumb ? crumb.dataset.oblast : '';
  if (rid) $$('[data-oblast-link], [data-oblast-href]').forEach(a => a.setAttribute('href', '/poradny/' + rid));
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
    if (lbl) lbl.textContent = links.length === 1 ? 'Poradna' : 'Poradny';
    links.forEach((a, i) => {
      let el = a;
      if (a.pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '')) { el = document.createElement('span'); el.textContent = a.textContent; a.replaceWith(el); }
      if (i) el.before(document.createTextNode(', '));
    });
  });
  // Adresa a údaje „Kde nás najdete“: prázdná pole z CMS se neukazují
  $$('[data-patro]').forEach(s => { if (!s.textContent.trim()) { const br = s.previousElementSibling; if (br && br.matches('br')) br.remove(); s.remove(); } });
  $$('[data-ulice]').forEach(s => { if (!s.textContent.trim()) { const c = s.nextElementSibling; if (c && c.hasAttribute('data-ulice-carka')) c.remove(); s.remove(); } });
  $$('[data-fakt]').forEach(row => { const dd = row.querySelector('dd'); if (dd && !dd.textContent.trim()) row.remove(); });
  $$('.where_facts').forEach(dl => { if (!dl.querySelector('div')) dl.remove(); });
  $$('[data-mhd-radek]').forEach(p => { const m = p.querySelector('[data-mhd]'); if (m && !m.textContent.trim()) p.remove(); });
  $$('a[data-mail]').forEach(a => { if (!a.textContent.trim()) a.remove(); });
  $$('a[data-navigovat]').forEach(a => {
    const box = a.closest('.where_text'), t = s => ((box && box.querySelector(s)) || {}).textContent || '';
    const q = [t('[data-ulice]').trim(), t('[data-obec]').trim()].filter(Boolean).join(', ');
    if (q) a.href = 'https://mapy.cz/zakladni?q=' + encodeURIComponent(q);
  });
  // Galerie: pět pevných fotek z CMS; chybějící se vynechá, bez fotek zůstane zástupná galerie s popiskem
  $$('[data-galerie]').forEach(g => {
    g.querySelectorAll('figure').forEach(f => { const i = f.querySelector('img'); if (!i || !i.getAttribute('src') || i.classList.contains('w-dyn-bind-empty')) f.remove(); });
    const alt = g.parentElement.querySelector('[data-galerie-zastupna]');
    if (g.querySelector('figure')) { if (alt) alt.remove(); } else g.remove();
  });
  // ---- Kontakt: rozcestník poraden po krajích ----
  // Řádky poraden z listu [data-kontakt-pool] do skupiny kraje (ul.contact_list[data-pane]); čtvrť jen když
  // ji název poradny už neříká („Praha 8 – Kobylisy“, ale „Praha 4“ u Polikliniky Spořilov); odkaz míří na formulář
  $$('.contact_row').forEach(r => {
    const c = r.querySelector('[data-ctvrt]'); if (!c) return;
    const t = c.textContent.trim(), name = ((r.querySelector('.text-color-muted') || {}).textContent || '').toLowerCase();
    const b = r.querySelector('.contact_place b');
    if (t && b && !name.includes(t.toLowerCase())) b.textContent = b.textContent.trim() + '\u00a0– ' + t;
    c.remove();
  });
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
  // Čtvrť se přidá k místu jen tam, kde ji název poradny ještě neříká („Praha 8 – Kobylisy“, ale „Praha 4“ u Polikliniky Spořilov).
  // Musí proběhnout před v8.js: ten si řádky (.pick_grid [data-pick]) bere při načtení.
  const pPool = document.querySelector('[data-pick-pool]');
  if (pPool) {
    $$('.pick_group[data-pane]').forEach(g => {
      const mine = $$(`[data-oblast="${g.dataset.pane}"] .pick_row`, pPool);
      mine.forEach(b => {
        const c = b.querySelector('[data-ctvrt]'), t = c ? c.textContent.trim() : '';
        const nm = ((b.querySelector('.pick_name') || {}).textContent || '').toLowerCase(), bb = b.querySelector('.pick_text b');
        if (t && bb && !nm.includes(t.toLowerCase())) bb.textContent = bb.textContent.trim() + '\u00a0– ' + t;
        if (c) c.remove();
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
  $$('.poradna-tile').forEach(t => {
    // Fotka vchodu z CMS, jinak zástupná plocha s popiskem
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
  // Počet poraden v kraji a tvar slova („1 poradna“, „3 poradny“, „5 poraden“)
  const vKraji = $$('.section_vyber .poradna-tile').length;
  $$('[data-count="kraj"]').forEach(el => { el.textContent = vKraji; });
  $$('[data-count-slovo]').forEach(el => { el.textContent = word(vKraji); });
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
    const vse = other && other.querySelector('b + span'); if (vse && cards.length) vse.textContent = `Všech ${cards.length} ${word(cards.length)} v Česku`;
  });

  // ---- O nás: tým z CMS (Terapeuti se „Zobrazit v týmu“) a tváře u výzvy ----
  // Jméno vede na poradnu, jen když terapeut pracuje v jediné (skrytý list [data-team-poradny] má limit 2).
  $$('.team-grid_item').forEach(li => {
    const box = li.querySelector('[data-team-poradny]');
    const slugs = box ? $$('[data-slug]', box).map(x => x.dataset.slug).filter(Boolean) : [];
    if (box) box.remove();
    const h = li.querySelector('.team-grid_name');
    if (slugs.length === 1 && h && !h.querySelector('a')) {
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
    const p = window.CBN_PORADNY.find(x => x.name === name);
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

// ---- webflow/js/map.js ----
{
// Česko bez nadváhy · komponenta Map · skutečná mapa (Vašek 1. 12.: „asi potřebujeme reálnou, jako má osmo“)
// MapLibre GL + OpenFreeMap (bez klíče). Pro Webflow lze vyměnit za Mapbox GL (stejné API) s tokenem na účtu OFS.
// Data jako v CMS: Oblasti → Poradny (název, adresa, poloha). Názvy a pořadí podle schválených wireframů.
// Polohy 1. 12. ověřené podle adres (Mapbox Geocoding + OpenStreetMap; Poliklinika Vltava jen OSM). Vašek: „něco jiného v adrese a něco jiného na mapě“.
// Webflow: kraje a poradny skládá z CMS webflow/js/cms.js (window.CBN_REGIONS), tady se už nedefinují.
window.CBN_REGIONS = window.CBN_REGIONS || [];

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
const CBN_ATTR = (GL, map) => map.addControl(new GL.AttributionControl({ compact: true }), 'bottom-right');

const CBN_MAP_INIT = (GL, STYLE, root) => {
  root = root || document.querySelector('[data-map]'); if (!root) return;
  const HREF = root.dataset.href || '#';
  const emit = () => document.dispatchEvent(new CustomEvent('cbn:state', { detail: S }));
  const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const R = window.CBN_REGIONS, ALL = [];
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
  const map = new GL.Map({ container: root.querySelector('.map_canvas'), style: STYLE, bounds: CZ, fitBoundsOptions: { padding: pad(40) }, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: false, language: 'cs' });
  map.addControl(new GL.NavigationControl({ showCompass: false }), 'top-right'); CBN_ATTR(GL, map);
  CBN_TINT(map);

  // značky: kraje s počtem (bez výběru), tečky poraden (kraj nebo hledání), „vy“
  const regionMk = R.map(r => { const el = document.createElement('button'); el.type = 'button'; const n = r.items.length, k = matchMedia('(max-width:767px)').matches ? .7 : 1, s = Math.round((n >= 6 ? 64 : n >= 3 ? 54 : 44) * k);
    el.className = 'map_cluster'; el.style.width = el.style.height = s + 'px'; el.textContent = n; el.setAttribute('aria-label', `${r.name}, ${n} ${word(n)}`);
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
    if (S.you) { const el = document.createElement('div'); el.className = 'map_you'; el.setAttribute('aria-label', 'Vaše místo'); youMk = new GL.Marker({ element: el }).setLngLat([S.you[1], S.you[0]]).addTo(map); }
  };
  const fly = () => {
    const opt = { padding: pad(70), duration: STILL ? 0 : 900, maxZoom: 12 };
    if (!S.act && !S.you) { map.fitBounds(CZ, { ...opt, padding: pad(40) }); return; }
    const pts = S.you ? [[S.you[1], S.you[0]], ...byDist().slice(0, 3).map(o => [o.lon, o.lat])] : R.find(r => r.id === S.act).items.map(o => [o.lon, o.lat]);
    const b = pts.reduce((b, p) => b.extend(p), new GL.LngLatBounds(pts[0], pts[0])); map.fitBounds(b, opt);
  };

  // seznam vedle mapy
  const list = root.querySelector('.map_list');
  const kmTxt = d => d < 2 ? 'do 2 km' : `${Math.round(d)} km`;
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
    list.querySelectorAll('.map_row').forEach(c => { c.addEventListener('pointerenter', () => focus(ALL[c.dataset.k])); c.addEventListener('click', () => select(ALL[c.dataset.k])); c.addEventListener('keydown', e => { if (e.key === 'Enter') select(ALL[c.dataset.k]); }); });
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
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const TOWNS = { praha: [50.08, 14.43], brno: [49.195, 16.61], ostrava: [49.835, 18.29], plzen: [49.747, 13.378], liberec: [50.767, 15.056], olomouc: [49.594, 17.251], 'ceske budejovice': [48.975, 14.474], 'hradec kralove': [50.209, 15.833], pardubice: [50.038, 15.779], zlin: [49.226, 17.667], jihlava: [49.396, 15.591], tabor: [49.414, 14.658], pisek: [49.309, 14.148], pelhrimov: [49.431, 15.223], 'jindrichuv hradec': [49.144, 15.003], prostejov: [49.472, 17.107], kladno: [50.147, 14.103] };
  const local = raw => { const q = norm(raw); const k = TOWNS[q] ? q : q.length > 2 && Object.keys(TOWNS).find(t => t.startsWith(q)); return k ? { ll: TOWNS[k], name: raw.trim(), sub: '' } : null; };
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
      if (hit) locate(hit.ll, { name: hit.name, sub: hit.sub }); else if (out) out.textContent = 'Tohle místo neznáme. Zkuste PSČ, třeba 390 01, nebo vyberte kraj.'; });
    f.querySelector('[data-geo]')?.addEventListener('click', () => { if (out) out.textContent = 'Zjišťuji polohu…';
      navigator.geolocation?.getCurrentPosition(async p => locate([p.coords.latitude, p.coords.longitude], await reverse(p.coords.latitude, p.coords.longitude)), () => { if (out) out.textContent = 'Polohu se nepodařilo zjistit. Napište město nebo PSČ.'; }, { timeout: 8000 }); });
  });

  drawMarkers(); drawList();
  const QS = new URLSearchParams(location.search); map.once('load', async () => { if (QS.get('q')) { const h = await geocode(QS.get('q')); if (h) locate(h.ll, { name: h.name, sub: h.sub }); } else if (QS.get('kraj')) pick(QS.get('kraj')); });
  window.CBN_MAP = { pick, locate, clear, select, map, S, ALL, kmTxt, ordered, byDist, lib: GL === window.mapboxgl ? 'mapbox' : 'maplibre' };
};

// Malá mapa (stránka oblasti, poradny, děkovací): data-map="mini" + data-region="praha" nebo data-poradna="jmk:0"
// Klik na tečku pošle událost cbn:pin { name } (stránka oblasti předvyplní poradnu ve formuláři).
const CBN_MINI_INIT = (GL, STYLE, el) => {
  const R = window.CBN_REGIONS; let items = [];
  if (el.dataset.region === 'all') items = R.flatMap(r => r.list.map(([n, a, lat, lon]) => ({ n, a, lat, lon })));
  else if (el.dataset.region) { const r = R.find(x => x.id === el.dataset.region); items = r.list.map(([n, a, lat, lon]) => ({ n, a, lat, lon })); }
  const labels = el.dataset.labels !== 'off';
  if (el.dataset.poradna) { const hit = R.flatMap(x => x.list).find(x => x[4] === el.dataset.poradna); if (hit) { const [n, a, lat, lon] = hit; items = [{ n, a, lat, lon }]; } } // Webflow: data-poradna = slug poradny
  if (!items.length) return;
  const one = items.length === 1, b = items.reduce((b, o) => b.extend([o.lon, o.lat]), new GL.LngLatBounds([items[0].lon, items[0].lat], [items[0].lon, items[0].lat]));
  const map = new GL.Map({ container: el, style: STYLE, ...(one ? { center: [items[0].lon, items[0].lat], zoom: 15 } : { bounds: b, fitBoundsOptions: { padding: labels ? { top: 48, bottom: 48, left: 48, right: 180 } : 40 } }), cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: false, language: 'cs' });
  map.addControl(new GL.NavigationControl({ showCompass: false }), 'top-right'); CBN_ATTR(GL, map); CBN_TINT(map);
  const els = items.map(o => { const p = document.createElement(one ? 'div' : 'button'); if (!one) p.type = 'button';
    p.className = 'map_pin' + (one ? ' is-active' : ''); p.setAttribute('aria-label', o.n); p.innerHTML = `<span class="map_pin_label${labels ? ' is-shown' : ''}">${o.n}</span>`;
    if (!one) p.addEventListener('click', () => { els.forEach(x => x.classList.toggle('is-active', x === p)); document.dispatchEvent(new CustomEvent('cbn:pin', { detail: { name: o.n } })); });
    new GL.Marker({ element: p }).setLngLat([o.lon, o.lat]).addTo(map); return p; });
  document.addEventListener('cbn:pick', e => els.forEach((x, i) => x.classList.toggle('is-active', items[i].n === e.detail.name)));
};

// Načtení knihovny: s tokenem Mapbox (jako Osmo), bez tokenu MapLibre + OpenFreeMap. Token: window.CBN_MAPBOX_TOKEN z hlavičky webu.
(() => {
  if (!document.querySelector('[data-map]')) return;
  const initAll = (GL, STYLE) => document.querySelectorAll('[data-map]').forEach(el => el.dataset.map === 'mini' ? CBN_MINI_INIT(GL, STYLE, el) : CBN_MAP_INIT(GL, STYLE, el));
  const load = (css, js) => new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); const s = document.createElement('script'); s.src = js; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const maplibre = () => load('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css', 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js').then(() => initAll(window.maplibregl, 'https://tiles.openfreemap.org/styles/positron'));
  // Webflow: veřejný token Mapboxu (omezený na doménu) se zapne v hlavičce webu: <script>window.CBN_MAPBOX_TOKEN='pk…'</script>. Bez něj MapLibre + OpenFreeMap.
  const token = Promise.resolve(window.CBN_MAPBOX_TOKEN || null);
  token.then(t => {
    if (!t) return maplibre();
    load('https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.css', 'https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.js')
      .then(() => { window.mapboxgl.accessToken = t; initAll(window.mapboxgl, 'mapbox://styles/mapbox/light-v11'); })
      .catch(maplibre);
  });
})();
}

// ---- design/web-v8/v8.js ----
{
// Česko bez nadváhy · web v8 · chování stránek (mapa, motiv a hledání jsou v ../system/)
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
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
    panel.style.setProperty('--people-pull', (size * 0.22) + 'px'); // mobil: hlavy jen přes spodní hranu písmen (hodnotitel 1. 12.)
  };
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
  const go = () => $('#poradny').scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' });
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
  try { sessionStorage.setItem('cbn-poradna', poradna); } catch (x) {}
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
    if (scroll) $('#formular').scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' });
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
  const step = n => { $$('[data-step]').forEach(el => { el.hidden = el.dataset.step !== String(n); }); hero.classList.toggle('is-form', n === 2); hero.classList.toggle('is-simple', n !== 2); window.scrollTo({ top: 0, behavior: STILL ? 'auto' : 'smooth' }); };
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
  const btn = $('[data-near]');
  if (btn) btn.addEventListener('click', () => {
    out.textContent = 'Zjišťuji polohu…';
    if (!navigator.geolocation) { out.textContent = 'Polohu se nepodařilo zjistit. Vyberte poradnu ze seznamu.'; return; }
    navigator.geolocation.getCurrentPosition(pos => {
      const me = [pos.coords.latitude, pos.coords.longitude];
      const all = R.flatMap(r => r.list.map(x => ({ n: x[0], d: km(me, [x[2], x[3]]) }))).sort((a, b) => a.d - b.d);
      rows.forEach(r => { const hit = all.find(x => x.n === r.dataset.pick); $('[data-dist]', r).textContent = kmTxt(hit.d); });
      // Nejblíž vám: 3 nejbližší nahoře, první označený (méně voleb, jasné doporučení)
      $('.pick_near-rows', near).innerHTML = all.slice(0, 3).map((x, i) => { const r = rows.find(el => el.dataset.pick === x.n).cloneNode(true); r.classList.toggle('is-near', i === 0); return r.outerHTML; }).join('');
      near.hidden = false;
      const p = byName(all[0].n);
      out.innerHTML = 'Nejblíž to máte do poradny <b>' + p.name + '</b>, ' + p.place + ' (' + kmTxt(all[0].d) + ').<br><button class="button pick_choose" type="button" data-pick="' + p.name + '">Pokračovat s touto poradnou</button>';
    }, () => { out.textContent = 'Polohu se nepodařilo zjistit. Vyberte poradnu ze seznamu.'; }, { timeout: 8000 });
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
  const cur = /^(oblast|poradn|objednat)/.test(page) ? 'poradny' : page.indexOf('o-nas') === 0 ? 'o-nas' : null;
  $$('[data-nav-link]', bar).forEach(a => { if (a.dataset.navLink === cur) { if (a.tagName === 'A') a.setAttribute('aria-current', 'page'); else a.classList.add('is-current'); } });
  const btn = $('.navbar_toggle', bar), text = $('.navbar_toggle-text', bar);
  const set = open => { bar.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); text.textContent = open ? 'Zavřít' : 'Menu'; };
  btn.addEventListener('click', () => set(!bar.classList.contains('is-open')));
  $$('#menu a', bar).forEach(a => a.addEventListener('click', () => set(false)));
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

// Megamenu Poradny (směr A): najetí/fokus na kraj ukáže jeho poradny, klik otevře stránku kraje; na mobilu první klepnutí rozbalí
(() => {
  const btn = $('.navbar_mega-toggle'), panel = $('#mega'); if (!btn || !panel) return;
  const item = btn.parentElement, HOVER = matchMedia('(hover:hover) and (min-width:768px)'), MOBILE = matchMedia('(max-width:767px)');
  const rows = $$('.mega_row', panel), panes = $$('.mega_pane', panel);
  let t = 0, r = 0;
  const set = open => { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); item.classList.toggle('is-open', open); };
  const activate = rid => { rows.forEach(x => { const on = x.dataset.rid === rid; x.classList.toggle('is-active', on); x.setAttribute('aria-expanded', String(on)); }); panes.forEach(p => { p.hidden = p.dataset.pane !== rid; }); };
  btn.addEventListener('click', () => set(panel.hidden));
  item.addEventListener('mouseenter', () => { if (!HOVER.matches) return; clearTimeout(t); t = setTimeout(() => set(true), 120); });
  item.addEventListener('mouseleave', () => { if (!HOVER.matches) return; clearTimeout(t); t = setTimeout(() => set(false), 260); });
  rows.forEach(row => {
    row.addEventListener('mouseenter', () => { if (!HOVER.matches) return; clearTimeout(r); r = setTimeout(() => activate(row.dataset.rid), 70); });
    row.addEventListener('focus', () => { if (!MOBILE.matches) activate(row.dataset.rid); });
    row.addEventListener('click', e => { if (MOBILE.matches && !row.classList.contains('is-active')) { e.preventDefault(); activate(row.dataset.rid); } });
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
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 80); });
})();

// v15 (spec 4.20, 6.15): odkrytí obsahu sekcí jednou, opacity 0 → 1 a posun 16 px → 0 za 500 ms, v řadě (kroky, Příběhy,
// dotazy, dlaždice, tým, galerie) zpoždění 60 ms mezi položkami. Bez parallaxu. Co je při načtení v okně (první obrazovka),
// je vidět hned. Při prefers-reduced-motion se nic neschovává. Automatizovaný prohlížeč (navigator.webdriver: snímky shoot.js,
// testy šířek) dostane rovnou konečný stav, jinak by snímek celé stránky zachytil obsah v půlce odkrytí.
(() => {
  if (STILL || navigator.webdriver || !('IntersectionObserver' in window)) return;
  const ONE = '.sh,.why-strip,.map_component,.voices_big,.voices_notes,.voices_answer,.price,.founder_photo,.founder_note,.faq_cta,.zaver_panel,.where_text,.where_map,.thera_main,.thera_photo,.about-story,.about-aim,.about-cta,.contact_main,.company_item,.pick_grid';
  const ROW = '.howto_step,.band .story_item,.faq_item,.poradna-tile,.crew_pair,.gallery_item,.about-how>li';
  const all = $$('main section').filter(s => !s.matches('.section_hero,.section_page-hero')).flatMap(s => $$(ONE + ',' + ROW, s));
  const set = new Set(all), h = innerHeight;
  const els = all.filter(el => { for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false; return el.getBoundingClientRect().top > h; });
  const done = el => { el.classList.remove('rv', 'is-in'); el.style.removeProperty('--i'); };
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const el = e.target; io.unobserve(el); el.classList.add('is-in');
    const i = +el.style.getPropertyValue('--i') || 0; let t = 0;
    const end = ev => { if (ev && (ev.target !== el || ev.propertyName !== 'opacity')) return; clearTimeout(t); el.removeEventListener('transitionend', end); done(el); };
    el.addEventListener('transitionend', end); t = setTimeout(end, 700 + i * 60);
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
  let tries = 0;
  const hook = () => {
    const M = window.CBN_MAP; if (!M || !M.map) { if (++tries < 150) setTimeout(hook, 100); return; }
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
