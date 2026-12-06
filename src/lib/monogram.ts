// Avatar for people without a free portrait: a per-person colour field, a soft blurred head-and-shoulders
// shadow whose proportions differ per person, and the initials. Plain SVG markup, so the RN views (SvgXml)
// and the web globe (innerHTML) draw the same thing.

export function initialsOf(name: string) {
  return name.replace(/\s*&\s*family$/i, '').split(/\s+/).map((w) => w[0] ?? '').slice(0, 2).join('').toUpperCase();
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// `uid` keeps gradient ids unique per drawing: a browser won't paint a gradient whose first copy sits in a hidden screen.
export function monogramSvg(name: string, uid = '') {
  const h = hash(name);
  // Six independent 0..1 draws from one hash, so the same name always looks the same.
  const r = (k: number) => ((h >>> (k * 5)) & 31) / 31;
  const hue = h % 360;
  const id = `mg${h.toString(36)}${uid.replace(/[^a-zA-Z0-9]/g, '')}`;
  const headR = 15 + r(0) * 5;
  const headY = 40 + r(1) * 7;
  const headX = 47 + r(2) * 6;
  const shRx = 29 + r(3) * 10;
  const shRy = 20 + r(4) * 7;
  const shY = headY + headR + shRy * 0.75;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">` +
    `<defs><linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue},38%,40%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},42%,20%)"/></linearGradient>` +
    // A radial fade to transparent reads as a blurred shadow and needs no SVG filter (unsupported on native).
    `<radialGradient id="${id}s"><stop offset="0.55" stop-color="#05060a" stop-opacity="0.62"/><stop offset="1" stop-color="#05060a" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="100" height="100" fill="url(#${id}b)"/>` +
    `<ellipse cx="${headX + 1}" cy="${shY}" rx="${shRx * 1.15}" ry="${shRy * 1.3}" fill="url(#${id}s)"/>` +
    `<circle cx="${headX}" cy="${headY}" r="${headR * 1.35}" fill="url(#${id}s)"/>` +
    `<text x="50" y="${headY + 6}" text-anchor="middle" font-family="Inter_600SemiBold, Inter, system-ui, sans-serif" font-weight="600" font-size="30" fill="#fff" fill-opacity="0.92">${esc(initialsOf(name))}</text>` +
    `</svg>`
  );
}
