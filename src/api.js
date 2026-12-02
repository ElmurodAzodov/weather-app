const KEY = import.meta.env.VITE_OWM_KEY;
const B = "https://api.openweathermap.org";
const j = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
export const searchCity = (q) =>
  j(`${B}/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=5&appid=${KEY}`);

export async function getWeather(lat, lon, lang) {
  const p = `lat=${lat}&lon=${lon}&units=metric&lang=${lang}&appid=${KEY}`;
  const [cur, fc, air] = await Promise.all([
    j(`${B}/data/2.5/weather?${p}`),
    j(`${B}/data/2.5/forecast?${p}`),
    j(`${B}/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${KEY}`),
  ]);
  return { cur, fc, air: air.list[0] };
}

export const reverseGeo = (lat, lon) =>
  j(`${B}/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${KEY}`);
