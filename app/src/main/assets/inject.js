(function () {
  // Dobara inject hone par purana widget hata do (fresh start, no duplicate)
  var oldWidget = document.getElementById('pn-widget-root');
  if (oldWidget) oldWidget.remove();
  var oldStyle = document.getElementById('pn-style');
  if (oldStyle) oldStyle.remove();

  var QUEUE_KEY = 'pnPlayNextQueue_v1';
  var LONG_PRESS_MS = 480;
  var MOVE_CANCEL_PX = 12;

  // ---------- Queue helpers (localStorage me save, app band/khula hone par bhi rehta hai) ----------
  function getQueue() {
    try {
      var raw = localStorage.getItem(QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function saveQueue(q) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch (e) {}
    renderWidget();
  }
  function addToQueue(id, title, thumb) {
    var q = getQueue();
    q.push({ id: id, title: title || 'Video', thumb: thumb || ('https://i.ytimg.com/vi/' + id + '/default.jpg') });
    saveQueue(q);
    showToast('Play Next mein jud gaya ✅ (' + q.length + ' video queue mein)');
  }
  function removeAt(i) { var q = getQueue(); q.splice(i, 1); saveQueue(q); }
  function moveUp(i) { var q = getQueue(); if (i <= 0) return; var t = q[i - 1]; q[i - 1] = q[i]; q[i] = t; saveQueue(q); }
  function moveDown(i) { var q = getQueue(); if (i >= q.length - 1) return; var t = q[i + 1]; q[i + 1] = q[i]; q[i] = t; saveQueue(q); }
  function clearAll() { saveQueue([]); }

  // ---------- Video id nikalna kisi bhi YouTube link se ----------
  function extractVideoId(href) {
    if (!href) return null;
    var m = href.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
    if (m) return m[1];
    m = href.match(/\/shorts\/([a-zA-Z0-9_-]{6,})/);
    if (m) return m[1];
    m = href.match(/\/watch\/([a-zA-Z0-9_-]{6,})/);
    if (m) return m[1];
    return null;
  }
  function guessTitle(anchor) {
    if (!anchor) return 'Video';
    var aria = anchor.getAttribute('aria-label') || anchor.getAttribute('title');
    if (aria && aria.trim().length > 2) return aria.trim().slice(0, 90);
    var img = anchor.querySelector('img');
    if (img && img.alt && img.alt.trim().length > 2) return img.alt.trim().slice(0, 90);
    var container = anchor.closest('ytm-compact-video-renderer, ytm-video-with-context-renderer, ytd-compact-video-renderer, ytd-video-renderer, ytd-rich-item-renderer, div');
    if (container) {
      var h3 = container.querySelector('h3, [class*="title"], #video-title');
      if (h3 && h3.textContent && h3.textContent.trim().length > 2) return h3.textContent.trim().slice(0, 90);
    }
    return 'Video';
  }

  // ---------- Toast (chhota sa message niche dikhane ke liye) ----------
  var toastTimer = null;
  function showToast(msg) {
    var t = document.getElementById('pn-toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.style.opacity = '0'; }, 1800);
  }

  // ---------- CSS ----------
  var style = document.createElement('style');
  style.id = 'pn-style';
  style.textContent =
    '#pn-widget-root{position:fixed;right:10px;bottom:84px;z-index:2147483647;font-family:Roboto,Arial,sans-serif;}' +
    '.pn-fab{width:46px;height:46px;border-radius:23px;background:#1f1f1fEE;border:1px solid #ff4d4d55;color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 8px rgba(0,0,0,.5);position:relative;}' +
    '.pn-badge{position:absolute;top:-6px;right:-6px;background:#ff4d4d;color:#fff;font-size:11px;min-width:18px;height:18px;border-radius:9px;display:flex;align-items:center;justify-content:center;padding:0 4px;font-weight:bold;}' +
    '.pn-panel{display:none;position:absolute;right:0;bottom:56px;width:78vw;max-width:340px;max-height:46vh;overflow-y:auto;background:#1b1b1bF5;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.6);padding:8px;}' +
    '.pn-panel.open{display:block;}' +
    '.pn-panel-head{display:flex;justify-content:space-between;align-items:center;color:#fff;font-size:13px;font-weight:bold;padding:4px 6px 8px 6px;border-bottom:1px solid #333;margin-bottom:6px;}' +
    '.pn-clear{color:#ff4d4d;font-size:12px;background:none;border:1px solid #ff4d4d;border-radius:14px;padding:3px 8px;}' +
    '.pn-row{display:flex;align-items:center;gap:6px;padding:5px 2px;border-bottom:1px solid #2a2a2a;}' +
    '.pn-row img{width:46px;height:28px;object-fit:cover;border-radius:4px;flex-shrink:0;background:#333;}' +
    '.pn-row .pn-title{flex:1;color:#eee;font-size:11.5px;line-height:1.25;max-height:28px;overflow:hidden;}' +
    '.pn-row button{background:#2a2a2a;color:#fff;border:none;border-radius:6px;width:22px;height:22px;font-size:12px;flex-shrink:0;}' +
    '.pn-empty{color:#888;font-size:12px;text-align:center;padding:14px 4px;}' +
    '#pn-toast{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);background:#1b1b1bEE;color:#fff;font-size:12.5px;padding:8px 14px;border-radius:20px;z-index:2147483647;opacity:0;transition:opacity .25s;pointer-events:none;max-width:85vw;text-align:center;}' +
    '#pn-add-bubble{position:fixed;z-index:2147483647;background:#ff4d4dF2;color:#fff;font-size:13px;font-weight:bold;padding:8px 14px;border-radius:22px;box-shadow:0 2px 10px rgba(0,0,0,.5);}' +
    '[data-pn-thumb]{-webkit-touch-callout:none;}';
  document.head.appendChild(style);

  // ---------- Widget banana ----------
  var root = document.createElement('div');
  root.id = 'pn-widget-root';
  root.innerHTML =
    '<div class="pn-panel" id="pn-panel"></div>' +
    '<div class="pn-fab" id="pn-fab">&#9650;<span class="pn-badge" id="pn-badge" style="display:none">0</span></div>';
  document.body.appendChild(root);

  var toast = document.createElement('div');
  toast.id = 'pn-toast';
  document.body.appendChild(toast);

  document.getElementById('pn-fab').addEventListener('click', function () {
    var p = document.getElementById('pn-panel');
    p.classList.toggle('open');
    renderWidget();
  });

  function renderWidget() {
    var q = getQueue();
    var badge = document.getElementById('pn-badge');
    if (badge) {
      if (q.length > 0) { badge.style.display = 'flex'; badge.textContent = q.length; }
      else { badge.style.display = 'none'; }
    }
    var panel = document.getElementById('pn-panel');
    if (!panel) return;
    if (!panel.classList.contains('open')) return; // band hai toh dubara render ki zarurat nahi
    var html = '<div class="pn-panel-head"><span>Play Next (' + q.length + ')</span>' +
      '<button class="pn-clear" id="pn-clear-btn">Sab Hatao</button></div>';
    if (q.length === 0) {
      html += '<div class="pn-empty">Queue khali hai.<br>Kisi bhi video ko dabake rakho (long press) aur "Play Next" chuno.</div>';
    } else {
      for (var i = 0; i < q.length; i++) {
        html += '<div class="pn-row" data-idx="' + i + '">' +
          '<img src="' + q[i].thumb + '">' +
          '<div class="pn-title">' + (i + 1) + '. ' + escapeHtml(q[i].title) + '</div>' +
          '<button data-act="up">&#8593;</button>' +
          '<button data-act="down">&#8595;</button>' +
          '<button data-act="del">&#10005;</button>' +
          '</div>';
      }
    }
    panel.innerHTML = html;
    var clearBtn = document.getElementById('pn-clear-btn');
    if (clearBtn) clearBtn.addEventListener('click', clearAll);
    var rows = panel.querySelectorAll('.pn-row');
    rows.forEach(function (row) {
      var idx = parseInt(row.getAttribute('data-idx'), 10);
      row.querySelectorAll('button').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-act');
          if (act === 'up') moveUp(idx);
          else if (act === 'down') moveDown(idx);
          else if (act === 'del') removeAt(idx);
        });
      });
    });
  }
  function escapeHtml(s) {
    return (s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  renderWidget();

  // ---------- Long-press to add ----------
  var pressTimer = null;
  var startX = 0, startY = 0, pressAnchor = null;

  function clearPress() { clearTimeout(pressTimer); pressTimer = null; pressAnchor = null; }

  function onStart(x, y, target) {
    var anchor = target.closest ? target.closest('a[href]') : null;
    if (!anchor) return;
    var id = extractVideoId(anchor.getAttribute('href') || anchor.href || '');
    if (!id) return;
    pressAnchor = anchor;
    startX = x; startY = y;
    pressTimer = setTimeout(function () {
      showAddBubble(x, y, id, anchor);
      pressAnchor = null;
    }, LONG_PRESS_MS);
  }
  function onMove(x, y) {
    if (!pressTimer) return;
    if (Math.abs(x - startX) > MOVE_CANCEL_PX || Math.abs(y - startY) > MOVE_CANCEL_PX) clearPress();
  }
  function onEnd() { clearPress(); }

  document.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    onStart(t.clientX, t.clientY, e.target);
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = e.touches[0];
    onMove(t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener('touchend', onEnd, { passive: true });
  document.addEventListener('touchcancel', onEnd, { passive: true });

  // Mouse bhi support (testing/desktop ke liye)
  document.addEventListener('mousedown', function (e) { onStart(e.clientX, e.clientY, e.target); });
  document.addEventListener('mousemove', function (e) { onMove(e.clientX, e.clientY); });
  document.addEventListener('mouseup', onEnd);

  function showAddBubble(x, y, id, anchor) {
    if (window.AndroidQueueBridge && window.AndroidQueueBridge.vibrate) {
      try { window.AndroidQueueBridge.vibrate(); } catch (e) {}
    }
    var old = document.getElementById('pn-add-bubble');
    if (old) old.remove();
    var bubble = document.createElement('div');
    bubble.id = 'pn-add-bubble';
    bubble.textContent = '➕ Play Next mein jodo';
    var left = Math.min(Math.max(x - 80, 8), window.innerWidth - 180);
    var top = Math.max(y - 60, 8);
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
    document.body.appendChild(bubble);
    var title = guessTitle(anchor);
    var removeTimer = setTimeout(function () { bubble.remove(); }, 2200);
    bubble.addEventListener('click', function () {
      clearTimeout(removeTimer);
      addToQueue(id, title);
      bubble.remove();
    });
    bubble.addEventListener('touchstart', function (e) {
      e.preventDefault();
      clearTimeout(removeTimer);
      addToQueue(id, title);
      bubble.remove();
    });
  }

  // Native context menu / text-selection popup ko rokna jab humne long-press handle kar liya ho
  document.addEventListener('contextmenu', function (e) {
    if (pressAnchor === null && pressTimer === null) return;
  });

  // ---------- Video end hote hi agla queue wala video chalana ----------
  var boundVideo = null;
  var navigating = false;

  function bindVideo() {
    var v = document.querySelector('video');
    if (!v || v === boundVideo) return;
    boundVideo = v;
    navigating = false;
    v.addEventListener('ended', onVideoEnded);
    v.addEventListener('play', function () {
      if (window.AndroidQueueBridge && window.AndroidQueueBridge.keepAwake) {
        try { window.AndroidQueueBridge.keepAwake(true); } catch (e) {}
      }
    });
    v.addEventListener('pause', function () {
      if (window.AndroidQueueBridge && window.AndroidQueueBridge.keepAwake) {
        try { window.AndroidQueueBridge.keepAwake(false); } catch (e) {}
      }
    });
  }

  function onVideoEnded() {
    if (navigating) return;
    var q = getQueue();
    if (q.length > 0) {
      navigating = true;
      var next = q.shift();
      saveQueue(q);
      setTimeout(function () {
        window.location.href = 'https://m.youtube.com/watch?v=' + next.id;
      }, 120);
    }
    // Queue khali hai -> kuch mat karo, YouTube ka apna normal autoplay/random chalne do
  }

  setInterval(bindVideo, 1000);
  bindVideo();
})();
