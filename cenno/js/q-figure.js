/* q-figure.js — le figure delle porte del quaderno, con le regole di Cenno: 64 per 50, contorno il posto, pieno ciò che c'è, inchiostro. */
import { svg } from "./dom.js";
const q = 'fill="none" stroke="var(--c-testo-quieto)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"', n = 'fill="var(--c-testo)"';
const fig = d => svg(`<svg class="c-porta__figura" viewBox="0 0 64 50" aria-hidden="true">${d}</svg>`);
const P = (r, g) => { const a = (g - 90) * Math.PI / 180; return (32 + r * Math.cos(a)).toFixed(1) + " " + (25 + r * Math.sin(a)).toFixed(1); };
/* il circolo delle quinte, con uno spicchio scelto e i due vicini */
export const figSchemi = () => fig(`<circle cx="32" cy="25" r="22.500" ${q}/><circle cx="32" cy="25" r="10.500" ${q}/><path d="M${P(10.5, -45)}L${P(22.5, -45)}M${P(10.5, 45)}L${P(22.5, 45)}" ${q}/><path d="M${P(10.5, -15)}L${P(22.5, -15)}A22.500 22.500 0 0 1 ${P(22.5, 15)}L${P(10.5, 15)}A10.500 10.500 0 0 0 ${P(10.5, -15)}z" ${n}/>`);
/* parole e definizioni: la parola piena, il resto a contorno */
export const figGlossario = () => fig([6, 21, 36].map((y, i) => `<rect x="6" y="${y}" width="${[17, 12, 20][i]}" height="8" rx="2.500" ${n}/><path d="M${[30, 25, 33][i]} ${y + 4}H58" ${q}/>`).join(""));
/* due fogli */
export const figStampa = () => fig(`<path d="M17 9V5a3 3 0 0 1 3-3h27a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3h-4" ${q}/><rect x="10" y="9" width="32" height="39" rx="3" ${q}/><path d="M17 18h12" stroke="var(--c-testo)" stroke-width="3" stroke-linecap="round"/><path d="M17 26h18M17 33h18M17 40h10" ${q}/>`);
