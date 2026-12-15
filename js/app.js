// Major and Emerging come from the major power test (data/major-power.js, js/major.js).
// Strong / Weak / Not a middle power come from the overall score and the cut-offs in Settings.
// Colours checked for all pairs under normal, protan, deutan and tritan vision (every pair is at least 12 apart, OKLab ΔE x100).
// Strong / Weak / Not a middle power differ in hue AND lightness (dark green > mid blue > light aqua; dark = higher tier). Text labels carry the tier too, never colour alone.
const TIERS = [
  { id:4, name:"Major power", short:"Major", color:"var(--t4)", hex:"#6b2d8f", rule: () => `≥ ${MAJOR_RULES.major.minTotal} criteria at the major power level, and the minimum in every dimension` },
  { id:3, name:"Emerging major power", short:"Emerging", color:"var(--t3)", hex:"#c98000", rule: () => `≥ ${MAJOR_RULES.emerging.minTotal} criteria at the major power level, not Major (watchlist)` },
  { id:2, name:"Strong middle power", short:"Strong", color:"var(--t2)", hex:"#0c4815", rule: t => `Overall ≥ ${t.strong}` },
  { id:1, name:"Weak middle power", short:"Weak", color:"var(--t1)", hex:"#4f83ce", rule: t => `${t.weak}–${t.strong-1}` },
  { id:0, name:"Not a middle power", short:"Not middle", color:"var(--t0)", hex:"#33c0c7", rule: t => `Under ${t.weak}` }
];
const DEFAULTS = { thr:{strong:55, weak:30}, w:{A:1,B:1,C:1,D:1,E:1},
  off: Object.fromEntries(DIMENSIONS.flatMap(d=>d.criteria).map(c=>[c.id, !!c.proposed])) };
let S = JSON.parse(JSON.stringify(DEFAULTS));
try { const sv = JSON.parse(localStorage.getItem("mp-settings")||"null"); if (sv && sv.thr) S = Object.assign(S, sv); } catch(e){}
const save = () => { try { localStorage.setItem("mp-settings", JSON.stringify(S)); } catch(e){} };

let selected = "United States of America";   // shown on first load so visitors see what a card looks like

function compute(){
  COUNTRIES.forEach(c => {
    c.dim = {};
    DIMENSIONS.forEach(d => {
      const vals = d.criteria.map((cr,i) => S.off[cr.id] ? null : c.s[d.id][i]).filter(v => v!==null);
      c.dim[d.id] = vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length/3*100) : 0;
    });
    const wsum = DIMENSIONS.reduce((a,d)=>a+S.w[d.id],0) || 1;
    c.overall = Math.round(DIMENSIONS.reduce((a,d)=>a+c.dim[d.id]*S.w[d.id],0)/wsum);
    // The major power test runs first. Countries not assessed, or that fail it, use the existing score-based tiers.
    c.major = MAJOR_PILOT[c.name] ? majorTest(MAJOR_PILOT[c.name]) : null;
    c.tier = c.major && c.major.isMajor ? 4 : c.major && c.major.isEmerging ? 3
           : c.overall>=S.thr.strong ? 2 : c.overall>=S.thr.weak ? 1 : 0;
  });
  EU_ENTITY.major = majorTest(EU_BLOC.pilot);
}
// The EU as one bloc has a major power result but no middle power score, so it gets its own neutral colour.
const BLOC_TIER = { id:-1, name:"EU as one bloc (major power test only)", short:"EU bloc", hex:"#6f6a63" };
const tierOf = id => id===-1 ? BLOC_TIER : TIERS.find(t=>t.id===id);
const esc = v => String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let blocOn = false;                         // "Show EU as one bloc" toggle
const euMembers = new Set(EU_BLOC.members);
const EU_ENTITY = { name:"EU", label:EU_BLOC.label, region:EU_BLOC.region, group:EU_BLOC.group, isBloc:true, tier:-1 };
const entityByKey = name => name==="EU" ? EU_ENTITY : byName[name];
const entityForFeature = name => blocOn && euMembers.has(name) ? EU_ENTITY : byName[name];
const byName = Object.fromEntries(COUNTRIES.map(c=>[c.name,c]));

/* ---------- MAP ---------- */
const svg = d3.select("#map");
const MAP_W = 960, MAP_H = 500;
const flatProj  = d3.geoNaturalEarth1().fitExtent([[5,5],[955,495]], {type:"Sphere"});
const GLOBE_R = 232, GLOBE_ROT = [-10,-22];
const globeProj = d3.geoOrthographic().translate([MAP_W/2, MAP_H/2]).scale(GLOBE_R).clipAngle(90).rotate(GLOBE_ROT);
let proj = flatProj, mapView = "flat", globeK = 1;
const path = d3.geoPath(proj);
const feats = topojson.feature(WORLD, WORLD.objects.countries).features.filter(f=>f.properties.name!=="Antarctica");
const gZ = svg.append("g");   // everything on the map lives in this group so zoom and pan move it together
const oceanP = gZ.append("path").attr("class","ocean").datum({type:"Sphere"});
const gridP  = gZ.append("path").attr("class","grid").datum(d3.geoGraticule10());
const gC = gZ.append("g");
const countryPaths = gC.selectAll("path").data(feats).join("path").attr("class", "c");
const markers = gZ.append("g").selectAll("circle").data(COUNTRIES.filter(c=>c.marker)).join("circle")
  .attr("class","mk").attr("r",6);
// Bloc members too small for the 110m map (Malta) are drawn as dots, shown only in bloc view.
const blocMarkers = gZ.append("g").selectAll("circle").data(Object.entries(EU_BLOC.markers)).join("circle")
  .attr("class","mk").attr("r",6);
const gridOn = () => document.getElementById("gridToggle").checked;
// Draw everything with the current projection. On the globe, dots on the far side are hidden.
function drawMap(){
  path.projection(proj);
  oceanP.attr("d", path); gridP.attr("d", path).attr("display", gridOn() ? null : "none");
  countryPaths.attr("d", path);
  const c0 = mapView==="globe" ? proj.invert([MAP_W/2, MAP_H/2]) : null;
  const place = (sel, ll) => sel.attr("cx", d=>proj(ll(d))[0]).attr("cy", d=>proj(ll(d))[1])
    .attr("visibility", d => c0 && d3.geoDistance(ll(d), c0) > Math.PI/2 ? "hidden" : null);
  place(markers, c=>c.marker); place(blocMarkers, d=>d[1]);
}
drawMap();

/* Zoom and pan. Flat map: scroll or pinch to zoom, drag to pan. Globe: scroll to zoom, drag to rotate. */
const zoomReset = document.getElementById("zoomReset");
const dotR = k => { const r = 6 / k; markers.attr("r", r); blocMarkers.attr("r", r); };
const zoom = d3.zoom().scaleExtent([1, 8]).translateExtent([[0,0],[MAP_W,MAP_H]]).extent([[0,0],[MAP_W,MAP_H]])
  .filter(e => !e.button && e.type!=="dblclick")
  .on("zoom", e => { gZ.attr("transform", e.transform); dotR(e.transform.k); zoomReset.disabled = e.transform.k === 1; });
const globeZoom = d3.zoom().scaleExtent([0.8, 6])
  .filter(e => e.type==="wheel" || (e.touches && e.touches.length>1))
  .on("zoom", e => { globeK = e.transform.k; globeProj.scale(GLOBE_R*globeK); dotR(1); drawMap(); zoomReset.disabled = false; });
const globeDrag = d3.drag().on("start", function(e){ this.__r = globeProj.rotate(); this.__p = [e.x, e.y]; })
  .on("drag", function(e){
    const sens = 0.28 / globeK, r = this.__r;
    globeProj.rotate([r[0] + (e.x-this.__p[0])*sens, Math.max(-90, Math.min(90, r[1] - (e.y-this.__p[1])*sens)), r[2]]);
    drawMap();
  });
