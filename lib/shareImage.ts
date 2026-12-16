'use client';
/* Imagen del resultado para compartir (WhatsApp / redes): se dibuja en un canvas 1080×1350 con la marca de la organización.
   Sin dependencias ni servidor. Las imágenes externas (logo, fondo, sponsors) se piden con CORS:
   si alguna no se puede usar, se omite y la imagen sale igual. */
import { FONT_PRESETS, teamName, type Match, type Org } from './model';

const W = 1080, H = 1350;

function loadImg(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(res => {
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    const t = setTimeout(() => res(null), 6000);
    img.onload = () => { clearTimeout(t); res(img.naturalWidth || img.width ? img : null); };
    img.onerror = () => { clearTimeout(t); res(null); };
    img.src = src;
  });
}

/** Dibuja la imagen dentro de la caja sin deformarla (contain) o cubriéndola (cover) */
function drawFit(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, mode: 'contain' | 'cover', align: 'center' | 'left' = 'center') {
  const iw = img.naturalWidth || img.width || w, ih = img.naturalHeight || img.height || h;
  const r = mode === 'contain' ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
  const dw = iw * r, dh = ih * r;
  const dx = align === 'left' ? x : x + (w - dw) / 2;
  if (mode === 'cover') { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  ctx.drawImage(img, dx, y + (h - dh) / 2, dw, dh);
  if (mode === 'cover') ctx.restore();
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, style: (px: number) => string, min = 20) {
  let px = size;
  ctx.font = style(px);
  while (px > min && ctx.measureText(text).width > maxW) { px -= 2; ctx.font = style(px); }
  return px;
}

const durLabel = (ms: number) => {
  const min = Math.round(ms / 60000);
  if (min < 1) return '';
  const h = Math.floor(min / 60), mi = min % 60;
  return h ? `${h} h ${String(mi).padStart(2, '0')} min` : `${mi} min`;
};

export async function renderResultImage(m: Match, org: Org): Promise<Blob> {
  const f = FONT_PRESETS[org.brand.font] || FONT_PRESETS.broadcast;
  const it = f.italic ? 'italic ' : '';
  const display = (w: number) => (px: number) => `${it}${w} ${px}px ${f.display}`;
  const body = (w: number) => (px: number) => `${w} ${px}px Barlow, Arial, sans-serif`;
  const accent = org.brand.accent || '#c9a15c', light = org.brand.accent2 || '#f1eee7';

  // fuentes de la marca (ya están en la página, pero el canvas necesita que estén cargadas)
  try {
    await Promise.all([display(800)(80), display(600)(40), body(600)(30), body(500)(30)].map(s => document.fonts.load(s)));
  } catch { /* si no carga, usa la de respaldo */ }

  const sponsors = org.sponsors.filter(s => s.active).slice(0, 4);
  const [logo, bg, ...spImgs] = await Promise.all([loadImg(org.brand.logo), loadImg(org.brand.bg), ...sponsors.map(s => loadImg(s.img))]);

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';

  // fondo
  ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, W, H);
  if (bg) {
    drawFit(ctx, bg, 0, 0, W, H, 'cover');
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.9, Math.max(0.35, (org.brand.dim ?? 55) / 100))})`; ctx.fillRect(0, 0, W, H);
  }
  const glow = ctx.createRadialGradient(W / 2, -120, 50, W / 2, -120, 900);
  glow.addColorStop(0, /^#[0-9a-f]{6}$/i.test(accent) ? accent + '55' : 'rgba(201,161,92,.33)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent; ctx.fillRect(0, 0, W, 10);

  // logo + evento
  // el bloque principal queda centrado en el espacio libre (más abajo si no hay sponsors)
  const sp = spImgs.filter((x): x is HTMLImageElement => !!x);
  const rowH = 200;
  const contentH = (logo ? 190 : 40) + 150 + 110 + 2 * rowH + 24 + 56;
  const room = H - 70 - (sp.length ? 280 : 90);
  let y = 70 + Math.max(0, (room - contentH) / 2);
  if (logo) { drawFit(ctx, logo, W / 2 - 220, y, 440, 160, 'contain'); y += 190; } else y += 40;
  ctx.textAlign = 'center';
  ctx.fillStyle = light;
  fitFont(ctx, m.event.toUpperCase(), W - 140, 54, display(700));
  ctx.fillText(m.event.toUpperCase(), W / 2, y + 40);
  const sub = [m.round, m.cat].filter(Boolean).join(' · ');
  ctx.fillStyle = 'rgba(241,238,231,.75)';
  fitFont(ctx, sub, W - 140, 34, body(500));
  if (sub) ctx.fillText(sub, W / 2, y + 92);
  y += 150;

  // etiqueta
  ctx.font = display(800)(40);
  const tag = m.state.finished ? 'RESULTADO FINAL' : 'RESULTADO PARCIAL';
  const tw = ctx.measureText(tag).width + 60;
  ctx.fillStyle = accent; ctx.fillRect(W / 2 - tw / 2, y, tw, 62);
  ctx.fillStyle = '#111'; ctx.fillText(tag, W / 2, y + 46);
  y += 110;

  // parejas y sets
  const st = m.state;
  const sets = st.sets.filter(s => s.start || s.winner !== null || s.g[0] || s.g[1]);
  const box = 92, gap = 14, setsW = sets.length * box + Math.max(0, sets.length - 1) * gap;
  const nameW = W - 120 - setsW - 40;
  for (const k of [0, 1]) {
    const top = y + k * (rowH + 24), win = st.winner === k;
    ctx.fillStyle = win ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.05)';
    ctx.fillRect(60, top, W - 120, rowH);
    if (win) { ctx.fillStyle = accent; ctx.fillRect(60, top, 10, rowH); }
    ctx.textAlign = 'left';
    const players = m.teams[k].players;
    players.forEach((p, j) => {
      const py = top + 82 + j * 78;
      ctx.fillStyle = win ? '#fff' : 'rgba(241,238,231,.82)';
      const first = (p.first || '').trim();
      ctx.font = body(500)(30);
      const fw = first ? ctx.measureText(first + ' ').width : 0;
      ctx.fillText(first, 100, py);
      fitFont(ctx, (p.last || '').toUpperCase(), nameW - fw - 40, 60, display(800), 28);
      ctx.fillText((p.last || '').toUpperCase(), 100 + fw, py);
    });
    if (win && st.finished) {
      ctx.font = body(700)(22); ctx.fillStyle = accent; ctx.textAlign = 'right';
      ctx.fillText('GANADORES', W - 80 - setsW - 24, top + 34);
    }
    sets.forEach((s, i) => {
      const x = W - 80 - setsW + i * (box + gap), sv = s.tb && s.tb.super ? s.tb.p[k] : s.g[k];
      const wonSet = s.winner === k;
      ctx.fillStyle = wonSet ? accent : 'rgba(255,255,255,.08)';
      ctx.fillRect(x, top + 40, box, rowH - 80);
      ctx.fillStyle = wonSet ? '#111' : 'rgba(241,238,231,.7)';
      ctx.textAlign = 'center';
      ctx.font = display(800)(72);
      ctx.fillText(String(sv), x + box / 2, top + rowH / 2 + 26);
      // puntos del tie-break del set (no del súper tie-break), chiquito arriba a la derecha
      if (s.tb && !s.tb.super && s.winner !== null && s.winner !== k) {
        ctx.font = body(700)(24); ctx.fillText(String(s.tb.p[k]), x + box - 14, top + 66);
      }
    });
  }
  y += 2 * rowH + 24 + 56;

  // datos al pie del marcador
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(241,238,231,.7)'; ctx.font = body(500)(30);
  const dur = st.startedAt && st.endedAt ? durLabel(st.endedAt - st.startedAt) : '';
  const dateTxt = new Date(st.endedAt || Date.now()).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const info = [m.court, dateTxt, dur && `Duración ${dur}`].filter(Boolean).join(' · ');
  fitFont(ctx, info, W - 140, 30, body(500));
  ctx.fillText(info, W / 2, y);

  // sponsors
  if (sp.length) {
    const sy = H - 230, cell = Math.min(220, (W - 160) / sp.length);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(60, sy - 20, W - 120, 140);
    const startX = W / 2 - (cell * sp.length) / 2;
    sp.forEach((img, i) => drawFit(ctx, img, startX + i * cell + 18, sy, cell - 36, 100, 'contain'));
  }
  ctx.font = body(600)(24); ctx.fillStyle = 'rgba(241,238,231,.55)'; ctx.textAlign = 'center';
  ctx.fillText('Marcador en vivo por SMASHR · smashrpadel.com', W / 2, H - 40);

  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('No se pudo generar la imagen'))), 'image/png'));
}

export function resultFileName(m: Match) {
  const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `resultado-${slug(teamName(m, 0))}-vs-${slug(teamName(m, 1))}.png`.replace(/-+/g, '-');
}

/** Descarga la imagen. En celulares que lo permiten, abre el menú de compartir (WhatsApp, Instagram, Guardar imagen). */
export async function shareResult(m: Match, org: Org, mode: 'download' | 'share'): Promise<'downloaded' | 'shared' | 'cancelled'> {
  const blob = await renderResultImage(m, org);
  const name = resultFileName(m);
  if (mode === 'share') {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Resultado', text: `${teamName(m, 0)} vs ${teamName(m, 1)}` }); return 'shared'; }
      catch (e) { if ((e as Error)?.name === 'AbortError') return 'cancelled'; }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

export const canShareFiles = () => {
  try { return typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] }); }
  catch { return false; }
};
