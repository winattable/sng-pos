/**
 * Zero-blank-space thermal & A4 print helper.
 * Collapses the entire app DOM (#root) via `body.sng-printing-surface` (`display: none`)
 * and injects an exact `@page` rule so thermal printers (58mm / 80mm / sticker rolls)
 * print ONLY the bill/label and stop immediately with zero blank feed.
 */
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
