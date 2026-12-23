# cesko-bez-nadvahy-skripty

Globální CSS a skripty webu Česko bez nadváhy (Webflow), servírované přes jsDelivr.
Jen build: zdroj je v soukromém repu `oldfriend-digital/cesko-bez-nadvahy` (`webflow/`), soubory se tu needitují ručně.

- `cbn.css`: globální CSS (doplňuje nativní třídy Webflow)
- `cbn.js`: skládání dat z CMS, mapa poraden, chování stránek a formulářů
- `cbn-pohyb.js`: knihovny pohybu (GSAP, ScrollTrigger, SplitText, Lenis) a animace stránek, načítá je `cbn.js`

Vydání: `python3 webflow/build-skripty.py <tahle složka>` v repu ČBN, commit, tag `vX.Y.Z`, ve Webflow přepnout verzi.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/oldfriend-digital/cesko-bez-nadvahy-skripty@v1.0.0/cbn.min.css">
<script defer src="https://cdn.jsdelivr.net/gh/oldfriend-digital/cesko-bez-nadvahy-skripty@v1.0.0/cbn.min.js"></script>
```
