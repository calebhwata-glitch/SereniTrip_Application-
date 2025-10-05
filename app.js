// ===== Basic SPA tabs =====
const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.tab-panel');
tabs.forEach(btn=>btn.addEventListener('click',()=>{
  tabs.forEach(b=>b.classList.remove('active'));
  panels.forEach(p=>p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById(btn.dataset.tab).classList.add('active');
}));

// ===== CO₂ calculator =====
const EMISSIONS = { train: 4, bus: 8, bike: 0, walk: 0, flight: 25 };
function estimateDistanceKm(a,b){
  const diff = Math.abs((a||'').length - (b||'').length);
  return 150 + diff*10;
}
document.getElementById('calc').addEventListener('click',()=>{
  const from = document.getElementById('from').value.trim();
  const to = document.getElementById('to').value.trim();
  const mode = document.getElementById('mode').value;
  const dist = estimateDistanceKm(from,to);
  const co2 = (EMISSIONS[mode] * dist) / 100;
  const better = Object.entries(EMISSIONS).sort((a,b)=>a[1]-b[1]).map(([m,val])=>`${m} (${val} kg/100km)`).join(', ');
  document.getElementById('plan-results').innerHTML = `
    <h3>Results</h3>
    <p>Estimated distance: <strong>${dist.toFixed(0)} km</strong></p>
    <p>Mode: <strong>${mode}</strong> → Estimated CO₂: <strong>${co2.toFixed(1)} kg</strong></p>
    <p><em>Lower-carbon options:</em> ${better}</p>
    <p>Tip: Choose trains/buses when possible; consider bike/walk for short segments.</p>
  `;
});

// ===== Bliss mode: offline guide =====
document.getElementById('download-guide').addEventListener('click', async ()=>{
  const blob = new Blob([`SereniTrip Offline Guide\n\n- Mindful Walk: 5-10 minutes\n- Breathing: in 4 • hold 4 • out 6 (x10)\n- Journal: What felt calm today?`], {type: 'text/plain'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'SereniTrip_Offline_Guide.txt'; a.click();
  URL.revokeObjectURL(url);
});

// ===== Breathing timer =====
let breathInt;
document.getElementById('start-breath').addEventListener('click', ()=>{
  clearInterval(breathInt);
  let t = 60;
  const el = document.getElementById('breath-timer');
  el.textContent = '01:00';
  breathInt = setInterval(()=>{
    t--;
    const mm = String(Math.floor(t/60)).padStart(2,'0');
    const ss = String(t%60).padStart(2,'0');
    el.textContent = `${mm}:${ss}`;
    if(t<=0){ clearInterval(breathInt); }
  },1000);
});

// ===== Journal save =====
document.getElementById('save-journal').addEventListener('click',()=>{
  const val = document.getElementById('journal').value;
  localStorage.setItem('serenitrip_journal', val);
  document.getElementById('journal-status').textContent = 'Saved locally ✔';
});
document.getElementById('journal').value = localStorage.getItem('serenitrip_journal') || '';

// ===== Stress Simulation & Suggestions =====
const toast = document.getElementById('toast');
function showSuggestion(msg){
  if(!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(()=>toast.classList.remove('show'), 3000);
}

function suggestCalm(reason){
  const suggestions = [
    "Take a 5-minute mindful walk nearby",
    "Open Bliss Mode breathing for 60 seconds",
    "Find a quiet café or park on the Calm Map",
    "Switch phone to Focus for 30 minutes"
  ];
  const pick = suggestions[Math.floor(Math.random()*suggestions.length)];
  showSuggestion(`${reason}: ${pick}`);
}

document.getElementById('simulate-stress').addEventListener('click', ()=>{
  suggestCalm("High noise detected");
});
document.getElementById('simulate-calm').addEventListener('click', ()=>{
  showSuggestion("Nice! Calm environment detected");
});

// ===== Hazard helpers =====
function looksLikeHazardQuery(q){ 
  return /(danger|unsafe|hazard|warning|incident|protest|flood|storm|weather|air|smog)/i.test(q); 
}
function haversineKm(a,b){
  const R=6371, toRad=d=>d*Math.PI/180;
  const dLat=toRad(b.lat-a.lat), dLng=toRad(b.lng-a.lng);
  const lat1=toRad(a.lat), lat2=toRad(b.lat);
  const x=Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.sqrt(x));
}

// ===== Leaflet / OpenStreetMap integration =====
let hazardMap=null, hazardLayerGroup=null, userMarker=null, centerMarker=null;

function ensureMap(){
  if(hazardMap) return true;
  const mapEl = document.getElementById('map');
  if(!mapEl) return false;
  hazardMap = L.map(mapEl).setView([50.0619,19.9369],12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:'&copy; OpenStreetMap contributors'
  }).addTo(hazardMap);
  hazardLayerGroup = L.layerGroup().addTo(hazardMap);
  return true;
}
function clearMarkers(){
  if(hazardLayerGroup) hazardLayerGroup.clearLayers();
  if(centerMarker){ hazardMap.removeLayer(centerMarker); centerMarker=null; }
}
function getFilters(){ 
  return Array.from(document.querySelectorAll('.flt')).filter(cb=>cb.checked).map(cb=>cb.value);
}
async function fetchHazards(){
  return [
    {type:"flood",severity:"medium",description:"High river level reported",lat:50.052,lng:19.948,source:"Demo"},
    {type:"protest",severity:"low",description:"Peaceful gathering at main square",lat:50.0616,lng:19.9373,source:"Demo"},
    {type:"air",severity:"high",description:"PM2.5 spike detected",lat:50.074,lng:19.92,source:"Demo"}
  ];
}
function renderHazardsOnMap(hazards,filters){
  ensureMap();
  clearMarkers();
  const feed=document.getElementById('safety-feed');
  if(feed) feed.innerHTML='';
  const showAll=!filters.length;
  hazards.forEach(h=>{
    if(!showAll && !filters.includes(h.type)) return;
    const color={flood:'#2a83f7',protest:'#f59e0b',air:'#ef4444'}[h.type]||'#6366f1';
    const marker=L.circleMarker([h.lat,h.lng],{radius:8,color,fillColor:color,fillOpacity:0.25}).addTo(hazardLayerGroup);
    marker.bindPopup(`<strong>${h.type.toUpperCase()} (${h.severity})</strong><br>${h.description}<br><small>${h.source}</small>`);
    if(feed){
      const div=document.createElement('div');
      div.textContent=`${h.type} – ${h.severity}: ${h.description}`;
      feed.appendChild(div);
    }
  });
}
async function refreshAlerts(){
  const hazards=await fetchHazards();
  renderHazardsOnMap(hazards,getFilters());
}
async function geocodeNominatim(address){
  try{
    const url=`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`;
    const res=await fetch(url,{headers:{'Accept':'application/json','User-Agent':'SereniTrip/1.0'}});
    const arr=await res.json();
    if(!arr.length) return null;
    const it=arr[0];
    return {name:it.display_name,lat:+it.lat,lng:+it.lon};
  }catch(e){console.warn(e);return null;}
}
async function geocodeToMap(address){
  const place=await geocodeNominatim(address);
  if(!place) return;
  ensureMap();
  if(centerMarker) hazardMap.removeLayer(centerMarker);
  centerMarker=L.marker([place.lat,place.lng]).addTo(hazardMap);
  hazardMap.setView([place.lat,place.lng],13);
}

// ===== Kiosk Q&A =====
async function loadFaq(lang){
  try{
    const res=await fetch('assets/data/faq.json');
    const all=await res.json();
    return all[lang]||all['en']||[];
  }catch(e){return [{key:'help',answer:'Offline. Try again later.'}];}
}

async function searchHazardsNear(rawQ,km=10){
  const origin=await geocodeNominatim(rawQ);
  if(!origin) return {origin:null,matches:[]};
  const hazards=await fetchHazards();
  const matches=hazards.map(h=>({...h,dist:haversineKm(origin,{lat:h.lat,lng:h.lng})}))
                        .filter(h=>h.dist<=km)
                        .sort((a,b)=>a.dist-b.dist);
  return {origin,matches};
}

document.getElementById('ask').addEventListener('click', async ()=>{
  const lang=document.getElementById('lang').value;
  const rawQ=document.getElementById('q').value.trim();
  const q=rawQ.toLowerCase();
  const ansBox=document.getElementById('kiosk-ans');

  if(looksLikeHazardQuery(q)){
    const {origin,matches}=await searchHazardsNear(rawQ,10);
    if(origin && matches.length){
      ansBox.innerHTML=`<h3>Nearby Hazards for ${origin.name}</h3>`+
        matches.map(m=>`<div>• ${m.type} (${m.severity}) – ${m.description} <small>[${m.dist.toFixed(1)} km]</small></div>`).join('');
    } else if(origin){
      ansBox.innerHTML=`<p>No hazards found within 10 km of <strong>${origin.name}</strong>.</p>`;
    } else {
      ansBox.innerHTML=`<p>Couldn’t look up that place. Try “dangerous areas in <em>city</em>”.</p>`;
    }
    return;
  }

  const faqs=await loadFaq(lang);
  const hit=faqs.find(f=>q.includes(f.key));
  const answer=hit?hit.answer:(faqs[0]?.answer||"No answer available.");
  ansBox.innerHTML=`<h3>Answer</h3><p>${answer}</p>`;
});

// ===== Online/Offline Indicator =====
const statusEl=document.createElement('div');
statusEl.className='statusbar';
document.body.appendChild(statusEl);
function updateStatus(){
  statusEl.textContent=navigator.onLine?"Online • PWA ready":"Offline • Using cached content";
}
window.addEventListener('online',updateStatus);
window.addEventListener('offline',updateStatus);
updateStatus();

// ===== PWA Service Worker =====
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>navigator.serviceWorker.register('service-worker.js'));
}

// ===== Map Controls =====
const placeBtn=document.getElementById('search-place');
const locBtn=document.getElementById('enable-location');
const refreshBtn=document.getElementById('refresh-alerts');
if(placeBtn) placeBtn.addEventListener('click',async ()=>{
  const addr=document.getElementById('place').value.trim();
  if(addr){ await geocodeToMap(addr); refreshAlerts(); }
});
if(locBtn) locBtn.addEventListener('click',()=>{
  if(!ensureMap()) return;
  if(navigator.geolocation){
    navigator.geolocation.getCurrentPosition(async pos=>{
      const here={lat:pos.coords.latitude,lng:pos.coords.longitude};
      if(userMarker) hazardMap.removeLayer(userMarker);
      userMarker=L.circleMarker([here.lat,here.lng],{radius:7,color:'#0b5',fillColor:'#0b5',fillOpacity:0.3}).addTo(hazardMap);
      hazardMap.setView([here.lat,here.lng],13);
      refreshAlerts();
    });
  }
});
if(refreshBtn) refreshBtn.addEventListener('click',refreshAlerts);
document.querySelectorAll('.flt').forEach(cb=>cb.addEventListener('change',refreshAlerts));
