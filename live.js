(function () {
  "use strict";
  const icons = {inicio:"▶",gol:"⚽",gol_propia_puerta:"⚽",amarilla:"🟨",roja:"🟥",descanso:"⏸",inicio_2:"▶",final:
    // silbato de árbitro (no hay emoji estándar): cuerpo + boquilla + anilla, trazo crema
    '<svg class="whistle" viewBox="0 0 24 24" width="1em" height="1em" aria-label="Final del partido" role="img" fill="none" stroke="#f4efe4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="14" r="5"/><path d="M12.5 10.5 L21 7.5 L21 11 L14 12.5"/><circle cx="9" cy="14" r="1.4" fill="#f4efe4"/><path d="M4.5 10 L3 7.5"/></svg>'};
  let lastIds = new Set(), lastUpdated = null;
  function esc(value){return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));}
  function statusText(data){
    if(data.estado === "primer_tiempo" || data.estado === "segundo_tiempo") return "EN DIRECTO · " + (liveMinute(data) || data.minuto || "");
    if(data.estado === "descanso") return "DESCANSO";
    if(data.estado === "final") return "FINAL";
    return "POR EMPEZAR · " + (data.fecha || "") + " " + (data.hora || "");
  }
  function render(data, options){
    options = options || {};
    const root = document.getElementById("app"); if(!root || !data) return;
    const own = data.local.propio ? 0 : 1;
    const score = data.marcador || [0,0];
    const format = data.formato ? ` ${esc(data.formato)}` : "";
    const tournament = data.torneo || data.competicion || "";
    const leagueLogo = data.logo_liga ? `<img src="${data.logo_liga}" alt="MiniFútbol Valencia">` : "";
    const sponsorLogo = data.logo_patrocinador ? `<img src="${data.logo_patrocinador}" alt="MPL Mediterranean Clean">` : "";
    const timeLine = data.hora_fin ? `${data.hora_inicio || ""} a ${data.hora_fin}` : (data.hora_inicio || data.hora || "");
    const pre = options.demo ? "" : preMatch(data);   // con cuenta atrás sobra «POR EMPEZAR · fecha hora»
    const header = `<div class="teams">`+
      `<div class="team">${data.local.escudo ? `<img src="${data.local.escudo}" alt="">` : ""}${esc(data.local.nombre)}</div>`+
      `<div class="score"><span class="${own===0?"own":""}">${score[0]}</span><span class="dash">–</span><span class="${own===1?"own":""}">${score[1]}</span></div>`+
      `<div class="team">${data.visitante.escudo ? `<img src="${data.visitante.escudo}" alt="">` : ""}${esc(data.visitante.nombre)}</div></div>`+
      `<div class="match-info"><div class="info-side">${leagueLogo}</div><div class="info-copy"><div>${esc(tournament)}</div><div>MiniFútbol Valencia${format}</div><div>${esc(data.fecha_larga || data.fecha || "")}</div><div>${esc(timeLine)}</div></div><div class="info-side">${sponsorLogo}</div></div>`+
      (pre || `<div class="status ${data.estado === "primer_tiempo" || data.estado === "segundo_tiempo" ? "live" : ""}">${esc(statusText(data))}</div>`)+
      `<div class="updated">${options.demo ? "Actualizado ahora" : updatedText(data.actualizado)}</div>`;
    const addedNow = (data.eventos || []).filter(event => !lastIds.has(event.id));
    const highlightIds = options.highlightIds || (lastIds.size ? new Set(addedNow.slice(0, 1).map(event => event.id)) : new Set());
    const events = (data.eventos || []).map(event => {
      const fresh = highlightIds.has(event.id);
      return `<li class="event${fresh ? " new" : ""}"><div class="minute">${esc(event.minuto || "")}</div><div class="icon" aria-hidden="true">${icons[event.tipo] || "•"}</div><div class="event-text">${esc(event.texto)}${event.marcador ? `<span class="event-score">${event.marcador[0]} – ${event.marcador[1]}</span>` : ""}</div></li>`;
    }).join("");
    root.innerHTML = header + `<ol class="timeline" aria-live="polite">${events}</ol>` + liveTable(data.clasificacion_vivo) +
      `<div class="footer">Datos: MiniFútbol Valencia · Minutos estimados · Puede haber retraso</div>`;
    if(!options.demo) setTimeout(() => root.querySelectorAll(".event.new").forEach(node => node.classList.remove("new")), 6000);
    lastIds = new Set((data.eventos || []).map(event => event.id)); lastUpdated = data.actualizado;
  }
  // Clasificación EN VIVO: provisional y no oficial (decisión del usuario 2026-12-09); empates = puesto compartido.
  function liveTable(table){
    if(!table || !table.filas || !table.filas.length) return "";
    const arrow = d => d > 0 ? `<span class="up" aria-label="sube ${d}">▲${d}</span>` :
                       d < 0 ? `<span class="down" aria-label="baja ${-d}">▼${-d}</span>` : `<span class="same" aria-label="igual">=</span>`;
    const rows = table.filas.map(r =>
      `<tr class="${r.propio ? "own" : r.en_juego ? "playing" : ""}">`+
      `<td class="z" style="${r.zona_color ? `background:${r.zona_color}` : ""}"></td>`+
      `<td class="p">${esc(r.pos)}</td><td class="n">${esc(r.nombre)}</td>`+
      `<td class="c">${esc(r.pj)}</td><td class="c pts">${esc(r.pts)}</td><td class="d">${arrow(r.delta)}</td></tr>`).join("");
    const legend = (table.zonas || []).map(z => `<span><i style="background:${z.color}"></i>${esc(z.titulo)}</span>`).join("");
    return `<section class="live-table" aria-label="Clasificación en vivo, provisional">`+
      `<h2>Clasificación en vivo</h2><p class="note">Si terminara ahora · provisional, no oficial</p>`+
      `<table><thead><tr><th></th><th>#</th><th class="n">Equipo</th><th>PJ</th><th>PTS</th><th></th></tr></thead><tbody>${rows}</tbody></table>`+
      `<div class="legend">${legend}</div></section>`;
  }
  // Cuenta atrás hasta el saque (fecha/hora del feed = hora de Madrid) y aviso de calentamiento 30 min antes
  // (decisión del usuario 2026-12-15). Solo con estado «por_empezar»; cuando arranca el partido manda el acta.
  function kickoffMs(data){
    const d = String(data.fecha || "").split("/"), t = String(data.hora || "").split(":");
    if(d.length !== 3 || t.length < 2) return null;
    const asUtc = Date.UTC(+d[2], +d[1] - 1, +d[0], +t[0], +t[1]);
    if(isNaN(asUtc)) return null;
    let offset = 60;   // CET; si el navegador sabe la zona, se usa la real (CEST en verano)
    try {
      const name = new Intl.DateTimeFormat("en", {timeZone: "Europe/Madrid", timeZoneName: "shortOffset"})
        .formatToParts(new Date(asUtc - 3600000)).find(p => p.type === "timeZoneName").value;
      const m = /GMT([+-]\d+)/.exec(name); if(m) offset = 60 * Number(m[1]);
    } catch (e) {}
    return asUtc - offset * 60000;
  }
  function preMatch(data){
    if(data.estado !== "por_empezar") return "";
    const kickoff = kickoffMs(data); if(kickoff == null) return "";
    const left = kickoff - Date.now();
    if(left <= 0) return `<div class="countdown"><div class="cd-msg">A punto de empezar</div></div>`;
    const s = Math.floor(left / 1000), days = Math.floor(s / 86400), two = n => String(n).padStart(2, "0");
    const clock = (days ? days + " d " : "") + `${two(Math.floor(s % 86400 / 3600))}:${two(Math.floor(s % 3600 / 60))}:${two(s % 60)}`;
    const warm = left <= 30 * 60000 ? `<div class="cd-msg">Salen los jugadores a calentar</div>` : "";
    return `<div class="countdown">${warm}<div class="cd-label">Empieza en</div><div class="cd-time">${clock}</div></div>`;
  }
  let liveMode = false, lastFetchOk = null;
  // En directo el minuto corre en el navegador desde el inicio de la parte (misma regla que build_feed: −20 s de
  // retraso del acta; 2ª parte = 23 + minutos). En la demo se usa el minuto del snapshot.
  function liveMinute(data){
    if(!liveMode || !data.reloj || !data.reloj.desde) return null;
    const from = new Date(data.reloj.desde); if(isNaN(from)) return null;
    const m = Math.floor((Date.now() - from.getTime() - 20000) / 60000);
    const minute = Math.max(0, (data.reloj.parte === 2 ? 23 : 0) + m);
    return "~" + String(minute).padStart(2, "0") + "'";
  }
  // «Actualizado» = última comprobación correcta de los datos (en directo) o la hora del snapshot (demo).
  function updatedText(value){
    const ref = liveMode && lastFetchOk ? new Date(lastFetchOk) : (value ? new Date(value) : null);
    const seconds = ref && !isNaN(ref) ? Math.max(0, Math.floor((Date.now()-ref.getTime())/1000)) : null;
    return seconds == null ? "Actualizado hace —" : `Actualizado hace ${seconds} s`;
  }
  function init(){
    const demo = window.LIVE_DEMO_SNAPSHOTS;
    if(demo){ initDemo(demo); return; }
    let current = null; liveMode = true;
    function fetchFeed(){
      fetch("live.json?" + Date.now(), {cache:"no-store"}).then(response => {if(!response.ok) throw new Error("HTTP"); return response.json();}).then(data => {current=data; lastFetchOk=Date.now(); document.body.classList.remove("offline"); const node=document.getElementById("connection"); if(node) node.textContent=""; render(data);}).catch(() => {document.body.classList.add("offline"); const node=document.getElementById("connection"); if(node) node.textContent="Sin conexión, reintentando";});
    }
    fetchFeed(); setInterval(fetchFeed, 20000);
    setInterval(() => { if(current) render(current); }, 10000);   // reloj y «hace N s» sin pedir datos
    setInterval(() => {   // cuenta atrás: solo se repinta su bloque, cada segundo
      const node = document.querySelector(".countdown");
      if(node && current) node.outerHTML = preMatch(current) || "<div></div>";
    }, 1000);
  }
  function initDemo(snapshots){
    const index = document.getElementById("demo-index"), range = document.getElementById("demo-range"), speed = document.getElementById("demo-speed"), play = document.getElementById("demo-play");
    let position = 0, timer = null;
    function hydrate(snapshot){
      const data = Object.assign({}, snapshot);
      data.local = Object.assign({}, snapshot.local, {escudo: snapshot.local.escudo || (window.LIVE_DEMO_CRESTS || {}).local});
      data.visitante = Object.assign({}, snapshot.visitante, {escudo: snapshot.visitante.escudo || (window.LIVE_DEMO_CRESTS || {}).visitante});
      const logos = window.LIVE_DEMO_LOGOS || {};
      data.logo_liga = snapshot.logo_liga || logos.liga;
      data.logo_patrocinador = snapshot.logo_patrocinador || logos.patrocinador;
      data.eventos = (window.LIVE_DEMO_EVENT_POOLS || [])[snapshot.eventos_ref] || [];
      return data;
    }
    function show(){
      if(!snapshots.length) return;
      index.textContent = `${position+1}/${snapshots.length}`; range.value = position;
      const current = hydrate(snapshots[position]);
      const previous = position ? hydrate(snapshots[position-1]) : null;
      const previousIds = new Set((previous && previous.eventos || []).map(event => event.id));
      const added = (current.eventos || []).filter(event => !previousIds.has(event.id));
      const highlightIds = position && added.length <= 2 ? new Set(added.map(event => event.id)) : new Set();
      render(current, {demo:true, demoInitial:position===0, highlightIds});
    }
    function stop(){if(timer){clearInterval(timer);timer=null;} play.textContent="▶";}
    function start(){stop(); play.textContent="⏸"; timer=setInterval(()=>{if(position>=snapshots.length-1){stop();return;} position++; show();}, Math.max(100, 1000/Number(speed.value)));}
    play.addEventListener("click",()=>timer?stop():start()); range.addEventListener("input",()=>{stop();position=Number(range.value);show();}); speed.addEventListener("change",()=>{if(timer) start();}); range.max=Math.max(0,snapshots.length-1); show();
  }
  window.LivePage = {render}; document.addEventListener("DOMContentLoaded", init);
}());
