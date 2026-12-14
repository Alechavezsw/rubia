import { isPlotLabAppHost, PLOT_LAB_SITE_ORIGIN } from './plotLabSite'

export function getPlotLabEmbedOrigin(): string {
  if (typeof window !== 'undefined' && isPlotLabAppHost(window.location.hostname)) {
    return window.location.origin.replace(/\/$/, '')
  }

  const fromEnv = String(import.meta.env.VITE_PLOTLAB_EMBED_ORIGIN || '').trim().replace(/\/$/, '')
  if (fromEnv) return fromEnv

  return PLOT_LAB_SITE_ORIGIN
}

export function buildEmbedWidgetSnippet(embedOrigin = getPlotLabEmbedOrigin()): string {
  const origins = [
    embedOrigin,
    embedOrigin.replace('://www.', '://'),
    embedOrigin.replace('://', '://www.')
  ]
    .map((o) => o.replace(/\/$/, ''))
    .filter((v, i, a) => a.indexOf(v) === i)
  const originsJson = JSON.stringify(origins)

  return `<iframe id="plotai-widget-iframe"
  src="${embedOrigin}/embed/chat-widget"
  title="Chat Rubia Motors"
  allow="microphone *; autoplay *"
  width="88"
  height="88"
  style="border: none; position: fixed; bottom: max(12px, env(safe-area-inset-bottom)); right: max(12px, env(safe-area-inset-right)); z-index: 9999;"
></iframe>
<script>
(function() {
  var ORIGINS = ${originsJson};
  window.addEventListener('message', function(e) {
    if (!e.data || e.data.type !== 'plotai-widget-resize') return;
    if (ORIGINS.indexOf(e.origin) === -1) return;
    var iframe = document.getElementById('plotai-widget-iframe');
    if (!iframe) return;
    if (e.data.fullscreen) {
      iframe.style.width = '100%';
      iframe.style.height = '100%';
      iframe.style.maxWidth = '100vw';
      iframe.style.maxHeight = '100dvh';
      iframe.style.bottom = '0';
      iframe.style.right = '0';
      iframe.style.left = '0';
      iframe.style.top = '0';
      iframe.style.borderRadius = '0';
      iframe.style.overflow = 'hidden';
    } else {
      iframe.style.width = e.data.width + 'px';
      iframe.style.height = e.data.height + 'px';
      iframe.style.left = 'auto';
      iframe.style.top = 'auto';
      iframe.style.bottom = 'max(12px, env(safe-area-inset-bottom))';
      iframe.style.right = 'max(8px, env(safe-area-inset-right))';
      iframe.style.borderRadius = '14px';
      iframe.style.maxWidth = 'calc(100vw - 16px)';
      iframe.style.maxHeight = 'calc(100dvh - 80px)';
      iframe.style.overflow = 'visible';
    }
  });
})();
</script>`
}

export function buildEmbedPageSnippet(embedOrigin = getPlotLabEmbedOrigin()): string {
  return `<iframe
  src="${embedOrigin}/embed/chat"
  title="Chat Rubia Motors"
  allow="microphone *; autoplay *"
  width="100%"
  height="640"
  style="border: none; border-radius: 8px; width: 100%; height: min(85dvh, 640px); min-height: 420px; max-height: 100dvh; display: block;"
></iframe>`
}

export const EMBED_STAFF_POLL_INTERVAL_MS = 4000
