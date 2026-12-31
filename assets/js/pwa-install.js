// PrepperFamily.org — Botón de instalación de la PWA y experiencia de la app.
// En el navegador: el botón de instalación se muestra siempre (salvo
// que la app ya esté instalada), porque el evento beforeinstallprompt
// no siempre llega: no existe en iOS ni en navegadores dentro de otras
// apps. Al tocarlo, si el navegador ofrece la instalación se usa el
// aviso nativo; si no, se muestran los pasos manuales.
// En la app instalada (modo standalone) la experiencia es propia y no
// toca la web: header compacto de 60 px (logo sin fondo, buscar,
// idioma) que se oculta al bajar y reaparece al subir, transparente
// sobre la portada y sólido al desplazarse; portada al 75 % de la
// pantalla con degradado para el contraste; filtros de la biblioteca
// fijos bajo el header, con conteos; barra inferior con Inicio, Guías,
// Guardados y Donar; en los artículos, barra mínima de lectura con
// progreso dorado y bloque de donación al final.
// El pie de página se carga por JS después de la página, así que un
// MutationObserver revela los botones que llegan tarde.
(function () {
  // ── Actualización automática de la app ───────────────────────────────
  // Al abrir (y al volver a primer plano) se pide revisar si hay un
  // Service Worker nuevo; cuando el nuevo toma el control, la página
  // se recarga una sola vez para mostrar ya la versión nueva, sin que
  // el usuario borre datos ni reinstale. La primera instalación (sin
  // controlador previo) no recarga.
  if ('serviceWorker' in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloadingForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloadingForUpdate) return;
      reloadingForUpdate = true;
      window.location.reload();
    });
    var checkForUpdate = function () {
      navigator.serviceWorker.getRegistration()
        .then(function (reg) { if (reg) return reg.update(); })
        .catch(function () {});
    };
    checkForUpdate();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') checkForUpdate();
    });
  }

  var deferredPrompt = null;
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // ── Contexto compartido (solo app) ───────────────────────────────────
  var isGitHub = location.hostname.endsWith('github.io');
  var base = isGitHub ? '/prepperfamily-site' : '';
  var isSpanish = window.location.pathname.indexOf('/es/') !== -1;
  var homeUrl = base + (isSpanish ? '/es/' : '/');
  var savedUrl = base + (isSpanish ? '/es/guardados/' : '/en/saved/');
  var guidesUrl = homeUrl + '#library';
  var shopUrl = base + (isSpanish ? '/es/tienda/' : '/en/shop/');
  var gameUrl = base + (isSpanish ? '/es/juegos/' : '/en/games/');
  var communityUrl = 'https://www.facebook.com/profile.php?id=100094190691995';
  var donateUrl = 'https://donate.stripe.com/fZudR93cKcU1cGwgC5d7q01';
  var path = window.location.pathname;
  var isHome = path === base + '/' || path === base + '/es/' || path === base + '/en/' || path === base;
  var isSavedPage = path.indexOf('/guardados/') !== -1 || path.indexOf('/saved/') !== -1;
  var isArticle = !!document.getElementById('pf-article-nav-top');
  var isGamePage = /\/(es\/juegos|en\/games)\/[^\/]+\//.test(path);

  function pageUrl() {
    return window.location.href.split('#')[0].split('?')[0];
  }

  function readSaved() {
    try {
      var list = JSON.parse(localStorage.getItem('pf-guardados-v1') || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) { return []; }
  }

  function cleanTitle() {
    return (document.title || 'PrepperFamily.org')
      .replace(/\s*\|\s*PrepperFamily\.org\s*$/, '').trim();
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function addStyle(id, rules) {
    if (document.getElementById(id)) return;
    var style = document.createElement('style');
    style.id = id;
    style.textContent = rules.join('\n');
    document.head.appendChild(style);
  }

  // ── Scroll compartido: header hide-on-scroll + progreso de lectura ──
  var lastScrollY = window.scrollY || 0;
  function onScroll() {
    var y = window.scrollY || 0;
    var header = document.getElementById('pf-app-header');
    if (header) {
      if (y > lastScrollY && y > 90) header.classList.add('is-hidden');
      else header.classList.remove('is-hidden');
      if (isHome) {
        if (y > 24) header.classList.add('is-solid');
        else header.classList.remove('is-solid');
      }
    }
    var prog = document.getElementById('pf-read-progress');
    if (prog) {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      prog.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + '%';
    }
    lastScrollY = y;
  }

  // ── Barra inferior: Guías · Guardados · Sembrar · Explorar ───────────
  // (2026-12-02, Jesús: sin botón de Ajustes en la barra; el idioma
  // vive en el encabezado, como en la web, para que se vea más.)
  function initAppMenu() {
    var savedLabel = isSpanish ? 'Guardados' : 'Saved';
    var donateLabel = isSpanish ? 'Sembrar' : 'Sow';
    var exploreLabel = isSpanish ? 'Explorar' : 'Explore';
    var guidesLabel = isSpanish ? 'Guías' : 'Guides';

    var savedCount = readSaved().length;
    var seenCount = 0;
    try { seenCount = parseInt(localStorage.getItem('pf-guardados-vistos') || '0', 10) || 0; } catch (_) {}
    var newCount = savedCount - seenCount;

    var svgBook = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 6c-1.5-1.3-3.6-2-6-2v14c2.4 0 4.5.7 6 2 1.5-1.3 3.6-2 6-2V4c-2.4 0-4.5.7-6 2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6v14" stroke="currentColor" stroke-width="1.8"/></svg>';
    var svgBookmark = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 4h10v16l-5-3.6L7 20V4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    var svgHeart = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21v-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 13c0-3.3-2.7-6-6-6H4v2c0 3.3 2.7 6 6 6h2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 11c0-3.3 2.7-6 6-6h2v2c0 3.3-2.7 6-6 6h-2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

    var svgCompass = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" fill="currentColor"/></svg>';

    addStyle('pf-app-menu-styles', [
      'html:has(body.pf-app), body.pf-app { overflow-x: clip; max-width: 100%; }',
      'body.pf-app img, body.pf-app video { max-width: 100%; }',
      '#pf-app-menu{position:fixed;left:0;right:0;bottom:0;z-index:9999;display:flex;justify-content:center;gap:4px;width:100vw;max-width:100vw;box-sizing:border-box;min-height:64px;padding:6px 10px calc(6px + env(safe-area-inset-bottom,0px));background:#274828;border-top:1px solid rgba(201,168,76,.45);box-shadow:0 -4px 18px rgba(0,0,0,.25);}',
      '.pf-app-menu-item{position:relative;flex:1 1 0;min-width:0;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6px 4px 4px;color:#FBF6EC;text-decoration:none;font-family:inherit;font-size:.72rem;font-weight:700;letter-spacing:.02em;line-height:1.2;border:0;border-radius:10px;white-space:nowrap;opacity:.75;background:transparent;cursor:pointer;}',
      '.pf-app-menu-item svg{width:20px;height:20px;}',
      '.pf-app-menu-item.is-active{opacity:1;background:rgba(251,246,236,.14);box-shadow:inset 0 2px 0 #C9A84C;}',
      '.pf-app-menu-item:active{background:rgba(251,246,236,.10);}',
      '.pf-app-menu-count{position:absolute;top:0;right:calc(50% - 24px);min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#C9A84C;color:#3a2c0e;font-size:.7rem;font-weight:700;line-height:18px;text-align:center;}',
      '.pf-app-menu-donate{background:#C9A84C;color:#3a2c0e;opacity:1;}',
      '.pf-app-menu-donate svg{color:#3a2c0e;}',
      'body.pf-app-menu-on{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px));}'
    ]);

    var bar = document.createElement('nav');
    bar.id = 'pf-app-menu';
    bar.setAttribute('aria-label', isSpanish ? 'Menú de la aplicación' : 'App menu');
    var badge = newCount > 0 ? '<span class="pf-app-menu-count">' + newCount + '</span>' : '';
    bar.innerHTML =
      '<button type="button" id="pf-menu-guides" class="pf-app-menu-item">' + svgBook + '<span>' + guidesLabel + '</span></button>' +
      '<a class="pf-app-menu-item' + (isSavedPage ? ' is-active' : '') + '" href="' + savedUrl + '">' + svgBookmark + '<span>' + savedLabel + '</span>' + badge + '</a>' +
      '<button type="button" id="pf-menu-donate" class="pf-app-menu-item pf-app-menu-donate">' + svgHeart + '<span>' + donateLabel + '</span></button>' +
      '<button type="button" id="pf-menu-explore" class="pf-app-menu-item">' + svgCompass + '<span>' + exploreLabel + '</span></button>';
    document.body.appendChild(bar);
    document.body.classList.add('pf-app-menu-on');
    // Guías es el botón principal: animación de apertura y entra en
    // Almacena (decisión de Jesús 2026-12-30).
    var guidesBtn = document.getElementById('pf-menu-guides');
    if (guidesBtn) guidesBtn.addEventListener('click', function () {
      var storeUrl = base + (isSpanish ? '/es/sustento-material/almacena/' : '/en/material-support/store/');
      showSplash(function () { window.location.href = storeUrl; });
    });
  }

  // ── Donar: el anuncio solo aparece al tocar Donar ────────────────────
  // En la app, la sección de apoyo del pie (#pf-support-combined, con
  // la tarjeta de donar) queda oculta. Al tocar Donar en la barra, esa
  // misma sección se muestra en una hoja inferior descartable (con X y
  // tocando fuera), y vuelve a su sitio al cerrarse. Así el anuncio no
  // estorba la lectura y siempre se puede quitar. Si el pie aún no ha
  // cargado, Donar trae la sección del partial del pie para mostrarla
  // antes de ir a Stripe; solo si eso falla abre Stripe directamente.
  var donateSheet = null;
  var supportOriginal = null;

  function closeDonateSheet() {
    if (!donateSheet) return;
    var support = document.getElementById('pf-support-combined');
    if (support && supportOriginal && supportOriginal.parent) {
      if (supportOriginal.next) supportOriginal.parent.insertBefore(support, supportOriginal.next);
      else supportOriginal.parent.appendChild(support);
    }
    donateSheet.remove();
    donateSheet = null;
    supportOriginal = null;
    document.body.style.overflow = '';
  }

  function openDonateSheet(support, original) {
    supportOriginal = original || null;
    var backdrop = document.createElement('div');
    backdrop.className = 'pf-donate-sheet-backdrop';
    backdrop.innerHTML =
      '<div class="pf-donate-sheet" role="dialog" aria-label="' + (isSpanish ? 'Apoyar a PrepperFamily.org' : 'Support PrepperFamily.org') + '">' +
        '<button type="button" class="pf-donate-sheet-close" aria-label="' + (isSpanish ? 'Cerrar' : 'Close') + '">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        '</button>' +
        '<div class="pf-donate-sheet-body"></div>' +
      '</div>';
    backdrop.querySelector('.pf-donate-sheet-body').appendChild(support);
    document.body.appendChild(backdrop);
    donateSheet = backdrop;
    document.body.style.overflow = 'hidden';
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeDonateSheet(); });
    backdrop.querySelector('.pf-donate-sheet-close').addEventListener('click', closeDonateSheet);
    var donateBtn = support.querySelector('.pf-donate-button');
    if (donateBtn) donateBtn.addEventListener('click', function () { setTimeout(closeDonateSheet, 300); });
  }

  function initDonateSheet() {
    addStyle('pf-app-donate-styles', [
      'body.pf-app #pf-footer #pf-support-combined { display: none !important; }',
      '.pf-donate-sheet-backdrop { position: fixed; inset: 0; z-index: 10000; background: rgba(20,30,20,.55); display: flex; align-items: flex-end; justify-content: center; }',
      '.pf-donate-sheet { position: relative; width: 100%; max-width: 640px; max-height: 85svh; overflow-y: auto; background: #FBF6EC; border-radius: 24px 24px 0 0; padding: 12px 16px calc(20px + env(safe-area-inset-bottom, 0px)); box-shadow: 0 -8px 32px rgba(0,0,0,.3); }',
      '.pf-donate-sheet-close { position: sticky; top: 0; float: right; z-index: 2; width: 44px; height: 44px; margin-left: 8px; border: 0; border-radius: 50%; background: rgba(39,72,40,.10); color: #274828; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }',
      '.pf-donate-sheet #pf-support-combined { display: block; }'
    ]);

    var btn = document.getElementById('pf-menu-donate');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (donateSheet) return;
      var support = document.getElementById('pf-support-combined');
      if (support) {
        openDonateSheet(support, { parent: support.parentNode, next: support.nextSibling });
        return;
      }
      // El pie aún no cargó: trae la sección de apoyo del partial del pie
      // para explicarla antes de ir a Stripe.
      var footerUrl = base + '/partials/footer-' + (isSpanish ? 'es' : 'en') + '/';
      fetch(footerUrl).then(function (res) {
        if (!res.ok) throw new Error('footer');
        return res.text();
      }).then(function (html) {
        if (donateSheet) return;
        var again = document.getElementById('pf-support-combined');
        if (again) { openDonateSheet(again, { parent: again.parentNode, next: again.nextSibling }); return; }
        var tmp = document.createElement('div');
        tmp.innerHTML = html;
        var fetched = tmp.querySelector('#pf-support-combined');
        if (!fetched) throw new Error('sin apoyo');
        openDonateSheet(fetched, null);
      }).catch(function () {
        if (!donateSheet) window.open(donateUrl, '_blank');
      });
    });
  }

  // ── Hoja de Ajustes (ya sin botón en la barra) ───────────────────────
  // (2026-12-02, Jesús: el idioma vive en el encabezado de la app,
  // botón dorado como en la web.) Esta hoja ya no se abre desde la
  // barra, pero sus estilos los comparte con la hoja de Explorar, así
  // que se conservan. El cambio de idioma es real: va a la MISMA página
  // en el otro idioma (hreflang del <head>; si la página no tiene, a la
  // raíz del pilar equivalente; si no, a la home del otro idioma). Así
  // cambia la app y el contenido.
  var settingsSheet = null;

  function closeSettingsSheet() {
    if (!settingsSheet) return;
    settingsSheet.remove();
    settingsSheet = null;
    document.body.style.overflow = '';
  }

  // La dirección de la misma página en el otro idioma (hreflang del
  // <head>; si la página no tiene, la raíz del pilar equivalente; si
  // no, la home del otro idioma). La usan la app y la web.
  function languageUrl(targetLang) {
    var link = document.querySelector('link[rel="alternate"][hreflang="' + targetLang + '"]');
    var url = link ? link.getAttribute('href') : null;
    if (!url) {
      var pillars = {
        '/es/sustento-material/': '/en/material-support/',
        '/es/resistencia-familiar/': '/en/family-resilience/',
        '/es/fortaleza-interior/': '/en/inner-strength/',
        '/en/material-support/': '/es/sustento-material/',
        '/en/family-resilience/': '/es/resistencia-familiar/',
        '/en/inner-strength/': '/es/fortaleza-interior/'
      };
      var p = window.location.pathname;
      var key = null;
      Object.keys(pillars).forEach(function (k) { if (p.indexOf(k) === 0) key = k; });
      url = key ? pillars[key] : (targetLang === 'es' ? '/es/' : '/');
    }
    return url;
  }

  function switchLanguage(targetLang) {
    // Solo la selección hecha DENTRO de la app se recuerda: la web y la
    // app comparten el guardado del navegador, y una visita a la web en
    // el otro idioma no debe cambiar el idioma en que abre la app.
    if (isStandalone) {
      try { localStorage.setItem('pf-lang', targetLang); } catch (_) {}
    }
    window.location.href = languageUrl(targetLang);
  }

  // La app recuerda el último idioma: al abrirse (start_url en inglés,
  // Almacena) vuelve al idioma en que el usuario la dejó. El idioma
  // guardado solo lo escribe switchLanguage, nunca una visita suelta.
  try {
    var storedLang = localStorage.getItem('pf-lang');
    var currentLang = isSpanish ? 'es' : 'en';
    if (isStandalone && storedLang && storedLang !== currentLang &&
        window.location.pathname === base + '/en/material-support/store/') {
      try { sessionStorage.setItem('pf-splash-pending', '1'); } catch (_) {}
      window.location.replace(languageUrl(storedLang));
    }
  } catch (_) {}

  // ── Pantalla de apertura de la app (splash) ─────────────────────────
  // Al abrir la app instalada, antes de entrar donde entra siempre
  // (Almacena), se muestra la animación de la portada: la familia a la
  // hora dorada, el lema línea por línea con el subrayado dorado y el
  // subtítulo, SIN los botones de la web. Dura unos 2.8 s, se puede
  // tocar para saltarla y solo sale una vez por apertura (sessionStorage:
  // navegar dentro de la app no la repite). En la web nunca aparece.
  function showSplash(onDone) {
    if (!isStandalone) { if (onDone) onDone(); return; }
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lang = isSpanish ? 'es' : 'en';
    try { lang = localStorage.getItem('pf-lang') || lang; } catch (_) {}
    var lines = lang === 'es'
      ? ['Resiste sin miedo.', 'Prepara sin caos.', 'Vive con <span class="pf-splash-gold">propósito.</span>']
      : ['Resist without fear.', 'Prepare without chaos.', 'Live with <span class="pf-splash-gold">purpose.</span>'];
    var sub = lang === 'es'
      ? 'Refugio de sabiduría práctica y espiritual para familias que desean resistir con dignidad y fe en tiempos inciertos.'
      : 'Refuge of practical and spiritual wisdom for families who wish to resist with dignity and faith in uncertain times.';
    addStyle('pf-splash-styles', [
      '#pf-splash{position:fixed;inset:0;z-index:20000;overflow:hidden;background:#0d1a45;isolation:isolate;transition:opacity .55s ease;}',
      '#pf-splash.is-leaving{opacity:0;pointer-events:none;}',
      '.pf-splash-bg{position:absolute;inset:-4%;background-image:url(' + base + '/assets/images/home/header.webp);background-size:cover;background-position:center 30%;animation:pfSplashKen 8s ease-in-out infinite alternate;z-index:-3;}',
      '@keyframes pfSplashKen{from{transform:scale(1);}to{transform:scale(1.09);}}',
      '.pf-splash-overlay{position:absolute;inset:0;background:linear-gradient(180deg,rgba(13,26,69,.45) 0%,rgba(13,26,69,.25) 45%,rgba(13,26,69,.82) 100%);z-index:-2;}',
      '.pf-splash-glow{position:absolute;inset:0;background:radial-gradient(60% 50% at 70% 30%,rgba(248,184,78,.28),rgba(248,184,78,0) 70%);animation:pfSplashBreath 4.5s ease-in-out infinite alternate;z-index:-1;}',
      '@keyframes pfSplashBreath{from{opacity:.55;}to{opacity:1;}}',
      '.pf-splash-content{position:absolute;left:0;right:0;bottom:0;padding:0 1.5rem calc(4.5rem + env(safe-area-inset-bottom,0px));color:#fff;}',
      '.pf-splash-brand{font-family:Montserrat,system-ui,sans-serif;font-size:.8rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.85);margin-bottom:1rem;animation:pfSplashRise .9s ease both .1s;}',
      '.pf-splash-title{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:clamp(2.6rem,11vw,4.6rem);line-height:1.12;margin:0 0 1.25rem;}',
      '.pf-splash-line{display:block;animation:pfSplashRise .9s ease both;}',
      '.pf-splash-line:nth-child(1){animation-delay:.25s;}',
      '.pf-splash-line:nth-child(2){animation-delay:.55s;}',
      '.pf-splash-line:nth-child(3){animation-delay:.85s;}',
      '@keyframes pfSplashRise{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:none;}}',
      '.pf-splash-gold{position:relative;white-space:nowrap;}',
      '.pf-splash-gold::after{content:"";position:absolute;left:0;right:0;bottom:.08em;height:.09em;background:#C9A84C;border-radius:2px;transform-origin:left;animation:pfSplashUnderline 1s ease both 1.5s;}',
      '@keyframes pfSplashUnderline{from{transform:scaleX(0);}to{transform:scaleX(1);}}',
      '.pf-splash-sub{font-family:Montserrat,system-ui,sans-serif;font-size:1.05rem;line-height:1.55;max-width:620px;color:rgba(255,255,255,.92);margin:0;animation:pfSplashRise 1s ease both 1.35s;}',
      '@media (prefers-reduced-motion: reduce){.pf-splash-bg,.pf-splash-glow,.pf-splash-brand,.pf-splash-line,.pf-splash-sub,.pf-splash-gold::after{animation:none !important;}}'
    ]);
    var splash = document.createElement('div');
    splash.id = 'pf-splash';
    splash.setAttribute('aria-hidden', 'true');
    splash.innerHTML =
      '<div class="pf-splash-bg"></div><div class="pf-splash-overlay"></div><div class="pf-splash-glow"></div>' +
      '<div class="pf-splash-content"><p class="pf-splash-brand">PrepperFamily.org</p>' +
      '<p class="pf-splash-title">' + lines.map(function (l) { return '<span class="pf-splash-line">' + l + '</span>'; }).join('') + '</p>' +
      '<p class="pf-splash-sub">' + sub + '</p></div>';
    document.body.appendChild(splash);
    var gone = false;
    function leave() {
      if (gone) return;
      gone = true;
      if (onDone) { onDone(); return; }
      splash.classList.add('is-leaving');
      setTimeout(function () {
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, 600);
    }
    splash.addEventListener('click', leave);
    setTimeout(leave, reduceMotion ? 900 : 2900);
  }

  // Cada vez que la app se abre: la apertura llega sin página anterior
  // dentro del sitio; navegar dentro de la app trae referrer del mismo
  // origen y no la repite. La redirección de idioma (Almacena EN -> ES)
  // sí trae referrer propio, así que se suprime solo la repetición
  // inmediata con una marca de tiempo de pocos segundos.
  (function initSplash() {
    if (!isStandalone) return;
    // Si esta página va a redirigir de idioma, la animación espera a la
    // página destino: mostrarla aquí la cortaría en menos de un segundo.
    try {
      if (sessionStorage.getItem('pf-splash-pending')) {
        sessionStorage.removeItem('pf-splash-pending');
        sessionStorage.setItem('pf-splash-at', String(Date.now()));
        showSplash();
        return;
      }
      var sl2 = localStorage.getItem('pf-lang');
      if (sl2 && sl2 !== (isSpanish ? 'es' : 'en') &&
          window.location.pathname === base + '/en/material-support/store/') return;
    } catch (_) {}
    var ref = document.referrer || '';
    // Llegar a Almacena ES desde Almacena EN es la apertura con
    // redirección de idioma: animación completa aquí.
    if (window.location.pathname === base + '/es/sustento-material/almacena/' &&
        ref.indexOf('/en/material-support/store/') !== -1) {
      try { sessionStorage.setItem('pf-splash-at', String(Date.now())); } catch (_) {}
      showSplash();
      return;
    }
    var internal = ref && ref.indexOf(window.location.origin) === 0;
    try {
      var last = parseInt(sessionStorage.getItem('pf-splash-at') || '0', 10) || 0;
      if (internal && Date.now() - last > 6000) return;
      if (Date.now() - last < 6000) return;
      sessionStorage.setItem('pf-splash-at', String(Date.now()));
    } catch (_) { if (internal) return; }
    showSplash();
  })();

  // Al cerrar y reabrir, Android suele reanudar la app desde memoria
  // sin recargar la página: no hay navegación nueva que detectar. La
  // señal es volver a primer plano tras estar oculta un rato.
  (function initSplashOnReturn() {
    if (!isStandalone) return;
    var hiddenAt = 0;
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      if (document.visibilityState === 'visible' && hiddenAt && Date.now() - hiddenAt > 2500) {
        hiddenAt = 0;
        if (!document.getElementById('pf-splash')) showSplash();
      }
    });
  })();

  function initSettingsSheet() {
    addStyle('pf-app-settings-styles', [
      '.pf-settings-sheet-backdrop { position: fixed; inset: 0; z-index: 10000; background: rgba(20,30,20,.55); display: flex; align-items: flex-end; justify-content: center; }',
      '.pf-settings-sheet { position: relative; width: 100%; max-width: 640px; max-height: 85svh; overflow-y: auto; background: #FBF6EC; border-radius: 24px 24px 0 0; padding: 12px 16px calc(20px + env(safe-area-inset-bottom, 0px)); box-shadow: 0 -8px 32px rgba(0,0,0,.3); }',
      '.pf-settings-sheet-close { position: sticky; top: 0; float: right; z-index: 2; width: 44px; height: 44px; margin-left: 8px; border: 0; border-radius: 50%; background: rgba(39,72,40,.10); color: #274828; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }',
      '.pf-settings-sheet h2 { font-size: 1.3rem; color: #274828; margin: .4rem 0 1rem; }',
      '.pf-settings-sheet h3 { font-size: .8rem; text-transform: uppercase; letter-spacing: .1em; color: #274828; opacity: .7; margin: 1.2rem 0 .5rem; }',
      '.pf-settings-lang { display: flex; gap: 10px; }',
      '.pf-settings-lang button { flex: 1; min-height: 48px; border: 1.5px solid rgba(39,72,40,.35); border-radius: 12px; background: #fff; color: #274828; font: inherit; font-weight: 700; cursor: pointer; }',
      '.pf-settings-lang button.is-active { background: #274828; border-color: #274828; color: #FBF6EC; }',
      '.pf-settings-link { display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: .6rem .2rem; border-bottom: 1px solid rgba(39,72,40,.12); color: #274828; font-weight: 700; text-decoration: none; }',
      '.pf-settings-link:last-child { border-bottom: 0; }'
    ]);

    var btn = document.getElementById('pf-menu-settings');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (settingsSheet) return;
      var backdrop = document.createElement('div');
      backdrop.className = 'pf-settings-sheet-backdrop';
      backdrop.innerHTML =
        '<div class="pf-settings-sheet" role="dialog" aria-label="' + (isSpanish ? 'Ajustes' : 'Settings') + '">' +
          '<button type="button" class="pf-settings-sheet-close" aria-label="' + (isSpanish ? 'Cerrar' : 'Close') + '">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          '</button>' +
          '<h2>' + (isSpanish ? 'Ajustes' : 'Settings') + '</h2>' +
          '<h3>' + (isSpanish ? 'Idioma' : 'Language') + '</h3>' +
          '<div class="pf-settings-lang">' +
            '<button type="button" data-lang="es" class="' + (isSpanish ? 'is-active' : '') + '">Español</button>' +
            '<button type="button" data-lang="en" class="' + (isSpanish ? '' : 'is-active') + '">English</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(backdrop);
      settingsSheet = backdrop;
      document.body.style.overflow = 'hidden';
      backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeSettingsSheet(); });
      backdrop.querySelector('.pf-settings-sheet-close').addEventListener('click', closeSettingsSheet);
      backdrop.querySelectorAll('.pf-settings-lang button').forEach(function (b) {
        b.addEventListener('click', function () {
          var target = b.getAttribute('data-lang');
          if ((target === 'es') === isSpanish) { closeSettingsSheet(); return; }
          switchLanguage(target);
        });
      });
    });
  }

  // ── Explorar: Tienda, Juegos y Comunidad en una hoja inferior ───────
  // Antes vivía dentro de Ajustes; ahora es un botón propio en la barra.
  // Reusa el aspecto de la hoja de Ajustes. Al tocar un enlace, la hoja
  // se cierra (también al tocar fuera o la X).
  var exploreSheet = null;

  function closeExploreSheet() {
    if (!exploreSheet) return;
    exploreSheet.remove();
    exploreSheet = null;
    document.body.style.overflow = '';
  }

  function initExploreSheet() {
    var btn = document.getElementById('pf-menu-explore');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (exploreSheet) return;
      var shop = isSpanish ? '/es/tienda/' : '/en/shop/';
      var game = isSpanish ? '/es/juegos/' : '/en/games/';
      var community = (isSpanish ? '/es/' : '/') + '#community';
      var backdrop = document.createElement('div');
      backdrop.className = 'pf-settings-sheet-backdrop';
      backdrop.innerHTML =
        '<div class="pf-settings-sheet" role="dialog" aria-label="' + (isSpanish ? 'Explorar' : 'Explore') + '">' +
          '<button type="button" class="pf-settings-sheet-close" aria-label="' + (isSpanish ? 'Cerrar' : 'Close') + '">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          '</button>' +
          '<h2>' + (isSpanish ? 'Explorar' : 'Explore') + '</h2>' +
          '<a class="pf-settings-link" href="' + shop + '"><span>' + (isSpanish ? 'Tienda' : 'Shop') + '</span><span>›</span></a>' +
          '<a class="pf-settings-link" href="' + game + '"><span>' + (isSpanish ? 'Juegos' : 'Games') + '</span><span>›</span></a>' +
          '<a class="pf-settings-link" href="' + community + '"><span>' + (isSpanish ? 'Comunidad' : 'Community') + '</span><span>›</span></a>' +
        '</div>';
      document.body.appendChild(backdrop);
      exploreSheet = backdrop;
      document.body.style.overflow = 'hidden';
      backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeExploreSheet(); });
      backdrop.querySelector('.pf-settings-sheet-close').addEventListener('click', closeExploreSheet);
      backdrop.querySelectorAll('.pf-settings-link').forEach(function (a) {
        a.addEventListener('click', closeExploreSheet);
      });
    });
  }

  // ── Pilares: en las páginas de pilar y categoría, los otros a la vista
  // Solo en páginas de pilar/categoría (nunca en artículos). En las de
  // categoría van SOLO arriba de las opciones de categoría (el submenú),
  // nunca entre las tarjetas. En la raíz del pilar, bajo su encabezado.
  function initPillarSwitcher() {
    if (isArticle) return;
    // Cada pastilla lleva a la primera categoría de su pilar: la app
    // abre en Almacena, y Jesús pidió Roles y Conceptos como destino
    // de Resistencia y Fortaleza. `root` solo marca el pilar activo
    // cuando se está en la raíz del pilar.
    var pillars = isSpanish ? [
      { label: 'Sustento Material', url: '/es/sustento-material/almacena/', root: '/es/sustento-material/' },
      { label: 'Resistencia Familiar', url: '/es/resistencia-familiar/roles-estructura/', root: '/es/resistencia-familiar/' },
      { label: 'Fortaleza Interior', url: '/es/fortaleza-interior/conceptos-cristianos-basicos/', root: '/es/fortaleza-interior/' }
    ] : [
      { label: 'Material Support', url: '/en/material-support/store/', root: '/en/material-support/' },
      { label: 'Family Resilience', url: '/en/family-resilience/roles-structure/', root: '/en/family-resilience/' },
      { label: 'Inner Strength', url: '/en/inner-strength/basic-christian-concepts/', root: '/en/inner-strength/' }
    ];
    var current = null;
    pillars.forEach(function (p) { if (window.location.pathname.indexOf(p.url) === 0) current = p.url; });
    if (!current) pillars.forEach(function (p) { if (window.location.pathname.indexOf(p.root) === 0) current = p.url; });
    if (!current) return;
    var submenu = document.getElementById('pf-submenu-partial');
    var anchor = null;
    var before = false;
    if (submenu) { anchor = submenu; before = true; }
    else { anchor = document.querySelector('header.sm-hero') || document.querySelector('h1'); }
    if (!anchor) return;
    addStyle('pf-app-pillars-styles', [
      '.pf-pillars { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 14px 0 4px; }',
      '.pf-pillars::-webkit-scrollbar { display: none; }',
      '.pf-pillars a { flex: 0 0 auto; min-height: 44px; display: inline-flex; align-items: center; padding: .5rem .9rem; border-radius: 999px; border: 1.5px solid rgba(39,72,40,.35); background: #fff; color: #274828; font-weight: 700; font-size: .8rem; text-decoration: none; }',
      '.pf-pillars a.is-active { background: #274828; border-color: #274828; color: #FBF6EC; }',
      // Brillo dorado de bienvenida (Jesús 2026-12-28): al abrir la
      // categoría, un barrido suave recorre la pastilla activa y un
      // resplandor dorado pulsa en el borde; 2 pasadas y se detiene.
      // Al navegar a otra categoría la página recarga y se reactiva.
      '.pf-pillars a { position: relative; overflow: hidden; }',
      '.pf-pillars a.is-active { animation: pf-pillar-glow 1.25s ease-in-out 2; }',
      '.pf-pillars a.is-active::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(105deg, transparent 30%, rgba(201,168,76,.0) 42%, rgba(240,214,140,.55) 50%, rgba(201,168,76,.0) 58%, transparent 70%); transform: translateX(-110%); animation: pf-pillar-shine 1.25s ease-in-out 2; }',
      '@keyframes pf-pillar-shine { 0% { transform: translateX(-110%); } 100% { transform: translateX(110%); } }',
      '@keyframes pf-pillar-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(201,168,76,0); } 50% { box-shadow: 0 0 0 3px rgba(201,168,76,.45), 0 2px 10px rgba(201,168,76,.35); } }',
      '@media (prefers-reduced-motion: reduce) { .pf-pillars a.is-active, .pf-pillars a.is-active::after { animation: none; } }'
    ]);
    var row = document.createElement('nav');
    row.className = 'pf-pillars';
    row.setAttribute('aria-label', isSpanish ? 'Pilares' : 'Pillars');
    pillars.forEach(function (p) {
      var a = document.createElement('a');
      a.href = p.url;
      a.textContent = p.label;
      if (p.url === current) a.classList.add('is-active');
      row.appendChild(a);
    });
    if (before) anchor.parentNode.insertBefore(row, anchor);
    else anchor.parentNode.insertBefore(row, anchor.nextSibling);
  }

  // ── Header compacto (60 px): logo sin fondo, buscar, idioma ─────────
  // En la portada es transparente sobre la imagen y pasa a sólido
  // (pergamino) al desplazarse; en el resto de páginas nace sólido.
  // Se oculta al bajar y reaparece al subir (transición de 200 ms).
  function initAppHeader() {
    var svgSearch = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    var svgGlobe = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9s1.3-6.4 3.8-9Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    // La píldora muestra el idioma AL QUE se cambia, como en la web.
    var targetLang = isSpanish ? 'en' : 'es';
    var langLabel = isSpanish ? 'English' : 'Español';

    addStyle('pf-app-header-styles', [
      '#pf-header, #pf-header-partial { display: none !important; }',
      'body.pf-app { padding-top: 60px; }',
      'body.pf-app.pf-app-home { padding-top: 0; }',
      'body.pf-app [id] { scroll-margin-top: 70px; }',
      '.pf-app-header { position: fixed; top: 0; left: 0; right: 0; z-index: 9500; height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 8px 0 14px; background: transparent; border-bottom: 1px solid transparent; transition: transform .2s ease, background-color .2s ease, border-color .2s ease, box-shadow .2s ease; }',
      '.pf-app-header.is-solid { background: #FBF6EC; border-bottom-color: rgba(42,36,30,.10); box-shadow: 0 2px 12px rgba(0,0,0,.08); }',
      '.pf-app-header.is-hidden { transform: translateY(-100%); }',
      '.pf-app-header .pf-app-logo { display: block; line-height: 0; }',
      '.pf-app-header .pf-app-logo img { height: 48px; width: auto; display: block; }',
      '.pf-app-header-actions { display: flex; align-items: center; gap: 6px; }',
      '.pf-app-header-btn { min-width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; padding: 0 10px; border: 0; border-radius: 999px; background: transparent; color: #274828; font-family: inherit; font-size: .9rem; font-weight: 700; text-decoration: none; cursor: pointer; }',
      '.pf-app-header-btn:active { background: rgba(39,72,40,.10); }',
      '.pf-app-lang { height: 40px; display: inline-flex; align-items: center; gap: 6px; padding: 0 14px; border: 0; border-radius: 999px; background: linear-gradient(135deg,#f0d493,#cfa435); color: #3a2c0e; font-family: inherit; font-size: .85rem; font-weight: 700; white-space: nowrap; box-shadow: 0 4px 14px rgba(138,96,6,.22); cursor: pointer; }',
      '.pf-app-lang svg { width: 16px; height: 16px; flex: 0 0 auto; }',
      '.pf-app-lang:active { transform: translateY(1px); }'
    ]);

    var header = document.createElement('header');
    header.id = 'pf-app-header';
    header.className = 'pf-app-header' + (isHome ? '' : ' is-solid');
    var searchBtn = isSavedPage ? '' :
      '<button type="button" class="pf-app-header-btn pf-app-search-btn" aria-label="' + (isSpanish ? 'Buscar' : 'Search') + '">' + svgSearch + '</button>';
    header.innerHTML =
      '<a class="pf-app-logo" href="' + homeUrl + '" aria-label="PrepperFamily.org"><img src="' + base + '/assets/images/header/logo-app.webp" alt="PrepperFamily.org"></a>' +
      '<span class="pf-app-header-actions">' +
        '<button type="button" class="pf-app-lang" id="pf-app-lang" aria-label="' + (isSpanish ? 'Switch to English' : 'Cambiar a español') + '">' + svgGlobe + '<span>' + langLabel + '</span></button>' +
        searchBtn +
      '</span>';
    document.body.insertBefore(header, document.body.firstChild);

    // Tocar el logo es el reset de la app: sale la animación de
    // apertura y luego entra en Almacena, donde abre siempre, no en
    // la página home (decisión de Jesús 2026-12-30).
    var logoEl = header.querySelector('.pf-app-logo');
    if (logoEl) logoEl.addEventListener('click', function (e) {
      e.preventDefault();
      var storeUrl = base + (isSpanish ? '/es/sustento-material/almacena/' : '/en/material-support/store/');
      showSplash(function () { window.location.href = storeUrl; });
    });

    var langBtn = header.querySelector('#pf-app-lang');
    if (langBtn) langBtn.addEventListener('click', function () { switchLanguage(targetLang); });

    var searchEl = header.querySelector('.pf-app-search-btn');
    if (searchEl) searchEl.addEventListener('click', function () {
      if (isHome) {
        var q = document.getElementById('libSearch');
        var lib = document.getElementById('library');
        if (lib) lib.scrollIntoView({ behavior: 'smooth' });
        if (q) setTimeout(function () { q.focus({ preventScroll: true }); }, 350);
      } else {
        try { sessionStorage.setItem('pf-focus-search', '1'); } catch (_) {}
        window.location.href = guidesUrl;
      }
    });
  }

  // ── Portada (home): 75svh, degradado, filtros en su sitio ───────────
  function initAppHome() {
    addStyle('pf-app-home-styles', [
      'body.pf-app .hero { min-height: 75svh; align-items: flex-start; }',
      'body.pf-app .hero-bg { background-position: center 22%; }',
      'body.pf-app .hero-overlay { background: linear-gradient(180deg, rgba(39,72,40,0.55) 0%, rgba(39,72,40,0.22) 42%, rgba(13,26,69,0.55) 74%, rgba(13,26,69,0.85) 100%); }',
      'body.pf-app .hero-content { padding: 5.5rem 1.5rem 2.25rem; }',
      'body.pf-app .hero-title { font-size: clamp(2.1rem, 8vw, 3.2rem); text-shadow: 0 2px 10px rgba(0,0,0,.45); }',
      'body.pf-app .hero-sub { text-shadow: 0 1px 6px rgba(0,0,0,.55); }',
      'body.pf-app .hero-buttons .btn { min-height: 48px; }',
      'body.pf-app .hero-buttons .btn-outline { border-width: 2px; border-color: rgba(255,255,255,.85); background: rgba(255,255,255,.16); }',
      'body.pf-app .hero-figures { margin-top: 1.25rem; }',
      '.pf-trust { margin: 1.1rem 0 0; font-size: .85rem; color: rgba(255,255,255,.92); text-shadow: 0 1px 4px rgba(0,0,0,.5); }',
      '.pf-trust .dot { color: #C9A84C; }',
      'body.pf-app .save-band { display: none !important; }',
      'body.pf-app .lib-controls { position: sticky; top: 60px; z-index: 9000; flex-direction: column; align-items: stretch; gap: .75rem; background: #fff; margin: 0 -1.5rem; padding: .85rem 1.5rem; }',
      'body.pf-app .lib-chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; -webkit-mask-image: linear-gradient(90deg, transparent, #000 20px, #000 calc(100% - 20px), transparent); mask-image: linear-gradient(90deg, transparent, #000 20px, #000 calc(100% - 20px), transparent); }',
      'body.pf-app .lib-chips::-webkit-scrollbar { display: none; }',
      'body.pf-app .lib-chips .chip { flex: 0 0 auto; }',
      'body.pf-app .lib-chips .chip .count { font-weight: 400; opacity: .7; }',
      'body.pf-app .lib-search { width: 100%; }',
      'body.pf-app #libSearch { width: 100%; }'
    ]);

    // Línea de confianza bajo los botones.
    var btns = document.querySelector('.hero-buttons');
    if (btns && !document.querySelector('.pf-trust')) {
      var trust = document.createElement('p');
      trust.className = 'pf-trust';
      trust.innerHTML = '<span class="dot">●</span> ' + (isSpanish ? '35 guías gratuitas · sin publicidad' : '35 free guides · no ads');
      btns.parentNode.insertBefore(trust, btns.nextSibling);
    }

    // «Empieza aquí»: los tres pilares.
    var kicker = document.querySelector('#resources .section-kicker');
    if (kicker) kicker.textContent = isSpanish ? 'Empieza aquí' : 'Start here';

    // Conteos reales en los filtros, en su sitio (la biblioteca).
    // Los botones conservan sus propios listeners, así que añadir el
    // contador no rompe el filtro.
    var chipsBox = document.querySelector('.lib-chips');
    if (chipsBox) {
      var cards = document.querySelectorAll('.lib-card');
      var counts = {};
      cards.forEach(function (card) {
        var p = card.getAttribute('data-pillar');
        if (p) counts[p] = (counts[p] || 0) + 1;
      });
      chipsBox.querySelectorAll('.chip').forEach(function (chip) {
        var f = chip.getAttribute('data-filter');
        var n = f === 'all' ? cards.length : (counts[f] || 0);
        if (!chip.querySelector('.count')) {
          var s = document.createElement('span');
          s.className = 'count';
          s.textContent = ' ' + n;
          chip.appendChild(s);
        }
      });
    }

    // Venir desde otra página a buscar: enfocar el buscador.
    try {
      if (sessionStorage.getItem('pf-focus-search') === '1') {
        sessionStorage.removeItem('pf-focus-search');
        var q = document.getElementById('libSearch');
        if (q) setTimeout(function () { q.focus({ preventScroll: true }); }, 400);
      }
    } catch (_) {}
  }

  // ── Artículos: barra mínima, progreso, donación ──────────────────────
  function backUrl() {
    var s = document.querySelector('script[data-category-url]');
    if (s && s.dataset && s.dataset.categoryUrl) return s.dataset.categoryUrl;
    var p = window.location.pathname.replace(/\/$/, '');
    var i = p.lastIndexOf('/');
    if (i > 0) return p.slice(0, i) + '/';
    return homeUrl;
  }

  function isCurrentSaved() {
    var url = pageUrl();
    return readSaved().some(function (item) { return item.u === url; });
  }

  var svgBookmarkOutline = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 4h10v16l-5-3.6L7 20V4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var svgBookmarkFilled = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4h10v16l-5-3.6L7 20V4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var svgShare = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4l4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var svgBack = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var svgGlobe = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9s1.3-6.4 3.8-9Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function paintReadSave() {
    var btn = document.getElementById('pf-read-save');
    if (!btn) return;
    btn.innerHTML = isCurrentSaved() ? svgBookmarkFilled : svgBookmarkOutline;
  }

  function toggleSavedFallback() {
    var url = pageUrl();
    var list = readSaved();
    var at = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].u === url) { at = i; break; } }
    if (at >= 0) list.splice(at, 1);
    else list.unshift({ u: url, t: cleanTitle(), l: isSpanish ? 'es' : 'en', d: Date.now() });
    try { localStorage.setItem('pf-guardados-v1', JSON.stringify(list)); } catch (_) {}
    paintReadSave();
  }

  function initAppArticle() {
    addStyle('pf-app-article-styles', [
      '#pf-header, #pf-header-partial { display: none !important; }',
      'body.pf-app { padding-top: 60px; }',
      'body.pf-app [id] { scroll-margin-top: 70px; }',
      '.pf-readbar { position: fixed; top: 0; left: 0; right: 0; z-index: 9600; height: 60px; display: flex; align-items: center; gap: 6px; padding: 0 10px; background: #FBF6EC; border-bottom: 1px solid rgba(42,36,30,.10); box-shadow: 0 2px 12px rgba(0,0,0,.08); }',
      '.pf-readbar-btn { min-width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; border: 0; background: transparent; color: #274828; border-radius: 50%; cursor: pointer; padding: 0; text-decoration: none; }',
      '.pf-readbar-btn:active { background: rgba(39,72,40,.10); }',
      '.pf-readbar-action { background: #F3E7C3; border: 1px solid #CFA435; box-shadow: 0 1px 3px rgba(0,0,0,.12); }',
      '.pf-readbar-action:active { background: #EAD9A8; }',
      '.pf-readbar-lang { min-width: 0; height: 40px; padding: 0 12px; gap: 6px; border-radius: 999px; background: linear-gradient(#F0D493, #CFA435); color: #3A2C0E; font-size: .85rem; font-weight: 700; white-space: nowrap; box-shadow: 0 1px 3px rgba(0,0,0,.15); }',
      '.pf-readbar-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: center; font-size: .9rem; font-weight: 700; color: #274828; padding: 0 4px; }',
      '.pf-read-progress { position: absolute; left: 0; bottom: -1px; height: 3px; width: 0%; background: #C9A84C; }'
    ]);

    // Barra mínima: retorno, título, idioma, guardar, compartir + progreso.
    // (2026-12-02: el globo suple en los artículos a la píldora del
    // encabezado, que aquí no existe; sin él, el artículo no tendría
    // forma de cambiar de idioma tras quitar Ajustes de la barra.)
    // (2026-12-03: idioma, guardar y compartir ahora se ven: píldora
    // dorada con texto para el idioma y botones con fondo y borde dorado;
    // antes eran solo iconos y se perdían en la barra.)
    var bar = document.createElement('div');
    bar.className = 'pf-readbar';
    bar.innerHTML =
      '<a class="pf-readbar-btn" id="pf-read-back" href="' + backUrl() + '" aria-label="' + (isSpanish ? 'Volver a la categoría' : 'Back to category') + '">' + svgBack + '</a>' +
      '<span class="pf-readbar-title">' + escapeHtml(cleanTitle()) + '</span>' +
      '<button type="button" class="pf-readbar-btn pf-readbar-lang" id="pf-read-lang" aria-label="' + (isSpanish ? 'Switch to English' : 'Cambiar a español') + '">' + svgGlobe + '<span>' + (isSpanish ? 'English' : 'Español') + '</span></button>' +
      '<button type="button" class="pf-readbar-btn pf-readbar-action" id="pf-read-save" aria-label="' + (isSpanish ? 'Guardar' : 'Save') + '">' + svgBookmarkOutline + '</button>' +
      '<button type="button" class="pf-readbar-btn pf-readbar-action" id="pf-read-share" aria-label="' + (isSpanish ? 'Compartir' : 'Share') + '">' + svgShare + '</button>' +
      '<span class="pf-read-progress" id="pf-read-progress"></span>';
    document.body.insertBefore(bar, document.body.firstChild);

    // El enlace real de «Volver a la categoría» lo inyecta article-nav
    // un poco después: cuando aparezca, usar su href exacto.
    setTimeout(function () {
      var link = document.querySelector('#pf-article-nav-top .pf-article-nav-link');
      var back = document.getElementById('pf-read-back');
      if (link && back && link.getAttribute('href')) back.setAttribute('href', link.getAttribute('href'));
    }, 1200);

    paintReadSave();
    document.getElementById('pf-read-lang').addEventListener('click', function () { switchLanguage(isSpanish ? 'en' : 'es'); });
    document.getElementById('pf-read-save').addEventListener('click', function () {
      var real = document.getElementById('pf-article-nav-save-btn');
      if (real) { real.click(); setTimeout(paintReadSave, 120); }
      else toggleSavedFallback();
    });
    document.getElementById('pf-read-share').addEventListener('click', function () {
      var real = document.getElementById('pf-article-nav-share-btn');
      if (real) { real.click(); return; }
      if (navigator.share) { navigator.share({ title: document.title, url: window.location.href }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(window.location.href).catch(function () {});
    });

    // «Continuar leyendo»: recordar la última guía abierta.
    try {
      localStorage.setItem('pf-ultima-guia', JSON.stringify({ u: pageUrl(), t: cleanTitle() }));
    } catch (_) {}
  }

  // ── Guardados: marcar como vistos + estado vacío ─────────────────────
  function markSavedSeen() {
    if (!isSavedPage) return;
    try { localStorage.setItem('pf-guardados-vistos', String(readSaved().length)); } catch (_) {}
  }

  function initAppSavedExtras() {
    addStyle('pf-app-saved-styles', [
      '.pf-saved-extras { margin-top: 1.25rem; display: grid; gap: .75rem; text-align: left; }',
      '.pf-saved-extras a { display: block; padding: .8rem 1rem; border: 1.5px solid rgba(39,72,40,.25); border-radius: 12px; text-decoration: none; font-weight: 700; color: #274828; background: #fff; }'
    ]);
    var actions = document.getElementById('pf-saved-actions');
    if (!actions) return;
    var wrap = document.createElement('div');
    wrap.className = 'pf-saved-extras';
    var html = '';
    var last = null;
    try { last = JSON.parse(localStorage.getItem('pf-ultima-guia') || 'null'); } catch (_) {}
    if (last && last.u && last.t) {
      html += '<a href="' + last.u + '">' + (isSpanish ? 'Continuar leyendo: ' : 'Continue reading: ') + escapeHtml(last.t) + '</a>';
    }
    html += '<a href="' + shopUrl + '">' + (isSpanish ? 'Tienda' : 'Shop') + '</a>';
    html += '<a href="' + gameUrl + '">' + (isSpanish ? 'Juegos' : 'Games') + '</a>';
    html += '<a href="' + (isSpanish ? '/es/' : '/') + '#community">' + (isSpanish ? 'Comunidad' : 'Community') + '</a>';
    wrap.innerHTML = html;
    actions.appendChild(wrap);
  }

  if (isStandalone) {
    document.body.classList.add('pf-app');
    if (isHome) document.body.classList.add('pf-app-home');
    markSavedSeen();
    if (!isGamePage) initAppMenu();
    initDonateSheet();
    initSettingsSheet();
    initExploreSheet();
    initPillarSwitcher();
    if (isArticle) initAppArticle();
    else if (!isGamePage) initAppHeader();
    if (isHome) initAppHome();
    if (isSavedPage) initAppSavedExtras();
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return;
  }

  // ── Botón de idioma de la web ─────────────────────────────────────
  // El encabezado se carga por JS después de la página, así que su
  // botón llega tarde con un enlace fijo a la home del otro idioma.
  // Aquí se le pone la misma página en el otro idioma, igual que en
  // la app (2026-12-10, pedido de Jesús). Si el JS falla, el botón
  // sigue llevando a la home del otro idioma, como antes.
  function fixWebLanguageButton() {
    var targetLang = isSpanish ? 'en' : 'es';
    document.querySelectorAll('.language-switcher').forEach(function (btn) {
      if (btn.dataset.pfLangFixed) return;
      btn.dataset.pfLangFixed = '1';
      btn.setAttribute('href', languageUrl(targetLang));
    });
  }

  function wire() {
    document.querySelectorAll('.pf-install-btn').forEach(function (btn) {
      if (btn.dataset.pfWired) return;
      btn.dataset.pfWired = '1';
      btn.addEventListener('click', onClick);
    });
  }

  function show() {
    wire();
    fixWebLanguageButton();
    document.querySelectorAll('.pf-install-zone').forEach(function (z) {
      z.style.display = '';
    });
  }

  function onClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; });
    } else {
      // Sin aviso nativo: mostrar los pasos manuales.
      document.querySelectorAll('.pf-install-hint').forEach(function (h) {
        h.style.display = '';
      });
    }
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });

  window.addEventListener('appinstalled', function () {
    document.querySelectorAll('.pf-install-zone').forEach(function (z) {
      z.style.display = 'none';
    });
  });

  show();

  if ('MutationObserver' in window) {
    new MutationObserver(function () { show(); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }
})();

