// "Search": the ladybug, the mushrooms and the grass that hides things

export const LADYBUG_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true">
<g stroke="#2A1A14" stroke-width="3.2" stroke-linecap="round" fill="none">
  <path d="M22 46l-10-6"/><path d="M18 60H6"/><path d="M22 74l-10 8"/><path d="M78 46l10-6"/><path d="M82 60h12"/><path d="M78 74l10 8"/>
  <path d="M44 16Q40 6 32 6" stroke-width="2.4"/><path d="M56 16Q60 6 68 6" stroke-width="2.4"/></g>
<circle cx="32" cy="6" r="3" fill="#2A1A14"/><circle cx="68" cy="6" r="3" fill="#2A1A14"/>
<ellipse cx="50" cy="60" rx="33" ry="31" fill="#F2413E" stroke="#B3191C" stroke-width="3"/>
<path d="M50 30V90" stroke="#2A1A14" stroke-width="3" stroke-linecap="round"/>
<g fill="#2A1A14"><circle cx="36" cy="54" r="7.5"/><circle cx="64" cy="54" r="7.5"/><circle cx="37" cy="75" r="6.5"/><circle cx="63" cy="75" r="6.5"/></g>
<ellipse cx="36" cy="44" rx="9" ry="5" fill="#fff" opacity=".38" transform="rotate(-30 36 44)"/>
<circle cx="50" cy="26" r="14" fill="#2A1A14"/>
<circle cx="44.5" cy="24" r="4.2" fill="#fff"/><circle cx="55.5" cy="24" r="4.2" fill="#fff"/>
<circle cx="45.2" cy="25" r="2" fill="#2A1A14"/><circle cx="56.2" cy="25" r="2" fill="#2A1A14"/>
</svg>`;

// Soft colours that read on light and dark grass and soil; each with a darker rim
export const MUSHROOM_COLORS = [
  { id: "red", c: "#E35A4F", d: "#8E2A22" },
  { id: "blue", c: "#4E96E0", d: "#245C99" },
  { id: "purple", c: "#9A70D8", d: "#5B3A93" },
  { id: "pink", c: "#EE86B0", d: "#A3446E" },
  { id: "white", c: "#F6F0E6", d: "#9C8A70" },
];

export const mushroomSVG = (k: { c: string; d: string }) => `<svg viewBox="0 0 100 100" aria-hidden="true">
<path d="M38 58Q35 80 33 90Q50 96 67 90Q65 80 62 58Z" fill="#F4E6CC" stroke="#C9A97C" stroke-width="3" stroke-linejoin="round"/>
<circle cx="44" cy="72" r="3" fill="#3A2A1F"/><circle cx="56" cy="72" r="3" fill="#3A2A1F"/>
<circle cx="45" cy="71" r="1" fill="#fff"/><circle cx="57" cy="71" r="1" fill="#fff"/>
<path d="M46 79q4 3 8 0" stroke="#3A2A1F" stroke-width="2" fill="none" stroke-linecap="round"/>
<circle cx="39" cy="78" r="2.6" fill="#FF9FA8" opacity=".8"/><circle cx="61" cy="78" r="2.6" fill="#FF9FA8" opacity=".8"/>
<path d="M10 58Q10 18 50 16Q90 18 90 58Q50 66 10 58Z" fill="${k.c}" stroke="${k.d}" stroke-width="3" stroke-linejoin="round"/>
<g fill="#F6E3C0"><ellipse cx="34" cy="36" rx="7" ry="5"/><ellipse cx="60" cy="30" rx="6" ry="4.5"/><ellipse cx="74" cy="46" rx="5" ry="4"/><ellipse cx="22" cy="50" rx="4" ry="3"/><ellipse cx="48" cy="50" rx="4.5" ry="3.5"/></g>
<path d="M22 30Q30 22 42 20" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".45"/>
</svg>`;
