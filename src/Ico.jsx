const W = "#fff", Y = "#ffc928";
const CLOUD = "M15 38a9 9 0 0 1-1.5-17.9A12 12 0 0 1 36.5 19 9.5 9.5 0 0 1 36 38z";
const rays = (r1, r2) =>
  [...Array(8)].map((_, i) => {
    const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
    return <line key={i} x1={24 + c * r1} y1={24 + s * r1} x2={24 + c * r2} y2={24 + s * r2} stroke={Y} strokeWidth="3" strokeLinecap="round" />;
  });
const Sun = () => <g><circle cx="24" cy="24" r="8" fill={Y} />{rays(13, 18)}</g>;
const Moon = () => <path d="M30 8a16 16 0 1 0 10 27A13 13 0 0 1 30 8z" fill="#f4f1de" />;
const Cloud = ({ t = "" }) => <path d={CLOUD} fill={W} transform={t} />;
const flake = () => {
  let d = "";
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3, f = (r, o = 0) => `${24 + Math.cos(a + o) * r} ${24 + Math.sin(a + o) * r}`;
    d += `M24 24L${f(16)}M${f(10, 0.6)}L${f(10)}L${f(10, -0.6)}`;
  }
  return d;
};

export default function Ico({ c, s = 40 }) {
  const b = c.slice(0, 2), n = c[2] === "n";
  let g;
  if (c === "wind") g = <g fill="none" stroke={W} strokeWidth="3" strokeLinecap="round"><path d="M6 18h22a5 5 0 1 0-5-5"/><path d="M6 26h30a5 5 0 1 1-5 5"/><path d="M6 34h14"/></g>;
  else if (c === "drop") g = <path d="M24 6C18 16 12 22 12 30a12 12 0 0 0 24 0C36 22 30 16 24 6z" fill="#6fd0ff" />;
  else if (c === "rise" || c === "set") g = <g><path d="M13 34a11 11 0 0 1 22 0z" fill={Y} /><path d="M7 38h34" stroke={W} strokeWidth="3" strokeLinecap="round" /><g fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{c === "set" ? <path d="M24 6v14M18 15l6 6 6-6" /> : <path d="M24 20V6M18 11l6-6 6 6" />}</g></g>;
  else if (b === "01") g = n ? <Moon /> : <Sun />;
  else if (b === "02") g = <g><g transform="translate(-3 -6) scale(.75)">{n ? <Moon /> : <Sun />}</g><Cloud t="translate(6 7) scale(.85)" /></g>;
  else if (b === "03" || b === "04") g = <Cloud />;
  else if (b === "09" || b === "10") g = <g><Cloud t="translate(3 -3) scale(.88)" /><g stroke="#6fd0ff" strokeWidth="3" strokeLinecap="round"><path d="M16 36l-2 6M25 36l-2 6M34 36l-2 6" /></g></g>;
  else if (b === "11") g = <g><Cloud t="translate(3 -4) scale(.88)" /><path d="M26 28l-8 11h6l-3 8 11-12h-6z" fill="#ffd84a" /></g>;
  else if (b === "13") g = <path d={flake()} fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />;
  else g = <g stroke={W} strokeWidth="3" strokeLinecap="round" opacity=".9"><path d="M8 16h32M12 24h28M8 32h32" /></g>;
  return <svg viewBox="0 0 48 48" width={s} height={s} aria-hidden="true">{g}</svg>;
}
