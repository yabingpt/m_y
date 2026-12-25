import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";

const data = window.SITE_CONTENT || {};
const $ = (id) => document.getElementById(id);
const setHTML = (id, value) => { if ($(id) && value != null) $(id).innerHTML = value; };
const setText = (id, value) => { if ($(id) && value != null) $(id).textContent = value; };
const setOptionalText = (id, value) => { const element=$(id); if(!element)return; element.textContent=value||""; element.hidden=!String(value||"").trim(); };

const defaultTheme = {
  background: "#fffdfc", surface: "#ffffff", softSurface: "#fff8fa",
  primary: "#bd7e95", primaryDark: "#a96882", secondary: "#b77b90",
  accent: "#e9a9ba", text: "#51434a", muted: "#927f87",
  border: "#f0dce3", viewerBackground: "#f9edf1", buttonText: "#ffffff"
};
const theme = { ...defaultTheme, ...(data.theme || {}) };
const themeVariables = {
  background: "--background", surface: "--surface", softSurface: "--soft-surface",
  primary: "--primary", primaryDark: "--primary-dark", secondary: "--secondary",
  accent: "--accent", text: "--text", muted: "--muted", border: "--border",
  viewerBackground: "--viewer-background", buttonText: "--button-text"
};
Object.entries(themeVariables).forEach(([key, variable]) => {
  document.documentElement.style.setProperty(variable, theme[key]);
});
const themeMeta = document.querySelector('meta[name="theme-color"]');
if (themeMeta) themeMeta.setAttribute("content", theme.background);

document.title = data.siteName || document.title;
setText("brand-name", data.siteName);
setText("nav-flowers", data.navigation?.flowers);
setText("nav-memories", data.navigation?.memories);
setText("nav-letter", data.navigation?.letter);
setText("hero-eyebrow", data.hero?.eyebrow);
setHTML("hero-title", data.hero?.title);
setText("hero-subtitle", data.hero?.subtitle);
setText("hero-button-text", data.hero?.buttonText);
setText("hero-note", data.hero?.note);
setText("flowers-eyebrow", data.flowers?.eyebrow);
setHTML("flowers-title", data.flowers?.title);
setOptionalText("flowers-description", "");
setOptionalText("viewer-hint", "");
setText("bouquet-label", data.flowers?.featuredLabel);
setOptionalText("flowers-note", "");
setText("memories-eyebrow", data.memories?.eyebrow);
setHTML("memories-title", data.memories?.title);
setOptionalText("memories-description", "");
setText("footer-text", data.footer);
setText("letters-eyebrow", data.lettersEyebrow || "UNAS PALABRAS PARA TI");
setText("letters-title", data.lettersTitle || "Cartas");