function bindInteraction(){
  svg.on(".zoom", null).on(".drag", null);
  if (mapView==="globe"){ svg.call(globeZoom).call(globeDrag).style("cursor","grab"); svg.node().__zoom = d3.zoomIdentity.scale(globeK); }
  else { svg.call(zoom).style("cursor",null); }
}
function setView(v){
  mapView = v; svg.node().__zoom = d3.zoomIdentity;
  if (v==="globe"){ globeK = 1; globeProj.scale(GLOBE_R).rotate(GLOBE_ROT); proj = globeProj; gZ.attr("transform", null); zoomReset.disabled = false; }
  else { proj = flatProj; gZ.attr("transform", null); zoomReset.disabled = true; }
  dotR(1); bindInteraction(); drawMap();
  document.querySelectorAll("#viewSeg button").forEach(b=>{ b.classList.toggle("on", b.dataset.v===v); b.setAttribute("aria-pressed", b.dataset.v===v); });
  document.getElementById("mapHint").innerHTML = v==="globe"
    ? "Click a country to open its card. Scroll to zoom, drag to rotate. Selecting a country turns the globe to it."
    : "Click a country to open its card. Scroll to zoom, drag to pan.";
  document.getElementById("map").setAttribute("aria-label", v==="globe" ? "Rotating globe of AI middle-power tiers" : "World map of AI middle-power tiers");
}
// Turn the globe to face a country (no effect on the flat map).
function faceCountry(name){
  if (mapView!=="globe") return;
  const f = feats.find(x=>x.properties.name===name), c = byName[name];
  const ll = c && c.marker ? c.marker : f ? d3.geoCentroid(f) : null;
  if (!ll) return;
  const from = globeProj.rotate(), to = [-ll[0], Math.max(-60, Math.min(60, -ll[1])), 0];
  const i = d3.interpolate(from, to);
  svg.transition("face").duration(700).tween("rot", () => t => { globeProj.rotate(i(t)); drawMap(); });
}
document.querySelectorAll("#viewSeg button").forEach(b => b.onclick = () => setView(b.dataset.v));
document.getElementById("gridToggle").onchange = drawMap;
{ const dl = document.getElementById("mapFindList"), find = document.getElementById("mapFind");
  dl.innerHTML = COUNTRIES.map(c=>`<option value="${esc(c.label)}">`).join("");
  find.onchange = () => { const c = COUNTRIES.find(x=>x.label.toLowerCase()===find.value.trim().toLowerCase()); if (c){ select(c.name); find.value=""; find.blur(); } }; }
const zoomBy = f => mapView==="globe" ? svg.transition().duration(200).call(globeZoom.scaleBy, f) : svg.transition().duration(200).call(zoom.scaleBy, f);
document.getElementById("zoomIn").onclick  = () => zoomBy(1.6);
document.getElementById("zoomOut").onclick = () => zoomBy(1/1.6);
zoomReset.onclick = () => {
  if (mapView==="globe"){
    const i = d3.interpolate(globeProj.rotate(), GLOBE_ROT), k0 = globeK;
    svg.transition().duration(350).tween("reset", () => t => { globeK = k0 + (1-k0)*t; globeProj.scale(GLOBE_R*globeK).rotate(i(t)); drawMap(); })
      .on("end", () => svg.node().__zoom = d3.zoomIdentity);
  } else svg.transition().duration(250).call(zoom.transform, d3.zoomIdentity);
};
setView("flat");

const seq = d3.scaleQuantize().domain([0,100]).range(["#cde2fb","#86b6ef","#3987e5","#1c5cab","#0d366b"]);
const colorBy = document.getElementById("colorBy");
colorBy.innerHTML = `<option value="tier">Overall tier</option>` + DIMENSIONS.map(d=>`<option value="${d.id}">${d.id}. ${d.name}</option>`).join("");
colorBy.onchange = renderMap;

function fillFor(c){
  if (!c) return "var(--mapnone)";
  if (c.isBloc) return colorBy.value==="tier" ? BLOC_TIER.hex : "var(--mapnone)";   // the bloc has no dimension scores
  return colorBy.value==="tier" ? tierOf(c.tier).hex : seq(c.dim[colorBy.value]);
}
function renderMap(){
  countryPaths.attr("fill", f => fillFor(entityForFeature(f.properties.name)))
    .classed("scored", f => !!entityForFeature(f.properties.name))
    .classed("sel", f => selected && (f.properties.name===selected || (selected==="EU" && blocOn && euMembers.has(f.properties.name))));
  markers.attr("fill", fillFor).classed("sel", c => c.name===selected);
  blocMarkers.attr("display", blocOn ? null : "none").attr("fill", fillFor(EU_ENTITY)).classed("sel", selected==="EU");
  const dimSel = DIMENSIONS.find(x=>x.id===colorBy.value);
  document.getElementById("mapCap").innerHTML = `<b>Figure 1.</b> ${dimSel ? esc(dimSel.name)+" score" : "Tier"} by country${blocOn?", with the EU shown as one bloc":""}. Grey countries are not in the test set yet. Scores are research-team judgements (0–3) converted to 0–100, not sourced data. Updated November 2026.`;
  const lg = document.getElementById("legend");
  if (colorBy.value==="tier"){
    lg.innerHTML = TIERS.map(t=>`<span><i style="background:${t.hex}"></i>${t.name}</span>`).join("")
      + (blocOn ? `<span><i style="background:${BLOC_TIER.hex}"></i>${BLOC_TIER.name}</span>` : "")
      + `<span><i style="background:var(--mapnone);box-shadow:inset 0 0 0 1px #bfcbd9"></i>Not yet scored</span>`;
  } else {
    const d = DIMENSIONS.find(x=>x.id===colorBy.value);
    lg.innerHTML = `<span style="color:var(--ink)">${d.name} score</span>` + seq.range().map((col,i)=>`<span><i style="background:${col}"></i>${i*20}–${i===4?100:i*20+19}</span>`).join("") + `<span><i style="background:var(--mapnone);box-shadow:inset 0 0 0 1px #bfcbd9"></i>Not yet scored</span>`;
  }
}
const tip = document.getElementById("tip");
function showTip(e, c, fallback){
  tip.innerHTML = c && c.isBloc ? `<b>${c.label}</b><br>Not a major power · ${c.major.firm}–${c.major.withBorderline} of ${c.major.total} at the major power level<br><span style="opacity:.7">Middle power score not assessed for the bloc</span>`
    : c ? `<b>${c.label}</b><br>${tierOf(c.tier).name} · overall ${c.overall}` + (c.major ? `<br>Major power test: ${c.major.firm} of ${c.major.total} (${c.major.firm}–${c.major.withBorderline} with borderline)` : "") + (colorBy.value!=="tier" ? `<br>${DIMENSIONS.find(d=>d.id===colorBy.value).short}: ${c.dim[colorBy.value]}`:"")
    : `${fallback}<br><span style="opacity:.7">Not in test set</span>`;
  tip.style.left = (e.clientX+14)+"px"; tip.style.top = (e.clientY+12)+"px"; tip.style.opacity = 1;
}
countryPaths.on("mousemove",(e,f)=>showTip(e, entityForFeature(f.properties.name), f.properties.name)).on("mouseleave",()=>tip.style.opacity=0)
  .on("click",(e,f)=>{ const en = entityForFeature(f.properties.name); if (en) select(en.name); });
markers.on("mousemove",(e,c)=>showTip(e,c)).on("mouseleave",()=>tip.style.opacity=0).on("click",(e,c)=>select(c.name));
blocMarkers.on("mousemove",e=>showTip(e,EU_ENTITY)).on("mouseleave",()=>tip.style.opacity=0).on("click",()=>select("EU"));
document.getElementById("blocToggle").onchange = e => {
  blocOn = e.target.checked;
  if (!blocOn && selected==="EU") selected = null;
  renderMap(); renderCard(); renderCandidates();
};

