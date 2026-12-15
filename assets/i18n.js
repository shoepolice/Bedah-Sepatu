// ====== Shoe Police — pilihan bahasa ======
// Cara kerja: teks asli situs (bahasa Indonesia) dicocokkan dengan kamus di assets/i18n/<kode>.json.
// Teks yang tidak ada di kamus tetap tampil dalam bahasa Indonesia (misalnya catatan tester dari Form Bedah).
(function () {
  const BAHASA = [
    ['id', 'Bahasa Indonesia', 'ID'], ['en', 'English', 'EN'], ['zh', '中文', '中文'],
    ['ja', '日本語', '日本語'], ['ko', '한국어', '한국어'], ['th', 'ไทย', 'ไทย'], ['hi', 'हिन्दी', 'हिन्दी']];
  const KUNCI = 'sp-bahasa';
  let kode = 'id';
  try { kode = localStorage.getItem(KUNCI) || 'id'; } catch (e) {}
  if (!BAHASA.some(b => b[0] === kode)) kode = 'id';

  let kamus = null, pola = [];
  const asli = new WeakMap();        // node teks -> teks asli Indonesia
  const asliAttr = new WeakMap();    // elemen -> {atribut: teks asli}
  const ATTR = ['placeholder', 'aria-label', 'title'];

  // ---------- terjemah satu string ----------
  const rapi = s => s.replace(/\s+/g, ' ').trim();
  function t(src) {
    if (!kamus) return null;
    const s = rapi(src);
    if (!s || !/[A-Za-z]/.test(s)) return null;
    if (kamus[s] != null) return kamus[s];
    for (const [re, ganti] of pola) {
      const m = s.match(re);
      if (m) return ganti.replace(/\{(\d)\}/g, (_, i) => terjemahPotongan(m[+i]));
    }
    // gabungan "A · B · C" (kategori · subtipe · harga)
    if (s.includes(' · ')) {
      const bagian = s.split(' · '), hasil = bagian.map(b => terjemahPotongan(b));
      if (hasil.some((h, i) => h !== bagian[i])) return hasil.join(' · ');
    }
    // "Brand Model (Kategori)" di pilihan tambah sepatu
    const m = s.match(/^(.*) \(([^()]+)\)$/);
    if (m && kamus[m[2]] != null) return `${m[1]} (${kamus[m[2]]})`;
    return null;
  }
  const tPolos = s => { const h = t(s); return h == null ? null : h.replace(/[\[\]]/g, ''); };
  const terjemahPotongan = p => (p == null ? '' : (kamus[p] ?? kamus[p.toLowerCase()] ?? (t(p) || p)));

  function terapkanTeks(node) {
    if (!asli.has(node)) asli.set(node, node.nodeValue);
    const src = asli.get(node);
    if (kode === 'id') { if (node.nodeValue !== src) node.nodeValue = src; return; }
    const h = tPolos(src);
    if (h != null) {
      const awal = src.match(/^\s*/)[0], akhir = src.match(/\s*$/)[0];
      const baru = awal + h + akhir;
      if (node.nodeValue !== baru) node.nodeValue = baru;
    } else if (node.nodeValue !== src) node.nodeValue = src;
  }
  function terapkanAttr(el) {
    let simpan = asliAttr.get(el);
    if (!simpan) { simpan = {}; asliAttr.set(el, simpan); }
    for (const a of ATTR) {
      if (!el.hasAttribute(a)) continue;
      if (!(a in simpan)) simpan[a] = el.getAttribute(a);
      const h = kode === 'id' ? null : tPolos(simpan[a]);
      const nilai = h ?? simpan[a];
      if (el.getAttribute(a) !== nilai) el.setAttribute(a, nilai);
    }
  }
  // judul utuh (judul per kata & judul dengan sorotan) diterjemahkan sekaligus supaya tata bahasanya benar.
  // Di kamus, bagian yang disorot ditulis dalam [kurung siku].
  const BLOK = '.judul-kata, .tt-judul, main h1';
  const hasilBlok = new WeakMap(); // isi yang terakhir kita pasang, untuk tahu kalau skrip halaman mengganti judulnya
  function terapkanBlok(el) {
    const kini = el.innerHTML;
    if (!el.dataset.i18nAsli || (hasilBlok.has(el) ? kini !== hasilBlok.get(el) : kini !== el.dataset.i18nAsli)) {
      el.dataset.i18nAsli = kini; el.dataset.i18nTeks = rapi(el.textContent);
    }
    const src = el.dataset.i18nTeks;
    const h = kode === 'id' ? null : (kamus[src] ?? null);
    el.toggleAttribute('data-i18n-blok', h != null);
    if (h == null) { if (el.innerHTML !== el.dataset.i18nAsli) el.innerHTML = el.dataset.i18nAsli; hasilBlok.set(el, el.innerHTML); return; }
    if (el.classList.contains('judul-kata')) {
      el.innerHTML = h.replace(/[\[\]]/g, '').split(/\s+/).map((w, i) => `<span class="kata" style="--i:${i}">${SP.esc(w)}</span>`).join(' ');
      hasilBlok.set(el, el.innerHTML); return;
    }
    const tmp = document.createElement('div'); tmp.innerHTML = el.dataset.i18nAsli;
    const sorot = tmp.querySelector('em,span,b,strong');
    el.innerHTML = SP.esc(h).replace(/\[([^\]]*)\]/g, (_, x) => {
      if (!sorot) return x;
      const c = sorot.cloneNode(false); c.textContent = x; return c.outerHTML;
    });
    hasilBlok.set(el, el.innerHTML);
  }
  function jalankan(akar) {
    if (!akar) return;
    const induk = (akar.nodeType === 1 ? akar : akar.parentElement)?.closest?.(BLOK);
    if (induk && induk !== akar) { terapkanBlok(induk); return; }
    if (akar.nodeType === 1) {
      if (akar.matches?.(BLOK)) { terapkanBlok(akar); return; }
      akar.querySelectorAll(BLOK).forEach(terapkanBlok);
    }
    if (akar.nodeType === 3) { if (!lewati(akar.parentElement)) terapkanTeks(akar); return; }
    if (akar.nodeType !== 1 || lewati(akar)) return;
    const w = document.createTreeWalker(akar, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: n => n.nodeType === 1 ? (lewati(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT });
    if (akar.nodeType === 1) terapkanAttr(akar);
    let n;
    while ((n = w.nextNode())) terapkanTeks(n);
    akar.querySelectorAll('[placeholder],[aria-label],[title]').forEach(terapkanAttr);
  }
  const lewati = el => !el || el.closest('script,style,svg,[data-no-i18n],.bahasa-menu,[data-i18n-blok]');

  let judulAsli = document.title;
  function semua() {
    let aktif = false;
    try { obs.disconnect(); aktif = true; } catch (e) {}
    terapkanSemua();
    if (aktif) { obs.takeRecords(); mulai(); }
  }
  function terapkanSemua() {
    document.documentElement.lang = kode === 'zh' ? 'zh-CN' : kode;
    document.documentElement.dataset.bahasa = kode;
    if (kode === 'id') document.title = judulAsli; else document.title = judulAsli.split(' — ').map(x => tPolos(x) || x).join(' — ');
    jalankan(document.body);
    document.querySelectorAll('.bahasa-tombol b').forEach(b => b.textContent = BAHASA.find(x => x[0] === kode)[2]);
    document.querySelectorAll('.bahasa-menu [data-kode]').forEach(b => b.setAttribute('aria-checked', b.dataset.kode === kode));
  }

  // ---------- muat kamus ----------
  const cache = {};
  async function muat(k) {
    if (k === 'id') { kamus = null; pola = []; return; }
    if (!cache[k]) {
      const r = await fetch(`assets/i18n/${k}.json?v=44`, { cache: 'no-cache' });
      cache[k] = await r.json();
    }
    kamus = cache[k].teks || {};
    pola = (cache[k].pola || []).map(([re, g]) => [new RegExp(re), g]);
  }
  async function ganti(k) {
    kode = k;
    try { localStorage.setItem(KUNCI, k); } catch (e) {}
    document.documentElement.classList.add('bahasa-muat');
    try { await muat(k); } catch (e) { console.warn('Kamus bahasa gagal dimuat', e); kode = 'id'; kamus = null; }
    semua();
    document.documentElement.classList.remove('bahasa-muat');
  }

  // ---------- tombol pilih bahasa ----------
  const ikon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  function pasangTombol() {
    const kanan = document.querySelector('.nav-kanan');
    if (!kanan || kanan.querySelector('.bahasa')) return;
    const box = document.createElement('div');
    box.className = 'bahasa';
    box.innerHTML = `<button type="button" class="bahasa-tombol" aria-haspopup="menu" aria-expanded="false" aria-label="Pilih bahasa">${ikon}<b>${BAHASA.find(x => x[0] === kode)[2]}</b></button>
      <div class="bahasa-menu" role="menu" hidden>${BAHASA.map(([k, n]) => `<button type="button" role="menuitemradio" lang="${k}" data-kode="${k}" aria-checked="${k === kode}">${n}</button>`).join('')}</div>`;
    kanan.insertBefore(box, kanan.firstChild);
    const tombol = box.querySelector('.bahasa-tombol'), menu = box.querySelector('.bahasa-menu');
    const tutup = () => { menu.hidden = true; tombol.setAttribute('aria-expanded', 'false'); };
    tombol.addEventListener('click', ev => { ev.stopPropagation(); menu.hidden = !menu.hidden; tombol.setAttribute('aria-expanded', String(!menu.hidden)); });
    menu.addEventListener('click', ev => { const b = ev.target.closest('[data-kode]'); if (!b) return; tutup(); ganti(b.dataset.kode); });
    document.addEventListener('click', ev => { if (!box.contains(ev.target)) tutup(); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') tutup(); });
  }

  // ---------- pantau konten yang dibuat oleh skrip ----------
  let antre = new Set(), jadwal = false;
  const obs = new MutationObserver(list => {
    if (kode === 'id') return;
    for (const m of list) {
      if (m.type === 'characterData') { asli.delete(m.target); antre.add(m.target); }
      else m.addedNodes.forEach(n => antre.add(n));
    }
    if (!jadwal) { jadwal = true; requestAnimationFrame(() => { jadwal = false; const a = antre; antre = new Set(); obs.disconnect(); a.forEach(jalankan); mulai(); }); }
  });
  const mulai = () => obs.observe(document.body, { childList: true, subtree: true, characterData: true });

  window.SPBahasa = { t: s => (kode === 'id' ? s : tPolos(s) ?? s), ganti, get kode() { return kode; }, BAHASA };

  async function awal() {
    pasangTombol();
    if (kode !== 'id') { try { await muat(kode); } catch (e) { kode = 'id'; } }
    terapkanSemua();
    mulai();
    document.documentElement.classList.remove('bahasa-muat');
  }
  if (kode !== 'id') document.documentElement.classList.add('bahasa-muat');
  setTimeout(() => document.documentElement.classList.remove('bahasa-muat'), 1500); // jangan pernah sembunyikan halaman lebih lama
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', awal); else awal();
})();