/* Flechita dorada que invita a bajar (solo páginas de categoría).
   Vive aquí y no en el partial del submenú: el partial se inyecta con
   innerHTML y los <script> insertados así nunca se ejecutan. */
(function () {
  var parts = location.pathname.split('/').filter(Boolean);
  if (parts.length !== 3 || (parts[0] !== 'es' && parts[0] !== 'en')) return;
  if (document.querySelector('.pf-scroll-hint')) return;
  var reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function init() {
    if (window.scrollY > 80) return;
    if (document.documentElement.scrollHeight <= window.innerHeight + 120) return;
    if (document.querySelector('.pf-scroll-hint')) return;

    var style = document.createElement('style');
    style.textContent =
      '.pf-scroll-hint{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9400;width:46px;height:46px;border-radius:50%;border:1.5px solid rgba(201,168,76,.75);background:rgba(39,72,40,.92);color:#F0D68C;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .5s ease;box-shadow:0 4px 16px rgba(39,72,40,.35)}' +
      'body.pf-app-menu-on .pf-scroll-hint{bottom:calc(90px + env(safe-area-inset-bottom,0px))}' +
      '.pf-scroll-hint.is-on{opacity:1;pointer-events:auto;animation:pf-hint-pulse 1.6s ease-in-out infinite}' +
      '.pf-scroll-hint svg{width:22px;height:22px;display:block}' +
      '@keyframes pf-hint-pulse{0%,100%{transform:translateX(-50%) translateY(0);box-shadow:0 4px 16px rgba(39,72,40,.35),0 0 0 0 rgba(201,168,76,.55)}50%{transform:translateX(-50%) translateY(5px);box-shadow:0 6px 20px rgba(39,72,40,.4),0 0 0 10px rgba(201,168,76,0)}}' +
      '@media (prefers-reduced-motion:reduce){.pf-scroll-hint.is-on{animation:none}.pf-scroll-hint{transition:none}}';
    document.head.appendChild(style);

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pf-scroll-hint';
    b.setAttribute('aria-label',
      parts[0] === 'es' ? 'Bajar para ver más' : 'Scroll down to see more');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
    document.body.appendChild(b);
    requestAnimationFrame(function () { b.classList.add('is-on'); });

    function hide() {
      b.classList.remove('is-on');
      setTimeout(function () { b.remove(); }, 550);
      window.removeEventListener('scroll', onScroll);
    }
    function onScroll() { if (window.scrollY > 80) hide(); }
    window.addEventListener('scroll', onScroll, { passive: true });
    b.addEventListener('click', function () {
      hide();
      window.scrollBy({
        top: Math.round(window.innerHeight * 0.85),
        behavior: reduced ? 'auto' : 'smooth'
      });
    });
  }

  if (document.readyState === 'complete') setTimeout(init, 700);
  else window.addEventListener('load', function () { setTimeout(init, 700); });
})();