/* ---------- COUNTRY CARD ---------- */
function select(name){
  selected = name; renderMap(); renderCard(); mxMarkSelected(); renderTradeoffs(); renderTable(); faceCountry(name);
  if (location.hash!=="#map" && location.hash!=="") location.hash="map";
}
function dots(v){ return "<b>"+"●".repeat(v)+"</b><s>"+"●".repeat(3-v)+"</s>"; }
/* Major power test: verdict text, score range, per-dimension conditions and the 20 criteria */
function majorVerdict(m){
  const need = MAJOR_RULES.major.minTotal;
  if (m.isMajor) return { cls:"ok", text:`Major power: ${m.firm} of ${m.total} criteria at the major power level, and every dimension minimum met.` };
  const why = [];
  if (m.firm < need) why.push(`${m.firm} of ${m.total} criteria at the major power level (needs ${need})`);
  DIMENSIONS.filter(d=>m.byDim[d.id] && !m.byDim[d.id].ok).forEach(d=>why.push(`Dimension ${d.id}: ${m.byDim[d.id].yes} of ${m.byDim[d.id].total} (needs ${m.byDim[d.id].need})`));
  return { cls: m.isEmerging?"warn":"no", text:(m.isEmerging ? "Emerging major power (watchlist). Not yet a major power: " : "Not a major power: ") + why.join("; ") + "." };
}
function majorSection(m, results, headline){
  const sym = {yes:"✓", no:"✗", borderline:"~"}, word = {yes:"At the major power level", no:"Below the major power level", borderline:"Borderline or data gap"};
  const v = majorVerdict(m);
  return `<div class="mp"><h4>Major power test</h4>
    <div class="mpv ${v.cls}">${esc(headline || v.text)}</div>
    <div class="mpr"><b>${m.firm}</b> of ${m.total} firm · <b>${m.firm}–${m.withBorderline}</b> with borderline<small>Borderline results do not count toward the tier. They only widen the range.</small></div>
    <div class="mpd">${DIMENSIONS.map(d=>{ const b=m.byDim[d.id]; return `<div class="${b.ok?"pass":"fail"}"><span>${b.ok?"✓ Met":"✗ Not met"}</span> ${d.id}. ${d.short}: ${b.yes} of ${b.total} <i>(minimum ${b.need})</i></div>`; }).join("")}</div>
    <details><summary>All ${m.total} criteria at the major power level</summary>
    ${DIMENSIONS.map(d=>`<div class="mpg">${d.id}. ${d.name}</div>` + d.criteria.filter(cr=>MAJOR_LEVEL[cr.id]).map(cr=>{ const x=results[cr.id]; return `<div class="mr"><span class="rs ${x.r}" role="img" aria-label="${word[x.r]}" title="${word[x.r]}">${sym[x.r]}</span><span class="mn">${cr.id} ${esc(cr.name)}</span><span class="mt">${esc(x.note)||"<i>no note</i>"}</span><span class="mt ms">Source: ${srcLinks(MAJOR_LEVEL[cr.id].sources)}</span></div>`; }).join("")).join("")}
    </details></div>`;
}
function renderBlocCard(c){
  const t = tierOf(c.tier);
  document.getElementById("cc").innerHTML = `<h2>${c.label}</h2><div class="meta">${c.region} · 27 member states shown as one entity</div>
    <div class="tierpill"><i style="background:${t.hex}"></i>${t.name}</div>
    <p class="hint" style="margin:10px 0 0">Middle power score: not assessed for the bloc. Turn the bloc view off to see member countries on their own.</p>
    ${majorSection(c.major, EU_BLOC.pilot, EU_BLOC.headline)}
    <p class="hint" style="margin:10px 0 0">The headline is the brief's wording. The breakdown above is computed from the assessment data.</p>`;
}
function prefillFeedback(){
  const sel = document.getElementById("mfbCountry");
  if (sel && selected && [...sel.options].some(o=>o.value===selected)) sel.value = selected;
}
function renderCard(){
  prefillFeedback();
  const el = document.getElementById("cc");
  const c = entityByKey(selected);
  if (!c){ el.innerHTML = `<div class="empty">Select a country on the map</div>`; return; }
  if (c.isBloc) return renderBlocCard(c);
  const t = tierOf(c.tier);
  el.innerHTML = `<h2>${c.label}</h2><div class="meta">${c.region} · test group: ${c.group}</div>
    <div class="tierpill"><i style="background:${t.hex}"></i>${t.name}</div>
    <div class="overall">${c.overall} <small>/ 100 overall</small></div>
    <div style="margin-top:10px">` + DIMENSIONS.map(d => `
      <div class="dim" data-d="${d.id}">
        <div class="dimhead"><span class="car">›</span><span class="nm">${d.id}. ${d.name}</span><span class="val">${c.dim[d.id]}</span></div>
        <div class="bar"><span style="width:${c.dim[d.id]}%"></span></div>
        <div class="crit">${d.criteria.map((cr,i)=>`
          <div class="r ${S.off[cr.id]?"ex":""}"><span>${cr.id} ${cr.name}${cr.proposed?'<span class="badge">proposed</span>':''}${S.off[cr.id]&&!cr.proposed?'<span class="badge">off</span>':''}</span><span class="dots" title="${c.s[d.id][i]} of 3">${dots(c.s[d.id][i])}</span></div>
          <div class="ref">Source: ${srcLinks(MIDDLE_SOURCES[cr.id]||[])}</div>`).join("")}</div>
      </div>`).join("") + `</div>`
    + (c.major ? majorSection(c.major, MAJOR_PILOT[c.name]) : `<p class="hint" style="margin:12px 0 0">Major power level: not assessed. The major power test covers 9 actors so far, so this country is placed by its middle power score.</p>`)
    + `<p class="hint" style="margin:10px 0 0">Click a dimension to see its criteria. Scores are on a 0–3 scale. <a href="#evidence" style="color:var(--accent)">See this country in the evidence matrix</a></p>`;
  el.querySelectorAll(".dimhead").forEach(h => h.onclick = () => h.parentElement.classList.toggle("open"));
}

