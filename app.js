const list = document.querySelector('#toiletList');
const status = document.querySelector('#locationStatus');
const locate = document.querySelector('#locateButton');
const badge = document.querySelector('#countBadge');
const template = document.querySelector('#toiletTemplate');

// 광안리 해수욕장과 인근 공중화장실의 오프라인 기본 목록입니다.
const fallbackToilets = [
  { name:'광안리 해수욕장 공중화장실 1', lat:35.15370, lon:129.11840, address:'민락수변로 219 일대', accessible:true },
  { name:'광안리 해수욕장 공중화장실 2', lat:35.15440, lon:129.11660, address:'광안해변로 219 일대', accessible:true },
  { name:'광안리 해수욕장 공중화장실 3', lat:35.15510, lon:129.11410, address:'광안해변로 203 일대', accessible:false },
  { name:'광안리 해수욕장 공중화장실 4', lat:35.15610, lon:129.11080, address:'광안해변로 165 일대', accessible:true },
  { name:'민락수변공원 공중화장실', lat:35.15540, lon:129.12100, address:'민락수변로 216 일대', accessible:true }
];

let toilets = fallbackToilets;
let userLocation = null;
const beachCenter = { lat:35.1534, lon:129.1187 };

function metersBetween(a, b) {
  const rad = deg => deg * Math.PI / 180;
  const R = 6371000, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}
function distanceText(meters) { return meters < 1000 ? `${Math.round(meters / 10) * 10}m` : `${(meters / 1000).toFixed(1)}km`; }
function directionsUrl(t) { return `https://map.kakao.com/link/to/${encodeURIComponent(t.name)},${t.lat},${t.lon}`; }
function render(message = '') {
  const origin = userLocation || beachCenter;
  const sorted = toilets.map(t => ({...t, distance:metersBetween(origin, t)})).sort((a,b) => a.distance - b.distance);
  list.innerHTML = message ? `<p class="notice">${message}</p>` : '';
  const fragment = document.createDocumentFragment();
  sorted.forEach((toilet, i) => {
    const node = template.content.cloneNode(true);
    node.querySelector('.number').textContent = String(i+1).padStart(2,'0');
    node.querySelector('h3').textContent = toilet.name;
    node.querySelector('.address').textContent = toilet.address || '광안리 인근';
    node.querySelector('.distance').textContent = distanceText(toilet.distance);
    const tags = node.querySelector('.tags');
    tags.innerHTML = `<span class="tag">공중화장실</span>${toilet.accessible ? '<span class="tag">♿ 장애인 이용 가능</span>' : '<span class="tag muted">이용 정보 확인 필요</span>'}`;
    const link = node.querySelector('.directions'); link.href = directionsUrl(toilet);
    fragment.appendChild(node);
  });
  list.appendChild(fragment); badge.textContent = `${sorted.length}곳`;
}
async function loadLiveToilets() {
  // OSM 데이터가 허용되는 환경에서는 최신 등록 정보를 함께 반영합니다.
  const query = `[out:json][timeout:12];(node[amenity=toilets](35.145,129.095,35.165,129.135);way[amenity=toilets](35.145,129.095,35.165,129.135););out center tags;`;
  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', { method:'POST', body:query });
    if (!response.ok) throw new Error(); const data = await response.json();
    const live = data.elements.map((e, index) => ({ name:e.tags?.name || `광안리 인근 화장실 ${index+1}`, lat:e.lat || e.center?.lat, lon:e.lon || e.center?.lon, address:e.tags?.['addr:full'] || e.tags?.['addr:street'] || '광안리 인근', accessible:e.tags?.wheelchair === 'yes' })).filter(t => t.lat && t.lon);
    if (live.length) toilets = live;
  } catch { /* 기본 목록으로 서비스는 계속됩니다. */ }
  render();
}
function findMyLocation() {
  if (!navigator.geolocation) { status.textContent = '이 브라우저에서는 위치 기능을 지원하지 않습니다.'; return; }
  locate.disabled = true; locate.textContent = '위치 확인 중…'; status.textContent = '현재 위치를 확인하고 있어요.';
  navigator.geolocation.getCurrentPosition(position => {
    userLocation = { lat:position.coords.latitude, lon:position.coords.longitude };
    status.textContent = '현재 위치 기준으로 가까운 순서예요.'; locate.disabled = false; locate.innerHTML = '<span class="pin">⌖</span> 위치 다시 찾기'; render();
  }, () => { status.textContent = '위치 권한을 받지 못했어요. 광안리 중심 기준으로 보여드려요.'; locate.disabled = false; locate.innerHTML = '<span class="pin">⌖</span> 내 위치로 찾기'; render('위치 권한을 허용하면 현재 위치 기준 거리로 정렬됩니다.'); }, { enableHighAccuracy:true, timeout:10000, maximumAge:30000 });
}
locate.addEventListener('click', findMyLocation);
render(); loadLiveToilets();
