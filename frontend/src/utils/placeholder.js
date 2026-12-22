/**
 * Generates a lightweight inline SVG data URI used in place of real photos
 * in the seed data (and as a fallback anywhere an image may be missing).
 */
export function svgPlaceholder(label, from = "#1f7a8c", to = "#123c4b") {
  const text = (label || "CampusCare AI")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="100%" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <circle cx="540" cy="60" r="110" fill="rgba(255,255,255,0.12)"/>
  <circle cx="80" cy="320" r="90" fill="rgba(255,255,255,0.10)"/>
  <text x="32" y="320" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="600" fill="rgba(255,255,255,0.92)">${text}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