/* ---------- EXPLORE ---------- */
// Filters on the left, sortable table with inline bars, inspector on the right. Selecting a row selects the country everywhere.
let sortKey = "overall", sortDir = -1;
const exTierOn = new Set(TIERS.map(t=>t.id));
const dimFilter = document.getElementById("dimFilter"), grpFilter = document.getElementById("grpFilter"), regFilter = document.getElementById("regFilter"), q = document.getElementById("q");
dimFilter.innerHTML += DIMENSIONS.map(d=>`<option value="${d.id}">${d.id}. ${d.name}</option>`).join("");
grpFilter.innerHTML += [...new Set(COUNTRIES.map(c=>c.group))].map(g=>`<option>${g}</option>`).join("");
regFilter.innerHTML += [...new Set(COUNTRIES.map(c=>c.region))].sort().map(g=>`<option>${g}</option>`).join("");
[dimFilter,grpFilter,regFilter].forEach(x=>x.onchange=renderTable); q.oninput = renderTable;
document.getElementById("exTiers").onchange = e => { const id=+e.target.dataset.t; e.target.checked ? exTierOn.add(id) : exTierOn.delete(id); renderTable(); };
document.getElementById("exReset").onclick = () => { q.value=""; dimFilter.value=grpFilter.value=regFilter.value=""; TIERS.forEach(t=>exTierOn.add(t.id)); renderTable(); };
function filtered(){
  const dq = dimFilter.value;
  return COUNTRIES.filter(c =>
    (!q.value || c.label.toLowerCase().includes(q.value.toLowerCase())) &&
    (!grpFilter.value || c.group===grpFilter.value) &&
    (!regFilter.value || c.region===regFilter.value) &&
    exTierOn.has(c.tier) &&
    (!dq || (c.dim[dq] >= S.thr.strong && c.tier!==4)));
}
function renderTable(){
  // tier checkboxes with counts across the whole test set
  document.getElementById("exTiers").innerHTML = TIERS.map(t=>`<label><input type="checkbox" data-t="${t.id}" ${exTierOn.has(t.id)?"checked":""}><i style="background:${t.hex}"></i>${t.name}<span>${COUNTRIES.filter(c=>c.tier===t.id).length}</span></label>`).join("");
  const rows = filtered().sort((a,b)=>{
    const va = sortKey==="label"||sortKey==="group" ? a[sortKey] : sortKey==="major" ? (a.major?a.major.firm:-1) : sortKey.length===1 ? a.dim[sortKey] : a[sortKey];
    const vb = sortKey==="label"||sortKey==="group" ? b[sortKey] : sortKey==="major" ? (b.major?b.major.firm:-1) : sortKey.length===1 ? b.dim[sortKey] : b[sortKey];
    return (va>vb?1:va<vb?-1:0)*sortDir || b.overall-a.overall;
  });
  const cols = [["label","Country"],["tier","Tier"],["overall","Overall"],...DIMENSIONS.map(d=>[d.id, d.id+" "+({A:"Econ",B:"Comp",C:"Dipl",D:"Sec",E:"Gov"})[d.id]]),["major","Major"]];
  const arrow = k => sortKey===k ? (sortDir>0?" ↑":" ↓") : "";
  const bar = v => `<span class="mb"><i style="width:${v}%"></i><em>${v}</em></span>`;
  document.getElementById("tbl").innerHTML = `<thead><tr>${cols.map(([k,l])=>`<th data-k="${k}" class="${k===sortKey?"on":""}" title="${esc((DIMENSIONS.find(d=>d.id===k)||{}).name||l)}">${l}${arrow(k)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(c=>`<tr data-n="${esc(c.name)}" tabindex="0" class="${c.name===selected?"sel":""}"><td class="hl">${esc(c.label)}</td><td class="tc"><i style="background:${tierOf(c.tier).hex}"></i>${tierOf(c.tier).short}</td><td>${bar(c.overall)}</td>${DIMENSIONS.map(d=>`<td class="${dimFilter.value===d.id?"hit":""}">${bar(c.dim[d.id])}</td>`).join("")}<td class="num mj">${c.major?`${c.major.firm}–${c.major.withBorderline}/${c.major.total}`:"—"}</td></tr>`).join("")}</tbody>`;
  document.querySelectorAll("#tbl th").forEach(th=>th.onclick=()=>{ const k=th.dataset.k; if (sortKey===k) sortDir*=-1; else {sortKey=k; sortDir=(k==="label"||k==="group")?1:-1;} renderTable(); });
  document.querySelectorAll("#tbl tbody tr").forEach(tr=>{ tr.onclick=()=>pickCountry(tr.dataset.n); tr.onkeydown=e=>{ if (e.key==="Enter"||e.key===" "){ e.preventDefault(); pickCountry(tr.dataset.n); } }; });
  document.getElementById("dimHint").textContent = (dimFilter.value ? `Showing countries that are not major powers and score at least ${S.thr.strong} on ${DIMENSIONS.find(d=>d.id===dimFilter.value).name} (${rows.length} found). ` : `${rows.length} of ${COUNTRIES.length} test countries. `) + "Click a column to sort, or a row to inspect the country.";
  renderInspector();
}
/* Inspector: everything we know about the selected country on one panel */
function renderInspector(){
  const el = document.getElementById("exInsp"), c = byName[selected];
  if (!c){ el.innerHTML = selected==="EU" ? `<h3>${esc(EU_BLOC.label)}</h3><p class="hint">The EU bloc is tested for major power status only and has no middle power scores. <a href="#map">Open its card</a>.</p>` : `<h5>Inspector</h5><p class="hint">Select a country in the table to see its dimension scores, its 20 criteria and where it is strongest and weakest.</p>`; return; }
  const core = MX_CRIT.filter(cr=>!cr.proposed).map(cr=>({cr, v:c.s[cr.dim][cr.i]})).filter(x=>!S.off[x.cr.id]);
  const hi = [...core].sort((a,b)=>b.v-a.v).slice(0,3), lo = [...core].sort((a,b)=>a.v-b.v).slice(0,3);
  el.innerHTML = `<h3>${esc(c.label)}</h3><div class="meta">${esc(c.region)} · ${esc(c.group)}</div>
    <div class="tierpill"><i style="background:${tierOf(c.tier).hex}"></i>${tierOf(c.tier).name} · overall ${c.overall}</div>
    <h5>Dimensions (0–100)</h5>
    ${DIMENSIONS.map(d=>`<div class="dimrow"><span title="${esc(d.name)}">${d.id}</span><div class="tr"><i style="width:${c.dim[d.id]}%"></i></div><b>${c.dim[d.id]}</b></div>`).join("")}
    <h5>20 criteria, scored 0–3</h5>
    <div class="cells">${DIMENSIONS.map(d=>`<div>${d.criteria.map((cr,i)=>{ const v=c.s[d.id][i]; return `<i class="${cr.proposed?"pr":""}" title="${esc(cr.id+" "+cr.name)}: ${v} of 3${S.off[cr.id]?" (not in scoring)":""}" style="background:${MX_RAMP[v]}${S.off[cr.id]?";opacity:.4":""}"></i>`; }).join("")}</div>`).join("")}</div>
    <p class="hint" style="margin:4px 0 0">Darker = higher. Dashed = proposed A5. Faded = not in scoring.</p>
    <h5>Strongest criteria</h5><ul class="lst">${hi.map(x=>`<li><span>${x.cr.id} ${esc(x.cr.name)}</span><b>${x.v}</b></li>`).join("")}</ul>
    <h5>Weakest criteria</h5><ul class="lst">${lo.map(x=>`<li><span>${x.cr.id} ${esc(x.cr.name)}</span><b>${x.v}</b></li>`).join("")}</ul>
    <h5>Major power test</h5>
    <p style="margin:0;font-size:13px;color:var(--ink2)">${c.major ? `${c.major.firm} of ${c.major.total} criteria at the major power level (${c.major.firm}–${c.major.withBorderline} with borderline).` : "Not assessed. The test covers 9 actors so far."}</p>
    <h5>Evidence</h5><span class="badge">Team judgement, 0–3</span><span class="badge">Per-score source and year: not yet recorded</span><span class="badge">Confidence: planned</span>
    <p class="hint" style="margin:10px 0 0"><a href="#map" id="exOpen">Open full country card</a> · <a href="#evidence">See in evidence matrix</a></p>`;
  const open = document.getElementById("exOpen"); if (open) open.onclick = e => { e.preventDefault(); location.hash="map"; };
}
document.getElementById("copyCsv").onclick = async () => {
  const crit = DIMENSIONS.flatMap(d=>d.criteria.map((c,i)=>({d:d.id,i,id:c.id})));
  const head = ["country","group","region",...crit.map(c=>c.id),...DIMENSIONS.map(d=>"dim_"+d.id),"overall","major_firm","major_with_borderline","tier"];
  const lines = [head.join(",")].concat(COUNTRIES.map(c=>[`"${c.label}"`,`"${c.group}"`,`"${c.region}"`,...crit.map(x=>c.s[x.d][x.i]),...DIMENSIONS.map(d=>c.dim[d.id]),c.overall,c.major?c.major.firm:"",c.major?c.major.withBorderline:"",`"${tierOf(c.tier).name}"`].join(",")));
  try { await navigator.clipboard.writeText(lines.join("\n")); toast("Copied CSV for all " + COUNTRIES.length + " countries"); }
  catch(e){ toast("Copy was blocked by the browser"); }
};
function toast(m){ const t=document.getElementById("toast"); t.textContent=m; t.style.opacity=1; setTimeout(()=>t.style.opacity=0,1800); }

/* ---------- EVIDENCE MATRIX ---------- */
// All countries x all criteria. Cell colour = the 0-3 judgement; the number is always printed in the cell. Criteria switched off in Scoring settings stay visible but faded.
const MX_RAMP = ["#e9eef4","#cfe0f5","#6aa0e0","#1c4f93"];
const MX_CRIT = DIMENSIONS.flatMap(d=>d.criteria.map((cr,i)=>({...cr, dim:d.id, i})));
let mxSort = "overall", mxGroup = false;
const MX_SORTS = [["overall","Overall"], ...DIMENSIONS.map(d=>[d.id, d.id+". "+d.short]), ["region","Region"], ["label","A–Z"]];
document.getElementById("mxSorts").innerHTML = MX_SORTS.map(([k,l])=>`<button data-k="${k}">${l}</button>`).join("");
document.getElementById("mxRamp").innerHTML = [0,1,2,3].map(v=>`<i style="background:${MX_RAMP[v]};color:${inkOn(MX_RAMP[v])}">${v}</i>`).join("") + `<span>0 minimal · 3 leading</span>`;
document.getElementById("mxSorts").onclick = e => { const b=e.target.closest("button"); if(!b) return; mxSort=b.dataset.k; renderMatrix(); };
document.getElementById("mxGroup").onclick = () => { mxGroup=!mxGroup; renderMatrix(); };
function mxCmp(){
  const k = mxSort;
  return (a,b) => k==="overall" ? b.overall-a.overall
    : k==="region" ? a.region.localeCompare(b.region) || b.overall-a.overall
    : k==="label" ? a.label.localeCompare(b.label)
    : b.dim[k]-a.dim[k] || b.overall-a.overall;
}
function renderMatrix(){
  document.querySelectorAll("#mxSorts button").forEach(b=>b.classList.toggle("on", b.dataset.k===mxSort));
  const gb = document.getElementById("mxGroup"); gb.classList.toggle("on", mxGroup); gb.setAttribute("aria-pressed", mxGroup);
  const list = [...COUNTRIES].sort(mxCmp());
  const off = id => S.off[id];
  const head = `<thead><tr class="g"><th class="lab"></th>${DIMENSIONS.map(d=>`<th colspan="${d.criteria.length}">${d.id}. ${esc(d.short)}</th>`).join("")}<th class="sumh" colspan="${DIMENSIONS.length+1}">Dimension scores (0–100) and overall</th><th class="tierh">Tier</th></tr>
    <tr class="c"><th class="lab">Country</th>${MX_CRIT.map(c=>`<th class="${off(c.id)?"off":""}" title="${esc(c.id+" "+c.name)}${off(c.id)?" (not in scoring)":""}">${c.id}</th>`).join("")}${DIMENSIONS.map((d,k)=>`<th class="sc${k===0?" sc1":""}">${d.id}</th>`).join("")}<th class="sc">All</th><th></th></tr></thead>`;
  const row = c => `<tr class="${c.name===selected?"sel":""}" data-n="${esc(c.name)}"><td class="lab">${esc(c.label)}${c.major?'<sup title="Tested for major power status">M</sup>':""}</td>${MX_CRIT.map(cr=>{
      const v=c.s[cr.dim][cr.i];
      return `<td class="mc ${off(cr.id)?"off":""}" data-id="${cr.id}" title="${esc(c.label)} · ${esc(cr.id+" "+cr.name)}: ${v} of 3${off(cr.id)?" (not in scoring)":""}" style="background:${MX_RAMP[v]};color:${inkOn(MX_RAMP[v])}">${v}</td>`; }).join("")}${DIMENSIONS.map((d,k)=>`<td class="sc${k===0?" sc1":""}">${c.dim[d.id]}</td>`).join("")}<td class="sc"><b>${c.overall}</b></td><td class="tierc"><i style="background:${tierOf(c.tier).hex}"></i>${tierOf(c.tier).short}</td></tr>`;
  let body = "";
  if (mxGroup) TIERS.forEach(t=>{ const l=list.filter(c=>c.tier===t.id); if (l.length) body += `<tr class="grp"><td colspan="${MX_CRIT.length+DIMENSIONS.length+3}"><i style="background:${t.hex}"></i>${t.name} · ${l.length}</td></tr>` + l.map(row).join(""); });
  else body = list.map(row).join("");
  document.getElementById("mx").innerHTML = head + "<tbody>" + body + "</tbody>";
  document.querySelectorAll("#mx tbody tr[data-n]").forEach(tr=>tr.onclick=()=>{ location.hash="map"; select(tr.dataset.n); });
  document.getElementById("mxCap").innerHTML = `<b>Figure 2.</b> Team judgements (0–3) for ${list.length} countries on ${MX_CRIT.length-1} core criteria plus the proposed A5 (labour and data supply). Faded columns are switched off in Scoring settings. “M” marks the ${list.filter(c=>c.major).length} countries tested for major power status (the EU is tested as a bloc, so it has no row). Scores are research-team judgements, not sourced data.`;
  document.getElementById("mxKey").innerHTML = DIMENSIONS.map(d=>`<div class="card"><h3>${d.id}. ${esc(d.name)}</h3>${d.criteria.map(c=>`<div class="kr"><code>${c.id}</code><span>${esc(c.name)}${c.proposed?'<span class="badge">proposed</span>':''}<small>${srcLinks(MIDDLE_SOURCES[c.id]||[])}</small></span></div>`).join("")}</div>`).join("");
}
/* hover: show the country, criterion and score; and highlight the whole column */
(function(){
  const tbl = document.getElementById("mx"); let hc = null;
  const clear = () => { tbl.querySelectorAll(".hc").forEach(x=>x.classList.remove("hc")); hc=null; };
  tbl.addEventListener("mousemove", e => {
    const td = e.target.closest("td.mc"); if (!td){ tip.style.opacity=0; clear(); return; }
    const cr = MX_CRIT.find(c=>c.id===td.dataset.id), c = byName[td.parentNode.dataset.n];
    tip.innerHTML = `<b>${esc(c.label)}</b><br>${esc(cr.id+" "+cr.name)}: <b>${c.s[cr.dim][cr.i]}</b> of 3<br><span style="opacity:.7">${esc(cr.ref||"")}</span>${S.off[cr.id]?'<br><i>Not in scoring</i>':""}`;
    tip.style.left=(e.clientX+14)+"px"; tip.style.top=(e.clientY+12)+"px"; tip.style.opacity=1;
    if (hc!==cr.id){ clear(); tbl.querySelectorAll(`td[data-id="${cr.id}"]`).forEach(x=>x.classList.add("hc")); hc=cr.id; }
  });
  tbl.addEventListener("mouseleave", () => { tip.style.opacity=0; clear(); });
})();
function mxMarkSelected(){ document.querySelectorAll("#mx tbody tr[data-n]").forEach(tr=>tr.classList.toggle("sel", tr.dataset.n===selected)); }
function mxScrollToSelected(){
  const g = document.getElementById("mxGrid"), r = document.querySelector("#mx tbody tr.sel");
  if (g && r) g.scrollTop = Math.max(0, r.offsetTop - g.clientHeight/2);
}

/* ---------- TRADE-OFFS (scatter) ---------- */
// Pick any two dimensions. Lenses are ready-made comparisons; the first is the most relevant to who can shape AI safety rules.
const TX_LENSES = [
  {name:"Compute × governance", x:"B", y:"E", q:"Who can both build and govern AI?"},
  {name:"Security × diplomacy", x:"D", y:"C", q:"Hard power versus convening power"},
  {name:"Economy × compute", x:"A", y:"B", q:"Does economic weight translate into compute?"},
  {name:"Diplomacy × governance", x:"C", y:"E", q:"Who turns influence into AI rules?"}
];
const txState = { x:"B", y:"E", lens:0 };
const txDim = id => DIMENSIONS.find(d=>d.id===id);
document.getElementById("txLens").innerHTML = TX_LENSES.map((l,i)=>`<button data-i="${i}">${l.name}</button>`).join("");
["txX","txY"].forEach(id=>document.getElementById(id).innerHTML = DIMENSIONS.map(d=>`<option value="${d.id}">${d.id}. ${d.name}</option>`).join(""));
document.getElementById("txLens").onclick = e => { const b=e.target.closest("button"); if(!b) return; const l=TX_LENSES[+b.dataset.i]; txState.lens=+b.dataset.i; txState.x=l.x; txState.y=l.y; renderTradeoffs(); };
document.getElementById("txX").onchange = e => { txState.x=e.target.value; txState.lens=-1; renderTradeoffs(); };
document.getElementById("txY").onchange = e => { txState.y=e.target.value; txState.lens=-1; renderTradeoffs(); };
function pickCountry(name){ selected=name; renderMap(); renderCard(); mxMarkSelected(); renderTradeoffs(); renderTable(); }
function renderTradeoffs(){
  const X=txState.x, Y=txState.y, dx=txDim(X), dy=txDim(Y), lens=TX_LENSES[txState.lens];
  document.getElementById("txX").value=X; document.getElementById("txY").value=Y;
  document.querySelectorAll("#txLens button").forEach((b,i)=>b.classList.toggle("on", i===txState.lens));
  document.getElementById("txTitle").textContent = lens ? lens.q : `${dx.name} versus ${dy.name}`;
  document.getElementById("txSub").textContent = `x: ${dx.name}. y: ${dy.name}. Each dot is a country and its size is the overall score. Colour is the tier; the tier name is in the key and on hover.`;
  const W=760, H=520, m={l:56,r:16,t:14,b:46};
  const x=d3.scaleLinear([0,100],[m.l,W-m.r]), y=d3.scaleLinear([0,100],[H-m.b,m.t]), r=d3.scaleSqrt([0,100],[3.5,12]);
  const svg=d3.select("#txSvg"); svg.selectAll("*").remove();
  const css=getComputedStyle(document.documentElement), ink=css.getPropertyValue("--ink").trim(), ink2=css.getPropertyValue("--ink2").trim(), muted=css.getPropertyValue("--muted").trim(), line=css.getPropertyValue("--line").trim();
  svg.append("rect").attr("x",x(50)).attr("y",y(100)).attr("width",x(100)-x(50)).attr("height",y(50)-y(100)).attr("fill","#eef3f9");
  [0,25,50,75,100].forEach(v=>{
    const mid = v===50;
    svg.append("line").attr("x1",x(v)).attr("x2",x(v)).attr("y1",y(0)).attr("y2",y(100)).attr("stroke",mid?"#aab6c5":line).attr("stroke-dasharray",mid?"4 3":null);
    svg.append("line").attr("y1",y(v)).attr("y2",y(v)).attr("x1",x(0)).attr("x2",x(100)).attr("stroke",mid?"#aab6c5":line).attr("stroke-dasharray",mid?"4 3":null);
    svg.append("text").attr("x",x(v)).attr("y",y(0)+16).attr("text-anchor","middle").attr("font-size",11).attr("fill",muted).text(v);
    svg.append("text").attr("x",x(0)-8).attr("y",y(v)+4).attr("text-anchor","end").attr("font-size",11).attr("fill",muted).text(v);
  });
  svg.append("text").attr("x",(x(0)+x(100))/2).attr("y",H-8).attr("text-anchor","middle").attr("font-size",12.5).attr("font-weight",600).attr("fill",ink).text(`${dx.name} →`);
  svg.append("text").attr("transform",`translate(14,${(y(0)+y(100))/2}) rotate(-90)`).attr("text-anchor","middle").attr("font-size",12.5).attr("font-weight",600).attr("fill",ink).text(`${dy.name} →`);
  svg.append("text").attr("x",x(100)-6).attr("y",y(100)+16).attr("text-anchor","end").attr("font-size",11).attr("font-weight",600).attr("fill",muted).text("50+ ON BOTH");
  svg.append("text").attr("x",x(0)+8).attr("y",y(0)-8).attr("font-size",11).attr("font-weight",600).attr("fill",muted).text("UNDER 50 ON BOTH");
  // Countries with identical scores would sit on top of each other, so they are spread slightly (sunflower pattern) and none is hidden.
  const groups = {}; COUNTRIES.forEach(c=>{ (groups[c.dim[X]+","+c.dim[Y]] ||= []).push(c); });
  const pos = {};
  Object.values(groups).forEach(g=>g.sort((a,b)=>b.overall-a.overall).forEach((c,i)=>{ const a=i*2.39996, d=i?7.5*Math.sqrt(i):0; pos[c.name]={px:x(c.dim[X])+Math.cos(a)*d, py:y(c.dim[Y])+Math.sin(a)*d}; }));
  const sel = byName[selected];
  svg.append("g").selectAll("circle").data([...COUNTRIES].sort((a,b)=>b.overall-a.overall)).join("circle")
    .attr("cx",c=>pos[c.name].px).attr("cy",c=>pos[c.name].py).attr("r",c=>r(c.overall)).attr("fill",c=>tierOf(c.tier).hex).attr("fill-opacity",1)
    .attr("stroke",c=>c===sel?ink:"#fff").attr("stroke-width",c=>c===sel?2.5:1).style("cursor","pointer")
    .attr("tabindex",0).attr("role","button").attr("aria-label",c=>`${c.label}, ${tierOf(c.tier).name}, ${dx.short} ${c.dim[X]}, ${dy.short} ${c.dim[Y]}`)
    .on("mousemove",(e,c)=>{ tip.innerHTML=`<b>${esc(c.label)}</b><br>${tierOf(c.tier).name} · overall ${c.overall}<br>${dx.short} ${c.dim[X]} · ${dy.short} ${c.dim[Y]}`; tip.style.left=(e.clientX+14)+"px"; tip.style.top=(e.clientY+12)+"px"; tip.style.opacity=1; })
    .on("mouseleave",()=>tip.style.opacity=0)
    .on("click",(e,c)=>pickCountry(c.name))
    .on("keydown",(e,c)=>{ if (e.key==="Enter"||e.key===" "){ e.preventDefault(); pickCountry(c.name); } });
  // Labels: selected first, then the highest overall scores; skip any label that would overlap another label or a dot.
  const placed=[], labels=[];
  const order=[...COUNTRIES].sort((a,b)=>b.overall-a.overall);
  [sel, ...order.filter(c=>c!==sel)].forEach((c,i)=>{
    if (!c || (i>0 && labels.length>=24)) return;
    const t=c.label, w=t.length*6.2+4, {px,py}=pos[c.name], rr=r(c.overall);
    for (const [lx,ly,a] of [[px+rr+3,py+4,"start"],[px-rr-3,py+4,"end"],[px,py-rr-4,"middle"],[px,py+rr+12,"middle"]]){
      const x0=a==="start"?lx:a==="end"?lx-w:lx-w/2, b={x0,x1:x0+w,y0:ly-11,y1:ly+3};
      if (b.x0<m.l-4||b.x1>W-4||b.y0<4||b.y1>H-m.b+2) continue;
      if (placed.some(p=>b.x0<p.x1&&b.x1>p.x0&&b.y0<p.y1&&b.y1>p.y0)) continue;
      if (COUNTRIES.some(o=>{ if(o===c) return false; const q=pos[o.name], or=r(o.overall)+1; return b.x0<q.px+or&&b.x1>q.px-or&&b.y0<q.py+or&&b.y1>q.py-or; })) continue;
      placed.push(b); labels.push({t,lx,ly,a,sel:c===sel}); break;
    }
  });
  svg.append("g").style("pointer-events","none").selectAll("text").data(labels).join("text").attr("x",d=>d.lx).attr("y",d=>d.ly).attr("text-anchor",d=>d.a).attr("font-size",11).attr("font-weight",d=>d.sel?700:500).attr("fill",ink)
    .attr("paint-order","stroke").attr("stroke","#fff").attr("stroke-width",3).text(d=>d.t);
  document.getElementById("txLegend").innerHTML = TIERS.map(t=>`<span><i style="background:${t.hex}"></i>${t.name}</span>`).join("") + `<span style="color:var(--muted)">Size = overall score</span>`;
  document.getElementById("txCap").innerHTML = `<b>Figure 3.</b> ${esc(dx.name)} (x) against ${esc(dy.name)} (y), ${COUNTRIES.length} countries. Dimension scores are means of 0–3 team judgements converted to 0–100, not sourced data. Countries with identical scores are spread slightly so none is hidden. A country's tier can differ from its position because the major power test runs first and the overall score averages all five dimensions.`;
  // Reading panel, written from the data
  const both = COUNTRIES.filter(c=>c.dim[X]>=50&&c.dim[Y]>=50).sort((a,b)=>b.dim[X]+b.dim[Y]-a.dim[X]-a.dim[Y]);
  const gaps = X===Y ? [] : COUNTRIES.filter(c=>c.tier<3).map(c=>({c,d:c.dim[X]-c.dim[Y]})).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,3);
  document.getElementById("txSide").innerHTML = `
    <h5>Reading this view</h5>
    <p><b>${both.length} of ${COUNTRIES.length}</b> countries score 50 or more on both axes${both.length?`: ${both.slice(0,7).map(c=>esc(c.label)).join(", ")}${both.length>7?` and ${both.length-7} more`:""}`:""}.</p>
    ${gaps.length?`<p>Largest gaps between the two axes, leaving out Major and Emerging powers:</p><ol>${gaps.map(g=>`<li>${esc(g.c.label)}: ${g.c.dim[X]} on ${dx.short.toLowerCase()}, ${g.c.dim[Y]} on ${dy.short.toLowerCase()}</li>`).join("")}</ol>`:""}
    <div class="txsel">${sel ? `<h5>Selected</h5><h3>${esc(sel.label)}</h3>
      <div class="tierpill"><i style="background:${tierOf(sel.tier).hex}"></i>${tierOf(sel.tier).name} · overall ${sel.overall}</div>
      ${DIMENSIONS.map(d=>`<div class="lol"><span>${d.short}</span><div class="tr"><i class="${d.id===X||d.id===Y?"ax":""}" style="left:${sel.dim[d.id]}%"></i></div><b>${sel.dim[d.id]}</b></div>`).join("")}
      <p class="hint" style="margin:8px 0 0"><a href="#map" id="txOpen">Open full country card</a> · <a href="#evidence">See in evidence matrix</a></p>`
      : `<h5>Selected</h5><p class="hint">Click a point to see a country's five dimension scores.</p>`}</div>`;
  const open=document.getElementById("txOpen"); if (open) open.onclick=e=>{ e.preventDefault(); location.hash="map"; };
}

