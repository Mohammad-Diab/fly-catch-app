import { BEE_SVG, FLY_SVG } from "../flies/art";

export const NET_SVG = `
<svg viewBox="0 0 200 200" aria-hidden="true">
  <line x1="124" y1="124" x2="190" y2="190" stroke="#8A5A3B" stroke-width="11" stroke-linecap="round"/>
  <line x1="164" y1="164" x2="190" y2="190" stroke="#5F3B24" stroke-width="13" stroke-linecap="round"/>
  <circle cx="80" cy="80" r="62" fill="rgba(255,255,255,.14)"/>
  <rect x="0" y="0" width="160" height="160" fill="url(#mesh)" clip-path="url(#hoop)"/>
  <circle cx="80" cy="80" r="62" fill="none" stroke="#FF7A3D" stroke-width="8"/>
  <circle cx="80" cy="80" r="62" fill="none" stroke="#FFB07A" stroke-width="2.5" stroke-dasharray="6 10" opacity=".85"/>
</svg>`;

// Butterfly mode uses a real butterfly net: thin hoop and a soft cloth bag, so it never reads as a fly swatter
export const BFNET_SVG = `
<svg viewBox="0 0 200 200" aria-hidden="true">
  <line x1="111" y1="51" x2="188" y2="146" stroke="#C98A4B" stroke-width="7" stroke-linecap="round"/>
  <line x1="162" y1="114" x2="188" y2="146" stroke="#9C6536" stroke-width="10" stroke-linecap="round"/>
  <path d="M28.9 68.7C24 120 44 166 62 168 82 170 106 128 111.1 51.3A42 15 -12 0 1 28.9 68.7Z"
        fill="rgba(255,255,255,.6)" stroke="rgba(255,255,255,.95)" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M44 77Q46 128 60 162M92 63Q88 124 66 164" fill="none" stroke="rgba(150,180,210,.5)" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="70" cy="60" rx="42" ry="15" transform="rotate(-12 70 60)" fill="rgba(255,255,255,.22)" stroke="#5FA6DF" stroke-width="4.5"/>
  <circle cx="111.1" cy="51.3" r="4.5" fill="#4F8FC4"/>
</svg>`;

export const HAND_SVG = `<svg viewBox="0 0 200 200" aria-hidden="true">
<g stroke="#A8653F" stroke-width="5" fill="#FFD1A9" stroke-linejoin="round">
  <g class="th"><rect x="44" y="40" width="24" height="46" rx="12" transform="rotate(30 56 44)"/></g>
  <g class="f f1"><rect x="62" y="56" width="21" height="56" rx="10.5"/></g>
  <g class="f f2"><rect x="82" y="58" width="21" height="62" rx="10.5"/></g>
  <g class="f f3"><rect x="102" y="58" width="21" height="60" rx="10.5"/></g>
  <g class="f f4"><rect x="122" y="56" width="19" height="50" rx="9.5"/></g>
  <rect x="58" y="26" width="86" height="54" rx="26"/></g>
<circle cx="78" cy="52" r="6" fill="#FF8FA3" opacity=".5"/><circle cx="124" cy="52" r="6" fill="#FF8FA3" opacity=".5"/>
<path d="M70 2H132L136 34Q101 46 66 34Z" fill="#4CB860" stroke="#2E7D3E" stroke-width="5" stroke-linejoin="round"/>
<path d="M70 22Q101 32 132 22" fill="none" stroke="#FFD75E" stroke-width="7" stroke-linecap="round"/>
</svg>`;

export const DOWNLOAD_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11"/><path d="M7 10l5 5 5-5"/><path d="M4.5 20h15"/></svg>`;

export const REFRESH_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5"/><path d="M19.5 4v5h-5"/></svg>`;
export const TROPHY_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z" fill="currentColor" fill-opacity=".25"/><path d="M8 6H5.5a2.5 2.5 0 0 0 2.8 3.9M16 6h2.5a2.5 2.5 0 0 1-2.8 3.9"/><path d="M12 13v4M9 20.5h6M10 17h4"/></svg>`;

