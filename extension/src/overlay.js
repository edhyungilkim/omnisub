// Subtitle overlay renderer (fullscreen-aware, customizable style, live preview & drag-to-reposition).
(function (root) {
  function hexToRgba(hex, opacityPct) {
    const cfg = root.LLT && root.LLT.config;
    if (cfg && typeof cfg.hexToRgba === 'function') {
      return cfg.hexToRgba(hex, opacityPct);
    }
    const clean = String(hex || '#0c0e12').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const valid = /^[0-9a-fA-F]{6}$/.test(full) ? full : '0c0e12';
    const r = parseInt(valid.slice(0, 2), 16);
    const g = parseInt(valid.slice(2, 4), 16);
    const b = parseInt(valid.slice(4, 6), 16);
    const a = Math.max(0, Math.min(100, Number(opacityPct ?? 78))) / 100;
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function createOverlay(getPlayerContainer, onPositionChange) {
    let container = null;
    let sourceEl = null;
    let targetEl = null;
    let toastEl = null;
    let toastTimer = null;
    let previewTimer = null;
    let mountedParent = null;
    let repositionActive = false;
    let lastSettings = null;
    let dragState = null;

    function onPointerDown(e) {
      if (!repositionActive || !container || !mountedParent) return;
      e.preventDefault();
      e.stopPropagation();
      const parentRect = mountedParent.getBoundingClientRect();
      const selfRect = container.getBoundingClientRect();
      dragState = {
        pointerId: e.pointerId,
        offsetX: e.clientX - (selfRect.left + selfRect.width / 2),
        offsetY: e.clientY - (selfRect.top + selfRect.height / 2),
        parentRect,
        selfHeight: selfRect.height,
      };
      if (container.setPointerCapture) {
        try { container.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }
    }

    function onPointerMove(e) {
      if (!dragState || !container) return;
      e.preventDefault();
      e.stopPropagation();
      const { parentRect, offsetX, offsetY, selfHeight } = dragState;
      const w = Math.max(1, parentRect.width);
      const h = Math.max(1, parentRect.height);

      const centerX = e.clientX - offsetX - parentRect.left;
      const centerY = e.clientY - offsetY - parentRect.top;
      const bottomPx = h - (centerY + selfHeight / 2);

      const hPct = Math.max(10, Math.min(90, Math.round((centerX / w) * 100)));
      const bPct = Math.max(2, Math.min(85, Math.round((bottomPx / h) * 100)));

      container.style.left = `${hPct}%`;
      container.style.bottom = `${bPct}%`;
      dragState.lastHPct = hPct;
      dragState.lastBPct = bPct;
    }

    function onPointerUp(e) {
      if (!dragState) return;
      e.preventDefault();
      e.stopPropagation();
      const { lastHPct, lastBPct } = dragState;
      dragState = null;
      if (lastHPct !== undefined && lastBPct !== undefined && onPositionChange) {
        onPositionChange({ horizontalOffsetPct: lastHPct, bottomOffsetPct: lastBPct });
      }
    }

    function onDoubleClick(e) {
      if (!repositionActive) return;
      e.preventDefault();
      e.stopPropagation();
      setRepositionMode(false, lastSettings);
    }

    function ensureMounted() {
      if (!container) {
        container = document.createElement('div');
        container.className = 'llt-overlay llt-hidden';

        sourceEl = document.createElement('div');
        sourceEl.className = 'llt-line llt-line-source';

        targetEl = document.createElement('div');
        targetEl.className = 'llt-line llt-line-target';

        container.appendChild(sourceEl);
        container.appendChild(targetEl);

        container.addEventListener('pointerdown', onPointerDown, true);
        container.addEventListener('pointermove', onPointerMove, true);
        container.addEventListener('pointerup', onPointerUp, true);
        container.addEventListener('pointercancel', onPointerUp, true);
        container.addEventListener('dblclick', onDoubleClick, true);
      }

      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      let player = getPlayerContainer ? getPlayerContainer() : null;
      if (player) {
        const rect = player.getBoundingClientRect ? player.getBoundingClientRect() : null;
        const pStyle = window.getComputedStyle ? window.getComputedStyle(player) : null;
        const hiddenOrZero =
          !player.isConnected ||
          (rect && (rect.width < 100 || rect.height < 100)) ||
          (pStyle && (pStyle.display === 'none' || pStyle.visibility === 'hidden'));
        if (hiddenOrZero) player = null;
      }
      const desiredParent = (fsEl && fsEl.isConnected ? fsEl : null) || player || document.body;

      if (
        desiredParent !== mountedParent ||
        container.parentElement !== desiredParent ||
        !container.isConnected
      ) {
        mountedParent = desiredParent;
        if (desiredParent === document.body) {
          container.classList.add('llt-fixed');
        } else {
          container.classList.remove('llt-fixed');
          const style = window.getComputedStyle(desiredParent);
          if (style.position === 'static') {
            desiredParent.style.position = 'relative';
          }
        }
        desiredParent.appendChild(container);
      }
    }

    function applyStyle(settings) {
      ensureMounted();
      if (!container || !settings) return;
      lastSettings = settings;

      const fontSize = Math.max(14, Math.min(44, Number(settings.fontSize) || 22));
      const bottomPct = Math.max(2, Math.min(85, Number(settings.bottomOffsetPct ?? 10)));
      const leftPct = Math.max(10, Math.min(90, Number(settings.horizontalOffsetPct ?? 50)));
      const bgOpacity = Math.max(0, Math.min(100, Number(settings.bgOpacity ?? 78)));
      const bgColor = settings.bgColor || '#0c0e12';
      const textColor = settings.textColor || '#ffffff';
      const sourceTextColor = settings.sourceTextColor || '#e5e7eb';

      container.style.fontSize = `${fontSize}px`;
      container.style.bottom = `${bottomPct}%`;
      container.style.left = `${leftPct}%`;

      const targetBg = hexToRgba(bgColor, bgOpacity);
      const sourceBg = hexToRgba(bgColor, Math.round(bgOpacity * 0.8));
      const blur = bgOpacity > 5 ? 'blur(8px)' : 'none';
      const shadow = bgOpacity > 5 ? '0 4px 18px rgba(0, 0, 0, 0.35)' : 'none';
      const textShadow =
        bgOpacity < 25
          ? '0 2px 4px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9), 1px 1px 2px #000, -1px -1px 2px #000'
          : '0 1px 3px rgba(0, 0, 0, 0.85)';

      for (const el of [targetEl, sourceEl]) {
        el.style.backdropFilter = blur;
        el.style.webkitBackdropFilter = blur;
        el.style.boxShadow = shadow;
        el.style.textShadow = textShadow;
      }

      targetEl.style.background = targetBg;
      targetEl.style.color = textColor;

      sourceEl.style.background = sourceBg;
      sourceEl.style.color = sourceTextColor;
    }

    function render({ sourceText, translatedText, displayMode, settings }) {
      ensureMounted();
      if (settings) applyStyle(settings);

      const src = (sourceText || '').trim();
      const tgt = (translatedText || '').trim();

      if (!src && !tgt && !repositionActive && !previewTimer) {
        hide();
        return;
      }

      const displaySrc = src || (repositionActive || previewTimer ? 'Sample English subtitle' : '');
      const displayTgt = tgt || (repositionActive ? '자막 위치 미리보기 (드래그해서 이동)' : (previewTimer ? '자막 스타일 미리보기' : ''));

      if ((displayMode === 'dual' || repositionActive) && displaySrc) {
        sourceEl.textContent = displaySrc;
        sourceEl.style.display = 'block';
      } else {
        sourceEl.style.display = 'none';
      }

      if (displayTgt) {
        targetEl.textContent = displayTgt;
        targetEl.style.display = 'block';
      } else {
        targetEl.style.display = 'none';
      }

      container.classList.remove('llt-hidden');
    }

    function flashPreview(settings, durationMs = 1600) {
      if (previewTimer) clearTimeout(previewTimer);
      previewTimer = setTimeout(() => {
        previewTimer = null;
        if (!repositionActive) hide();
      }, durationMs);
      render({
        sourceText: 'Sample English subtitle',
        translatedText: '자막 스타일 미리보기',
        displayMode: settings ? settings.displayMode : 'dual',
        settings,
      });
    }

    function setRepositionMode(active, settings) {
      repositionActive = Boolean(active);
      ensureMounted();
      if (settings) applyStyle(settings);
      container.classList.toggle('llt-draggable', repositionActive);

      if (repositionActive) {
        if (container.classList.contains('llt-hidden')) {
          render({
            sourceText: 'Sample English subtitle',
            translatedText: '자막 위치 미리보기 (드래그해서 이동)',
            displayMode: settings ? settings.displayMode : 'dual',
            settings,
          });
        }
        showToast('Drag subtitle box to move · double-click box when done', 4000);
      } else {
        dragState = null;
        showToast('Subtitle position saved', 1800);
      }
    }

    function isRepositionMode() {
      return repositionActive;
    }

    function isVisible() {
      return Boolean(container && !container.classList.contains('llt-hidden'));
    }

    function hide() {
      if (container && !repositionActive && !previewTimer) {
        container.classList.add('llt-hidden');
      }
    }

    function showToast(message, durationMs = 2400) {
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'llt-status-pill llt-hidden';
      }
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.body;
      if (toastEl.parentElement !== fsEl) {
        fsEl.appendChild(toastEl);
      }
      toastEl.textContent = message;
      toastEl.classList.remove('llt-hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        if (toastEl) toastEl.classList.add('llt-hidden');
      }, durationMs);
    }

    function destroy() {
      if (container) {
        container.remove();
        container = null;
      }
      if (toastEl) {
        toastEl.remove();
        toastEl = null;
      }
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      if (previewTimer) {
        clearTimeout(previewTimer);
        previewTimer = null;
      }
      mountedParent = null;
      dragState = null;
    }

    const onFullscreenChange = () => ensureMounted();
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    return {
      render,
      hide,
      applyStyle,
      flashPreview,
      setRepositionMode,
      isRepositionMode,
      isVisible,
      showToast,
      destroy: () => {
        document.removeEventListener('fullscreenchange', onFullscreenChange);
        document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
        destroy();
      },
    };
  }

  root.LLT = root.LLT || {};
  root.LLT.overlay = { createOverlay };
})(typeof globalThis !== 'undefined' ? globalThis : this);