/* ---------- CANDIDATES ---------- */
function renderCandidates(){
  const bm = EU_ENTITY.major;
  document.getElementById("blocRow").innerHTML = blocOn ? `<div class="card col" data-n="EU" style="margin-bottom:14px;cursor:pointer"><h3><i style="background:${BLOC_TIER.hex}"></i>${EU_BLOC.label}</h3><div class="rule" style="margin-bottom:0">${esc(EU_BLOC.headline)} · ${bm.firm}–${bm.withBorderline} of ${bm.total} at the major power level. Its 27 members are shown as this one entity, and the bloc has no middle power score.</div></div>` : "";
  document.querySelectorAll("#blocRow [data-n]").forEach(el=>el.onclick=()=>{ location.hash="map"; select("EU"); });
  document.getElementById("cols").innerHTML = TIERS.map(t => {
    const list = COUNTRIES.filter(c=>c.tier===t.id && !(blocOn && euMembers.has(c.name))).sort((a,b)=>b.overall-a.overall);
    return `<div class="card col"><h3><i style="background:${t.hex}"></i>${t.name}</h3><div class="rule">${t.rule(S.thr)} · ${list.length} countries</div>
      <ul>${list.map(c=>`<li data-n="${c.name}">${c.label}<span>${c.overall}</span></li>`).join("") || '<li style="cursor:default;color:var(--muted)">None</li>'}</ul></div>`;
  }).join("");
  document.querySelectorAll("#cols li[data-n]").forEach(li=>li.onclick=()=>{ location.hash="map"; select(li.dataset.n); });
}