const photos=Array.isArray(data.photos)?data.photos:[];
const albums=Array.isArray(data.albums)?data.albums:[];
const letters=[...(Array.isArray(data.letters)?data.letters:[]),...albums.flatMap(album=>(Array.isArray(album.letters)?album.letters.map(letter=>({...letter,albumId:letter.albumId||album.id})):[]))];
const memoryShortcuts=$("memory-shortcuts"),albumGrid=$("album-grid"),letterGrid=$("letter-grid"),albumView=$("album-view"),photoGrid=$("photo-grid");
const albumForPhoto=photo=>albums.find(album=>album.id===photo.albumId);
function openPhoto(photo){
 const image=$("modal-photo");image.src=photo.src;image.alt=photo.alt||photo.caption||"Fotografía";
 setText("modal-caption",photo.caption||"");
 setText("modal-photo-date",photo.date||"");
 const note=$("modal-photo-note");note.textContent=photo.note||"";note.hidden=!String(photo.note||"").trim();
 $("photo-dialog").showModal();
}
function openAlbumLetter(letter){
 setText("modal-letter-title",letter.title||"Una cartita");
 setText("modal-letter-body",letter.body||"");
 setText("letter-modal-eyebrow",letter.date||"CARTITA");
 $("letter-dialog").showModal();
}
function renderAlbumContents(album){
 photoGrid.innerHTML="";
 const albumPhotos=photos.filter(photo=>photo.albumId===album.id || (!photo.albumId&&album.id==="__unassigned__"));
 const albumLetters=letters.filter(letter=>letter.albumId===album.id);
 let index=0;
 albumPhotos.forEach(photo=>{
  const card=document.createElement("button");card.type="button";card.className="photo-card reveal";
  card.style.setProperty("--tilt",`${[-2,1.5,-1,2][index++%4]}deg`);
  const frame=document.createElement("span");frame.className="photo-frame";
  const img=document.createElement("img");img.src=photo.src;img.alt=photo.alt||"Recuerdo";img.loading="lazy";
  img.onerror=()=>{img.dataset.failed="true";img.remove();const ph=document.createElement("span");ph.className="photo-placeholder";ph.textContent="♡";frame.append(ph);};
  frame.append(img);
  if(photo.stickerImage){const sticker=document.createElement("img");sticker.className="photo-sticker";sticker.src=photo.stickerImage;sticker.alt="";frame.append(sticker);}
  else if(photo.sticker){const sticker=document.createElement("span");sticker.className="photo-sticker";sticker.textContent=photo.sticker;frame.append(sticker);}
  const open=document.createElement("span");open.className="photo-open-mark";open.textContent="♡";frame.append(open);
  card.append(frame);photoGrid.append(card);
  card.addEventListener("click",()=>{if(img.dataset.failed!=="true")openPhoto(photo);});
 });
 albumLetters.forEach(letter=>{
  const card=document.createElement("button");card.type="button";card.className="album-letter-card reveal";
  const seal=document.createElement("img");seal.className="letter-button-figure";seal.src="./assets/ui/letter-button.png";seal.alt="";
  const title=document.createElement("strong");title.textContent=letter.title||"Una cartita";
  const date=document.createElement("span");date.className="photo-date";date.textContent=letter.date||"";
  card.append(seal,title,date);card.addEventListener("click",()=>openAlbumLetter(letter));photoGrid.append(card);
 });
}
function openAlbum(album){
 memoryShortcuts.hidden=true;albumView.hidden=false;
 setText("active-album-title",album.name||"Recuerdos");
 renderAlbumContents(album);
}
function renderAlbums(){
 albumGrid.innerHTML="";
 letterGrid.innerHTML="";
 const list=[...albums];
 const unassigned=photos.filter(photo=>!albumForPhoto(photo));
 if(unassigned.length)list.push({id:"__unassigned__",name:"Sin álbum",letters:[]});
 list.forEach(album=>{
  const button=document.createElement("button");button.type="button";button.className="album-button reveal";button.setAttribute("aria-label",`Abrir álbum ${album.name||"Recuerdos"}`);
  const icon=document.createElement("img");icon.src="./assets/ui/album-button.png";icon.alt="";icon.loading="lazy";
  const name=document.createElement("span");name.className="memory-button-label";name.textContent=album.name||"Recuerdos";
  button.append(icon,name);button.addEventListener("click",()=>openAlbum(album));albumGrid.append(button);
 });
 letters.forEach(letter=>{
  const button=document.createElement("button");button.type="button";button.className="letter-button reveal";
  button.setAttribute("aria-label",`Abrir cartita ${letter.title||"sin título"}`);
  const icon=document.createElement("img");icon.src="./assets/ui/letter-button.png";icon.alt="";icon.loading="lazy";
  const label=document.createElement("span");label.className="memory-button-label";label.textContent=letter.title||"Una cartita";
  button.append(icon,label);button.addEventListener("click",()=>openAlbumLetter(letter));letterGrid.append(button);
 });
}
$("albums-back").addEventListener("click",()=>{albumView.hidden=true;memoryShortcuts.hidden=false;});
renderAlbums();