// ── Progreso de lectura (Guardados) ───────────────────────────────────
// En artículos (pf-article-nav-top presente) registra el avance máximo
// de scroll 0–100% en localStorage pf-progreso-v1, asociado a la URL
// limpia del artículo. Guardados lo muestra como «37% leído» e invita
// a completar. Con ?pf-continuar=1 restaura la posición guardada.
(function () {
  if (!document.getElementById('pf-article-nav-top')) return;
  var KEY = 'pf-progreso-v1';
  var url = window.location.href.split('#')[0].split('?')[0];
  var isSpanish = window.location.pathname.indexOf('/es/') !== -1;

  function readMap() {
    try {
      var map = JSON.parse(localStorage.getItem(KEY) || '{}');
      return (map && typeof map === 'object') ? map : {};
    } catch (_) { return {}; }
  }
  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  function currentPct() {
    var max = maxScroll();
    if (max <= 0) return 100;
    var pct = Math.round((window.scrollY / max) * 100);
    if (pct >= 95) pct = 100;
    return Math.max(0, Math.min(100, pct));
  }

  var stored = readMap()[url];
  var best = stored && typeof stored.p === 'number' ? stored.p : 0;

  // Restaurar posición al venir de Guardados («Seguir leyendo»)
  if (/[?&]pf-continuar=1/.test(window.location.search) && best > 0 && best < 100) {
    var restore = function () {
      window.scrollTo(0, Math.round(maxScroll() * best / 100));
      var toast = document.createElement('div');
      toast.textContent = isSpanish ? 'Seguimos donde ibas · ' + best + '% leído'
                                    : 'Picking up where you left off · ' + best + '% read';
      toast.setAttribute('role', 'status');
      toast.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));' +
        'transform:translateX(-50%);z-index:9500;background:rgba(30,58,36,.95);color:#F0D68C;' +
        'border:1px solid rgba(201,168,76,.8);border-radius:999px;padding:.55rem 1.1rem;' +
        'font:600 .95rem Georgia,serif;box-shadow:0 6px 20px rgba(0,0,0,.3);opacity:0;transition:opacity .4s ease';
      document.body.appendChild(toast);
      requestAnimationFrame(function () { toast.style.opacity = '1'; });
      setTimeout(function () {
        toast.style.opacity = '0';
        setTimeout(function () { toast.remove(); }, 450);
      }, 3200);
    };
    if (document.readyState === 'complete') setTimeout(restore, 350);
    else window.addEventListener('load', function () { setTimeout(restore, 350); });
  }

  var ticking = false;
  function save() {
    ticking = false;
    var pct = currentPct();
    if (pct <= best) return;
    best = pct;
    var map = readMap();
    map[url] = { p: best, d: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(map)); } catch (_) {}
  }
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    setTimeout(save, 250);
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') save();
  });
  window.addEventListener('pagehide', save);
})();