/* ---------- FRAMEWORK ---------- */
// Every source is a link that opens in a new tab. url:null means no canonical source yet, shown as plain text.
function srcLinks(list){
  return list.map(x => x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)}</a>` : `<span>${esc(x.label)} </span>`).join(" · ");
}
function renderFramework(){
  const n = DIMENSIONS.flatMap(d=>d.criteria).filter(c=>!S.off[c.id]).length;
  document.getElementById("fw").innerHTML = DIMENSIONS.map(d=>`<div class="card"><h3>${d.id}. ${d.name}</h3>${d.criteria.map(c=>{ const ml = MAJOR_LEVEL[c.id]; return `
    <div class="cr"><span class="id">${c.id}</span><div class="tx">${c.name}${c.proposed?'<span class="badge">proposed</span>':''}
      <div class="lv"><b>Middle power measure:</b> ${ml ? esc(ml.middle) : "see criterion note"}</div>
      <div class="lv"><b>Major power level:</b> ${ml ? esc(ml.major) : "none (not part of the major power test)"}</div>
      <div class="rf"><b>Middle power source:</b> ${srcLinks(MIDDLE_SOURCES[c.id]||[])}</div>
      ${ml ? `<div class="rf"><b>Major power source:</b> ${srcLinks(ml.sources)}</div>` : ""}
      ${ml && ml.open ? `<div class="rf" style="color:var(--warn-ink)">${esc(ml.open)}</div>` : ""}
      ${c.note?`<div class="rf" style="color:var(--warn-ink)">${esc(c.note)}</div>`:""}</div>
    <input type="checkbox" class="switch" data-c="${c.id}" ${S.off[c.id]?"":"checked"} title="Include in scoring" aria-label="Include ${esc(c.id)} in scoring"></div>`; }).join("")}</div>`).join("")
    + `<div class="card" style="padding:16px"><h3>Scoring scale</h3><div class="rf" style="color:var(--ink2)">0 = minimal · 1 = limited · 2 = significant · 3 = leading or globally significant.<br><br>Dimension score = mean of its included criteria, rescaled to 0–100. Overall = weighted mean of dimension scores. This sets the middle power tiers.<br><br><b>${n}</b> criteria currently in scoring.</div></div>`
    + `<div class="card" style="padding:16px"><h3>Major power test</h3><div class="rf" style="color:var(--ink2)">Runs first, on the 20 core criteria, for the 9 actors assessed so far. Countries that do not pass go on to the middle power score.<br><br>
      <b>Major power:</b> at least ${MAJOR_RULES.major.minTotal} criteria at the major power level, and at least ${DIMENSIONS.map(d=>`${MAJOR_RULES.major.minPerDim[d.id]} in ${d.id}`).join(", ")}.<br>
      <b>Emerging major power (watchlist):</b> at least ${MAJOR_RULES.emerging.minTotal} criteria at the major power level, but not Major.<br>
      <b>Borderline</b> results do not count toward the tier. They only widen the score range.<br><br>
      Each criterion's major power level and its source are listed above.</div></div>`
    + `<div class="card" style="padding:16px"><h3>Planned methodology <span class="badge">not computed yet</span></h3><div class="rf" style="color:var(--ink2)">These rules are part of the plan. The dashboard does not compute any of them yet.<ul style="margin:8px 0 0;padding-left:18px">${MAJOR_METHOD_NOTES.map(t=>`<li>${esc(t)}</li>`).join("")}</ul></div></div>`
    + `<div class="card" style="padding:16px"><h3>Open decisions</h3><div class="rf" style="color:var(--ink2)"><ul style="margin:0;padding-left:18px"><li>Agree the major power levels for the qualitative criteria (2, 5, 10 to 15, 17 to 20).</li><li>Fix the compute measure for criterion 6 (B2): installed capacity or new chip arrivals.</li><li>Decide whether criterion 8 (B4) adds public AI investment, so that state funding is counted.</li><li>Confirm the 16-point line and the per-dimension condition after scoring the full test set.</li></ul></div></div>`;
  document.querySelectorAll("#fw .switch").forEach(cb=>cb.onchange=()=>{ S.off[cb.dataset.c] = !cb.checked; save(); refresh(); });
}

