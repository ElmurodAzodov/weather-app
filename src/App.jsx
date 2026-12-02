import { useEffect, useMemo, useRef, useState } from "react";
import { getWeather, searchCity, reverseGeo } from "./api.js";
import { T } from "./i18n.js";
import Ico from "./Ico.jsx";

const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const DEFAULT = { name: "Toshkent", ln: { en: "Tashkent" }, country: "UZ", lat: 41.2995, lon: 69.2401 };
const STOPS = [[-15, [47, 123, 255]], [0, [85, 199, 245]], [12, [123, 216, 143]], [22, [245, 213, 74]], [32, [242, 140, 56]], [40, [229, 80, 63]]];
const tempColor = (t) => {
  if (t <= STOPS[0][0]) return `rgb(${STOPS[0][1]})`;
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i][0]) {
      const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], f = (t - a) / (b - a);
      return `rgb(${ca.map((v, k) => Math.round(v + (cb[k] - v) * f))})`;
    }
  }
  return `rgb(${STOPS[STOPS.length - 1][1]})`;
};
const skyOf = (main, day) =>
  !day ? "night" : ["Rain", "Drizzle", "Thunderstorm"].includes(main) ? "rain" : main === "Snow" ? "snow" : main === "Clear" ? "clear" : "cloud";

