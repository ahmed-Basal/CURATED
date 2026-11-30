export default {
  schemaVersion: 1,
  source: "docs/assets/curated-logo.svg",
  staticOutput: "docs/assets/curated-logo-static.png",
  animatedOutput: "docs/assets/curated-logo-animated.gif",
  width: 640,
  height: 180,
  fps: 15,
  frameCount: 45,
  maxFileBytes: 5 * 1024 * 1024,
  gifMaxColors: 128,
  preserveTransparency: true,
  renderFrame({ frameIndex, width, height, frameCount }) {
    const t = frameCount > 1 ? frameIndex / frameCount : 0;
    const wave = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    const frameOpacity = (0.75 + 0.25 * wave).toFixed(3);
    const arcScale = (1 + 0.035 * wave).toFixed(4);
    const barShift = (4 * wave).toFixed(2);
    const taglineOpacity = (0.78 + 0.22 * wave).toFixed(3);

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <g id="frame-outer" fill="none" stroke="#B29F8B" stroke-width="1.5" stroke-opacity="${frameOpacity}">
    <rect x="24" y="24" width="132" height="132" rx="22" />
  </g>
  <g id="monogram-arc" fill="none" stroke="#1A1C1E" stroke-width="4.5" stroke-linecap="round" transform="translate(90 90) scale(${arcScale}) translate(-90 -90)">
    <path d="M 118 62 A 34 34 0 1 0 118 118" />
  </g>
  <g id="monogram-bar" fill="#B29F8B" transform="translate(${barShift} 0)">
    <rect x="104" y="86" width="28" height="8" rx="4" />
  </g>
  <g id="wordmark" fill="#1A1C1E">
    <text x="184" y="96" font-family="Georgia, 'Times New Roman', serif" font-size="52" letter-spacing="10">CURATED</text>
  </g>
  <g id="tagline" fill="#71717A" opacity="${taglineOpacity}">
    <text x="188" y="128" font-family="'Segoe UI', Arial, sans-serif" font-size="13" letter-spacing="3.5">ATELIER COMMERCE · .NET 10 + NEXT.JS 15</text>
  </g>
</svg>`;
  },
};