/* ---------- FINDINGS ---------- */
document.getElementById("fd").innerHTML = FINDINGS.map(f=>`<div class="card"><div class="tg">${f.tag}</div><h3>${f.title}</h3><p>${f.body}</p></div>`).join("");
document.getElementById("defn").textContent = DEFINITION;

/* ---------- SETTINGS ---------- */
function slider(host, label, val, min, max, step, on){
  const w = document.createElement("div"); w.className="sl";
  w.innerHTML = `<span>${label}</span><output>${val}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
  const inp = w.querySelector("input"), out = w.querySelector("output");
  inp.oninput = () => { out.textContent = inp.value; on(+inp.value); };
  host.appendChild(w);
}
function renderSettings(){
  const thr = document.getElementById("thr"), wts = document.getElementById("wts"); thr.innerHTML=""; wts.innerHTML="";
  slider(thr,"Strong middle power",S.thr.strong,20,100,1,v=>{S.thr.strong=Math.max(v,S.thr.weak+1);save();refresh(false);});
  slider(thr,"Weak middle power (floor)",S.thr.weak,0,90,1,v=>{S.thr.weak=Math.min(v,S.thr.strong-1);save();refresh(false);});
  DIMENSIONS.forEach(d=>slider(wts,`${d.id}. ${d.name}`,S.w[d.id],0,3,0.5,v=>{S.w[d.id]=v;save();refresh(false);}));
}
document.getElementById("openSettings").onclick=()=>document.getElementById("settings").classList.add("on");
document.getElementById("closeSettings").onclick=()=>document.getElementById("settings").classList.remove("on");
document.getElementById("reset").onclick=()=>{ S=JSON.parse(JSON.stringify(DEFAULTS)); save(); renderSettings(); refresh(); };


/* ---------- MAP PAGE: summary, guide and footer ---------- */
/* Text colour that stays readable on a tier fill */
function inkOn(hex){
  const [r,g,b] = [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
  return .2126*r+.7152*g+.0722*b > .3 ? "#1d1d1b" : "#ffffff";
}
/* Report-style header (numbers + tier bar) and takeaways. Everything is computed from the current data and settings, so it stays true when weights or cut-offs change. */
function renderOverview(nCrit){
  const n = COUNTRIES.length, cnt = Object.fromEntries(TIERS.map(t=>[t.id, COUNTRIES.filter(c=>c.tier===t.id).length]));
  const tested = Object.keys(MAJOR_PILOT).length + 1;   // 8 countries + the EU bloc
  document.getElementById("ovTop").innerHTML = `
    <div class="ovstats">
      <div><b>${n}</b><span>countries scored</span></div>
      <div><b>${DIMENSIONS.length}</b><span>dimensions of leverage</span></div>
      <div><b>${nCrit}</b><span>core criteria (plus 1 proposed)</span></div>
      <div><b>${tested}</b><span>actors tested for major power status (${cnt[4]} pass)</span></div>
    </div>
    <div class="seg" role="img" aria-label="Countries by tier: ${TIERS.map(t=>cnt[t.id]+" "+t.name).join(", ")}">${TIERS.filter(t=>cnt[t.id]).map(t=>`<div style="background:${t.hex};color:${inkOn(t.hex)};flex:${cnt[t.id]}">${cnt[t.id]}</div>`).join("")}</div>
    <div class="segkey">${TIERS.map(t=>`<span><i style="background:${t.hex}"></i>${t.name} · ${cnt[t.id]}</span>`).join("")}</div>`;
  // Takeaways
  const out = [];
  out.push([`${cnt[2]} of ${n}`, `countries reach the Strong middle power cut-off (overall ${S.thr.strong}+). ${cnt[1]} are Weak middle powers and ${cnt[0]} fall below ${S.thr.weak}.`]);
  const spread = COUNTRIES.filter(c=>c.tier<3).map(c=>{
    const v = DIMENSIONS.map(d=>[d.short,c.dim[d.id]]).sort((a,b)=>b[1]-a[1]);
    return {c, hi:v[0], lo:v[v.length-1], g:v[0][1]-v[v.length-1][1]};
  }).sort((a,b)=>b.g-a.g)[0];
  if (spread) out.push([`${spread.hi[1]} vs ${spread.lo[1]}`, `${esc(spread.c.label)} has the widest gap outside the major power tiers: ${spread.hi[1]} on ${spread.hi[0].toLowerCase()} but ${spread.lo[1]} on ${spread.lo[0].toLowerCase()}. A single tier hides that, so use the dimension view.`]);
  const strong = COUNTRIES.filter(c=>c.tier===2).sort((a,b)=>b.overall-a.overall);
  if (strong.length) out.push([esc(strong[0].label), `is the highest-scoring Strong middle power (${strong[0].overall})${strong.length>2?`, followed by ${strong.slice(1,3).map(c=>esc(c.label)).join(" and ")}`:""}. ${cnt[4]} of the ${tested} actors tested pass the major power test${cnt[3]?` and ${cnt[3]} more sit on the emerging watchlist`:""}.`]);
  return `<h2 class="sec">Key takeaways</h2><div class="take">${out.map(t=>`<div><div class="k">${t[0]}</div><p>${t[1]}</p></div>`).join("")}</div>
    <p class="hint" style="margin:10px 0 0">Written from the current scores and settings. They are summaries of team judgements, not verified findings.</p>`;
}
function renderMapExtra(){
  const nCrit = DIMENSIONS.reduce((a,d)=>a+d.criteria.filter(c=>!c.proposed).length,0);
  const byTier = TIERS.map(t=>({t, list:COUNTRIES.filter(c=>c.tier===t.id).sort((a,b)=>b.overall-a.overall)}));
  document.getElementById("mapExtra").innerHTML = renderOverview(nCrit) + `
    <h2 class="sec">Who sits where</h2>
    <p class="secsub">Every country in the test set, by tier. Select a name to open its card.</p>
    <div class="bands">${byTier.map(({t,list})=>`
      <div class="card band"><div class="bh"><h3><i style="background:${t.hex}"></i>${t.name}</h3><span class="n">${list.length}</span><div class="rule">${t.rule(S.thr)}</div></div>
        <div class="chips">${list.length ? list.map(c=>`<button class="chip" data-c="${esc(c.name)}">${esc(c.label)}</button>`).join("") : `<span class="hint">None at the current settings</span>`}</div>
      </div>`).join("")}</div>
  `;
  document.getElementById("mapTiers").innerHTML = `
    <div class="card readmap" style="margin-top:14px"><h3>Reading the map</h3><p>Each colour is a tier, set by the major power test first and then by the overall score. Grey countries are not in the test set yet. Click any country for its scores, or switch &ldquo;Colour by&rdquo; to see one dimension at a time.</p></div>`;
  document.querySelectorAll("#mapTiers .chip, #mapExtra .chip").forEach(b=>b.onclick=()=>{ select(b.dataset.c); window.scrollTo({top:0,behavior:"smooth"}); });
}

/* ---------- HOW IT WORKS TAB ---------- */
function renderHow(){
  const nCrit = DIMENSIONS.reduce((a,d)=>a+d.criteria.filter(c=>!c.proposed).length,0);
  const inScoring = DIMENSIONS.flatMap(d=>d.criteria).filter(c=>!S.off[c.id]).length;
  const M = MAJOR_RULES.major, E = MAJOR_RULES.emerging;
  const tested = Object.keys(MAJOR_PILOT).length + 1;
  const wtxt = DIMENSIONS.map(d=>`${d.id} ${S.w[d.id]}`).join(", ");
  const rules = {
    4:`At least ${M.minTotal} of ${nCrit} criteria at the major power level, and the minimum in every dimension (${DIMENSIONS.map(d=>`${d.id} ${M.minPerDim[d.id]}`).join(", ")}). Tested for ${tested} actors so far; everyone else is not assessed and moves on.`,
    3:`${E.minTotal} or more criteria at the major power level but not Major. A watchlist.`,
    2:`Overall score ${S.thr.strong} or more.`,
    1:`Overall score ${S.thr.weak} to ${S.thr.strong-1}.`,
    0:`Overall score under ${S.thr.weak}.`};
  const scale = [["0","Minimal"],["1","Limited"],["2","Significant"],["3","Leading, globally significant"]];
  const cards = [
    ["Weighting", `Dimensions count equally unless you change the weights under Scoring settings. Alternatives still to decide: equal weight per criterion, expert-panel weights, a sensitivity analysis.`],
    ["Cut-offs", `The ${S.thr.strong} and ${S.thr.weak} tier boundaries are working values that you can move in Scoring settings. How to set them is undecided.`],
    ["Coverage", `The ${COUNTRIES.length}-country test set was chosen by judgement, not by a sampling rule. Grey countries on the map are not in it yet.`],
    ["Labour and data supply (A5)", `Proposed as a criterion and switched off by default. It is not scored until the team decides.`],
    ["Major power levels", `The thresholds are proposals to test with our mentor, and some are still qualitative.`],
    ["Outside evidence", `Whether and how outside contributors can submit scores or sources is open. Feedback does not change any score or tier automatically.`]];
  document.getElementById("how").innerHTML = `
    <div class="mstep"><div class="mno">01</div><div><h2>Define the five levers</h2>
      <p class="md">We measure leverage over AI along five dimensions. Each is built from 3 to 5 criteria, ${nCrit} in total, with one more (A5) proposed.</p>
      <div class="pillars">${DIMENSIONS.map(d=>`<div class="pil"><div class="L">${d.id}</div><div class="nm">${esc(d.name)}</div><ul>${d.criteria.map(c=>`<li class="${c.proposed?"pr":""}"><b>${c.id}</b><span>${esc(c.name)}${c.proposed?" (proposed)":""}</span></li>`).join("")}</ul></div>`).join("")}</div></div></div>
    <div class="mstep"><div class="mno">02</div><div><h2>Score each criterion 0–3</h2>
      <p class="md">The team judges each country on each criterion, citing a reference source family for the measure. These are judgements today, to be replaced with sourced data wherever a criterion can be measured.</p>
      <div class="scale">${scale.map(([n,t])=>`<div><b>${n}</b>${t}</div>`).join("")}</div>
      <div class="eq">dimension score = mean of its criteria in scoring ÷ 3 × 100 &nbsp;·&nbsp; overall = weighted mean of the five dimensions (weights now: ${wtxt})</div>
      <p class="hint" style="margin:8px 0 0">${inScoring} criteria are in scoring now. Switch criteria on or off in the Framework tab.</p></div></div>
    <div class="mstep"><div class="mno">03</div><div><h2>Sort countries into tiers</h2>
      <p class="md">The major power test runs first. Anything that does not pass it is placed by overall score. Colour is always paired with the tier name. Select a country to open its card.</p>
      <div class="ladder">${TIERS.map(t=>{ const l=COUNTRIES.filter(c=>c.tier===t.id).sort((a,b)=>b.overall-a.overall); return `<div class="rung" style="border-left-color:${t.hex}"><div class="rh"><b>${t.name}</b><em>${l.length}</em><span>${rules[t.id]}</span></div><div class="chips">${l.length ? l.map(c=>`<button class="chip" data-c="${esc(c.name)}">${esc(c.label)} <small>${c.overall}</small></button>`).join("") : `<span class="hint">No country in this tier at the current settings</span>`}</div></div>`; }).join("")}</div></div></div>
    <div class="mstep"><div class="mno">04</div><div><h2>Read it with care</h2>
      <p class="md">A tier summarises five very different scores. Look at the dimension scores before drawing conclusions. These decisions are still open with our mentor.</p>
      <div class="qs">${cards.map(([h,t])=>`<div class="card"><b>${h}</b>${t}</div>`).join("")}</div>
      <p class="hint" style="margin:14px 0 0">The measure, major power level and source behind each criterion are in the Framework tab. The evidence matrix shows every score.</p></div></div>`;
  document.querySelectorAll("#how .chip").forEach(b=>b.onclick=()=>{ select(b.dataset.c); window.scrollTo({top:0,behavior:"smooth"}); });
}
document.getElementById("siteFooter").innerHTML = `
  <div class="ft">
    <div><strong>AI Middle Powers Explorer</strong><p>A research project of the BASE Fellowship on how middle powers shape international AI governance.</p></div>
    <div><strong>Team</strong><p>Kamilah Idris and Chris Agape Ajah<br>Mentor: Erik Leklem, AI governance</p></div>
    <div><strong>About the scores</strong><p>Country scores are 0 to 3 assessments by the research team, to be replaced with sourced data where a criterion can be measured. Major power results follow the team&rsquo;s published criteria. Tier cut-offs are adjustable.</p></div>
    <div><strong>Explore</strong><p><a href="#map">Overview</a> · <a href="#evidence">Evidence</a> · <a href="#tradeoffs">Trade-offs</a> · <a href="#explore">Data</a> · <a href="#candidates">Candidates</a> · <a href="#framework">Framework</a> · <a href="#how">How it works</a> · <a href="#findings">Findings</a></p></div>
  </div>`;

/* ---------- ROUTING ---------- */
function route(){
  const v = (location.hash||"#map").slice(1);
  const ok = ["map","evidence","tradeoffs","explore","candidates","framework","how","findings","feedback"].includes(v) ? v : "map";
  document.querySelectorAll(".view").forEach(s=>s.classList.toggle("on", s.id==="v-"+ok));
  document.querySelectorAll("#nav a").forEach(a=>a.classList.toggle("on", a.dataset.v===ok));
  if (ok==="evidence") mxScrollToSelected();
}
window.addEventListener("hashchange", route);

function refresh(redrawFw=true){ compute(); renderMap(); renderCard(); renderTable(); renderMatrix(); renderTradeoffs(); renderCandidates(); renderMapExtra(); renderHow(); if (redrawFw) renderFramework(); }
renderSettings(); refresh(); route();