export default function App() {
  const [lang, setLang] = useState(() => ls("lang", "uz"));
  const [unit, setUnit] = useState(() => ls("unit", "C"));
  const [cities, setCities] = useState(() => ls("cities", [DEFAULT]));
  const [idx, setIdx] = useState(0);
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading");
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState([]);
  const [denied, setDenied] = useState(false);
  const cache = useRef({});
  const touch = useRef(0);
  const t = T[lang];
  const city = cities[Math.min(idx, cities.length - 1)];
  const ck = `${city.lat},${city.lon}`;
  const cname = (c) => c.ln?.[lang] || c.name;

  useEffect(() => localStorage.setItem("lang", JSON.stringify(lang)), [lang]);
  useEffect(() => localStorage.setItem("unit", JSON.stringify(unit)), [unit]);
  useEffect(() => localStorage.setItem("cities", JSON.stringify(cities)), [cities]);

  // Joriy joylashuvni aniqlash (birinchi sahifa)
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const { latitude: lat, longitude: lon } = p.coords;
        let name = t.myLoc, ln = {}, country = "";
        try {
          const r = (await reverseGeo(lat, lon))[0];
          if (r) { name = r.name; country = r.country; ln = { uz: r.local_names?.uz, en: r.local_names?.en }; }
        } catch {}
        setCities((prev) => [{ name, ln, country, lat, lon, here: true }, ...prev.filter((c) => !c.here)]);
        setIdx(0); setDenied(false);
      },
      () => setDenied(true),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    let off = false;
    const key = `${ck},${lang}`, hit = cache.current[key];
    if (hit && Date.now() - hit.at < 600000) { setData({ ...hit.d, key: ck }); setState("ok"); return; }
    setState("loading");
    getWeather(city.lat, city.lon, lang)
      .then((d) => { if (off) return; cache.current[key] = { at: Date.now(), d }; setData({ ...d, key: ck }); setState("ok"); })
      .catch(() => !off && setState("error"));
    return () => { off = true; };
  }, [ck, lang]);

  useEffect(() => {
    if (q.trim().length < 2) return setRes([]);
    const id = setTimeout(() => searchCity(q).then(setRes).catch(() => setRes([])), 350);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const k = (e) => {
      if (open) return;
      if (e.key === "ArrowRight") setIdx((i) => Math.min(i + 1, cities.length - 1));
      if (e.key === "ArrowLeft") setIdx((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, cities.length]);

  const ready = data && data.key === ck;
  const cur = ready ? data.cur : null;
  const tz = cur?.timezone ?? 0;
  const deg = (c) => Math.round(unit === "C" ? c : (c * 9) / 5 + 32);
  const L = (dt) => new Date((dt + tz) * 1000);
  const hh = (dt) => String(L(dt).getUTCHours()).padStart(2, "0") + ":" + String(L(dt).getUTCMinutes()).padStart(2, "0");

  const hourly = useMemo(() => {
    if (!ready) return [];
    const { cur, fc } = data;
    const mk = (x) => ({ dt: x.dt, temp: x.main.temp, ws: x.wind.speed * 3.6, wd: x.wind.deg, icon: x.weather[0].icon, pop: x.pop || 0 });
    const pts = [mk(cur), ...fc.list.map(mk)];
    const sod = (x) => (((x + tz) % 86400) + 86400) % 86400;
    const { sunrise: sr, sunset: ss } = cur.sys;
    const isDay = (x) => { const s = sod(x), a = sod(sr), b = sod(ss); return a < b ? s >= a && s < b : s >= a || s < b; };
    const end = cur.dt + 24 * 3600;
    const out = [{ ...pts[0], key: "now", now: true }];
    let x = Math.ceil((cur.dt + tz) / 3600) * 3600 - tz;
    if (x <= cur.dt) x += 3600;
    for (; x <= end; x += 3600) {
      const i = pts.findIndex((p) => p.dt > x);
      if (i < 1) break;
      const a = pts[i - 1], b = pts[i], f = (x - a.dt) / (b.dt - a.dt), near = f < 0.5 ? a : b;
      out.push({ key: "h" + x, dt: x, temp: a.temp + (b.temp - a.temp) * f, ws: a.ws + (b.ws - a.ws) * f, wd: near.wd, pop: b.pop, icon: near.icon.slice(0, 2) + (isDay(x) ? "d" : "n") });
    }
    [sr, sr + 86400, ss, ss + 86400].forEach((e, i) => { if (e > cur.dt && e <= end) out.push({ key: "s" + e, dt: e, sun: i < 2 ? "rise" : "set" }); });
    return out.sort((p, q) => p.dt - q.dt);
  }, [data, ck]);

  const daily = useMemo(() => {
    if (!ready) return [];
    const m = new Map();
    data.fc.list.forEach((it) => {
      const d = L(it.dt), key = d.toISOString().slice(0, 10);
      const e = m.get(key) || { key, wd: d.getUTCDay(), min: 99, max: -99, pop: 0, n: 0, icon: it.weather[0].icon, best: 99 };
      e.min = Math.min(e.min, it.main.temp_min); e.max = Math.max(e.max, it.main.temp_max);
      e.pop = Math.max(e.pop, it.pop || 0); e.n++;
      const diff = Math.abs(d.getUTCHours() - 13);
      if (diff < e.best) { e.best = diff; e.icon = it.weather[0].icon.replace("n", "d"); }
      m.set(key, e);
    });
    const arr = [...m.values()].filter((d, i) => i === 0 || d.n >= 4);
    if (arr[0]) { arr[0].min = Math.min(arr[0].min, data.cur.main.temp); arr[0].max = Math.max(arr[0].max, data.cur.main.temp); }
    return arr;
  }, [data, ck]);

  const addCity = (r) => {
    const c = { name: r.name, ln: { uz: r.local_names?.uz, en: r.local_names?.en }, country: r.country, lat: r.lat, lon: r.lon };
    const i = cities.findIndex((x) => Math.abs(x.lat - c.lat) < 0.05 && Math.abs(x.lon - c.lon) < 0.05);
    if (i >= 0) setIdx(i); else { setCities([...cities, c]); setIdx(cities.length); }
    setOpen(false); setQ(""); setRes([]);
  };
  const removeAt = (i) => {
    if (cities.length < 2) return;
    setCities(cities.filter((_, k) => k !== i)); setIdx(0);
  };
  const swipe = (e) => {
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 70) setIdx((i) => Math.max(0, Math.min(cities.length - 1, i + (dx < 0 ? 1 : -1))));
  };

  const w = cur?.weather[0];
  const sky = w ? skyOf(w.main, w.icon.endsWith("d")) : "cloud";
  const wMin = daily.length ? Math.min(...daily.map((d) => d.min)) : 0;
  const wMax = daily.length ? Math.max(...daily.map((d) => d.max)) : 1;
  const pos = (v) => ((v - wMin) / (wMax - wMin || 1)) * 100;
  const sub = [`${t.temperature} (°${unit})`, `${t.precip} (%)`, `${t.wind} (${t.kmh})`][tab];

  return (
    <div className={`app ${sky}`} onTouchStart={(e) => (touch.current = e.touches[0].clientX)} onTouchEnd={swipe}>
      <div className="col">
        {denied && city.lat === DEFAULT.lat && <p className="note">{t.locDenied}</p>}
        {state === "error" && !ready && <p className="msg">{t.error}<br /><button className="pill" onClick={() => { cache.current = {}; setLang(lang === "uz" ? "uz" : "en"); setIdx(idx); setState("loading"); getWeather(city.lat, city.lon, lang).then((d) => { setData({ ...d, key: ck }); setState("ok"); }).catch(() => setState("error")); }}>{t.retry}</button></p>}
        {!ready && state !== "error" && <p className="msg">{t.loading}</p>}

        {ready && (
          <main>
            <section className="hero">
              {city.here && <p className="loc">{t.myLoc}</p>}
              <h1>{cname(city)}</h1>
              <div className="temp">{deg(cur.main.temp)}°</div>
              <p className="fl">{t.feels}: {deg(cur.main.feels_like)}°</p>
              <p className="hl">{t.high}:{deg(daily[0].max)}° &nbsp;{t.low}:{deg(daily[0].min)}°</p>
              <p className="desc">{w.description}</p>
            </section>

            <section className="card">
              <div className="chead">
                <div><h2>{t.cond}</h2><p>{sub}</p></div>
                <div className="tabs" role="tablist">
                  {["02d", "drop", "wind"].map((c, i) => (
                    <button key={c} role="tab" aria-selected={tab === i} className={tab === i ? "on" : ""} onClick={() => setTab(i)}><Ico c={c} s={22} /></button>
                  ))}
                </div>
              </div>
              <div className="hours">
                {hourly.map((h) =>
                  h.sun ? (
                    <div key={h.key} className="hour">
                      <span>{hh(h.dt)}</span><Ico c={h.sun} s={40} /><i className="sp" /><b className="sl">{h.sun === "rise" ? t.sunrise : t.sunset}</b>
                    </div>
                  ) : (
                    <div key={h.key} className="hour">
                      <span>{h.now ? t.now : L(h.dt).getUTCHours()}</span>
                      {tab === 0 && <><Ico c={h.icon} s={40} /><em>{h.pop >= 0.2 ? `${Math.round(h.pop * 100)}%` : ""}</em><b>{deg(h.temp)}°</b></>}
                      {tab === 1 && <><Ico c="drop" s={34} /><i className="sp" /><b>{Math.round(h.pop * 100)}%</b></>}
                      {tab === 2 && <><span className="arr" style={{ transform: `rotate(${h.wd + 180}deg)` }}>↑</span><i className="sp" /><b>{Math.round(h.ws)}</b></>}
                    </div>
                  )
                )}
              </div>
            </section>

            <section className="card days">
              <h2 className="sr-only">{t.forecast}</h2>
              {daily.map((d, i) => (
                <div key={d.key} className="day">
                  <span className="dn">{i === 0 ? t.today : t.days[d.wd]}</span>
                  <span className="di"><Ico c={d.icon} s={30} /><em>{d.pop >= 0.2 ? `${Math.round(d.pop * 100)}%` : ""}</em></span>
                  <span className="lo">{deg(d.min)}°</span>
                  <div className="bar">
                    <i style={{ left: `${pos(d.min)}%`, right: `${100 - pos(d.max)}%`, background: `linear-gradient(90deg,${tempColor(d.min)},${tempColor(d.max)})` }} />
                    {i === 0 && <u style={{ left: `${pos(cur.main.temp)}%` }} />}
                  </div>
                  <span className="hi">{deg(d.max)}°</span>
                </div>
              ))}
            </section>

            <div className="grid">
              <section className="card sq"><h2>{t.sunsetL}</h2><div className="big">{hh(cur.sys.sunset)}</div><p>{t.sunriseL}: {hh(cur.sys.sunrise)}</p></section>
              <section className="card sq"><h2>{t.wind}</h2><div className="big">{Math.round(cur.wind.speed * 3.6)} <small>{t.kmh}</small></div><p><span className="arrow" style={{ transform: `rotate(${cur.wind.deg + 180}deg)` }}>↑</span> {t.dirs[Math.round(cur.wind.deg / 45) % 8]}{cur.wind.gust ? ` · ${Math.round(cur.wind.gust * 3.6)}` : ""}</p></section>
              <section className="card sq"><h2>{t.humidity}</h2><div className="big">{cur.main.humidity}%</div><p>{deg(cur.main.temp - (100 - cur.main.humidity) / 5)}° {t.dew}</p></section>
              <section className="card sq"><h2>{t.aqi}</h2><div className="big">{data.air.main.aqi}</div><p>{t.aqiL[data.air.main.aqi - 1]}</p><div className="aqi"><i style={{ left: `${(data.air.main.aqi - 1) * 25 + 10}%` }} /></div></section>
              <section className="card sq"><h2>{t.visibility}</h2><div className="big">{Math.round(cur.visibility / 1000)} <small>{t.km}</small></div><p>{t.clouds}: {cur.clouds.all}%</p></section>
              <section className="card sq"><h2>{t.pressure}</h2><div className="big">{cur.main.pressure} <small>hPa</small></div></section>
            </div>
          </main>
        )}
      </div>

      <nav className="dock" aria-label="Navigation">
        <a className="gl round" aria-label={t.map} target="_blank" rel="noreferrer" href={`https://openweathermap.org/weathermap?basemap=map&cities=true&layer=temperature&lat=${city.lat}&lon=${city.lon}&zoom=8`}>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" /></svg>
        </a>
        <div className="gl pager">
          {cities.map((c, i) => (
            <button key={c.lat + "," + c.lon} aria-label={cname(c)} className={i === idx ? "dot on" : "dot"} onClick={() => setIdx(i)}>
              {c.here ? <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M3 11l18-8-8 18-2-8z" /></svg> : <b />}
            </button>
          ))}
        </div>
        <button className="gl round" aria-label={t.cities} onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"><path d="M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11" /></svg>
        </button>
      </nav>

      {open && (
        <div className="sheet" onClick={() => setOpen(false)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <div className="sr">
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPh} />
              <button onClick={() => setOpen(false)}>{t.cancel}</button>
            </div>
            {q.trim().length >= 2 ? (
              <>
                {res.map((r) => (
                  <button key={r.lat + "," + r.lon} className="item" onClick={() => addCity(r)}>
                    {r.local_names?.[lang] || r.name}<small>{[r.state, r.country].filter(Boolean).join(", ")}</small>
                  </button>
                ))}
                {!res.length && <p className="msg sm">{t.empty}</p>}
              </>
            ) : (
              <>
                {cities.map((c, i) => (
                  <div key={c.lat + "," + c.lon} className="item row">
                    <button onClick={() => { setIdx(i); setOpen(false); }}>{c.here ? "📍 " : ""}{cname(c)}<small>{c.here ? t.myLoc : c.country}</small></button>
                    {cities.length > 1 && <button className="x" aria-label={t.remove} onClick={() => removeAt(i)}>✕</button>}
                  </div>
                ))}
                <div className="set">
                  <span>{t.language}</span>
                  <div className="sw"><button className={lang === "uz" ? "on" : ""} onClick={() => setLang("uz")}>O‘zbekcha</button><button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button></div>
                </div>
                <div className="set">
                  <span>{t.units}</span>
                  <div className="sw"><button className={unit === "C" ? "on" : ""} onClick={() => setUnit("C")}>°C</button><button className={unit === "F" ? "on" : ""} onClick={() => setUnit("F")}>°F</button></div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
