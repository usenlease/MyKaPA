const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...noStore, "Content-Type": "application/json" } });
function authorized(request, env) {
  const user = env.CONTROL_ROOM_USER, pass = env.CONTROL_ROOM_PASSWORD;
  const value = request.headers.get("Authorization") || "";
  if (!user || !pass || !value.startsWith("Basic ")) return false;
  try { const decoded = atob(value.slice(6)), split = decoded.indexOf(":"); return split >= 0 && decoded.slice(0, split) === user && decoded.slice(split + 1) === pass; }
  catch { return false; }
}
const loginRequired = () => new Response("Administrator sign-in required.", { status: 401, headers: { ...noStore, "WWW-Authenticate": 'Basic realm="MyKaPA Control Room", charset="UTF-8"' } });
export const trackingScript = `<script>(function(){if(window.__mykapaTracked)return;window.__mykapaTracked=true;var body=JSON.stringify({path:location.pathname,referrer:document.referrer||""});if(navigator.sendBeacon){navigator.sendBeacon("/api/track",new Blob([body],{type:"application/json"}));}else{fetch("/api/track",{method:"POST",headers:{"Content-Type":"application/json"},body:body,keepalive:true}).catch(function(){});}})();</script>`;
export async function handleControlRoom(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/api/track" && request.method === "POST") {
    if (!env.MYKAPA_DB) return json({ error: "Traffic database is not connected yet." }, 503);
    if (request.headers.get("Origin") !== url.origin) return json({ error: "Invalid origin." }, 403);
    if (Number(request.headers.get("Content-Length") || 0) > 3000) return json({ error: "Event too large." }, 413);
    let input; try { input = await request.json(); } catch { return json({ error: "Invalid event." }, 400); }
    const path = typeof input.path === "string" ? input.path.slice(0, 180) : "/";
    if (!path.startsWith("/") || path.startsWith("/api/") || path === "/control-room") return json({ ok: true });
    const country = (request.headers.get("CF-IPCountry") || "Unknown").slice(0, 80);
    const referrer = typeof input.referrer === "string" ? input.referrer.slice(0, 240) : "";
    try {
      await env.MYKAPA_DB.prepare("INSERT INTO page_views (path, country, referrer, created_at) VALUES (?, ?, ?, datetime('now'))").bind(path, country, referrer).run();
      return json({ ok: true }, 202);
    } catch { return json({ error: "Could not record page view." }, 503); }
  }
  if (url.pathname !== "/control-room" && url.pathname !== "/api/admin/analytics") return null;
  if (!authorized(request, env)) {
    if (!env.CONTROL_ROOM_USER || !env.CONTROL_ROOM_PASSWORD) return new Response("Control Room is not configured. Add Worker secrets CONTROL_ROOM_USER and CONTROL_ROOM_PASSWORD before enabling access.", { status: 503, headers: noStore });
    return loginRequired();
  }
  if (url.pathname === "/api/admin/analytics") {
    if (!env.MYKAPA_DB) return json({ error: "Connect the MyKaPA D1 database binding named MYKAPA_DB." }, 503);
    const days = Math.max(1, Math.min(90, Number(url.searchParams.get("days")) || 7));
    try {
      const [total, pages, countries, daily] = await Promise.all([
        env.MYKAPA_DB.prepare("SELECT COUNT(*) AS views FROM page_views WHERE created_at >= datetime('now', ?)").bind("-" + days + " days").first(),
        env.MYKAPA_DB.prepare("SELECT path AS page, COUNT(*) AS views FROM page_views WHERE created_at >= datetime('now', ?) GROUP BY path ORDER BY views DESC LIMIT 20").bind("-" + days + " days").all(),
        env.MYKAPA_DB.prepare("SELECT country, COUNT(*) AS views FROM page_views WHERE created_at >= datetime('now', ?) GROUP BY country ORDER BY views DESC LIMIT 20").bind("-" + days + " days").all(),
        env.MYKAPA_DB.prepare("SELECT date(created_at) AS day, COUNT(*) AS views FROM page_views WHERE created_at >= datetime('now', ?) GROUP BY date(created_at) ORDER BY day").bind("-" + days + " days").all()
      ]);
      return json({ days, views: Number(total?.views || 0), pages: pages.results || [], countries: countries.results || [], daily: daily.results || [], generatedAt: new Date().toISOString() });
    } catch (error) { return json({ error: "D1 analytics query failed: " + String(error.message || error).slice(0, 180) }, 502); }
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MyKaPA Control Room</title><style>
  :root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#160b12;color:#f8e9e4;font:15px system-ui}header{padding:24px max(20px,calc((100vw - 1100px)/2));background:linear-gradient(110deg,#6d1835,#28101c);border-bottom:1px solid #a75a70}header small{color:#f2c6cf}main{max-width:1100px;margin:24px auto;padding:0 18px}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin:20px 0}.card,section{background:#2a1420;border:1px solid #704052;border-radius:14px;padding:18px}.metric{font-size:32px;font-weight:700;color:#ffe0a6;margin-top:8px}select,button{background:#4b1b30;color:white;border:1px solid #b66b83;border-radius:8px;padding:9px 12px;font:inherit}button{cursor:pointer}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{text-align:left;padding:10px;border-bottom:1px solid #593144}th{color:#f0bdc8}.tables{display:grid;grid-template-columns:1fr 1fr;gap:14px}.muted{color:#cbaeba}.error{color:#ffb4a9}.bars{display:flex;align-items:end;gap:5px;height:110px;margin-top:16px}.bar{flex:1;min-width:4px;background:#d88eaa;border-radius:4px 4px 0 0;position:relative}.bar span{position:absolute;bottom:-19px;left:0;font-size:9px;color:#cbaeba;white-space:nowrap}@media(max-width:650px){.tables{grid-template-columns:1fr}header{padding:20px}}</style></head><body><header><strong>MyKaPA</strong><h1>Control Room</h1><small>Website traffic · Cloudflare D1</small></header><main><div class="top"><div><strong>Traffic overview</strong><div class="muted" id="updated">Loading report…</div></div><div><label for="days">Period </label><select id="days"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select> <button id="refresh">Refresh</button></div></div><div class="cards"><div class="card">Page views<div class="metric" id="views">—</div><div class="muted">Recorded page views</div></div><div class="card">Pages tracked<div class="metric" id="pageCount">—</div><div class="muted">Distinct page paths</div></div><div class="card">Countries<div class="metric" id="countryCount">—</div><div class="muted">Countries represented</div></div></div><section><h2>Daily page views</h2><div id="daily" class="bars"></div></section><div class="tables" style="margin-top:14px"><section><h2>Top pages</h2><div id="pages" class="muted">Waiting for data…</div></section><section><h2>Views by country</h2><div id="countries" class="muted">Waiting for data…</div></section></div><p class="muted">Reports page views, not unique people. Tracking starts after deployment and is not retroactive.</p><p id="error" class="error"></p></main><script>
const $=id=>document.getElementById(id);function table(rows,key){if(!rows||!rows.length)return '<p class="muted">No data recorded yet.</p>';return '<table><thead><tr><th>'+key+'</th><th>Views</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+String(r[key]||'Unknown').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</td><td>'+Number(r.views||0).toLocaleString()+'</td></tr>').join('')+'</tbody></table>'}async function load(){$('error').textContent='';try{const r=await fetch('/api/admin/analytics?days='+$('days').value,{cache:'no-store'}),d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load analytics');$('views').textContent=Number(d.views||0).toLocaleString();$('pageCount').textContent=(d.pages||[]).length;$('countryCount').textContent=(d.countries||[]).length;$('pages').innerHTML=table(d.pages,'page');$('countries').innerHTML=table(d.countries,'country');const daily=d.daily||[],max=Math.max(1,...daily.map(x=>Number(x.views)));$('daily').innerHTML=daily.map(x=>'<div class="bar" style="height:'+Math.max(4,Number(x.views)/max*100)+'%"><span>'+x.day.slice(5)+'</span></div>').join('');$('updated').textContent='Updated '+new Date(d.generatedAt).toLocaleString()}catch(e){$('error').textContent=e.message;$('updated').textContent='Report unavailable'}}$('refresh').addEventListener('click',load);$('days').addEventListener('change',load);load();</script></body></html>`;
  return new Response(html, { headers: { ...noStore, "Content-Type": "text/html; charset=utf-8" } });
}