let scene, camera, renderer, controls, activeModel, loader;
let importedModelFrameRadius = null;
const viewer = $("flower-viewer");
function init3D() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.viewerBackground);
  camera = new THREE.PerspectiveCamera(36, viewer.clientWidth / viewer.clientHeight, .1, 100);
  camera.position.set(0, 2.05, 7.4);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(viewer.clientWidth, viewer.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  viewer.appendChild(renderer.domElement);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = .06;
  controls.minDistance = 4.4;
  controls.maxDistance = 10;
  controls.target.set(0, 1.4, 0);
  controls.update();
  scene.add(new THREE.HemisphereLight(0xfff7f5, 0x8e776e, 2.15));
  const key = new THREE.DirectionalLight(0xfff7f2, 2.35); key.position.set(4, 7, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xf2cbd7, .9); fill.position.set(-5, 3, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.3); rim.position.set(0, 4, -5); scene.add(rim);
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/");
  const ktx2Loader = new KTX2Loader();
  ktx2Loader.setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/");
  ktx2Loader.detectSupport(renderer);
  loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.setKTX2Loader(ktx2Loader);
  window.addEventListener("resize", resize3D);
  animate();
}
function frameImportedModel(radius, resetCamera = true) {
  if (!camera || !controls || !radius) return;
  const aspect = Math.max(viewer.clientWidth / Math.max(viewer.clientHeight, 1), 0.25);
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
  const limitingFov = Math.min(verticalFov, horizontalFov);
  const distance = (radius / Math.sin(limitingFov / 2)) * 1.22;
  controls.target.set(0, 0, 0);
  controls.minDistance = Math.max(1.2, distance * 0.55);
  controls.maxDistance = Math.max(8, distance * 3.2);
  if (resetCamera) {
    camera.position.set(0, radius * 0.10, distance);
    camera.near = Math.max(0.01, distance / 100);
    camera.far = Math.max(100, distance * 20);
    camera.updateProjectionMatrix();
  }
  controls.update();
}
function resize3D() {
  if (!renderer) return;
  const w = viewer.clientWidth, h = viewer.clientHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  if (importedModelFrameRadius) frameImportedModel(importedModelFrameRadius, true);
}
function disposeModel(model) {
  if (!model) return;
  model.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => material.dispose());
    }
  });
}

let modelLoadToken = 0;
let currentBouquet = null;
const bouquetDedicationButton = $("open-bouquet-dedication");
function openBouquetDedication(item) {
  const dedication = String(item?.dedication ?? item?.description ?? "").trim();
  if (!dedication) return;
  setText("modal-letter-title", item.name || "Una dedicatoria");
  setText("modal-letter-body", dedication);
  setText("letter-modal-eyebrow", "UNA DEDICATORIA PARA TI");
  $("letter-dialog").showModal();
}
bouquetDedicationButton.addEventListener("click", () => openBouquetDedication(currentBouquet));