export const GIFT_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <g class="lid"><path d="M32 17C27 6 15 7 17 14C19 20 28 19 32 17Z" fill="#FF6B8A" stroke="#C93C5E" stroke-width="2" stroke-linejoin="round"/>
    <path d="M32 17C37 6 49 7 47 14C45 20 36 19 32 17Z" fill="#FF6B8A" stroke="#C93C5E" stroke-width="2" stroke-linejoin="round"/>
    <rect x="7" y="17" width="50" height="12" rx="3" fill="#FFC93C" stroke="#D9921B" stroke-width="2"/><rect x="28" y="17" width="8" height="12" fill="#FF6B8A"/></g>
  <rect x="11" y="29" width="42" height="28" rx="3" fill="#FFD54A" stroke="#D9921B" stroke-width="2"/><rect x="28" y="29" width="8" height="28" fill="#FF6B8A"/>
</svg>`;

export const STAR_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>`;

export const ICON_SPK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>
    <g class="waves"><path d="M16.5 8.5a5 5 0 010 7"/><path d="M19 6a8.5 8.5 0 010 12"/></g>
    <g class="cross"><path d="M17 9l5 6"/><path d="M22 9l-5 6"/></g></svg>`;
export const MUTED_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6"/><path d="M22 9l-5 6"/></svg>`;
export const PLAY_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor"/></svg>`;
export const CUP_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M18 13H10v4a9 9 0 0 0 9 9M46 13h8v4a9 9 0 0 1-9 9" fill="none" stroke="#D9921B" stroke-width="3.5" stroke-linecap="round"/>
  <rect x="29.5" y="34" width="5" height="11" fill="#E5A92A"/>
  <path d="M18 8h28v14a14 14 0 0 1-28 0z" fill="#FFC93C" stroke="#D9921B" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M23 12v9" stroke="#FFF" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
  <path transform="translate(25 11) scale(.58)" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="#FFF3B0"/>
  <rect x="20" y="44" width="24" height="6" rx="2" fill="#FFC93C" stroke="#D9921B" stroke-width="2.5"/>
  <rect x="16" y="50" width="32" height="8" rx="2.5" fill="#8B5A3C"/></svg>`;
export const LINE = `fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
export const HAND_ICO = `<svg viewBox="0 0 24 24" ${LINE}><path d="M9 12V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-3.2-4.3a1.5 1.5 0 0 1 2.3-1.9L9 15.5"/></svg>`;
export const BULB_ICO = `<svg viewBox="0 0 24 24" ${LINE}><path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1V16h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3z"/></svg>`;
export const TIMER_ICO = `<svg viewBox="0 0 24 24" ${LINE}><circle cx="12" cy="14" r="7"/><path d="M12 14v-3.5M10 3h4M18.5 7.5l1.5-1.5"/></svg>`;
export const BACK_ICO = `<svg viewBox="0 0 24 24" ${LINE} stroke-width="2.8"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`;
export const ICONS: Record<string, string> = { hand: HAND_ICO, bulb: BULB_ICO, timer: TIMER_ICO, back: BACK_ICO, fly: FLY_SVG, bee: BEE_SVG, download: DOWNLOAD_SVG, refresh: REFRESH_SVG, trophy: TROPHY_SVG, gift: GIFT_SVG, muted: MUTED_SVG, play: PLAY_SVG, cup: CUP_SVG };
// Day, night, or as the device is set (auto)
export const THEME_ICO: Record<string, string> = {
  auto: `<svg viewBox="0 0 24 24" ${LINE}><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>`,
  light: `<svg viewBox="0 0 24 24" ${LINE}><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>`,
  dark: `<svg viewBox="0 0 24 24" ${LINE}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>`,
};
