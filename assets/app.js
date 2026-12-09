/* Сайт-каталог ИнКрафт, стиль «Белая витрина»: поведение страниц.
   Без скрипта каталог читается и открывается; подбор, подсказки поиска и список запроса работают только с ним. */
(function () {
  "use strict";
  // страницы лежат на разной глубине: корень сайта и хвост index.html (для просмотра файлами) приходят из <html>
  var ROOT = document.documentElement.getAttribute("data-root") || "", IDX = document.documentElement.getAttribute("data-idx") || "";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // код с буквами набираем основным шрифтом (см. is_text_code в vitrina.py)
  var cc = function (s) { return /[a-zа-яё]/i.test(String(s || "").replace(/(\d)\s*(а|a|мм|кг|шт|л|вт|в)(?![a-zа-я])/gi, "$1")) ? "num txt" : "num"; };
  var num = function (v) { return Math.max(1, parseInt(v, 10) || 1); };
  var forms = function (n, a, b, c) { var x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c; };
  var H = window.HPR || null, CAT = window.CAT || [], PAIRS = window.PAIRS || {}, PAIR_NAMES = window.PAIR_NAMES || {};
  var OWN_NOTE = "оригинал и аналог: сравнить в КП", FREE_NOTE = "нет в каталоге, подберём";

  // тонкая линия под шапкой, когда страница прокручена
  var hd = $(".hd");
  if (hd) {
    var onScroll = function () { hd.classList.toggle("is-stuck", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }

  // копирование артикула
  $$("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var done = function () { var t = b.textContent; b.textContent = "Скопировано"; setTimeout(function () { b.textContent = t; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(b.getAttribute("data-copy")).then(done, function () {});
    });
  });

  // количество меньше единицы или пустое исправляем сами, без системного окна с ошибкой
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t && t.matches && t.matches(".qty input, .addq")) t.value = num(t.value);
  });

  // количество: работает в карточке, в подборе и в списке запроса
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".qty button") : null;
    if (!b) return;
    var inp = $("input", b.parentNode);
    inp.value = Math.max(1, num(inp.value) + (b.hasAttribute("data-plus") ? 1 : -1));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
  });

  // ---------- список запроса: несколько позиций одним запросом ----------
  var KEY = "inkraft-rfq-v1", rfq = [];
  try { rfq = JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch (e) { rfq = []; }
  var dlg = $("#rfq"), toast = $("[data-toast]"), toastT = null;
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(rfq)); } catch (e) {} };
  // сообщение внизу экрана; action — необязательная кнопка в нём: {label, fn}
  var say = function (text, action) {
    if (!toast) return;
    var host = dlg && dlg.open ? dlg : document.body;
    if (toast.parentNode !== host) host.appendChild(toast);
    toast.innerHTML = "<span>" + esc(text) + "</span>" + (action ? '<button type="button">' + esc(action.label) + "</button>" : "");
    if (action) $("button", toast).addEventListener("click", function () { action.fn(); });
    toast.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove("is-on"); }, action ? 7000 : 2400);
  };
  var inRfq = function (art) { return rfq.some(function (x) { return x.a === art; }); };
  // исполнение из пометки: «оригинал», «аналог», «оба» или пусто (аналога у позиции нет)
  var execOf = function (art, note) {
    note = String(note || "");
    var info = catOf(art), ex = /(^|, )аналог$/.test(note) ? "аналог" : /(^|, )оригинал$/.test(note) ? "оригинал" : "";
    if (!info || !info[2]) return "";
    return ex || "оба";
  };
  var srcOf = function (note) {
    return String(note || "").replace(/(^|,\s*)(оригинал и аналог(: сравнить( в КП)?)?|оригинал|аналог)$/, "").replace(/[,\s]+$/, "").trim();
  };
  var labelOf = function (x) {
    var l = x.e === "оба" ? OWN_NOTE : x.e, s = (x.s || []).join("; ");
    return s && l ? s + " · " + l : (s || l);
  };
  var findLine = function (art, ex) { var hit = null; rfq.forEach(function (x) { if (x.a === art && x.e === ex) hit = x; }); return hit; };
  // mode "set" — количество задано рядом с кнопкой: ставим его; "add" — прибавляем. Возвращает прежнее количество (0 — строки не было)
  var rfqPut = function (art, name, qty, note, mode, quiet) {
    var ex = execOf(art, note), src = srcOf(note), hit = findLine(art, ex), before = hit ? hit.q : 0;
    if (hit) {
      hit.q = mode === "set" ? qty : hit.q + qty;
      if (src && hit.s.indexOf(src) < 0) hit.s.push(src);
      if (name && (!hit.n || hit.n === FREE_NOTE) && name !== FREE_NOTE) hit.n = name;
    } else rfq.push({ a: art, n: name || "", q: qty, e: ex, s: src ? [src] : [] });
    if (hit) hit.x = labelOf(hit); else rfq[rfq.length - 1].x = labelOf(rfq[rfq.length - 1]);
    if (!quiet) { save(); rfqDraw(); }
    return before;
  };
  // запрос, собранный прежней версией сайта: строки одной детали складываем
  var migrated = false;
  var migrate = function () {
    if (migrated) return; migrated = true;
    if (!rfq.some(function (x) { return x.e === undefined; })) return;
    var old = rfq; rfq = [];
    old.forEach(function (x) { rfqPut(x.a, x.n, x.q, x.x, "add", true); });
    save();
  };
  var codeOf = function (art, ex) { var info = ex === "аналог" ? catOf(art) : null; return info && info[2] ? info[2] : art; };
  var KEYS = "inkraft-rfq-sent-v1", sent = null;
  try { sent = JSON.parse(localStorage.getItem(KEYS) || "null"); } catch (e) { sent = null; }
  var WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"], p2 = function (v) { return (v < 10 ? "0" : "") + v; };
  var when = function (ms) { var d = new Date(ms); return WD[d.getDay()] + " " + p2(d.getDate()) + "." + p2(d.getMonth() + 1) + " в " + p2(d.getHours()) + ":" + p2(d.getMinutes()); };
  var showSent = function () {
    if (!sent) return;
    $("[data-rfq-done-text]", dlg).textContent = "Отправлен " + when(sent.t) + ". " + sent.text;
    $("[data-rfq-sent]", dlg).innerHTML = sent.html; lastSent = sent.lines;
    $("[data-rfq-main]", dlg).hidden = true; $("[data-rfq-foot]", dlg).hidden = true;
    var done = $("[data-rfq-done]", dlg); done.hidden = false; done.focus();
  };
  var lastSent = "";
  var rfqOpen = function (focusList, photo) {
    if (!dlg || !dlg.showModal) return;
    loadX();   // список, вставленный в окне, разбираем и по разделам марок
    $("[data-rfq-main]", dlg).hidden = false; $("[data-rfq-foot]", dlg).hidden = false; $("[data-rfq-done]", dlg).hidden = true;
    var last = $("[data-rfq-last]", dlg);
    if (last) {
      last.hidden = !sent;
      if (sent) last.innerHTML = "<span>Прошлый запрос отправлен " + when(sent.t) + ": " + sent.n + " " + forms(sent.n, "позиция", "позиции", "позиций") +
        ". " + (rfq.length ? "Ниже — новый." : "Новый собирайте здесь.") + '</span><button type="button" class="link-btn" data-rfq-show-sent>Показать отправленное</button>';
    }
    if (!dlg.open) dlg.showModal();
    if (photo) { $("#r-file-box", dlg).scrollIntoView({ block: "center" }); $("#r-file", dlg).focus(); }
    else if (focusList || !rfq.length) { var ta = $("#r-free", dlg); ta.scrollIntoView({ block: "center" }); ta.focus(); }
    else $("#rfq-h", dlg).focus();
  };
  // пара к детали: у электрода — сопло, у сопла — электрод. Одна, если от тока не зависит
  var pairOf = function (art) { var p = PAIRS[art]; return p && p[1].length === 1 ? { role: p[0], art: p[1][0][0] } : null; };
  var pairName = function (art, role) { return PAIR_NAMES[art] || (role.charAt(0).toUpperCase() + role.slice(1)); };
  var addPair = function (art, role, qty) {
    var info = catOf(art);
    rfqPut(art, pairName(art, role), qty, info && info[2] ? OWN_NOTE : "", "set");
    say("Добавлено в запрос: " + art + ", " + qty + " шт.");
  };
  var rfqDraw = function () {
    migrate();
    var n = rfq.length;
    $$("[data-rfq-n]").forEach(function (el) { el.textContent = n; el.hidden = !n; });
    var cnt = $("[data-rfq-count]"); if (cnt) cnt.textContent = n ? "· " + n + " " + forms(n, "позиция", "позиции", "позиций") : "";
    $$("[data-rfq-send-n]").forEach(function (el) { el.textContent = n ? ", " + n + " " + forms(n, "позиция", "позиции", "позиций") : ""; });
    var list = $("[data-rfq-list]"), empty = $("[data-rfq-empty]");
    if (list) {
      list.innerHTML = rfq.map(function (x, i) {
        var free = x.n === FREE_NOTE, info = x.e === "аналог" ? catOf(x.a) : null, code = info && info[2] ? info[2] : x.a;
        var nm = (x.n && x.n !== x.a ? x.n : "") + (code !== x.a ? (x.n ? " · " : "") + "аналог к " + x.a : (x.x ? (x.n && x.n !== x.a ? " · " : "") + x.x : ""));
        return "<li" + (free ? ' class="is-free"' : "") + '><b class="' + cc(code) + '">' + esc(code) + '</b><span class="nm">' + esc(nm) + "</span>" +
          '<div class="qty"><button type="button" aria-label="Меньше">−</button><input type="number" min="1" value="' + x.q + '" data-rfq-q="' + i +
          '" aria-label="Количество ' + esc(x.a) + '"><button type="button" data-plus aria-label="Больше">+</button></div>' +
          '<button type="button" class="rm" data-rfq-rm="' + i + '" aria-label="Убрать ' + esc(x.a) + '">×</button></li>';
      }).join("");
      empty.hidden = n > 0;
      // что обычно берут вместе с тем, что уже в запросе
      var sug = $("[data-rfq-suggest]"), lines = [];
      rfq.forEach(function (x) {
        var p = PAIRS[x.a];
        if (!p || lines.length >= 3) return;
        if (p[1].length === 1) {
          var pa = p[1][0][0];
          if (!inRfq(pa)) lines.push("<p><span>К " + (p[0] === "сопло" ? "электроду" : "соплу") + ' <b class="' + cc(x.a) + '">' + esc(x.a) + "</b> в паре идёт " + esc(p[0]) + ' <b class="' + cc(pa) + '">' + esc(pa) +
            '</b></span><button type="button" data-sug-add="' + esc(pa) + '" data-sug-role="' + esc(p[0]) + '" data-sug-q="' + x.q + '">Добавить, ' + x.q + " шт.</button></p>");
        } else if (!p[1].some(function (c) { return inRfq(c[0]); })) {
          lines.push("<p><span>" + (p[0] === "сопло" ? "Сопло" : "Электрод") + ' к <b class="' + cc(x.a) + '">' + esc(x.a) + '</b> зависит от тока резки</span><a href="' + ROOT + "plazma/" + IDX + '#podbor">Подобрать</a></p>');
        }
      });
      sug.innerHTML = lines.join(""); sug.hidden = !lines.length;
    }
    $$(".add[data-add]").forEach(function (b) {
      var art = b.getAttribute("data-add"), mine = rfq.filter(function (x) { return x.a === art; });
      b.classList.toggle("is-in", mine.length > 0);
      b.textContent = mine.length ? "В запросе" : "В запрос";
      var q = b.parentNode.classList.contains("addbox") ? $(".addq", b.parentNode) : null;
      if (q && mine.length === 1 && document.activeElement !== q) q.value = mine[0].q;
    });
    $$("[data-pair-add]").forEach(function (b) { b.classList.toggle("is-in", inRfq(b.getAttribute("data-pair-add"))); });
    if (typeof drawBuy === "function") drawBuy();
  };

  // ---------- список артикулов: разбор строк ----------
  var LOOK = { "в": "b", "т": "t", "а": "a", "с": "c", "е": "e", "о": "o", "м": "m", "к": "k", "р": "p", "х": "x", "н": "h" };
  var sq = function (s) { return String(s || "").toLowerCase().replace(/[втасеомкрхн]/g, function (c) { return LOOK[c]; }).replace(/[^0-9a-z]/g, ""); };
  // ---------- одна нормализация для поиска, подсказок и разбора списка ----------
  // ё -> е; «1,2» -> «1.2»; «2×210» -> «2x210» (так набирают с клавиатуры); в словах с цифрами кириллица-двойник -> латиница
  // («В220352SВ» = «B220352SB»). Тире в диапазонах («1,0–1,6» и «1,0-1,6») сравнивает поиск без знаков (flat)
  var nrm = function (s) {
    return String(s || "").toLowerCase().replace(/ё/g, "е").replace(/×/g, "x").replace(/(\d),(?=\d)/g, "$1.").replace(/([а-я]{3,})(\d)/g, "$1 $2").split(/(\s+)/).map(function (w) {
      return /\d/.test(w) ? w.replace(/[втасеомкрхн]/g, function (c) { return LOOK[c]; }) : w;
    }).join("");
  };
  var STOP = { "на": 1, "для": 1, "шт": 1, "штук": 1, "а": 1, "a": 1, "и": 1, "к": 1 };
  // «электроды 200 ампер» -> ["электроды", "200"]: слова про амперы и предлоги не ищем
  var wordsOf = function (s) { return nrm(s).split(/\s+/).filter(function (w) { return w && !STOP[w] && !/^ампер/.test(w); }); };
  // «электроды» -> «электрод», «контактные» -> «контактн»: окончание, а не произвольные две буквы
  var stem = function (w) {
    var m = /^([а-я]{4,}?)(ами|ями|ого|ему|ыми|ими|ые|ие|ая|яя|ое|ее|ый|ий|ов|ев|ей|ам|ям|ах|ях|ы|и|а|я)$/.exec(w);
    return m ? m[1] : w;
  };
  var wordHit = function (hay, flatHay, w) {
    if (hay.indexOf(w) > -1) return true;
    var fl = w.replace(/[^0-9a-zа-я]/g, "");
    if (fl.length > 2 && flatHay.indexOf(fl) > -1) return true;
    var s = stem(w);
    return s !== w && hay.indexOf(s) > -1;
  };
  // запрос с моделью источника Hypertherm ведёт в подбор комплекта с уже выбранным источником
  var HPR_SYS = ["130", "260", "400", "800"];
  var hprOf = function (raw) {
    var m = /hpr\s*-?\s*(130|260|400|800)/i.exec(String(raw || ""));
    if (!m) return null;
    return { label: "Расходники для HPR" + m[1] + "XD: подобрать комплект", href: ROOT + "plazma/" + IDX + "?sys=" + HPR_SYS.indexOf(m[1]) + "#podbor" };
  };
  var INDEX = null;
  var index = function () {
    if (INDEX) return INDEX;
    INDEX = {};
    CAT.concat(window.CATX || []).forEach(function (it) { [it[0], it[2]].concat(it[3] || []).forEach(function (a) { var k = sq(a); if (k.length > 3 && !INDEX[k]) INDEX[k] = it; }); });
    return INDEX;
  };
  var catOf = function (art) { return index()[sq(art)] || null; };
  // ---------- разделы марок (DINSE и другие): позиции каждой марки лежат своим файлом assets/x-<марка>.js ----------
  // грузим, когда начали искать или вставлять список; на главной раздела марки — только её файл.
  // window.CATX — как window.CAT, плюс якорь строки, фото и марка: [артикул, название, "", [обозначение], страница, якорь, фото, марка, имя марки]
  var XSRC = (document.documentElement.getAttribute("data-x") || "").split(" ").filter(Boolean);
  var XST = {}, XQ = [], XIDX = null, XALL = {};   // XST[марка]: 1 — грузится, 2 — пришёл, 3 — не загрузился
  var xReady = function (only) { return (only ? [only] : XSRC).every(function (k) { return XST[k] > 1; }); };
  var xFlush = function () {
    var now = XQ.filter(function (w) { return xReady(w.only); });
    XQ = XQ.filter(function (w) { return !xReady(w.only); });
    now.forEach(function (w) { w.f(); });
  };
  var loadX = function (cb, only) {
    if (cb) XQ.push({ f: cb, only: only });
    (only ? [only] : XSRC).forEach(function (k) {
      if (XST[k]) return;
      XST[k] = 1;
      var s = document.createElement("script");
      s.src = ROOT + "assets/x-" + k + ".js"; s.async = true;
      s.onload = function () { XST[k] = 2; INDEX = null; XIDX = null; XALL = {}; xFlush(); };
      s.onerror = function () { XST[k] = 3; xFlush(); };
      document.head.appendChild(s);
    });
    xFlush();
  };
  var flat = function (s) { return nrm(s).replace(/[^0-9a-zа-я]/g, ""); };
  var mkHit = function (c) {
    var al = (c[3] || []).join(" "), hay = nrm(c[0] + " " + c[1] + " " + (c[2] || "") + " " + al);
    return { art: c[0], name: c[1], url: c[4] || "", anc: c[5] || "", img: c[6] || "", brand: c[8] || "", hay: hay, fh: hay.replace(/[^0-9a-zа-я ]/g, ""), f: flat(c[0]) + " " + flat(c[2]) + " " + flat(al) };
  };
  var isHit = function (it, words, fl) {
    return (words.length && words.every(function (w) { return wordHit(it.hay, it.fh, w); })) || (fl.length > 2 && /\d/.test(fl) && it.f.indexOf(fl) > -1);
  };
  // позиции разделов марок без своей карточки: у тех, что с карточкой, поиск ведёт в карточку
  var xIdx = function () {
    if (XIDX || !window.CATX) return XIDX || [];
    var have = {};
    CAT.forEach(function (c) { have[sq(c[0])] = 1; });
    XIDX = window.CATX.filter(function (c) { return !have[sq(c[0])]; }).map(mkHit);
    return XIDX;
  };
  // на главной раздела марки ищем по всем её позициям: и с карточкой, и без
  var xAll = function (brand) {
    if (XALL[brand] || !window.CATX) return XALL[brand] || [];
    XALL[brand] = window.CATX.filter(function (c) { return c[7] === brand; }).map(mkHit);
    return XALL[brand];
  };
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); };
  var hrefOf = function (it) { return it.url ? ROOT + it.url + IDX + (it.anc ? "#" + it.anc : "") : ROOT + "katalog/" + IDX + "?q=" + encodeURIComponent(it.art); };
  var QTY = /^[-—–xх*×]?\d{1,6}$/;
  // одна строка списка -> одна или несколько позиций {it, q, raw}
  // «220352 20», «220352	20» (Excel), «220352,20» (CSV), «041 802 5», «Электрод 220352 - 20шт», «1. 42,0001,6467 100», «220352 220354»
  var parseLine = function (line) {
    var src = line.trim(), s = line.replace(/^\s*\d{1,3}[.)]\s+/, "").replace(/\t+/g, " ").trim();
    if (!s) return [];
    var qty = null, m = s.match(/(\d{1,6})\s*(?:шт\.?|штук[аи]?|pcs|ед\.?)(?=\s|$|[,;.])/i);
    if (m) { qty = +m[1]; s = (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)).trim(); }
    var idx = index(), one = function (it, q) { return [{ it: it, q: q || qty || 1, raw: src }]; };
    // последнее число через пробел — количество, если без него строка — артикул («42,0001,6467 10» — это 10 шт., а не другой артикул)
    var sp = s.split(/\s+/);
    if (qty === null && sp.length > 1 && QTY.test(sp[sp.length - 1]) && !idx[sq(sp[sp.length - 1])]) {   // «220352 220354» — два артикула, а не количество
      var head = idx[sq(sp.slice(0, -1).join(" "))];
      if (head) return one(head, +sp[sp.length - 1].replace(/\D/g, ""));
    }
    var whole = idx[sq(s)];
    if (whole) return one(whole);
    var cm = qty === null ? /^(.+?)\s*[,;]\s*(\d{1,6})$/.exec(s) : null;
    if (cm && idx[sq(cm[1])]) return one(idx[sq(cm[1])], +cm[2]);
    // артикулы внутри строки: все, а не только первый
    var toks = s.split(/[\s;|]+/).filter(Boolean), hits = [], used = {};
    for (var n = Math.min(4, toks.length); n >= 1; n--) {
      for (var i = 0; i + n <= toks.length; i++) {
        var busy = false;
        for (var k = i; k < i + n; k++) if (used[k]) busy = true;
        if (busy) continue;
        var hit = idx[sq(toks.slice(i, i + n).join(""))];
        if (hit) { hits.push({ it: hit, i: i, n: n }); for (k = i; k < i + n; k++) used[k] = 1; }
      }
    }
    if (hits.length === 1) {
      if (qty === null) {
        for (k = toks.length - 1; k >= 0; k--) {
          if (!used[k] && QTY.test(toks[k])) { qty = +toks[k].replace(/\D/g, ""); break; }
        }
      }
      return one(hits[0].it);
    }
    if (hits.length > 1) {
      hits.sort(function (a, b) { return a.i - b.i; });
      return hits.map(function (h) {
        var nx = toks[h.i + h.n], q = nx && !used[h.i + h.n] && QTY.test(nx) ? +nx.replace(/\D/g, "") : (qty || 1);
        return { it: h.it, q: q, raw: src };
      });
    }
    if (qty === null && toks.length > 1 && QTY.test(toks[toks.length - 1])) { qty = +toks.pop().replace(/\D/g, ""); s = toks.join(" "); }
    s = s.replace(/[\s\-—–:;,]+$/, "");
    return s ? [{ it: null, q: qty || 1, raw: s }] : [];
  };
  var inRfqQty = function (art, note) { var hit = findLine(art, execOf(art, note)); return hit ? hit.q : 0; };
  // список целиком: повторы складываются, к позициям, уже лежащим в запросе, количество добавляется; построчный отчёт — в окне запроса
  var bulkAdd = function (text) {
    var lines = String(text || "").split(/\r?\n/).filter(function (l) { return l.trim(); });
    var agg = [], byKey = {}, dup = false;
    lines.forEach(function (line) {
      parseLine(line).forEach(function (r) {
        var own = !!(r.it && r.it[2] && sq(r.raw).indexOf(sq(r.it[2])) >= 0);
        var key = r.it ? "c:" + r.it[0] + (own ? ":own" : "") : "f:" + r.raw.toLowerCase();
        if (byKey[key]) { byKey[key].q += r.q; byKey[key].src.push(r.raw); dup = true; return; }
        byKey[key] = { it: r.it, raw: r.raw, q: r.q, src: [r.raw], own: own };
        agg.push(byKey[key]);
      });
    });
    var nFree = 0, raised = false;
    var rows = agg.map(function (a) {
      var art = a.it ? a.it[0] : a.raw, note = a.it && a.it[2] ? (a.own ? "аналог" : OWN_NOTE) : "", before = inRfqQty(art, a.it ? note : "");
      if (a.it) rfqPut(art, a.it[1], a.q, note, "add"); else { rfqPut(art, FREE_NOTE, a.q, "", "add"); nFree++; }
      if (before) raised = true;
      var marks = [];
      if (a.src.length > 1) marks.push("сложено из " + a.src.length + " строк");
      if (before) marks.push("было " + before + ", стало " + (before + a.q));
      if (!a.it) marks.push("нет в каталоге, подберём");
      var uniq = a.src.filter(function (x, i, all) { return all.indexOf(x) === i; });
      return '<li class="' + (a.it ? "" : "rp-free") + (marks.length && a.it ? " rp-note" : "") + '"><span class="rp-src">' + esc(uniq.join(" · ")) + '</span>' +
        '<span class="rp-to">' + (a.it ? '<b class="' + cc(art) + '">' + esc(art) + "</b> " + esc(a.it[1]) : esc(a.raw)) + ' <strong>× ' + a.q + "</strong></span>" +
        (marks.length ? '<em>' + esc(marks.join("; ")) + "</em>" : "") + "</li>";
    }).join("");
    var rep = $("[data-rfq-report]");
    if (rep && agg.length) {
      rep.innerHTML = '<div class="rp-head"><b>Что разобрано из списка</b><button type="button" class="rp-x" data-rfq-report-x>Скрыть</button></div><ul>' + rows + "</ul>";
      rep.hidden = false;
    }
    var nl = lines.length, nIt = agg.length - nFree;
    return { total: agg.length, text: !agg.length ? "Не нашёл в тексте ни одной строки." :
      "Разобрано " + nl + " " + forms(nl, "строка", "строки", "строк") + ": " + nIt + " " + forms(nIt, "позиция", "позиции", "позиций") + " из каталога" +
      (nFree ? ", " + nFree + " подберём по описанию" : "") + (dup ? "; повторы сложены" : "") + (raised ? "; к тому, что уже было в запросе, добавлено" : "") + "." };
  };
  document.addEventListener("click", function (e) {
    var x = e.target.closest ? e.target.closest("[data-rfq-report-x]") : null;
    if (x) { var rp = $("[data-rfq-report]"); if (rp) rp.hidden = true; }
  });
  // список, вставленный в любое поле поиска, сразу уходит в запрос
  document.addEventListener("paste", function (e) {
    var el = e.target;
    if (!el || el.tagName !== "INPUT" || el.type !== "search") return;
    var text = (e.clipboardData || window.clipboardData).getData("text") || "";
    if (text.split(/\r?\n/).filter(function (l) { return l.trim(); }).length < 2) return;
    e.preventDefault();
    loadX(function () { var r = bulkAdd(text); say(r.text); rfqOpen(); });
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button, a") : null;
    if (!t) return;
    if (t.hasAttribute("data-rfq-open") || t.getAttribute("href") === "#zapros-list") { e.preventDefault(); rfqOpen(t.hasAttribute("data-bulk-focus"), t.hasAttribute("data-photo")); }
    else if (t.hasAttribute("data-rfq-close")) { dlg.close(); }
    else if (t.hasAttribute("data-add")) {
      var box = t.parentNode.classList.contains("addbox") ? t.parentNode : null;
      var q = box ? num($(".addq", box).value) : 1, art = t.getAttribute("data-add");
      var had = rfqPut(art, t.getAttribute("data-name"), q, t.getAttribute("data-own") ? OWN_NOTE : "", box ? "set" : "add");
      var pr = pairOf(art), offer = pr && !inRfq(pr.art) ? { label: "И " + pr.role + " " + pr.art + ", " + q + " шт.", fn: function () { addPair(pr.art, pr.role, q); } } : null;
      say(had && box ? (had === q ? "Уже в запросе: " + art + ", " + q + " шт." : "Количество обновлено: " + art + ", " + had + " → " + q + " шт.") : had ? "Прибавили: " + art + ", было " + had + ", стало " + (had + q) + " шт." : "Добавлено в запрос: " + art + ", " + q + " шт.", offer);
      if (t.hasAttribute("data-open") && !offer) say("Добавлено в запрос: " + art + ", " + q + " шт.", { label: "Открыть запрос", fn: function () { rfqOpen(); } });
      if (t.closest(".sug-row")) t.textContent = "✓ В запросе";
    } else if (t.hasAttribute("data-pair-add")) {
      var row = t.closest(".row"), rq = row && $(".addq", row) ? num($(".addq", row).value) : 1, pa = t.getAttribute("data-pair-add");
      rfqPut(pa, t.getAttribute("data-name"), rq, t.getAttribute("data-own") ? OWN_NOTE : "", "set");
      say("Добавлено в запрос: " + pa + ", " + rq + " шт.");
    } else if (t.hasAttribute("data-sug-add")) { addPair(t.getAttribute("data-sug-add"), t.getAttribute("data-sug-role"), num(t.getAttribute("data-sug-q"))); }
    else if (t.hasAttribute("data-rfq-rm")) {
      var ri = +t.getAttribute("data-rfq-rm"), gone = rfq.splice(ri, 1)[0];
      save(); rfqDraw();
      var nx = $$("[data-rfq-rm]")[Math.min(ri, rfq.length - 1)];
      if (nx) nx.focus(); else { var fr = $("#r-free"); if (fr) fr.focus(); }
      if (gone) say("Убрали из запроса: " + gone.a + ", " + gone.q + " шт.", { label: "Вернуть", fn: function () { rfq.splice(Math.min(ri, rfq.length), 0, gone); save(); rfqDraw(); say("Вернули: " + gone.a); } });
    }
  });
  document.addEventListener("change", function (e) {
    var i = e.target.getAttribute && e.target.getAttribute("data-rfq-q");
    if (i !== null && i !== undefined && rfq[+i]) { rfq[+i].q = num(e.target.value); save(); rfqDraw(); }
  });
  // Enter в поле количества рядом с кнопкой добавляет позицию
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.classList && e.target.classList.contains("addq")) { e.preventDefault(); $(".add", e.target.parentNode).click(); }
  });
  if (dlg) {
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });   // клик по затемнению закрывает
    var free = $("[data-rfq-free]", dlg);
    free.addEventListener("submit", function (e) {
      e.preventDefault();
      loadX(function () {
        var r = bulkAdd(free.elements.free.value);
        $("[data-rfq-bulk-msg]", dlg).textContent = r.text;
        if (r.total) free.elements.free.value = "";
      });
    });
    // поля формы переживают переход на другую страницу, как и позиции
    var KEYF = "inkraft-rfq-form-v1", rf = $("[data-rfq-form]", dlg), KEEP = ["phone", "email", "name", "company", "note"];
    try { var kept = JSON.parse(localStorage.getItem(KEYF) || "{}") || {}; KEEP.forEach(function (k) { if (kept[k] && rf.elements[k]) rf.elements[k].value = kept[k]; }); } catch (e) {}
    rf.addEventListener("input", function () {
      var o = {}; KEEP.forEach(function (k) { o[k] = rf.elements[k].value; });
      try { localStorage.setItem(KEYF, JSON.stringify(o)); } catch (e) {}
    });
    var errAt = function (inp, id, text) {
      if (inp && inp.setAttribute) inp.setAttribute("aria-invalid", text ? "true" : "false");
      var b = $("#" + id, dlg); if (b) b.textContent = text || "";
    };
    dlg.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-rfq-show-sent]")) showSent(); });
    $("[data-rfq-form]", dlg).addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, msg = $("[data-rfq-msg]", dlg);
      if (free.elements.free.value.trim()) { bulkAdd(free.elements.free.value); free.elements.free.value = ""; }   // недобавленный список не теряем
      var ph = f.elements.phone, em = f.elements.email, ok = f.elements.consent, bad = null;
      errAt(ph, "e-phone", ""); errAt(em, "e-mail", ""); errAt(ok, "e-consent", ""); ok.parentNode.classList.remove("is-err");
      var hasWhat = rfq.length || f.elements.note.value.trim() || (f.elements.file.files && f.elements.file.files.length);
      if (!hasWhat) { msg.textContent = "Добавьте хотя бы одну позицию, напишите комментарий или приложите файл."; msg.classList.add("is-err"); free.elements.free.focus(); return; }
      var pv = ph.value.trim(), ev = em.value.trim(), digits = pv.replace(/\D/g, "").length;
      if (!pv && !ev) { errAt(ph, "e-phone", "Оставьте телефон или почту: без них нам некуда прислать предложение."); bad = bad || ph; }
      if (pv && (digits < 10 || digits > 12 || /[a-zа-я]/i.test(pv))) { errAt(ph, "e-phone", "Проверьте номер: нужно 10 цифр после +7."); bad = bad || ph; }
      if (ev && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ev)) { errAt(em, "e-mail", "Проверьте адрес: в нём должны быть @ и точка."); bad = bad || em; }
      if (!ok.checked) { errAt(ok, "e-consent", "Без согласия на обработку данных мы не можем принять запрос."); ok.parentNode.classList.add("is-err"); bad = bad || ok; }
      if (bad) { msg.textContent = "Проверьте поля, отмеченные красным."; msg.classList.add("is-err"); bad.scrollIntoView({ block: "center" }); bad.focus(); return; }
      msg.classList.remove("is-err");
      var lines = rfq.map(function (x) { var inf = x.e === "аналог" ? catOf(x.a) : null; return (inf && inf[2] ? inf[2] + " (аналог к " + x.a + ")" : x.a) + " × " + x.q + (x.x ? " — " + x.x : "") + (x.n && x.n !== x.a ? " (" + x.n + ")" : ""); }).join("\n");
      var finish = function () {
        var n = rfq.length;
        lastSent = lines + (f.elements.note.value.trim() ? "\nКомментарий: " + f.elements.note.value.trim() : "");
        $("[data-rfq-done-text]", dlg).textContent = (n ? n + " " + forms(n, "позиция", "позиции", "позиций") : "Запрос без позиций из каталога") + ". " +
          (ev ? "Предложение пришлём на " + ev + (pv ? ", а если появятся вопросы, позвоним по номеру " + pv : "") : "Перезвоним по номеру " + pv) + ".";
        $("[data-rfq-sent]", dlg).innerHTML = rfq.map(function (x) {
          var inf = x.e === "аналог" ? catOf(x.a) : null, code = inf && inf[2] ? inf[2] : x.a;
          return '<li><b class="' + cc(code) + '">' + esc(code) + "</b> <span>" + esc(x.n && x.n !== x.a ? x.n : "") + (code !== x.a ? " · аналог к " + esc(x.a) : (x.x ? " · " + esc(x.x) : "")) + "</span> <strong>× " + x.q + "</strong></li>";
        }).join("");
        $("[data-rfq-main]", dlg).hidden = true; $("[data-rfq-foot]", dlg).hidden = true;
        var done = $("[data-rfq-done]", dlg); done.hidden = false; done.focus();
        sent = { t: Date.now(), n: n, lines: lastSent, text: $("[data-rfq-done-text]", dlg).textContent, html: $("[data-rfq-sent]", dlg).innerHTML };
        try { localStorage.setItem(KEYS, JSON.stringify(sent)); } catch (e) {}
        rfq = []; save(); rfqDraw();
        msg.textContent = ""; msg.classList.remove("is-err"); ok.checked = false; f.elements.note.value = "";
        if (f.elements.file) f.elements.file.value = "";
        var rp = $("[data-rfq-report]", dlg); if (rp) rp.hidden = true;
        $("[data-rfq-bulk-msg]", dlg).textContent = "";
        try { var kf = JSON.parse(localStorage.getItem(KEYF) || "{}") || {}; kf.note = ""; localStorage.setItem(KEYF, JSON.stringify(kf)); } catch (e) {}
      };
      var endpoint = dlg.getAttribute("data-endpoint") || "";
      if (!endpoint || (f.elements.website && f.elements.website.value)) { finish(); return; }   // адрес отправки решаем в Р2; заполненная ловушка — робот
      var fd = new FormData(f);
      fd.append("items", lines); fd.append("page", location.href);
      msg.textContent = "Отправляем…";
      fetch(endpoint, { method: "POST", body: fd }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        finish();
      }).catch(function () {
        msg.textContent = "Не получилось отправить. Список и поля сохранены: попробуйте ещё раз через минуту."; msg.classList.add("is-err");
      });
    });
    // финал: копия, печать, новый запрос. Список не стирается, пока не начат новый
    $("[data-rfq-copy]", dlg).addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lastSent).then(function () { say("Список скопирован"); }, function () { say("Не получилось скопировать: выделите список и скопируйте вручную"); });
    });
    $("[data-rfq-print]", dlg).addEventListener("click", function () { window.print(); });
    $("[data-rfq-new]", dlg).addEventListener("click", function () { rfqOpen(true); });   // список уже пуст: он ушёл в «отправленное»
  }

  // блок внизу страницы: список уходит в запрос, описание задачи — в комментарий
  $$("[data-bulk-form]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = f.elements.need.value, msg = $("[data-bulk-msg]", f);
      if (!text.trim()) { msg.textContent = "Вставьте список или напишите, что нужно."; msg.classList.add("is-err"); f.elements.need.focus(); return; }
      msg.classList.remove("is-err");
      if (f.getAttribute("data-bulk-form") === "note") {
        var note = $("#r-note", dlg); note.value = text.replace(/\s+/g, " ").trim(); say("Описание перенесено в комментарий к запросу"); rfqOpen();
      } else loadX(function () { var r = bulkAdd(text); msg.textContent = r.text; say(r.text); if (r.total) { f.elements.need.value = ""; rfqOpen(); } });
    });
  });
  // в макете у большинства позиций нет своей страницы: ссылка не должна бросать в начало
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest('a[href="#"]') : null;
    if (a) { e.preventDefault(); say("В макете у этой позиции пока нет своей страницы"); }
  });

  // исполнение, выбранное на главной, приходит в адресе: карточка открывается с отмеченным вариантом
  (function () {
    var m = /[?&]exec=([^&#]+)/.exec(location.search);
    if (!m) return;
    var want = decodeURIComponent(m[1].replace(/\+/g, " "));
    $$("[data-buy] input[name=exec]").forEach(function (r) { if (r.value === want) r.checked = true; });
  })();

  // карточка: «Добавить в запрос» с выбранным исполнением и количеством, по желанию вместе с парой
  $$("[data-buy]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var ex = $("input[name=exec]:checked", f), q = num($("input[name=qty]", f).value), pair = $("input[name=pair]", f), art = f.getAttribute("data-art");
      var note = ex ? (ex.value === "оба" ? OWN_NOTE : ex.value) : "", code = codeOf(art, execOf(art, note));
      var before = rfqPut(art, f.getAttribute("data-name"), q, note, "set");
      if (pair && pair.checked) rfqPut(pair.value, pair.getAttribute("data-name"), q, pair.getAttribute("data-own") ? OWN_NOTE : "", "set");
      var tail = pair && pair.checked ? " и " + pair.value : "";
      var open = { label: "Открыть запрос", fn: function () { rfqOpen(); } };
      if (!before) say("Добавлено в запрос: " + code + tail + ", по " + q + " шт.", open);
      else if (before === q) say("Уже в запросе: " + code + ", " + q + " шт. Измените количество и нажмите ещё раз", open);
      else say("Количество обновлено: " + code + ", " + before + " → " + q + " шт.", { label: "Сложить: " + (before + q) + " шт.", fn: function () {
        rfqPut(art, f.getAttribute("data-name"), before + q, note, "set"); say("В запросе: " + code + ", " + (before + q) + " шт.", open);
      } });
    });
    f.addEventListener("change", function (e) { if (e.target.name === "exec") drawBuy(true); });
  });

  var EXL = { "оба": "оригинал и аналог", "оригинал": "оригинал", "аналог": "аналог", "": "" };
  var drawBuy = function (syncQty) {
    $$("[data-buy]").forEach(function (f) {
      var art = f.getAttribute("data-art"), mine = rfq.filter(function (x) { return x.a === art; }), box = $("[data-buy-in]", f), lab = $("[data-buy-label]", f);
      var ex = $("input[name=exec]:checked", f), cur = findLine(art, execOf(art, ex ? (ex.value === "оба" ? OWN_NOTE : ex.value) : "")), qi = $("input[name=qty]", f);
      if (box) {
        box.hidden = !mine.length;
        box.innerHTML = mine.length ? "<span>В запросе: " + mine.map(function (x) { var c = codeOf(x.a, x.e); return '<b class="' + cc(c) + '">' + esc(c) + "</b> × " + x.q + (x.e ? " (" + EXL[x.e] + ")" : ""); }).join(", ") +
          '</span> <button type="button" class="link-btn" data-rfq-open>Открыть запрос</button>' : "";
      }
      if (lab) lab.textContent = cur ? "Обновить количество" : "Добавить в запрос";
      if (cur && qi && (syncQty || document.activeElement !== qi) && syncQty !== false) qi.value = cur.q;
    });
  };
  $$("[data-buy]").forEach(function (f) {
    var buy = $(".buy", f);
    if (!buy || !window.IntersectionObserver) return;
    var bar = document.createElement("div");
    bar.className = "buy-bar"; bar.hidden = true;
    bar.innerHTML = '<span class="' + cc(f.getAttribute("data-art")) + '">' + esc(f.getAttribute("data-art")) + '</span><button type="button" class="btn btn-red">Добавить в запрос</button>';
    document.body.appendChild(bar);
    $("button", bar).addEventListener("click", function () { buy.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(function () { $("button[type=submit]", f).focus(); }, 350); });
    new IntersectionObserver(function (es) { es.forEach(function (en) { bar.hidden = en.isIntersecting || en.boundingClientRect.top < 0; }); }).observe(buy);
  });

  // ---------- подбор комплекта Hypertherm HPR XD ----------
  var ico = function (role) {
    return '<svg class="ico" viewBox="0 0 72 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
      (H.ico[role] || H.ico.part) + "</svg>";
  };
  var metalName = function (k) { for (var i = 0; i < H.metals.length; i++) if (H.metals[i][0] === k) return H.metals[i][1]; return k; };
  $$("[data-picker]").forEach(function (box) {
    if (!H) return;
    var attr = function (n) { var v = box.getAttribute(n); return v === "" || v === null ? null : v; };
    var st = { metal: attr("data-metal"), amp: attr("data-amp") === null ? null : +attr("data-amp"), sys: attr("data-sys") === null ? null : +attr("data-sys"),
               bevel: false, gas: null, off: {} };
    var ampsBox = $("[data-pk-amps]", box), bevel = $("[data-pk-bevel]", box), stack = $("[data-pk-stack]", box);
    var emptyBox = $("[data-pk-empty]", box), result = $("[data-pk-result]", box), gasBox = $("[data-pk-gas]", box);
    var rowsFor = function (b) { return st.metal ? H.sets[st.metal].filter(function (r) { return r.bevel === b; }) : []; };
    var fits = function (r) { return st.sys === null || r.sys <= st.sys; };
    var current = function () {
      if (st.sys === null || !st.metal || st.amp === null) return null;
      return rowsFor(st.bevel).filter(function (r) { return r.amp === st.amp && fits(r); })[0] || null;
    };
    // газ: в части комплектов кожух, завихритель или электрод зависят от него
    var gasesOf = function (set) {
      var out = [];
      H.roles.forEach(function (role) {
        var cells = set.parts[role[0]];
        if (cells.length > 1) cells.forEach(function (c) { if (c[1] && out.indexOf(c[1]) < 0) out.push(c[1]); });
      });
      return out;
    };
    var pick = function (set, role) {
      var cells = set.parts[role];
      if (cells.length === 1) return cells[0];
      for (var i = 0; i < cells.length; i++) if (cells[i][1] === st.gas) return cells[i];
      return cells[0];
    };
    var chosen = function (set) { return H.roles.filter(function (r) { return !st.off[r[0]]; }).map(function (r) { return { role: r, cell: pick(set, r[0]) }; }); };
    var draw = function (animate) {
      $$("[data-pk-sys]", box).forEach(function (c) { c.setAttribute("aria-pressed", +c.getAttribute("data-pk-sys") === st.sys ? "true" : "false"); });
      $$("[data-pk-metal]", box).forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-pk-metal") === st.metal ? "true" : "false"); });
      if (st.bevel && !rowsFor(true).some(fits)) st.bevel = false;
      var rows = rowsFor(st.bevel);
      if (st.amp !== null && !rows.some(function (r) { return r.amp === st.amp && fits(r); })) st.amp = null;   // прежний ток новому выбору не подходит
      ampsBox.innerHTML = rows.length ? rows.map(function (r) {
        return '<button type="button" class="chip" data-amp-pick="' + r.amp + '" aria-pressed="' + (r.amp === st.amp) + '"' + (fits(r) ? "" : ' disabled title="Нужен источник мощнее"') + ">" +
          r.amp + (r.note ? " · " + esc(r.note) : "") + "</button>";
      }).join("") + (rows.some(function (r) { return !fits(r); }) ? '<small class="pk-amp-hint">Бледные значения — для источника мощнее</small>' : "") : '<span class="pk-wait">Сначала выберите металл</span>';
      bevel.disabled = !rowsFor(true).some(fits); bevel.checked = st.bevel;

      var set = current();
      emptyBox.hidden = !!set; result.hidden = !set;
      if (!set) {
        var left = [];
        if (st.sys === null) left.push("источник"); if (!st.metal) left.push("металл"); if (st.amp === null) left.push("ток");
        $("[data-pk-left]", box).textContent = left.length === 3 ? "Покажем семь деталей резака с артикулами: что есть в каталоге, а что привезём под запрос."
          : "Осталось выбрать: " + left.join(", ") + ".";
        box._set = null; return;
      }
      var gases = gasesOf(set);
      if (gases.length) {
        if (gases.indexOf(st.gas) < 0) {     // по умолчанию тот газ, под который детали есть в каталоге
          st.gas = gases.filter(function (g) {
            return H.roles.every(function (role) { var c = set.parts[role[0]]; if (c.length < 2) return true; var hit = c.filter(function (x) { return x[1] === g; })[0]; return !hit || H.cat[hit[0]]; });
          })[0] || gases[0];
        }
        gasBox.hidden = false;
        gasBox.innerHTML = '<span>От газа зависит часть деталей. Плазмообразующий газ:</span><div class="chips" role="group" aria-label="Газ">' + gases.map(function (g) {
          return '<button type="button" class="chip" data-pk-gas-pick="' + esc(g) + '" aria-pressed="' + (g === st.gas) + '">' + esc(g.replace(/^газ /, "")) + "</button>";
        }).join("") + "</div><small>Не знаете газ? Оставьте как есть: уточним, когда будем подтверждать запрос.</small>";
      } else { gasBox.hidden = true; st.gas = null; }

      var inCat = 0, hasOwn = false;
      stack.innerHTML = H.roles.map(function (role) {
        var c = pick(set, role[0]), info = H.cat[c[0]], on = !st.off[role[0]];
        if (info) inCat++; if (info && info.o && on) hasOwn = true;
        var tag = info ? '<span class="st-tag in">' + (info.o ? "оригинал и аналог" : "в каталоге") + "</span>" : '<span class="st-tag">под запрос</span>';
        var alt = role[0] === "electrode" && set.silver ? '<div class="st-cell st-alt"><small>другой вариант: SilverPlus</small><span class="st-art">' + esc(set.silver) + "</span>" +
          (H.cat[set.silver] ? "" : '<span class="st-tag">под запрос</span>') + "</div>" : "";
        return '<li class="st-it' + (on ? "" : " is-off") + '"><span class="st-ico">' + ico(role[0]) + '</span><span class="st-role">' + esc(role[1]) + "</span>" +
          '<div class="st-cell"><span class="st-art">' + esc(c[0]) + "</span>" + (info && info.o ? '<span class="' + (cc(info.o).indexOf("txt") > 0 ? "st-own txt" : "st-own") + '">' + esc(info.o) + "</span>" : "") + tag + "</div>" +
          '<label class="st-check"><input type="checkbox" data-pk-role="' + role[0] + '"' + (on ? " checked" : "") + "> в запрос</label>" + alt + "</li>";
      }).join("");
      $("[data-pk-title]", box).textContent = "Комплект на " + set.amp + " А" + (st.bevel ? ", резка со скосом" : "");
      $("[data-pk-sub]", box).textContent = metalName(st.metal) + ", " + H.systems[st.sys] + (set.note ? ", " + set.note : "") + ". " +
        H.roles.length + " деталей: " + (inCat === H.roles.length ? "все есть в каталоге." : inCat + " есть в каталоге, остальные под запрос.");
      $("[data-pk-exec]", box).hidden = !hasOwn;
      var n = chosen(set).length;
      $("[data-pk-add]", box).disabled = !n;
      $("[data-pk-add-text]", box).textContent = n ? "Добавить в запрос: " + n + " " + forms(n, "деталь", "детали", "деталей") : "Отметьте хотя бы одну деталь";
      box._set = set;
      if (animate) { stack.classList.remove("is-new"); void stack.offsetWidth; stack.classList.add("is-new"); }
    };
    // «только электрод и сопло»: то, что меняют чаще всего
    var only = $("[data-pk-only]", box);
    if (only) only.addEventListener("click", function () {
      var two = !(st.off.tube && st.off.swirl && st.off.ret && st.off.shield && st.off.cap && !st.off.electrode && !st.off.nozzle);
      H.roles.forEach(function (r) { st.off[r[0]] = two ? !(r[0] === "electrode" || r[0] === "nozzle") : false; });
      only.textContent = two ? "Вернуть весь комплект" : "Только электрод и сопло";
      draw(false);
    });
    // на узком экране результат подбора появляется ниже края: после последнего выбора прокручиваем к нему
    var toResult = function () {
      if (window.innerWidth > 860 || !result || result.hidden) return;
      var hdH = (document.querySelector(".hd") || { offsetHeight: 64 }).offsetHeight;
      window.scrollTo({ top: result.getBoundingClientRect().top + window.scrollY - hdH - 12, behavior: "smooth" });
    };
    // кнопки перерисовываются: фокус возвращаем на ту же кнопку
    var refocus = function (attr, val) { var b = $("[" + attr + '="' + val + '"]', box); if (b) b.focus({ preventScroll: true }); };
    box.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("button") : null;
      if (!t || t.closest(".qty")) return;
      var was = !result || result.hidden;
      if (t.hasAttribute("data-pk-sys")) {
        var a0 = st.amp; st.sys = +t.getAttribute("data-pk-sys"); draw(true); refocus("data-pk-sys", st.sys); if (was) toResult();
        if (a0 !== null && st.amp === null) say("Ток " + a0 + " А этот источник не поддерживает: выберите другой");
      }
      else if (t.hasAttribute("data-pk-metal")) { st.metal = t.getAttribute("data-pk-metal"); st.gas = null; draw(true); refocus("data-pk-metal", st.metal); if (was) toResult(); }
      else if (t.hasAttribute("data-amp-pick")) { st.amp = +t.getAttribute("data-amp-pick"); st.gas = null; draw(true); refocus("data-amp-pick", st.amp); if (was) toResult(); }
      else if (t.hasAttribute("data-pk-gas-pick")) { st.gas = t.getAttribute("data-pk-gas-pick"); draw(true); }
      else if (t.hasAttribute("data-pk-add") && box._set) {
        var set = box._set, sets = num($("[data-pk-sets]", box).value), ex = $("[data-pk-exec] input:checked", box);
        var base = "комплект " + set.amp + " А, " + metalName(st.metal).toLowerCase() + (st.gas ? ", " + st.gas : "");
        var parts = chosen(set), upd = 0;
        parts.forEach(function (p) {
          var info = H.cat[p.cell[0]];
          if (rfqPut(p.cell[0], p.role[1], sets, base + (info && info.o && ex ? ", " + ex.value : ""), "add")) upd++;
        });
        say("Добавлено в запрос: " + parts.length + " " + forms(parts.length, "деталь", "детали", "деталей") + ", по " + sets + " шт." +
          (upd ? " " + (upd === 1 ? "Одна уже была" : upd + " уже были") + " в запросе: количество прибавлено." : ""));
        rfqOpen();
      }
    });
    box.addEventListener("change", function (e) {
      var role = e.target.getAttribute && e.target.getAttribute("data-pk-role");
      if (role) { st.off[role] = !e.target.checked; draw(false); }
    });
    bevel.addEventListener("change", function () { st.bevel = bevel.checked; draw(true); });
    var ps = new URLSearchParams(location.search).get("sys");
    if (ps !== null && /^[0-3]$/.test(ps) && !box.classList.contains("is-compact")) st.sys = +ps;
    draw(false);
  });

  // ---------- живые подсказки под строкой поиска: позиции по мере ввода и быстрые действия ----------
  $$("[data-suggest]").forEach(function (form) {
    var input = $("input[type=search]", form), box = $("[data-sug]", form);
    if (!input || !box || !window.CAT) return;
    var idx = window.CAT.map(mkHit);
    var quick = '<p class="sug-h">Можно и так</p>' +
      '<a class="sug-act" href="#zapros-list" data-bulk-focus>Вставить список артикулов: разберём и положим в запрос</a>' +
      '<a class="sug-act" href="#zapros-list">Прислать фото шильдика или детали</a>';
    var hide = function () { box.hidden = true; input.setAttribute("aria-expanded", "false"); };
    var open = function () { box.hidden = false; input.setAttribute("aria-expanded", "true"); };
    var draw = function () {
      var raw = input.value.trim();
      if (!raw) { box.innerHTML = quick; open(); return; }
      var words = wordsOf(raw), fl = flat(raw), hits = [], i;
      for (i = 0; i < idx.length && hits.length < 6; i++) if (isHit(idx[i], words, fl)) hits.push(idx[i]);
      if (hits.length < 6) {
        // позиции разделов марок подгружаются с первым поиском: подсказки дорисуем, когда они придут
        if (!xReady()) loadX(function () { if (input.value.trim() === raw && !box.hidden) draw(); });
        var xi = xIdx();
        for (i = 0; i < xi.length && hits.length < 6; i++) if (isHit(xi[i], words, fl)) hits.push(xi[i]);
      }
      var rows = hits.map(function (it) {
        return '<div class="sug-row"><a href="' + hrefOf(it) + '"><b class="' + cc(it.art) + '">' + esc(it.art) + "</b><span>" + esc(it.name) + "</span></a>" +
          '<button type="button" data-add="' + esc(it.art) + '" data-name="' + esc(it.name) + '">В запрос</button></div>';
      }).join("");
      var foot = hits.length
        ? '<a class="sug-all" href="' + ROOT + "katalog/" + IDX + "?q=" + encodeURIComponent(raw) + '">Показать все результаты</a>'
        : '<p class="sug-h">В подсказках такого нет. Нажмите Enter: поищем по всему каталогу, а чего в нём нет, добавите в запрос как есть.</p>';
      var hp = hprOf(raw), lead = hp ? '<a class="sug-act sug-hpr" href="' + hp.href + '">' + esc(hp.label) + "</a>" : "";
      box.innerHTML = lead + rows + '<div class="sug-foot">' + foot + "</div>";
      open();
    };
    input.addEventListener("input", draw);
    input.addEventListener("focus", function () { loadX(); });
    var quiet = false;      // Esc возвращает фокус в поле, но подсказки при этом не открывает заново
    input.addEventListener("focus", function () { if (!quiet) draw(); });
    // с клавиатуры: стрелка вниз ведёт из поля в подсказки и дальше по ним, вверх — обратно; Esc закрывает и возвращает в поле
    form.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { if (!box.hidden) { hide(); quiet = true; input.focus(); quiet = false; } return; }
      if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
      var stops = $$(".sug-row a, .sug-all, .sug-act", box), at = stops.indexOf(document.activeElement);
      if (box.hidden || !stops.length || (at < 0 && (document.activeElement !== input || ev.key === "ArrowUp"))) return;
      ev.preventDefault();
      var next = ev.key === "ArrowDown" ? at + 1 : at - 1;
      if (next < 0) input.focus(); else if (next < stops.length) stops[next].focus();
    });
    document.addEventListener("click", function (ev) { if (!form.contains(ev.target)) hide(); });
  });

  // ---------- панель каталога: открываем, когда курсор подвели, а не когда он остался на слове после перехода ----------
  $$(".hd-cat").forEach(function (box) {
    var moved = false, timer;
    window.addEventListener("pointermove", function () { moved = true; }, { capture: true, once: true });
    var open = function () { if (moved) { clearTimeout(timer); box.classList.add("is-open"); } };
    box.addEventListener("pointerenter", open);
    box.addEventListener("pointermove", open);
    box.addEventListener("pointerleave", function () { timer = setTimeout(function () { box.classList.remove("is-open"); }, 140); });
  });

  // ---------- меню для узких экранов ----------
  var menu = $("#menu");
  $$("[data-menu-open]").forEach(function (b) {
    b.addEventListener("click", function () { if (menu && menu.showModal && !menu.open) menu.showModal(); });
  });
  if (menu) menu.addEventListener("click", function (ev) { if (ev.target === menu) menu.close(); });

  // ---------- раздел: поиск, металл, ток, «есть аналог» ----------
  var list = $("[data-list]");
  if (list) {
    var q = $("[data-q]"), count = $("[data-count]"), empty = $("[data-empty]"), fh = $("[data-found]");
    var xbox = $("[data-xres]"), spisok = $("#spisok"), lastShown = 0;
    // что нашлось в разделах марок: строки ведут к своей строке таблицы на странице группы
    var drawX = function () {
      if (!xbox) return;
      var raw = q.value.trim();
      if (!raw) { xbox.hidden = true; if (spisok) spisok.hidden = false; return; }
      var only = xbox.getAttribute("data-xall") || undefined;   // на главной раздела марки — только её позиции
      if (!xReady(only)) { loadX(drawX, only); return; }
      var words = wordsOf(raw), fl = flat(raw), xi = only ? xAll(only) : xIdx(), hits = [], MAX = 60;
      for (var i = 0; i < xi.length; i++) if (isHit(xi[i], words, fl)) hits.push(xi[i]);
      xbox.hidden = !hits.length;
      if (spisok) spisok.hidden = !lastShown && hits.length > 0;
      if (!hits.length) return;
      $("[data-xres-n]", xbox).textContent = hits.length;
      $("[data-xres-list]", xbox).innerHTML = hits.slice(0, MAX).map(function (it) {
        return '<div class="row row-buy row-x"><span class="row-ico">' + (it.img ? '<img src="' + ROOT + "assets/img/" + esc(it.img) + '" alt="" loading="lazy">' : "") + "</span>" +
          '<span class="row-code"><span class="row-art' + (cc(it.art) === "num" ? "" : " txt") + '">' + esc(it.art) + "</span></span>" +
          '<span class="row-name"><a href="' + hrefOf(it) + '">' + esc(it.name) + "</a></span><span class=\"row-side\">" + esc(it.brand) + "</span>" +
          '<span class="addbox"><input class="addq" type="number" min="1" value="1" inputmode="numeric" aria-label="Количество, шт."><button type="button" class="add" data-add="' +
          esc(it.art) + '" data-name="' + esc(it.name) + '">В запрос</button></span></div>';
      }).join("") + (hits.length > MAX ? '<p class="xres-more">Показаны первые ' + MAX + " из " + hits.length + ". Уточните запрос: добавьте обозначение или размер.</p>" : "");
      rfqDraw();
    };
    var state = { amp: "", two: false, metal: "" };
    var has = wordHit;
    var apply = function () {
      var words = wordsOf(q.value), shown = 0, raw = q.value.trim();
      if (fh && !fh.hidden) $("[data-found-title]", fh).textContent = raw ? "«" + raw + "»" : (list.getAttribute("data-all") || "Весь раздел");
      if (fh) {
        var hp = hprOf(raw), hb = $("[data-found-hpr]", fh);
        if (!hb && hp) { hb = document.createElement("a"); hb.className = "found-hpr"; hb.setAttribute("data-found-hpr", ""); fh.appendChild(hb); }
        if (hb) { hb.hidden = !hp; if (hp) { hb.href = hp.href; hb.textContent = hp.label + " →"; } }
      }
      // артикул с пробелами («041 802») ищем ещё и слитно
      var joined = nrm(raw).replace(/[^0-9a-zа-я]/g, "");
      $$(".grp", list).forEach(function (g) {
        var n = 0, vis = 0;
        $$(".row", g).forEach(function (r) {
          var hay = r._h || (r._h = nrm(r.getAttribute("data-s"))), flatHay = r._f || (r._f = hay.replace(/[^0-9a-zа-я ]/g, "")), ok = true;
          var ra = (r.getAttribute("data-amps") || "").trim();
          if (words.length) {
            // «сопло 260»: число рядом со словом — ток позиции, а не «260» из «HPRXD130/260/400/800»
            ok = words.every(function (w) {
              if (ra && words.length > 1 && /^\d{2,3}$/.test(w)) return (" " + ra + " ").indexOf(" " + w + " ") > -1;
              return has(hay, flatHay, w);
            });
            if (!ok && joined.length > 3 && /\d/.test(joined)) ok = flatHay.replace(/ /g, "").indexOf(joined) > -1;
          }
          if (ok && state.amp) ok = (" " + r.getAttribute("data-amps") + " ").indexOf(" " + state.amp + " ") > -1;
          if (ok && state.metal) ok = (" " + r.getAttribute("data-metal") + " ").indexOf(" " + state.metal + " ") > -1;
          if (ok && state.two) ok = r.hasAttribute("data-two");
          r.hidden = !ok;
          // строка может стоять за несколько позиций (группа изделий в разделе марки): их число в data-n
          if (ok) { vis++; n += r.hasAttribute("data-n") ? +r.getAttribute("data-n") : 1; }
        });
        $$("[data-sub]", g).forEach(function (s) { s.hidden = !$(".row:not([hidden])", s); });   // подзаголовок без строк не показываем
        g.hidden = !vis; shown += vis; g._n = n;
        var hn = $("h2 .num", g); if (hn) hn.textContent = fmt(n);   // число в заголовке группы — сколько позиций видно сейчас
      });
      $$(".toc a").forEach(function (a) { var g = $(a.getAttribute("href")); if (!g) return; var s = $(".num", a); a.hidden = g.hidden; if (s) s.textContent = fmt(g._n || 0); });
      var rs = $("[data-reset]"); if (rs) rs.hidden = !(q.value.trim() || state.amp || state.metal || state.two);
      var unit = (list.getAttribute("data-unit") || "позиция|позиции|позиций").split("|");
      count.textContent = fmt(shown) + " " + forms(shown, unit[0], unit[1], unit[2]);
      empty.hidden = shown > 0;
      lastShown = shown;
      if (!shown) {
        var addBtn = $("[data-empty-add]", empty), known = raw ? catOf(raw) : null;
        $("[data-empty-title]", empty).textContent = raw ? "«" + raw + "» " + (list.getAttribute("data-where") || "в разделе") + " не нашлось" : "Под этот отбор ничего не попало";
        $("[data-empty-text]", empty).textContent = known ? "Но в каталоге она есть: " + known[1] + ". Добавьте её в запрос."
          : raw ? "В каталоге не всё, что можем поставить. Добавьте позицию в запрос как есть: подберём и ответим в коммерческом предложении."
          : "Снимите часть условий отбора или отправьте запрос: подберём.";
        addBtn.hidden = !raw; addBtn.textContent = "Добавить «" + (known ? known[0] : raw) + "» в запрос";
      }
      drawX();
    };
    q.addEventListener("input", apply);
    // строка поиска, которая отбирает список на этой же странице: Enter никуда не уводит, а показывает результат
    $$("form[data-live]").forEach(function (f) {
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var t = document.getElementById(f.getAttribute("data-live"));
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    $$("[data-eg]").forEach(function (b) {
      b.addEventListener("click", function (ev) { ev.preventDefault(); q.value = b.getAttribute("data-eg"); apply(); q.focus(); });
    });
    var reset = $("[data-reset]");
    if (reset) reset.addEventListener("click", function () {
      q.value = ""; state.amp = ""; state.metal = ""; state.two = false;
      $$("[data-amp], [data-metal-f], [data-two-toggle]").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      apply(); q.focus();
    });
    $("[data-empty-add]", empty).addEventListener("click", function () {
      var raw = q.value.trim(); if (!raw) return;
      loadX(function () { var r = bulkAdd(raw); say(r.text); rfqOpen(); });
    });
    var toggle = function (attr, key) {
      $$("[" + attr + "]").forEach(function (c) {
        c.addEventListener("click", function () {
          var v = c.getAttribute(attr);
          state[key] = state[key] === v ? "" : v;
          $$("[" + attr + "]").forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute(attr) === state[key] ? "true" : "false"); });
          apply();
        });
      });
    };
    toggle("data-amp", "amp"); toggle("data-metal-f", "metal");
    var two = $("[data-two-toggle]");
    if (two) two.addEventListener("click", function () { state.two = !state.two; two.setAttribute("aria-pressed", state.two ? "true" : "false"); apply(); });
    var m = /[#&]tok-(\d+)/.exec(location.hash);
    if (m) { var chip = $('[data-amp="' + m[1] + '"]'); if (chip) chip.click(); }
    // пришли с поиском из шапки или с главной: результат наверху, витрина раздела убрана
    var qs = (new URLSearchParams(location.search).get("q") || "").trim();
    if (qs) {
      q.value = qs;
      $$("[data-browse]").forEach(function (el) { el.hidden = true; });
      $$("[data-search-only]").forEach(function (el) { el.hidden = false; });
      document.title = "«" + qs + "» — поиск — ИнКрафт";   // на странице каталога список виден только при поиске
      if (fh) fh.hidden = false;
      var hq = $("#hq"); if (hq) hq.value = qs;
      apply();
    }
  }

  // ---------- роботы: подсветка дуги, сортировка и отбор ----------
  $$("[data-reach]").forEach(function (box) {
    var fixed = box.getAttribute("data-reach");
    var set = function (slug) {
      $$(".arc, .arc-label, .reach-mark", box).forEach(function (el) { el.classList.toggle("is-on", el.getAttribute("data-slug") === slug); });
      $$("tr[data-slug]", box).forEach(function (tr) { tr.classList.toggle("is-on", tr.getAttribute("data-slug") === slug && !!slug); });
    };
    $$("tr[data-slug]", box).forEach(function (tr) {
      tr.addEventListener("mouseenter", function () { set(tr.getAttribute("data-slug")); });
      tr.addEventListener("focusin", function () { set(tr.getAttribute("data-slug")); });
      tr.addEventListener("click", function () { set(tr.getAttribute("data-slug")); });
    });
    var tb = $("tbody", box);
    if (tb) tb.addEventListener("mouseleave", function () { set(fixed); });
    set(fixed);

    var filter = $("[data-rb-filter]", box);
    if (!filter || !tb) return;
    var applyRb = function () {
      var minLoad = parseFloat($('[data-rb-min="load"]', filter).value) || 0, minReach = parseFloat($('[data-rb-min="reach"]', filter).value) || 0;
      var weld = $("[data-rb-weld]", filter).checked, n = 0, total = 0;
      $$("tr[data-slug]", tb).forEach(function (tr) {
        var ok = +tr.getAttribute("data-load") >= minLoad && +tr.getAttribute("data-reach") >= minReach && (!weld || tr.getAttribute("data-kind") === "сварочный");
        tr.classList.toggle("is-off", !ok); total++; if (ok) n++;
        $$('[data-slug="' + tr.getAttribute("data-slug") + '"]', box).forEach(function (el) { if (el !== tr) el.classList.toggle("is-off", !ok); });
      });
      var active = minLoad || minReach || weld;
      $("[data-rb-count]", filter).textContent = active ? (n ? "Подходит " + n + " из " + total : "Под эти условия роботов нет") : "";
    };
    filter.addEventListener("input", applyRb); filter.addEventListener("change", applyRb);
    $$("[data-rb-sort]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-rb-sort"), desc = b.getAttribute("aria-pressed") === "true" && b.getAttribute("data-dir") !== "desc";
        $$("[data-rb-sort]", box).forEach(function (x) { x.setAttribute("aria-pressed", "false"); x.removeAttribute("data-dir"); });
        b.setAttribute("aria-pressed", "true"); b.setAttribute("data-dir", desc ? "desc" : "asc");
        $$("tr[data-slug]", tb).sort(function (a, c) { return (+a.getAttribute("data-" + key) - +c.getAttribute("data-" + key)) * (desc ? -1 : 1); })
          .forEach(function (tr) { tb.appendChild(tr); });
      });
    });
  });

  // ---------- стартовая панель: три способа начать ----------
  $$("[data-start]").forEach(function (box) {
    $$("[data-start-tab]", box).forEach(function (tab) {
      tab.addEventListener("click", function () {
        var key = tab.getAttribute("data-start-tab");
        $$("[data-start-tab]", box).forEach(function (x) { x.setAttribute("aria-selected", x === tab ? "true" : "false"); });
        $$("[data-start-pane]", box).forEach(function (pane) { pane.hidden = pane.getAttribute("data-start-pane") !== key; });
        var field = $('[data-start-pane="' + key + '"] input, [data-start-pane="' + key + '"] textarea', box);
        if (field) field.focus();
      });
    });
  });

  // ---------- вариант «один кадр»: сцена меняется сама; переключают кнопки, ссылки-разделы или стрелки ----------
  $$("[data-stage]").forEach(function (stage) {
    var imgs = $$(".stage-img", stage), gos = $$("[data-stage-go]", stage);
    var cur = 0, t = 0, last = 0, over = false, inside = false, auto = true, LEN = 5200;
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var put = function (sel, fn) { var el = $(sel, stage); if (el) fn(el); };
    // скрытые сцены не тянутся вместе с первой: их адрес лежит в data-src
    var load = function (im) { var s = im.getAttribute("data-src"); if (s && !im.getAttribute("src")) im.setAttribute("src", s); };
    window.addEventListener("load", function () { setTimeout(function () { imgs.forEach(load); }, 400); });
    var show = function (i) {
      cur = (i + imgs.length) % imgs.length;
      t = 0;
      load(imgs[cur]);
      imgs.forEach(function (im, k) { im.classList.toggle("is-on", k === cur); });
      gos.forEach(function (g) {
        var on = +g.getAttribute("data-stage-go") === cur;
        g.classList.toggle("is-on", on);
        if (on) g.setAttribute("aria-current", "true"); else g.removeAttribute("aria-current");
      });
      var im = imgs[cur];
      put("[data-stage-title]", function (el) { el.textContent = im.getAttribute("data-title"); });
      put("[data-stage-sub]", function (el) { el.textContent = im.getAttribute("data-sub"); });
      put("[data-stage-link]", function (el) { el.setAttribute("href", im.getAttribute("data-href")); });
      put("[data-stage-n]", function (el) { el.textContent = (cur < 9 ? "0" : "") + (cur + 1); });
      stage.style.setProperty("--p", still || !auto ? "1" : "0");
    };
    gos.forEach(function (g) {
      g.addEventListener("click", function (ev) {
        var i = +g.getAttribute("data-stage-go");
        if (g.tagName === "A" && i === cur) return;   // по ссылке текущей сцены уходим в раздел
        ev.preventDefault();
        auto = false;      // сцену выбрали сами: дальше она не меняется
        show(i);
      });
    });
    put("[data-stage-prev]", function (el) { el.addEventListener("click", function () { auto = false; show(cur - 1); }); });
    put("[data-stage-next]", function (el) { el.addEventListener("click", function () { auto = false; show(cur + 1); }); });
    // сцена ждёт, пока курсор на переключателе или фокус где-то на первом экране: в поле поиска или на вкладках
    put("[data-stage-ctl]", function (el) {
      el.addEventListener("mouseenter", function () { over = true; });
      el.addEventListener("mouseleave", function () { over = false; });
    });
    var zone = stage.parentNode;
    zone.addEventListener("focusin", function () { inside = true; });
    zone.addEventListener("focusout", function () { inside = false; });
    show(0);
    if (still || imgs.length < 2) return;
    var tick = function (now) {
      var dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (auto && !over && !inside) {
        t += dt;
        if (t >= LEN) show(cur + 1); else stage.style.setProperty("--p", (t / LEN).toFixed(3));
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // ---------- фото крупнее ----------
  var zoom = $("#zoom");
  if (zoom && zoom.showModal) {
    document.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-zoom]") : null;
      if (b) {
        var im = $("img", b);
        $("img", zoom).src = im.currentSrc || im.src;
        $("[data-zoom-cap]", zoom).textContent = b.getAttribute("data-cap") || "";
        zoom.showModal();
        return;
      }
      if (e.target === zoom || (e.target.closest && e.target.closest("[data-zoom-x]"))) zoom.close();
    });
  }

  window.__bulk = { parseLine: parseLine };   // для проверки разбора
  rfqDraw();
})();
