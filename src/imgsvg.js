/**
 * Procedural SVG artwork for missing raster images (jpg/png under /img/).
 * Keeps serverless deployments (where binary assets are not shipped)
 * fully presentable: every cover/gallery slot gets a deterministic,
 * palette-driven neon art piece derived from the file name.
 */

const PALETTES = [
  ['#7c3aed', '#22d3ee', '#f0abfc'],
  ['#22d3ee', '#34d399', '#a5f3fc'],
  ['#f0abfc', '#fb7185', '#fbbf24'],
  ['#60a5fa', '#7c3aed', '#c4b5fd'],
  ['#34d399', '#22d3ee', '#f0abfc'],
];

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Deterministic neon artwork for an /img/... path. */
export function svgFor(pathname, width = 800, height = 800) {
  const seed = hash(pathname);
  const [c1, c2, c3] = PALETTES[seed % PALETTES.length];
  const gid = `g${seed % 9973}`;
  const bars = Array.from({ length: 22 }, (_, i) => {
    const x = 40 + i * ((width - 80) / 22);
    const h = 40 + ((seed >> (i % 12)) % 160);
    const color = [c1, c2, c3][i % 3];
    return `<rect x="${x.toFixed(1)}" y="${(height - 60 - h).toFixed(1)}" width="14" height="${h}" rx="7" fill="${color}" opacity="${(0.35 + ((seed >> i) % 55) / 100).toFixed(2)}"/>`;
  }).join('');
  const orbs = Array.from({ length: 5 }, (_, i) => {
    const cx = ((seed >> (i * 3)) % width) || width / 2;
    const cy = ((seed >> (i * 5)) % height) || height / 3;
    const r = 60 + ((seed >> (i * 2)) % 120);
    const color = [c2, c3, c1][i % 3];
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" opacity="0.16"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a0a14"/>
      <stop offset="0.6" stop-color="${c1}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${c3}" stop-opacity="0.75"/>
    </linearGradient>
    <filter id="${gid}b"><feGaussianBlur stdDeviation="38"/></filter>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#${gid})"/>
  <g filter="url(#${gid}b)">${orbs}</g>
  <g>${bars}</g>
  <circle cx="${width / 2}" cy="${height * 0.34}" r="${height * 0.16}" fill="none" stroke="${c2}" stroke-width="3" opacity="0.7"/>
  <circle cx="${width / 2}" cy="${height * 0.34}" r="${height * 0.1}" fill="none" stroke="${c3}" stroke-width="2" opacity="0.5"/>
  <circle cx="${width / 2}" cy="${height * 0.34}" r="${height * 0.03}" fill="${c3}" opacity="0.9"/>
</svg>`;
}
