import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const tabs = [...document.querySelectorAll('.tab')];
tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(item => item.classList.toggle('active', item === tab));
  ['sandbox','controller','checker','account'].forEach(name => $(name+'Panel').classList.toggle('hidden', name !== tab.dataset.tab));
}));

const viewport = $('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#100b19');
scene.fog = new THREE.Fog('#100b19', 12, 35);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
camera.position.set(6, 5, 8);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xcbb4ff, 0x292039, 2));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(5, 9, 6); keyLight.castShadow = true; scene.add(keyLight);
const grid = new THREE.GridHelper(24, 24, 0x7046a8, 0x352449); scene.add(grid);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshStandardMaterial({color:0x100d17, roughness:1}));
floor.rotation.x = -Math.PI/2; floor.position.y = -0.035; floor.receiveShadow = true; scene.add(floor);

const objects = [];
let selected = null;
let nextId = 1;
let dragging = false, lastX = 0, lastY = 0, orbit = {x:0.65,y:0.65}, distance = 11;
function resize() {
  const w = Math.max(1, viewport.clientWidth), h = Math.max(1, viewport.clientHeight);
  camera.aspect = w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h,false);
}
new ResizeObserver(resize).observe(viewport); resize();
function updateCamera() {
  const phi = Math.max(0.12, Math.min(Math.PI-0.12, orbit.y));
  camera.position.set(distance*Math.sin(phi)*Math.sin(orbit.x), distance*Math.cos(phi), distance*Math.sin(phi)*Math.cos(orbit.x));
  camera.lookAt(0,0.5,0);
}
updateCamera();
function addObject(kind) {
  const geometry = kind === 'Sphere' ? new THREE.SphereGeometry(0.75,24,16) : new THREE.BoxGeometry(1.3,1.3,1.3);
  const material = new THREE.MeshStandardMaterial({color: kind === 'Sphere' ? 0xb77aff : 0x8950df, roughness:.55, metalness:.08});
  const mesh = new THREE.Mesh(geometry,material);
  mesh.position.set((Math.random()-.5)*2,0.7,(Math.random()-.5)*2);
  mesh.castShadow = true; mesh.userData = {id:String(nextId++), name:kind+'_'+objects.length, kind};
  scene.add(mesh); objects.push(mesh); select(mesh); renderObjects();
}
function select(mesh) { selected = mesh; renderObjects(); renderProperties(); }
function renderObjects() {
  $('objectCount').textContent = objects.length;
  $('objectList').replaceChildren();
  if (!objects.length) { $('objectList').innerHTML = '<p class="muted">Még nincs objektum.</p>'; return; }
  objects.forEach(mesh => {
    const button = document.createElement('button'); button.className = 'object-item'+(mesh===selected?' selected':'');
    button.textContent = '◇ '+mesh.userData.name; button.addEventListener('click',()=>select(mesh)); $('objectList').append(button);
  });
}
function renderProperties() {
  const root = $('properties'); root.replaceChildren();
  if (!selected) { root.innerHTML='<p class="muted">Válassz ki egy objektumot.</p>'; return; }
  const title=document.createElement('p'); title.className='muted'; title.textContent=selected.userData.name; root.append(title);
  ['x','y','z'].forEach(axis => {
    const label=document.createElement('label'); label.textContent='Position '+axis.toUpperCase();
    const input=document.createElement('input'); input.type='number'; input.step='.1'; input.value=selected.position[axis].toFixed(2);
    input.addEventListener('change',()=>{selected.position[axis]=Number(input.value)||0;}); root.append(label,input);
  });
  const remove=document.createElement('button'); remove.className='secondary'; remove.textContent='Delete selected'; remove.style.marginTop='10px';
  remove.addEventListener('click',()=>{scene.remove(selected);objects.splice(objects.indexOf(selected),1);selected=null;renderObjects();renderProperties();}); root.append(remove);
}
$('addCube').addEventListener('click',()=>addObject('Cube'));
$('addSphere').addEventListener('click',()=>addObject('Sphere'));
$('resetScene').addEventListener('click',()=>{objects.forEach(o=>scene.remove(o));objects.length=0;selected=null;renderObjects();renderProperties();});
viewport.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;viewport.setPointerCapture(e.pointerId);});
viewport.addEventListener('pointermove',e=>{if(!dragging)return;orbit.x-=(e.clientX-lastX)*.008;orbit.y+=(e.clientY-lastY)*.008;lastX=e.clientX;lastY=e.clientY;updateCamera();});
viewport.addEventListener('pointerup',()=>dragging=false);
viewport.addEventListener('pointercancel',()=>dragging=false);
viewport.addEventListener('wheel',e=>{distance=Math.max(4,Math.min(24,distance+e.deltaY*.01));updateCamera();},{passive:true});
function animate(){requestAnimationFrame(animate);objects.forEach(o=>o.rotation.y+=.002);renderer.render(scene,camera);} animate();
renderObjects(); renderProperties();

async function refreshStudio() {
  try {
    const response=await fetch('/api/studio/state'); const state=await response.json();
    $('studioState').textContent=state.connected?'Connected':'Not connected';
    $('placeName').textContent=state.placeName||'—';
    $('selectionCount').textContent=(state.selection?.length||0)+' objects';
    $('studioExplorer').replaceChildren();
    if(!state.selection?.length){$('studioExplorer').innerHTML='<p class="muted">Nincs kijelölt objektum.</p>';return;}
    state.selection.forEach(item=>{const row=document.createElement('div');row.className='object-item';row.textContent=(item.className||'Object')+' · '+(item.name||item.id);$('studioExplorer').append(row);});
  } catch { $('studioState').textContent='Unavailable'; }
}
$('refreshState').addEventListener('click',refreshStudio);
setInterval(refreshStudio,5000); refreshStudio();

$('runCheck').addEventListener('click',()=>{
  const results=[
    ['Project structure','Info','A sandbox jelenleg böngészőben futó tesztjelenetet használ.'],
    ['Performance','Pass','A jelenet objektumszáma: '+objects.length+'.'],
    ['Security','Pass','Nem kérünk jelszót vagy Roblox session cookie-t.'],
    ['Studio diagnostics','Pending','A részletes Luau hibajelentés a plugin-integráció után érkezik.']
  ];
  $('checkResults').replaceChildren();
  results.forEach(([name,status,detail])=>{const item=document.createElement('div');item.className='check-item';const b=document.createElement('b');b.textContent=status+' · '+name;const p=document.createElement('span');p.className='muted';p.textContent=detail;item.append(b,p);$('checkResults').append(item);});
});
fetch('/api/health').then(r=>r.json()).then(data=>{if(data.ok){$('connectionBadge').classList.add('online');$('connectionBadge').innerHTML='<i></i> Companion online';}}).catch(()=>{});
