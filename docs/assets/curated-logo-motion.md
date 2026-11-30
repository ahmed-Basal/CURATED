# CURATED Logo Motion Specification

## Overview
- **Target:** Repository README header (`docs/assets/curated-logo.svg`)
- **Canvas:** `640x180`, transparent background (`preserveTransparency: true`)
- **Duration:** `3.0s` (`45` frames at `15 fps`), seamless loop at `t = 0s` and `t = 3.0s`
- **Reduced Motion:** Static first frame (`frameIndex = 0`, `t = 0s`), identical to `docs/assets/curated-logo.svg`.

## Named Layers & Keyframes
1. **`frame-outer`**: Subtle architectural border pulse (`stroke-opacity`: `0.75 -> 1.0 -> 0.75`, ease-in-out sine).
2. **`monogram-arc`**: Gentle breathing scale around `(90, 90)` (`1.00 -> 1.035 -> 1.00`, ease-in-out sine).
3. **`monogram-bar`**: Horizontal accent glide (`translateX`: `0px -> 4px -> 0px`, ease-in-out sine).
4. **`wordmark`**: Crisp static anchor (`#1A1C1E`) for legibility on light surfaces.
5. **`tagline`**: Subtle opacity shimmer (`opacity`: `0.78 -> 1.0 -> 0.78`, ease-in-out sine).
