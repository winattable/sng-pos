/**
 * Zero-blank-space thermal & A4 print helper.
 *
 * Chrome/Chromium ignores `@page { size: 58mm auto; }` and falls back to the
 * thermal driver's default 210mm–3276mm page length, causing a huge blank strip
 * below the bill. To fix this 100%, we measure the exact rendered height of
 * `#print-surface` in millimetres and inject a concrete numeric `@page` size
 * (e.g. `@page { size: 58mm 74mm; margin: 0mm; }`).
 */

const PX_TO_MM = 25.4 / 96; // CSS standard 96 DPI -> 0.264583 mm/px

export function measurePrintSurfaceHeightMm(widthMm: number, extraBottomMm = 8): number {
  const surface = document.getElementById('print-surface');
  if (!surface) return 90;

  const prevCssText = surface.style.cssText;
  surface.style.cssText = [
    'display: block !important',
    'position: fixed !important',
    'left: -99999px !important',
    'top: 0 !important',
    `width: ${widthMm}mm !important`,
    'height: auto !important',
    'visibility: hidden !important',
    'pointer-events: none !important',
    'margin: 0 !important',
    'padding: 0 !important',
  ].join('; ');

  const rect = surface.getBoundingClientRect();
  const measuredPx = Math.max(rect.height, surface.scrollHeight);
  surface.style.cssText = prevCssText;

  const measuredMm = Math.ceil(measuredPx * PX_TO_MM) + extraBottomMm;
  return Math.max(35, Math.min(2000, measuredMm));
}

export function triggerSurfacePrint(pageCss: string): void {
  let styleEl = document.getElementById('sng-dynamic-page-style');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'sng-dynamic-page-style';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { ${pageCss} }`;

  document.body.classList.add('sng-printing-surface');

  const cleanup = () => {
    document.body.classList.remove('sng-printing-surface');
  };

  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  // Fallback cleanup for browsers that don't fire afterprint reliably
  setTimeout(cleanup, 1500);
}

/**
 * Measures the exact receipt/label content height and prints with concrete
 * `@page { size: <width>mm <exactHeight>mm; margin: 0mm; }` so Chrome & POS-58/POS-80
 * thermal printers print ONLY the bill with zero trailing blank space.
 */
export function triggerThermalRollPrint(rollWidthMm: 58 | 80): void {
  const printableWidthMm = rollWidthMm === 58 ? 54 : 74;
  const exactHeightMm = measurePrintSurfaceHeightMm(printableWidthMm, 6);
  triggerSurfacePrint(`@page { size: ${rollWidthMm}mm ${exactHeightMm}mm; margin: 0mm; }`);
}
