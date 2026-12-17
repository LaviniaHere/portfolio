// Lavinia 作品集：整站加密。输入密码后，在浏览器里解密页面、图片、视频和试稿。
// 加密参数要和 tools/build_site.mjs 一致：PBKDF2-SHA256 + AES-256-GCM，文件 = 12 字节 iv + 密文 + 16 字节校验。
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  let key = null, man = null;
  const cache = new Map();

  /* ---------- 语言：默认中文，可切换英文 ---------- */
  // 记在本机（localStorage），下次打开还是上次选的；网址加 ?lang=en 可以直接打开英文版。
  const T = {
    zh: {
      https: '请用 https 地址打开本页。', checking: '正在验证…', opening: '正在打开作品集…', wrong: '密码不对或已失效，请检查后再试一次。',
      expired: '这个访问密码已过期，如需查看请联系我获取新密码。',
      linkExpired: '这个访问链接已过期或已失效，如需查看请联系我获取新链接。',
      linkInvalid: '这个访问链接已过期或已失效，如需查看请联系我获取新链接。',
      fail: '加载失败，请检查网络后重试。', loading: '加载中…', decrypting: '加载中…', loadPlay: '加载并播放',
      copied: '已复制', selectCopy: '已选中，按 Ctrl+C', copy: '复制', player: '视频播放器',
      fab: '随机听一首', fabAria: '随机播放一首我的歌', nowPlaying: '正在播放', close: '收起播放器',
      play: '播放', pause: '暂停', next: '换一首', mark: 'Lavinia · 仅供作品展示',
      g: {
        y2k: [
          'Y2K 复古少女卧室 · 室内高角度全景 Cycles 渲染',
          '书桌正面：复古 CRT 电脑、粉色键盘与夜景窗',
          '书桌与黑胶唱片海报墙斜角全景',
          '窗边回看：衣柜、星灯全身镜与床铺反打',
          '床铺与西窗城市夜景氛围',
          '床头毛绒玩偶与复古掌机细节',
          '复古磁带收音机、灯串与桌面特写',
          '旁轴胶片相机、镭射 CD 与耳机材质微距',
        ],
        echo: ['STARLINE ECHO · 横版主视觉海报 A', 'STARLINE ECHO · 横版舱体海报 B', 'STARLINE ECHO · 竖版主海报 A', 'STARLINE ECHO · 竖版液态金属海报 B', 'STARLINE ECHO · 全系列版式总览'],
        snow: ['月下雪兔 · 全配列总览', '雪兔个性键元素', '8 种空格键方案'],
        lumina: ['LuminaOS 2.03 · 像素偶像桌面样机'], album: ['专辑《Things That Stay》封面'], sprite: ['粉蓝小精灵'],
      },
      gate: {
        sub: 'AI 影像作品集<br>包含部分非公开商业项目，输入访问密码即可查看。', label: '访问密码', ph: '访问密码',
        btn: '进入作品集', foot: '如需获取访问密码，欢迎通过求职或合作渠道联系我。',
      },
    },
    en: {
      https: 'Please open this page over https.', checking: 'Checking…', opening: 'Opening portfolio…', wrong: "That password didn't work or is no longer active. Please try again.",
      expired: 'This access password has expired. Please reach out for a new one.',
      linkExpired: 'This access link has expired or is no longer active. Please reach out for a new link.',
      linkInvalid: 'This access link has expired or is no longer active. Please reach out for a new link.',
      fail: "Couldn't load. Please check your connection and try again.", loading: 'Loading…', decrypting: 'Loading…',
      loadPlay: 'Load & play', copied: 'Copied', selectCopy: 'Selected, press Ctrl+C', copy: 'Copy', player: 'Video player',
      fab: 'Play a song', fabAria: 'Play a random song of mine', nowPlaying: 'Now playing', close: 'Close player',
      play: 'Play', pause: 'Pause', next: 'Next song', mark: 'Lavinia · For portfolio review only',
      g: {
        y2k: [
          'Y2K Retro Bedroom · High-angle full room Cycles render',
          'Desk front: retro CRT monitor, pink keyboard & city night view',
          'Angled view across the desk and vinyl record wall',
          'Window reverse angle: wardrobe, star-lit mirror & bed',
          'Bedside and west window night atmosphere',
          'Plush rabbit, teddy bear & retro handhelds close-up',
          'Vintage cassette radio, fairy lights & desk details',
          'Rangefinder film camera, iridescent CD & headphones macro',
        ],
        echo: ['STARLINE ECHO · Horizontal key visual A', 'STARLINE ECHO · Horizontal cabin visual B', 'STARLINE ECHO · Vertical poster A', 'STARLINE ECHO · Vertical liquid-metal poster B', 'STARLINE ECHO · Full series layout sheet'],
        snow: ['Snow Rabbit · full keycap set', 'Snow-rabbit novelty keys', '8 spacebar options'],
        lumina: ['LuminaOS 2.03 · pixel idol desktop prototype'], album: ['Things That Stay album cover'], sprite: ['Pink & Blue Sprites'],
      },
      gate: {
        sub: 'AI Film Portfolio<br>Includes non-public commercial projects. Please enter the password to view.',
        label: 'Access password', ph: 'Access password', btn: 'Enter portfolio',
        foot: "Need a password? Feel free to reach out through the channel where we're in touch.",
      },
    },
  };
  let lang = (() => {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'zh') return q;
      return localStorage.getItem('lv-lang') === 'en' ? 'en' : 'zh';
    } catch { return 'zh'; }
  })();
  const t = (k) => T[lang][k];
  function applyGate() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = lang === 'en' ? 'Lavinia · AI Film Portfolio' : 'Lavinia · AI 影像作品集';
    $$('#gate [data-t]').forEach((el) => { el.innerHTML = T[lang].gate[el.dataset.t]; });
    $$('#gate [data-t-ph]').forEach((el) => { el.placeholder = T[lang].gate[el.dataset.tPh]; });
    const gl = $('.gate-lang');
    gl.textContent = lang === 'en' ? '中文' : 'EN';
    gl.dataset.to = lang === 'en' ? 'zh' : 'en';
    gl.setAttribute('aria-label', lang === 'en' ? '切换到中文' : 'Switch to English');
  }
  // 两种语言的内容页，解密一次后缓存
  const pages = {};
  async function pageHTML(l) {
    const id = l === 'en' && man.pageEn ? man.pageEn : man.page;
    if (!pages[id]) pages[id] = new TextDecoder().decode(await dec(id));
    return pages[id];
  }
  async function renderApp(keepScroll) {
    const y = scrollY;
    songs.forEach((a) => a.pause());
    songs.clear();
    hlsSet.forEach((h) => { try { h.destroy(); } catch {} });
    hlsSet.clear();
    $$('.mp').forEach((m) => m.remove());
    const app = $('#app');
    app.innerHTML = await pageHTML(lang);
    initPage(app);
    renderVault($('#vault-out', app), man.groups);
    if (keepScroll) scrollTo(0, y);
  }
  async function setLang(l) {
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem('lv-lang', l); } catch {}
    applyGate();
    track('切换语言', { 语言: l === 'en' ? '英文' : '中文' });
    if (man) await renderApp(true);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.lang');
    if (b) setLang(b.dataset.to);
  });

  /* ---------- 访问统计 ---------- */
  const who = (() => {
    try { return ((new URLSearchParams(location.search).get('s') || '').match(/^[a-z0-9]{4,12}$/) || [''])[0]; }
    catch { return ''; }
  })();
  const CFG = window.LAVINIA_CONFIG || {};
  if (CFG.umamiId) {
    const s = document.createElement('script');
    s.defer = true; s.src = CFG.umamiSrc; s.dataset.websiteId = CFG.umamiId;
    document.head.append(s);
  }
  function track(name, data = {}) {
    try { if (window.umami && typeof umami.track === 'function') umami.track(name, { 来源: who || '未标记', ...data }); } catch {}
  }
  // 停留时长：只计页面在前台的时间
  let shownAt = 0, activeMs = 0, unlocked = false;
  const seen = new Set();
  const flushTime = () => { if (shownAt) { activeMs += performance.now() - shownAt; shownAt = 0; } };
  function report() {
    if (!unlocked) return;
    flushTime();
    track('离开', { 停留秒数: Math.round(activeMs / 1000), 看过: [...seen].join('、') || '只看了开头' });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') report();
    else if (unlocked) shownAt = performance.now();
  });
  addEventListener('pagehide', report);

  /* ---------- 解密 ---------- */
  // 支持多密码钥匙槽（带到期时间）与旧版单盐格式
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function deriveKey(pw) {
    const meta = await (await fetch('data/meta.json', { cache: 'no-store' })).json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    if (Array.isArray(meta.slots)) {
      let expired = false;
      for (const s of meta.slots) {
        const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(s.salt), iterations: meta.iter, hash: 'SHA-256' }, base,
          { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        const w = b64(s.key);
        let raw;
        try { raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: w.slice(0, 12) }, k, w.slice(12))); }
        catch { continue; }
        const exp = Number(new DataView(raw.buffer).getBigUint64(32));
        if (exp && Date.now() > exp) { expired = true; continue; }
        return crypto.subtle.importKey('raw', raw.slice(0, 32), 'AES-GCM', false, ['decrypt']);
      }
      const e = new Error(expired ? 'expired' : 'wrong');
      e.name = expired ? 'Expired' : 'OperationError';
      throw e;
    }
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(meta.salt), iterations: meta.iter, hash: 'SHA-256' }, base,
      { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  // Only prefetch encrypted files. Use a response only if its ID matches the unlocked manifest.
  const early = new Map();
  function warmStart() {
    const hints = document.querySelector('meta[name="initial-files"]');
    if (!hints || navigator.connection?.saveData) return;
    const [zh, en, hero, dcl] = hints.content.split(',');
    for (const id of [lang === 'en' ? en : zh, location.hash === '#dcl' ? dcl : hero]) {
      if (!/^[a-f0-9]{16}$/.test(id) || early.has(id)) continue;
      early.set(id, fetch('data/' + id + '.bin', {cache: 'force-cache'})
        .then(r => r.ok ? r : null).catch(() => null));
    }
  }
  async function dec(id, onProgress, pending) {
    if (early.has(id)) {
      const job = early.get(id);
      early.delete(id);
      pending = await job;
    }
    const res = await (pending || fetch(`data/${id}.bin`, { cache: id === 'manifest' ? 'no-store' : 'force-cache' }));
    if (!res.ok) throw new Error('missing');
    let buf;
    const total = Number(res.headers.get('content-length') || 0);
    if (onProgress && total && res.body && res.body.getReader) {
      const reader = res.body.getReader();
      buf = new Uint8Array(total);
      let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (loaded + value.length <= buf.length) buf.set(value, loaded);
        else { const tmp = new Uint8Array(loaded + value.length); tmp.set(buf.subarray(0, loaded)); tmp.set(value, loaded); buf = tmp; }
        loaded += value.length;
        onProgress(Math.min(99, Math.round((loaded / total) * 100)));
      }
      if (loaded !== buf.length) buf = buf.subarray(0, loaded);
    } else {
      buf = new Uint8Array(await res.arrayBuffer());
    }
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  }
  // 页面里写的路径（img/xx.webp）→ 解密后的临时地址
  function url(path, onProgress) {
    if (!cache.has(path)) {
      const f = man.files[path];
      cache.set(path, f ? dec(f.id, onProgress).then((b) => URL.createObjectURL(new Blob([b], { type: f.mime }))) : Promise.reject(new Error(path)));
    }
    const pending = cache.get(path);
    pending.catch(() => { if (cache.get(path) === pending) cache.delete(path); });
    return pending;
  }

  /* ---------- 防盗 ---------- */
  const guarded = (el) => el.closest && el.closest('.protect, .lb, .vg-grid, img, video, canvas');
  document.addEventListener('contextmenu', (e) => { if (guarded(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (guarded(e.target)) e.preventDefault(); });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault(); });
  // 同一时间只放一个：视频和试听互相暂停
  const songs = new Set();
  const hlsSet = new Set();
  const pauseOthers = (keep) => {
    $$('video').forEach((v) => { if (v !== keep) v.pause(); });
    songs.forEach((a) => { if (a !== keep) a.pause(); });
  };
  document.addEventListener('play', (e) => pauseOthers(e.target), true);

  // 加密视频播放器：优先使用 3 秒 AES-128 HLS 分片边下边播（1-2 秒开播），兼容桌面/安卓/iOS Safari
  let hlsReady;
  function loadHls() {
    if (window.Hls) return Promise.resolve();
    if (!hlsReady) hlsReady = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/hls.min.js';
      script.onload = resolve;
      script.onerror = () => { hlsReady = null; script.remove(); reject(new Error('HLS')); };
      document.head.append(script);
    });
    return hlsReady;
  }
  async function mountVideo(box, entry, onProgress) {
    const v = document.createElement('video');
    Object.assign(v, { controls: true, autoplay: true, playsInline: true, disablePictureInPicture: true });
    v.setAttribute('controlslist', 'nodownload noplaybackrate');
    if (entry && entry.hls && Array.isArray(entry.segs) && entry.segs.length) {
      const target = Math.max(1, Math.ceil(Math.max(...entry.segs.map((s) => s.dur || 3))));
      const buildM3u8 = (keyUri) => {
        const lines = [
          '#EXTM3U', '#EXT-X-VERSION:3',
          `#EXT-X-TARGETDURATION:${target}`,
          '#EXT-X-MEDIA-SEQUENCE:0',
          '#EXT-X-PLAYLIST-TYPE:VOD',
          `#EXT-X-KEY:METHOD=AES-128,URI="${keyUri}",IV=0x${entry.iv}`,
        ];
        for (const s of entry.segs) {
          lines.push(`#EXTINF:${Number(s.dur || 3).toFixed(3)},`, new URL(`data/${s.id}.bin`, location.href).href);
        }
        lines.push('#EXT-X-ENDLIST');
        return lines.join('\n');
      };
      if (!v.canPlayType('application/vnd.apple.mpegurl') || window.MediaSource) {
        try { await loadHls(); } catch (e) { if (!v.canPlayType('application/vnd.apple.mpegurl')) throw e; }
      }
      if (window.Hls && window.Hls.isSupported()) {
        const keyUrl = URL.createObjectURL(new Blob([b64(entry.key)], { type: 'application/octet-stream' }));
        const m3u8Url = URL.createObjectURL(new Blob([buildM3u8(keyUrl)], { type: 'application/vnd.apple.mpegurl' }));
        const hls = new window.Hls({
          maxBufferLength: 12,
          maxMaxBufferLength: 30,
          startFragPrefetch: true,
          lowLatencyMode: false,
        });
        hlsSet.add(hls);
        box.replaceChildren(v);
        hls.loadSource(m3u8Url);
        hls.attachMedia(v);
        hls.on(window.Hls.Events.MANIFEST_PARSED, () => { v.play().catch(() => {}); });
        return v;
      }
      if (v.canPlayType('application/vnd.apple.mpegurl')) {
        const m3u8 = buildM3u8('data:application/octet-stream;base64,' + entry.key);
        v.src = 'data:application/vnd.apple.mpegurl;base64,' + btoa(unescape(encodeURIComponent(m3u8)));
        box.replaceChildren(v);
        v.play().catch(() => {});
        return v;
      }
    }
    // 兜底：非分片整文件解密播放
    const raw = await dec(entry.id, onProgress);
    v.src = URL.createObjectURL(new Blob([raw], { type: entry.mime || 'video/mp4' }));
    box.replaceChildren(v);
    v.play().catch(() => {});
    return v;
  }

  /* ---------- 大图查看 ---------- */
  const lb = $('#lb'), stage = $('#lb-stage'), cap = $('#lb-cap');
  let list = [], idx = 0, lastFocus = null;
  async function show() {
    const it = list[idx];
    stage.replaceChildren();
    const prefix = list.length > 1 ? `${idx + 1} / ${list.length}` : '';
    cap.textContent = prefix && it.caption ? `${prefix} · ${it.caption}` : (it.caption || prefix);
    $('#lb-prev').hidden = $('#lb-next').hidden = list.length < 2;
    if (it.bitmap) {
      const c = document.createElement('canvas');
      drawMark(c, it.bitmap);
      stage.append(c);
    } else {
      const d = document.createElement('div');
      d.className = 'pic';
      stage.append(d);
      d.style.backgroundImage = `url("${await url(it.path)}")`;
    }
  }
  function openLB(items, i = 0) {
    track('看大图', { 作品: (items[i] && items[i].caption) || '' });
    list = items; idx = i; lastFocus = document.activeElement;
    lb.hidden = false; document.body.style.overflow = 'hidden';
    show(); $('#lb-x').focus();
  }
  function closeLB() {
    lb.hidden = true; stage.replaceChildren(); document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  const step = (d) => { idx = (idx + d + list.length) % list.length; show(); };
  $('#lb-x').addEventListener('click', closeLB);
  $('#lb-prev').addEventListener('click', () => step(-1));
  $('#lb-next').addEventListener('click', () => step(1));
  lb.addEventListener('click', (e) => { if (e.target === lb || e.target === stage) closeLB(); });
  // 手机端左右滑动切图
  let lbTouchX = null;
  lb.addEventListener('touchstart', (e) => { if (e.touches.length === 1) lbTouchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (lbTouchX == null || list.length < 2) return;
    const dx = e.changedTouches[0].clientX - lbTouchX;
    lbTouchX = null;
    if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLB();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  /* ---------- 解锁后的页面行为 ---------- */
  function initPage(app) {
    // 图片：快滚到时再解密
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      url(en.target.dataset.src).then((u) => { en.target.src = u; }).catch(() => {});
    }), { rootMargin: '220px 0px' });
    $$('img[data-src]:not(.hs-img)', app).forEach((im) => io.observe(im));

    // 导航
    const nav = $('.nav', app);
    const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
    if (window._lvScroll) removeEventListener('scroll', window._lvScroll);
    window._lvScroll = onScroll;
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    $('#relock', app).addEventListener('click', () => {
      try { sessionStorage.removeItem('lv-pw'); } catch {}
      location.reload();
    });

    // 记录看过哪些部分
    const sio = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const n = en.target.dataset.track;
      if (!seen.has(n)) { seen.add(n); track('看到', { 部分: n }); }
    }), { threshold: 0.35 });
    $$('[data-track]', app).forEach((el) => sio.observe(el));

    // 电影感轻量滚动渐显（已在首屏内的直接显示，不卡顿不弹跳）
    const revEls = $$('.case-head, .case-body, .strip, .tile, .svc, .steps li', app);
    if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const rio = new IntersectionObserver((ents) => ents.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        rio.unobserve(en.target);
      }), { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });
      revEls.forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight * 0.96) return;
        el.classList.add('rev');
        rio.observe(el);
      });
    }

    // B站播放器（点开时顺手把正在播的音乐或其它视频停掉，避免声音打架）
    $$('.video[data-bvid]', app).forEach((box) => $('.play', box).addEventListener('click', () => {
      pauseOthers(null);
      track('播放视频', { 视频: (box.dataset.name || box.dataset.bvid) + '（B站）' });
      const f = document.createElement('iframe');
      f.src = `https://player.bilibili.com/player.html?bvid=${box.dataset.bvid}&autoplay=1&high_quality=1&danmaku=0`;
      f.allow = 'autoplay; fullscreen'; f.allowFullscreen = true; f.title = t('player');
      box.replaceChildren(f);
    }));
    // 自己的加密视频：3 秒分片边下边播，点开 1-2 秒即出画面
    $$('.video[data-video]', app).forEach((box) => {
      const btn = $('.play', box);
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        pauseOthers(null);
        track('播放视频', { 视频: box.dataset.name || box.dataset.video.replace('media/', '') });
        const sp = $('.play span', box);
        const base = t('loading').replace(/[….]*$/, '');
        sp.textContent = t('loading');
        try {
          const entry = man.files[box.dataset.video];
          if (!entry) throw new Error('missing');
          await mountVideo(box, entry, (pct) => { sp.textContent = `${base} ${pct}%`; });
        } catch {
          btn.disabled = false;
          sp.textContent = lang === 'en' ? 'Retry' : '重试加载';
        }
      });
    });

    // 原创音乐：一个播放器同时管「音乐区的试听」和「角落的随机播放 + 浮动歌词」
    initPlayer(app);

    // 首屏封面渐变联播（4 张无水印代表作自动轮播 + 左右键/圆点切换 + 介绍文字渐变）
    if (window._lvHeroTimer) { clearInterval(window._lvHeroTimer); window._lvHeroTimer = null; }
    const hs = $('.hero-slider', app);
    if (hs) {
      const imgs = $$('.hs-img', hs);
      const dots = $$('.hs-dots button', hs);
      const capEl = $('.hs-cap', hs);
      let hi = 0, capTimer = null;
      let request = 0;
      const prepare = async (i) => {
        const im = imgs[i];
        if (!im.src) im.src = await url(im.dataset.src);
        await im.decode();
      };
      const queueNext = () => {
        if (navigator.connection?.saveData) return;
        setTimeout(() => {
          if (hs.isConnected && !document.hidden) prepare((hi + 1) % imgs.length).catch(() => {});
        }, 1600);
      };
      prepare(0).then(queueNext).catch(() => {});
      const go = async (nextIdx) => {
        const ticket = ++request;
        const ni = (nextIdx + imgs.length) % imgs.length;
        if (ni === hi || document.hidden) return;
        try { await prepare(ni); } catch { return; }
        if (ticket !== request || !hs.isConnected) return;
        queueNext();
        imgs[hi].classList.remove('active');
        dots[hi].classList.remove('active');
        dots[hi].setAttribute('aria-selected', 'false');
        hi = ni;
        imgs[hi].classList.add('active');
        dots[hi].classList.add('active');
        dots[hi].setAttribute('aria-selected', 'true');
        if (capEl) {
          clearTimeout(capTimer);
          capEl.classList.add('fading');
          capTimer = setTimeout(() => {
            capEl.textContent = imgs[hi].dataset.cap || imgs[hi].alt || '';
            capEl.classList.remove('fading');
          }, 220);
        }
      };
      const start = () => {
        if (window._lvHeroTimer) clearInterval(window._lvHeroTimer);
        window._lvHeroTimer = setInterval(() => go(hi + 1), 4500);
      };
      const stop = () => { if (window._lvHeroTimer) { clearInterval(window._lvHeroTimer); window._lvHeroTimer = null; } };
      $('.hs-prev', hs).addEventListener('click', (e) => { e.stopPropagation(); go(hi - 1); start(); });
      $('.hs-next', hs).addEventListener('click', (e) => { e.stopPropagation(); go(hi + 1); start(); });
      dots.forEach((d, i) => d.addEventListener('click', () => { go(i); start(); }));
      hs.addEventListener('mouseenter', stop);
      hs.addEventListener('mouseleave', start);
      const stage = $('.hero-stage', hs);
      stage.style.cursor = 'zoom-in';
      // 手机端左右滑动切封面
      let hsTouchX = null, hsSwiped = false;
      stage.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) { hsTouchX = e.touches[0].clientX; hsSwiped = false; stop(); }
      }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (hsTouchX == null) return;
        const dx = e.changedTouches[0].clientX - hsTouchX;
        hsTouchX = null;
        if (Math.abs(dx) > 36) { hsSwiped = true; go(hi + (dx < 0 ? 1 : -1)); }
        start();
      }, { passive: true });
      stage.addEventListener('click', () => {
        if (hsSwiped) { hsSwiped = false; return; }
        openLB(imgs.map((im) => ({ path: im.dataset.src, caption: im.dataset.cap || im.alt })), hi);
      });
      start();
    }

    // 大图：过程条带、案例主图、更多作品
    $$('.strip', app).forEach((strip) => {
      const lis = $$('li', strip);
      const items = lis.map((li) => ({ path: $('img', li).dataset.src, caption: $('span', li).textContent }));
      lis.forEach((li, i) => {
        li.tabIndex = 0; li.setAttribute('role', 'button');
        li.addEventListener('click', () => openLB(items, i));
        li.addEventListener('keydown', (e) => { if (e.key === 'Enter') openLB(items, i); });
      });
    });
    $$('.case-body > .ph', app).forEach((ph) => {
      ph.style.cursor = 'zoom-in';
      ph.addEventListener('click', () => openLB([{ path: $('img', ph).dataset.src, caption: $('img', ph).alt }]));
    });
    const G = {
      y2k: ['y2k-wide', 'y2k-desk', 'y2k-wall', 'y2k-rev', 'y2k-bed', 'y2k-plush', 'y2k-crt', 'y2k-cam'],
      echo: ['echo-1', 'echo-2', 'echo-3', 'echo-4', 'echo-5'],
      snow: ['snow-full', 'snow-stick', 'snow-space'],
      lumina: ['lumina'], album: ['album'], sprite: ['sprite'],
    };
    $$('[data-gallery]', app).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const k = a.dataset.gallery;
      openLB(G[k].map((n, i) => ({ path: `img/${n}.webp`, caption: t('g')[k][i] })));
    }));

    // 复制联系方式
    $$('.copy', app).forEach((b) => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = b.dataset.done || t('copied'); }
      catch {
        const r = document.createRange(); r.selectNodeContents(b.parentNode.querySelector('.sel'));
        getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = t('selectCopy');
      }
      setTimeout(() => { b.textContent = t('copy'); }, 1800);
    }));
  }

  /* ---------- 音乐播放器：试听 + 随机播放 + 浮动歌词 ---------- */
  // 歌词时间是整首歌里的时间；试听片段从 offset 秒开始截，所以当前唱到 = offset + 片段里播到的秒数。
  function initPlayer(app) {
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const list = $$('.track[data-audio]', app).map((li) => ({
      id: li.dataset.audio.replace(/^media\/|\.m4a$/g, ''), path: li.dataset.audio,
      title: $('b', li).textContent, li, total: $('time', li).textContent,
    }));
    if (!list.length) return;
    const au = new Audio();
    songs.add(au);
    let cur = null, mode = 'list', lyr = null, at = -1;
    const getLyrics = async () => {
      if (!lyr) { try { lyr = await (await fetch(await url('media/lyrics.json'))).json(); } catch { lyr = {}; } }
      return lyr;
    };

    const mp = document.createElement('div');
    mp.className = 'mp paused';
    mp.dataset.state = 'idle';
    mp.innerHTML = `
      <button class="mp-fab" type="button" aria-label="${t('fabAria')}"><span class="mp-note" aria-hidden="true"></span><span>${t('fab')}</span></button>
      <div class="mp-card" role="region" aria-label="${t('nowPlaying')}">
        <div class="mp-top"><span class="mp-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="mp-title"></span><button class="mp-x" type="button" aria-label="${t('close')}">×</button></div>
        <div class="mp-lyr"><p class="mp-line"></p><p class="mp-next"></p></div>
        <div class="mp-ctl"><button class="mp-pp" type="button" aria-label="${t('play')}"></button><i class="mp-bar"><i></i></i><button class="mp-shuf" type="button">${t('next')}</button></div>
      </div>`;
    document.body.append(mp);
    const $m = (s) => $(s, mp);

    function setLine(force) {
      const L = cur && lyr && lyr[cur.id];
      if (!L || !L.lines.length) { if (force) { $m('.mp-line').textContent = '♪'; $m('.mp-next').textContent = ''; } return; }
      const tt = L.offset + au.currentTime + 0.15;
      let i = -1;
      for (let k = 0; k < L.lines.length && L.lines[k][0] <= tt; k++) i = k;
      if (i === at && !force) return;
      at = i;
      const line = $m('.mp-line');
      line.classList.remove('in');
      void line.offsetWidth; // 重新触发淡入动画
      line.textContent = i >= 0 ? (L.lines[i][1] || '♪') : '♪';
      line.classList.add('in');
      // 有翻译就在下面显示翻译（中文版看英文歌的中文翻译，英文版看中文歌的英文翻译），没有就显示下一句
      const tr = L.tr && L.tr[lang === 'en' ? 'en' : 'zh'];
      const sub = $m('.mp-next');
      if (tr && tr.length) {
        let j = -1;
        for (let k = 0; k < tr.length && tr[k][0] <= tt; k++) j = k;
        sub.textContent = j >= 0 ? tr[j][1] : '';
        sub.classList.add('tr');
      } else {
        sub.textContent = (L.lines[i + 1] && L.lines[i + 1][1]) || '';
        sub.classList.remove('tr');
      }
    }
    const musicBox = $('.music', app);
    function sync() {
      list.forEach((s) => {
        s.li.classList.toggle('playing', s === cur && !au.paused);
        if (s !== cur) { $('.bar i', s.li).style.width = '0'; $('time', s.li).textContent = s.total; }
      });
      mp.classList.toggle('paused', au.paused);
      if (musicBox) musicBox.classList.toggle('is-playing', !au.paused);
      $m('.mp-pp').setAttribute('aria-label', au.paused ? t('play') : t('pause'));
    }
    async function play(s, how) {
      mode = how;
      mp.dataset.state = 'open';
      if (cur === s) { if (au.paused) au.play().catch(() => {}); else au.pause(); return; }
      cur = s; at = -1;
      s.li.classList.add('loading');
      $m('.mp-title').textContent = s.title;
      $m('.mp-line').textContent = '…';
      $m('.mp-next').textContent = '';
      const [src] = await Promise.all([url(s.path), getLyrics()]);
      s.li.classList.remove('loading');
      if (cur !== s) return; // 等待期间又换了歌
      au.src = src;
      setLine(true);
      au.play().catch(() => {});
      track(how === 'shuffle' ? '随机播放' : '试听', { 歌曲: s.title });
    }
    const shuffle = () => {
      const pool = list.filter((s) => s !== cur);
      play(pool[Math.floor(Math.random() * pool.length)], 'shuffle');
    };
    const seek = (e, bar) => {
      if (!au.duration) return;
      const r = bar.getBoundingClientRect();
      au.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * au.duration;
      setLine(true);
    };

    au.addEventListener('play', () => { pauseOthers(au); sync(); });
    au.addEventListener('pause', sync);
    au.addEventListener('timeupdate', () => {
      if (!cur || !au.duration) return;
      const p = (au.currentTime / au.duration * 100) + '%';
      $('.bar i', cur.li).style.width = p;
      $m('.mp-bar i').style.width = p;
      $('time', cur.li).textContent = fmt(au.duration - au.currentTime);
      setLine();
    });
    au.addEventListener('ended', () => {
      if (mode === 'shuffle') { shuffle(); return; }
      $('.bar i', cur.li).style.width = '0';
      $('time', cur.li).textContent = cur.total;
      sync();
    });

    list.forEach((s) => {
      $('.tp', s.li).addEventListener('click', () => play(s, 'list'));
      $('.bar', s.li).addEventListener('click', (e) => { if (cur === s) seek(e, e.currentTarget); });
    });
    $m('.mp-fab').addEventListener('click', () => {
      if (cur) { mp.dataset.state = 'open'; au.play().catch(() => {}); } else shuffle();
    });
    $m('.mp-pp').addEventListener('click', () => (au.paused ? au.play().catch(() => {}) : au.pause()));
    $m('.mp-shuf').addEventListener('click', shuffle);
    $m('.mp-bar').addEventListener('click', (e) => seek(e, e.currentTarget));
    $m('.mp-x').addEventListener('click', () => { au.pause(); mp.dataset.state = 'idle'; });
  }

  /* ---------- 过往项目 ---------- */
  // 所有图片与视频已由 build_assets.py 统一铺好同一套斜排「© Lavinia」暗纹，画布仅负责渲染防右键另存，不再叠加第二层水印
  function drawMark(canvas, bmp) {
    canvas.width = bmp.width; canvas.height = bmp.height;
    canvas.getContext('2d').drawImage(bmp, 0, 0);
  }
  function renderVault(out, groups) {
    groups.forEach((g) => {
      const sec = document.createElement('section');
      sec.className = 'vg';
      sec.innerHTML = '<div class="vg-head"><h3></h3><p></p></div><div class="vg-grid"></div>';
      const en = lang === 'en';
      $('h3', sec).textContent = (en && g.group_en) || g.group;
      $('p', sec).textContent = (en && g.note_en) || g.note;
      const grid = $('.vg-grid', sec);
      const pics = [];
      g.items.forEach((it) => {
        const box = document.createElement('div');
        box.className = 'vg-item' + (it.kind === 'video' ? ' v' : '');
        box.innerHTML = '<div class="frame"></div><span></span>';
        const caption = (en && it.caption_en) || it.caption;
        $('span', box).textContent = caption;
        const frame = $('.frame', box);
        if (it.kind === 'image') {
          frame.classList.add('loading');
          const c = document.createElement('canvas');
          frame.append(c);
          const entry = { caption, bitmap: null };
          pics.push(entry);
          const io = new IntersectionObserver(([en]) => {
            if (!en.isIntersecting) return;
            io.disconnect();
            dec(it.id).then((b) => createImageBitmap(new Blob([b], { type: it.mime }))).then((bmp) => {
              entry.bitmap = bmp; drawMark(c, bmp); frame.classList.remove('loading');
            });
          }, { rootMargin: '600px 0px' });
          io.observe(frame);
          frame.tabIndex = 0;
          const zoom = () => { const ok = pics.filter((p) => p.bitmap); if (entry.bitmap) openLB(ok, ok.indexOf(entry)); };
          frame.addEventListener('click', zoom);
          frame.addEventListener('keydown', (e) => { if (e.key === 'Enter') zoom(); });
        } else {
          const b = document.createElement('button');
          b.className = 'play';
          b.innerHTML = `<img alt=""><span>${t('loadPlay')}</span>`;
          frame.append(b);
          if (it.posterId) {
            const pio = new IntersectionObserver(([en]) => {
              if (!en.isIntersecting) return;
              pio.disconnect();
              dec(it.posterId).then((buf) => {
                const im = $('img', b);
                if (im) im.src = URL.createObjectURL(new Blob([buf], { type: 'image/webp' }));
              }).catch(() => {});
            }, { rootMargin: '600px 0px' });
            pio.observe(frame);
          }
          b.addEventListener('click', async () => {
            if (b.disabled) return;
            b.disabled = true;
            pauseOthers(null);
            track('播放视频', { 视频: g.group + ' · ' + it.caption });
            const sp = $('span', b);
            const base = t('decrypting').replace(/[….]*$/, '');
            sp.textContent = t('decrypting');
            try {
              await mountVideo(frame, it, (pct) => { sp.textContent = `${base} ${pct}%`; });
            } catch {
              b.disabled = false;
              sp.textContent = lang === 'en' ? 'Retry' : '重试加载';
            }
          });
        }
        grid.append(box);
      });
      out.append(sec);
    });
  }

  /* ---------- 门面页 ---------- */
  const form = $('#lock'), msg = $('#lock-msg'), btn = $('#unlock');
  async function unlockWith(pw, fromLink = false) {
    if (!window.crypto || !crypto.subtle) { msg.textContent = t('https'); return; }
    btn.disabled = true;
    msg.textContent = fromLink ? t('opening') : t('checking');
    try {
      const pending = fetch('data/manifest.bin', {cache:'no-store'}).catch(() => null);
      warmStart();
      key = await deriveKey(pw);
      man = JSON.parse(new TextDecoder().decode(await dec('manifest', null, await pending)));
      await renderApp(false);
      $('#gate').hidden = true;
      $('#app').hidden = false;
      document.body.classList.add('open');
      if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
      // 同一个标签页里刷新不用重新输密码，关掉标签页就失效
      try { sessionStorage.setItem('lv-pw', pw); sessionStorage.setItem('lv-link', fromLink ? '1' : ''); } catch {}
      unlocked = true; shownAt = performance.now();
      track(fromLink ? '专属链接直达' : '解锁');
    } catch (err) {
      key = null; man = null;
      const expired = err && err.name === 'Expired';
      const wrong = expired || (err && err.name === 'OperationError');
      msg.textContent = fromLink
        ? (expired ? t('linkExpired') : wrong ? t('linkInvalid') : t('fail'))
        : (expired ? t('expired') : wrong ? t('wrong') : t('fail'));
      if (wrong) { track(expired ? '密码已过期' : '密码错误'); try { sessionStorage.removeItem('lv-pw'); sessionStorage.removeItem('lv-link'); } catch {} }
    } finally { btn.disabled = false; }
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    unlockWith($('#pw').value, false);
  });

  applyGate();

  // 1) 若通过带 #k=... 的限时专属链接打开，自动免密解密并立刻抹去地址栏里的钥匙
  const hashMatch = location.hash.match(/^#k=([^&#\s]+)$/);
  if (hashMatch) {
    const linkPw = decodeURIComponent(hashMatch[1]);
    try { history.replaceState(null, '', location.pathname + location.search); } catch {}
    unlockWith(linkPw, true);
  } else {
    // 2) 刚才在这个标签页解锁过，就自动进入（若原本来自专属链接，失效时仍按链接失效提示）
    try {
      const saved = sessionStorage.getItem('lv-pw');
      const wasLink = sessionStorage.getItem('lv-link') === '1' || Boolean(who);
      if (saved) unlockWith(saved, wasLink);
    } catch {}
  }
})();