function selectBouquet(item, openDedication = false) {
  currentBouquet = item;
  const token = ++modelLoadToken;
  importedModelFrameRadius = null;
  if (activeModel) {
    scene.remove(activeModel);
    disposeModel(activeModel);
    activeModel = null;
  }

  setText("bouquet-name", item.name);
  setOptionalText("bouquet-description", "");
  const dedication = String(item.dedication ?? item.description ?? "").trim();
  bouquetDedicationButton.hidden = !dedication;
  if (openDedication) openBouquetDedication(item);

  if (!item.model) {
    setOptionalText("bouquet-description", "Este ramo no tiene un modelo GLB asignado.");
    return;
  }

  loader.load(
    item.model,
    (gltf) => {
      if (token !== modelLoadToken) {
        disposeModel(gltf.scene);
        return;
      }

      // Put the imported asset in a wrapper so scale, rotation and position
      // can be adjusted independently from the original GLB.
      const wrapper = new THREE.Group();
      const imported = gltf.scene;
      imported.updateMatrixWorld(true);
      wrapper.add(imported);
      wrapper.updateMatrixWorld(true);

      // Auto-fit every imported GLB: center its complete bounding box (X/Y/Z),
      // normalize its overall size, and frame it in the viewer. This prevents
      // bouquets with different origins, dimensions or pivots from appearing
      // cropped, off-center or disproportionately large.
      const bounds = new THREE.Box3().setFromObject(imported);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const largestDimension = Math.max(size.x, size.y, size.z) || 1;
      const targetDimension = (Number(item.fitScale) > 0 ? Number(item.fitScale) : 2.85);
      const fitScale = targetDimension / largestDimension;
      const userScale = Number(item.scale) > 0 ? Number(item.scale) : 1;

      imported.position.sub(center);
      wrapper.scale.setScalar(fitScale * userScale);
      wrapper.rotation.set(
        THREE.MathUtils.degToRad(Number(item.rotationX) || 0),
        THREE.MathUtils.degToRad(Number(item.rotationY) || 0),
        THREE.MathUtils.degToRad(Number(item.rotationZ) || 0)
      );
      wrapper.position.set(
        Number(item.offsetX) || 0,
        Number(item.offsetY) || 0,
        Number(item.offsetZ) || 0
      );

      // Improve material response for common downloaded GLB assets.
      imported.traverse((object) => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if ("envMapIntensity" in material) material.envMapIntensity = 1;
            material.needsUpdate = true;
          });
        }
      });

      activeModel = wrapper;
      scene.add(activeModel);
      wrapper.position.set(
        Number(item.offsetX) || 0,
        Number(item.offsetY) || 0,
        Number(item.offsetZ) || 0
      );

      // Compute a conservative sphere around the scaled model so it fits
      // vertically and horizontally, including on narrow/mobile viewports.
      const fittedBounds = new THREE.Box3().setFromObject(wrapper);
      const fittedSphere = fittedBounds.getBoundingSphere(new THREE.Sphere());
      importedModelFrameRadius = Math.max(fittedSphere.radius, 0.35);
      frameImportedModel(importedModelFrameRadius, true);
    },
    undefined,
    (error) => {
      if (token !== modelLoadToken) return;
      const reason = error?.message || String(error || "Error desconocido");
      console.error("No se pudo cargar el modelo 3D:", item.model, error);
      setOptionalText("bouquet-description", `No se pudo cargar el modelo (${reason}).`);
    }
  );
}
function renderBouquets() {
  const picker = $("bouquet-picker");
  const bouquets = data.bouquets || [];
  picker.innerHTML = "";
  picker.style.display = bouquets.length > 1 ? "flex" : "none";
  bouquets.forEach((item, index) => {
    const button = document.createElement("button");
    button.className = "bouquet-choice";
    button.textContent = item.name;
    button.addEventListener("click", () => {
      document.querySelectorAll(".bouquet-choice").forEach(b => b.classList.remove("active"));
      button.classList.add("active");
      selectBouquet(item, true);
    });
    picker.append(button);
    if (index === 0) { button.classList.add("active"); selectBouquet(item); }
  });
  if (!bouquets.length) {
    setText("bouquet-name", "Todavía no hay un ramo");
    setOptionalText("bouquet-description", "");
  }
}

try {
  init3D();
  renderBouquets();
} catch (error) {
  viewer.innerHTML = '<p style="padding:35px;text-align:center;color:var(--muted)">No se pudo iniciar la vista 3D. Comprueba tu conexión a internet y abre la página con un servidor local.</p>';
  console.error(error);
}
function animate() {
  requestAnimationFrame(animate);
  if (controls) controls.update();
  if (renderer) renderer.render(scene, camera);
}

document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => $(btn.dataset.close).close()));
document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); }));
if (window.ScrollReveal) ScrollReveal().reveal(".reveal", { distance: "22px", duration: 850, easing: "cubic-bezier(.2,.7,.2,1)", interval: 100, origin: "bottom", viewFactor: .12 });
