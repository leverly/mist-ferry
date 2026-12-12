const glyphs = {
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  moon: '<path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11" fill="currentColor"/>',
  star: '<path d="m12 2 3 6.6 7 .8-5.3 5 1.5 7L12 18l-6.2 3.4 1.5-7-5.3-5 7-.8Z" fill="currentColor"/>',
  sun: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  bridge:'<path d="M2 18v-6q10-12 20 0v6h-4a6 6 0 0 0-12 0zM2 12V6m20 6V6"/>',
  reeds:'<path d="M6 20V5m0 4V4m5 16V8m4 12q0-9 5-14M3 12l3 6M4 21h16"/><path stroke-width="4" d="M6 8V4m5 9V9m8-1 2-4"/>',
  pine:'<path d="M12 2 5 11h3l-5 7h18l-5-7h3zM12 18v4"/>',
  boat:'<path d="M3 15h18l-3 5H7zM11 3v9H4zM15 7l5 5h-5z"/>',
  lamp:'<path d="M4 6h16M8 3h8M5 18h14M12 18v4"/><rect x="5" y="6" width="14" height="12" rx="5"/><ellipse cx="12" cy="12" rx="3" ry="6"/>',
  done:'<path stroke-width="3" d="m4 12 5 5L20 6"/>',
  badge: '<circle cx="12" cy="12" r="9"/><path d="M16 8l-2 6-6 2 2-6zM12 1v4m0 14v4M1 12h4m14 0h4"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  pause: '<path d="M9 6v12m6-12v12" stroke-width="4"/>',
  play: '<path d="M6 4l14 8-14 8z" fill="currentColor"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  find: '<circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6"/>',
  go: '<path d="M5 13l7-7 7 7M5 20l7-7 7 7"/>',
  hand: '<path d="M8 13V5a2 2 0 0 1 4 0v5c6-1 9 1 9 4l-2 7H9l-6-8a2 2 0 0 1 3-2z"/>',
}
export function icon(key) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    glyphs[key] +
    '</svg>'
  )
}
