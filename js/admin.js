(() => {
const clone = obj => JSON.parse(JSON.stringify(obj));
let data = clone(window.SITE_CONTENT || {});
const pendingFiles = new Map();
const $ = id => document.getElementById(id);
const status = (message, type="") => { $("status").textContent=message; $("status").className="status "+type; };
let hasUnsavedChanges = false;
const markUnsaved = () => { hasUnsavedChanges=true; status("Hay cambios sin guardar. Pulsa «Guardar en carpeta del proyecto» o descarga el paquete completo."); };
window.addEventListener("beforeunload",event=>{if(!hasUnsavedChanges)return;event.preventDefault();event.returnValue="";});
const THEME_DEFAULTS = {
 background:"#fffdfc", surface:"#ffffff", softSurface:"#fff8fa",
 primary:"#bd7e95", primaryDark:"#a96882", secondary:"#b77b90",
 accent:"#e9a9ba", text:"#51434a", muted:"#927f87",
 border:"#f0dce3", viewerBackground:"#f9edf1", buttonText:"#ffffff"
};
data.theme = { ...THEME_DEFAULTS, ...(data.theme || {}) };
const themeFields = {
 themeBackground:"background", themeSurface:"surface", themeSoftSurface:"softSurface",
 themePrimary:"primary", themePrimaryDark:"primaryDark", themeSecondary:"secondary",
 themeAccent:"accent", themeText:"text", themeMuted:"muted", themeBorder:"border",
 themeViewerBackground:"viewerBackground", themeButtonText:"buttonText"
};
const themeVariables = {
 background:"--background", surface:"--surface", softSurface:"--soft-surface",
 primary:"--primary", primaryDark:"--primary-dark", secondary:"--secondary",
 accent:"--accent", text:"--text", muted:"--muted", border:"--border",
 viewerBackground:"--viewer-background", buttonText:"--button-text"
};
function applyThemePreview(){
 Object.entries(themeVariables).forEach(([key,variable])=>document.documentElement.style.setProperty(variable,data.theme[key]));
}
function syncThemeInputs(){
 Object.entries(themeFields).forEach(([id,key])=>{$(id).value=data.theme[key];});
 applyThemePreview();
}
syncThemeInputs();
Object.entries(themeFields).forEach(([id,key])=>$(id).addEventListener("input",event=>{
 data.theme[key]=event.target.value;
 applyThemePreview();
 markUnsaved();
}));
$("resetTheme").addEventListener("click",()=>{
 data.theme={...THEME_DEFAULTS};
 syncThemeInputs();
 hasUnsavedChanges=true;
 status("Se restauró la paleta original. Guarda los cambios para conservarla.","ok");
});
const safeName = name => (name || "archivo").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9.-]+/g,"-").replace(/^-+|-+$/g,"") || "archivo";
const uniqueFilename = name => `${Date.now()}-${Math.random().toString(36).slice(2,8)}-${safeName(name)}`;
const fields = {
 siteName:"siteName", navFlowers:"navigation.flowers", navMemories:"navigation.memories", navLetter:"navigation.letter",
 heroEyebrow:"hero.eyebrow", heroTitle:"hero.title", heroSubtitle:"hero.subtitle", heroButtonText:"hero.buttonText", heroNote:"hero.note",
 flowersEyebrow:"flowers.eyebrow", flowersTitle:"flowers.title", flowersDescription:"flowers.description",
 viewerHint:"flowers.viewerHint", bouquetLabel:"flowers.featuredLabel", flowersNote:"flowers.note",
 memoriesEyebrow:"memories.eyebrow", memoriesTitle:"memories.title", memoriesDescription:"memories.description",
 lettersEyebrow:"lettersEyebrow", lettersTitle:"lettersTitle", footerText:"footer"
};
data.photos=Array.isArray(data.photos)?data.photos:[];
data.albums=Array.isArray(data.albums)?data.albums:[];
data.bouquets=Array.isArray(data.bouquets)?data.bouquets:[];
data.bouquets.forEach(bouquet=>{
 if(typeof bouquet.dedication!=="string")bouquet.dedication=String(bouquet.description||"");
 delete bouquet.description;
});
if(!data.albums.length)data.albums.push({id:"recuerdos",name:"Nuestros recuerdos",letters:[]});
const hadLettersList=Array.isArray(data.letters);
data.letters=Array.isArray(data.letters)?data.letters:[];
if(!hadLettersList&&data.letter?.body){
 data.letters.push({id:"carta-anterior",title:data.letter.title||"Carta",date:data.letter.modalEyebrow||"",body:data.letter.body,albumId:""});
}
data.albums.forEach(album=>{
 if(!Array.isArray(album.letters))album.letters=[];
 album.letters.forEach(letter=>data.letters.push({...letter,albumId:letter.albumId||album.id}));
 album.letters=[];
});
data.navigation=data.navigation||{};
if(!data.navigation.letter||data.navigation.letter==="Una carta")data.navigation.letter="Cartas";
if(!data.lettersTitle)data.lettersTitle="Cartas";
if(!data.lettersEyebrow)data.lettersEyebrow="UNAS PALABRAS PARA TI";
data.photos.forEach(photo=>{if(!photo.albumId||!data.albums.some(album=>album.id===photo.albumId))photo.albumId=data.albums[0].id;if(typeof photo.note!=="string")photo.note="";});
// Serialize the edited admin data as the site's JavaScript configuration.
function makeContentJS(){
 return "window.SITE_CONTENT = " + JSON.stringify(data, null, 2) + ";\n";
}
function referencedPendingFiles(){
 const references = new Set([
  ...(data.photos || []).map(photo => photo.src),
  ...(data.bouquets || []).map(bouquet => bouquet.model)
 ]);
 return [...pendingFiles].filter(([path]) => references.has(path));
}
function crc32(bytes){
 let crc = 0xffffffff;
 for (const byte of bytes){
  crc ^= byte;
  for(let bit=0;bit<8;bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
 }
 return (crc ^ 0xffffffff) >>> 0;
}
function zipTimestamp(date = new Date()){
 const year = Math.max(1980, date.getFullYear());
 return {time:(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1), date:((year-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate()};
}
async function makeProjectZip(){
 const encoder = new TextEncoder();
 const entries = [{path:"js/content.js", bytes:encoder.encode(makeContentJS())}];
 for(const [src,item] of referencedPendingFiles()){
  entries.push({path:`assets/${item.folder}/${item.filename}`, bytes:new Uint8Array(await item.file.arrayBuffer())});
 }
 const chunks = [], central = [];
 let offset = 0;
 const stamp = zipTimestamp();
 const put16 = (view, at, n) => view.setUint16(at,n,true);
 const put32 = (view, at, n) => view.setUint32(at,n,true);
 for(const entry of entries){
  const name = encoder.encode(entry.path), crc = crc32(entry.bytes), size = entry.bytes.length;
  const local = new Uint8Array(30 + name.length), localView = new DataView(local.buffer);
  put32(localView,0,0x04034b50); put16(localView,4,20); put16(localView,6,0x0800);
  put16(localView,8,0); put16(localView,10,stamp.time); put16(localView,12,stamp.date);
  put32(localView,14,crc); put32(localView,18,size); put32(localView,22,size);
  put16(localView,26,name.length); put16(localView,28,0); local.set(name,30);
  chunks.push(local,entry.bytes);

  const record = new Uint8Array(46 + name.length), view = new DataView(record.buffer);
  put32(view,0,0x02014b50); put16(view,4,20); put16(view,6,20); put16(view,8,0x0800);
  put16(view,10,0); put16(view,12,stamp.time); put16(view,14,stamp.date);
  put32(view,16,crc); put32(view,20,size); put32(view,24,size);
  put16(view,28,name.length); put16(view,30,0); put16(view,32,0); put16(view,34,0);
  put16(view,36,0); put32(view,38,0); put32(view,42,offset); record.set(name,46);
  central.push(record); offset += local.length + size;
 }
 const centralSize = central.reduce((total,record)=>total+record.length,0);
 const end = new Uint8Array(22), endView = new DataView(end.buffer);
 put32(endView,0,0x06054b50); put16(endView,4,0); put16(endView,6,0);
 put16(endView,8,entries.length); put16(endView,10,entries.length);
 put32(endView,12,centralSize); put32(endView,16,offset); put16(endView,20,0);
 return new Blob([...chunks,...central,end],{type:"application/zip"});
}
async function verifyServedContent(savedPaths){
 const response=await fetch(`./js/content.js?verify=${Date.now()}`,{cache:"no-store"});
 if(!response.ok) throw new Error(`El servidor respondió ${response.status} al comprobar js/content.js.`);
 const source=(await response.text()).trim();
 const assignment=source.match(/^window\.SITE_CONTENT\s*=\s*([\s\S]*);\s*$/);
 if(!assignment) throw new Error("El servidor está entregando un js/content.js que no tiene el formato esperado.");
 const servedData=JSON.parse(assignment[1]);
 if(JSON.stringify(servedData)!==JSON.stringify(data)) return false;
 for(const assetPath of savedPaths){
  const assetResponse=await fetch(`${assetPath}?verify=${Date.now()}`,{method:"HEAD",cache:"no-store"});
  if(!assetResponse.ok) throw new Error(`La página no encuentra ${assetPath}.`);
 }
 return true;
}
function getPath(path){return path.split(".").reduce((o,k)=>o?.[k],data);}
function setPath(path,value){const bits=path.split(".");let o=data;bits.slice(0,-1).forEach(k=>{if(!o[k]||typeof o[k]!=="object")o[k]={};o=o[k];});o[bits.at(-1)]=value;}
Object.entries(fields).forEach(([id,path])=>{$(id).value=getPath(path)||"";$(id).addEventListener("input",e=>{setPath(path,e.target.value);markUnsaved();});});

function renderPhotos(){
 const list=$("photosList");list.innerHTML="";
 const addAlbum=$("newPhotoAlbum"),selectedAlbum=addAlbum.value;
 addAlbum.innerHTML="";
 const noAlbumOption=document.createElement("option");noAlbumOption.value="";noAlbumOption.textContent="Sin álbum";addAlbum.append(noAlbumOption);
 data.albums.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=item.name;addAlbum.append(option);});
 addAlbum.value=data.albums.some(item=>item.id===selectedAlbum)?selectedAlbum:(data.albums[0]?.id||"");
 const letterAlbum=$("newLetterAlbum"),selectedLetterAlbum=letterAlbum.value;
 if(letterAlbum){
  letterAlbum.innerHTML="";
  const noLetterAlbum=document.createElement("option");noLetterAlbum.value="";noLetterAlbum.textContent="Sin álbum";letterAlbum.append(noLetterAlbum);
  data.albums.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=item.name;letterAlbum.append(option);});
  letterAlbum.value=data.albums.some(item=>item.id===selectedLetterAlbum)?selectedLetterAlbum:"";
 }
 data.photos = data.photos || [];
 data.photos.forEach((p,i)=>{
  const box=document.createElement("div");box.className="item";
  const row=document.createElement("div");row.className="photo-row";
  const img=document.createElement("img");img.className="thumb";img.src=p.src;img.onerror=()=>img.style.opacity=".25";
  const info=document.createElement("div");info.innerHTML=`<strong></strong><div class="help"></div>`;
  info.querySelector("strong").textContent=p.caption||"Fotografía";
  info.querySelector(".help").textContent=p.src;
  row.append(img,info);
  const edit=document.createElement("div");edit.className="grid2";
  const caption=document.createElement("input");caption.value=p.caption||"";caption.placeholder="Título opcional";
  const date=document.createElement("input");date.value=p.date||"";date.placeholder="Fecha";
  const sticker=document.createElement("input");sticker.value=p.sticker||"";sticker.placeholder="Estampa";
  [caption,date,sticker].forEach((el,j)=>el.addEventListener("input",()=>{if(j===0)p.caption=el.value;if(j===1)p.date=el.value;if(j===2)p.sticker=el.value;markUnsaved();}));
  const album=document.createElement("select");
  const noAlbum=document.createElement("option");noAlbum.value="";noAlbum.textContent="Sin álbum";album.append(noAlbum);
  data.albums.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=item.name;album.append(option);});
  album.value=p.albumId||"";album.addEventListener("change",()=>{p.albumId=album.value;markUnsaved();});
  const note=document.createElement("textarea");note.value=p.note||"";note.placeholder="Cartita opcional para abrir con la foto";
  note.addEventListener("input",()=>{p.note=note.value;markUnsaved();});
  edit.append(caption,date,sticker,album,note);
  const del=document.createElement("button");del.className="btn danger";del.textContent="Eliminar";del.addEventListener("click",()=>{data.photos.splice(i,1);renderPhotos();markUnsaved();});
  box.append(row,edit,del);list.append(box);
 });
}
function renderBouquets(){
 const list=$("bouquetsList");list.innerHTML="";
 data.bouquets = data.bouquets || [];
 data.bouquets.forEach((b,i)=>{
  const box=document.createElement("div");box.className="item";
  const top=document.createElement("div");top.className="item-top";
  const title=document.createElement("strong");title.textContent=b.name||"Ramo";
  const del=document.createElement("button");del.className="btn danger";del.textContent="Eliminar";
  del.addEventListener("click",()=>{data.bouquets.splice(i,1);renderBouquets();markUnsaved();});
  top.append(title,del);

  const grid=document.createElement("div");grid.className="grid2";
  const makeField=(labelText,element)=>{
   const wrap=document.createElement("div");wrap.className="field";
   const label=document.createElement("label");label.textContent=labelText;
   wrap.append(label,element);return wrap;
  };
  const name=document.createElement("input");name.value=b.name||"";
  const desc=document.createElement("textarea");desc.value=b.dedication||"";desc.placeholder="Escribe una pequeña carta para este ramo";
  desc.style.minHeight="100px";
  name.addEventListener("input",()=>{b.name=name.value;title.textContent=b.name||"Ramo";markUnsaved();});
  desc.addEventListener("input",()=>{b.dedication=desc.value;markUnsaved();});
  grid.append(makeField("Nombre",name),makeField("Dedicatoria breve",desc));

  const path=document.createElement("input");path.value=b.model||"";path.placeholder="./assets/modelos/mi-ramo.glb";
  path.addEventListener("input",()=>{b.model=path.value.trim();markUnsaved();});
  box.append(top,grid,makeField("Ruta del modelo GLB",path));

  const replace=document.createElement("input");replace.type="file";replace.accept=".glb,model/gltf-binary";
  replace.addEventListener("change",()=>{
   const file=replace.files[0];if(!file)return;
   if(!file.name.toLowerCase().endsWith(".glb")){status("Selecciona un archivo .glb válido.","err");replace.value="";return;}
    const filename=uniqueFilename(file.name);
   b.model=`./assets/modelos/${filename}`;
   pendingFiles.set(b.model,{file,folder:"modelos",filename});
   path.value=b.model;
   hasUnsavedChanges=true;status(`Modelo seleccionado para «${b.name}». Guarda los cambios en la carpeta del proyecto.`,"ok");
  });
  box.append(makeField("Reemplazar / cargar archivo GLB",replace));

  const settings=document.createElement("div");settings.className="grid2";
  const numeric=(label,key,value,step="0.05")=>{
   const input=document.createElement("input");input.type="number";input.step=step;input.value=value??0;
   input.addEventListener("input",()=>{b[key]=Number(input.value);markUnsaved();});
   settings.append(makeField(label,input));
  };
  numeric("Escala adicional (1 = normal)", "scale", b.scale??1, "0.05");
  numeric("Rotación X (grados)", "rotationX", b.rotationX??0, "1");
  numeric("Rotación Y (grados)", "rotationY", b.rotationY??0, "1");
  numeric("Rotación Z (grados)", "rotationZ", b.rotationZ??0, "1");
  numeric("Posición X", "offsetX", b.offsetX??0, "0.05");
  numeric("Posición Y", "offsetY", b.offsetY??0, "0.05");
  numeric("Posición Z", "offsetZ", b.offsetZ??0, "0.05");
  box.append(settings);
  const note=document.createElement("p");note.className="help";
  note.textContent=b.model?"Modelo asignado. Se ajustará automáticamente al visor; puedes afinar escala, rotación y posición.":"Todavía no tiene un GLB asignado.";
  box.append(note);list.append(box);
 });
}
function renderLetters(){
 const list=$("lettersList");list.innerHTML="";
 data.letters.forEach((letter,index)=>{
  const box=document.createElement("div");box.className="item";
  const top=document.createElement("div");top.className="item-top";
  const heading=document.createElement("strong");heading.textContent=letter.title||"Carta sin título";
  const remove=document.createElement("button");remove.type="button";remove.className="btn danger";remove.textContent="Eliminar carta";
  remove.addEventListener("click",()=>{data.letters.splice(index,1);renderLetters();renderAlbums();markUnsaved();});
  top.append(heading,remove);
  const title=document.createElement("input");title.value=letter.title||"";title.placeholder="Título de la carta";
  const date=document.createElement("input");date.value=letter.date||"";date.placeholder="Fecha o detalle (opcional)";
  const body=document.createElement("textarea");body.value=letter.body||"";body.placeholder="Escribe la carta";
  body.style.minHeight="130px";
  const album=document.createElement("select");
  const noAlbum=document.createElement("option");noAlbum.value="";noAlbum.textContent="Sin álbum";album.append(noAlbum);
  data.albums.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=item.name;album.append(option);});
  album.value=letter.albumId||"";
  title.addEventListener("input",()=>{letter.title=title.value;heading.textContent=title.value||"Carta sin título";markUnsaved();});
  date.addEventListener("input",()=>{letter.date=date.value;markUnsaved();});
  body.addEventListener("input",()=>{letter.body=body.value;markUnsaved();});
  album.addEventListener("change",()=>{letter.albumId=album.value;renderAlbums();markUnsaved();});
  const fields=document.createElement("div");fields.className="grid2";fields.append(title,date);
  box.append(top,fields,body,album);list.append(box);
 });
}
renderLetters();
function renderAlbums(){
 const list=$("albumsList");list.innerHTML="";
 data.albums.forEach((album,index)=>{
  const box=document.createElement("div");box.className="item album-admin-item";
  const top=document.createElement("div");top.className="item-top";
  const name=document.createElement("input");name.value=album.name||"";name.placeholder="Nombre del álbum";
  name.addEventListener("input",()=>{album.name=name.value;renderPhotos();markUnsaved();});
  const del=document.createElement("button");del.className="btn danger";del.textContent="Eliminar álbum";
  del.addEventListener("click",()=>{
   const hasPhotos=data.photos.some(photo=>photo.albumId===album.id);
   const hasLetters=data.letters.some(letter=>letter.albumId===album.id);
   if(hasPhotos||hasLetters){status("Mueve o elimina primero las fotos y cartas asignadas a este álbum.","err");return;}
   data.albums.splice(index,1);renderAlbums();renderPhotos();renderLetters();markUnsaved();
  });
  top.append(name,del);box.append(top);list.append(box);
 });
}
renderPhotos();renderBouquets();
renderAlbums();

$("addPhoto").addEventListener("click",()=>{
 const file=$("newPhotoFile").files[0];if(!file){status("Selecciona primero un archivo de imagen.","err");return;}
 if(!file.type.startsWith("image/")){status("El archivo seleccionado no parece ser una imagen válida.","err");return;}
 const filename=uniqueFilename(file.name);
 const src=`./assets/fotos/${filename}`;
 pendingFiles.set(src,{file,folder:"fotos",filename});
 data.photos.push({src,caption:$("newPhotoCaption").value,date:$("newPhotoDate").value,sticker:$("newPhotoSticker").value||"♡",alt:$("newPhotoCaption").value||"Fotografía",albumId:$("newPhotoAlbum").value,note:$("newPhotoNote").value});
 $("newPhotoFile").value="";$("newPhotoCaption").value="";$("newPhotoDate").value="";$("newPhotoNote").value="";renderPhotos();
 hasUnsavedChanges=true;status("Fotografía añadida. Recuerda guardar los cambios en la carpeta del proyecto.","ok");
});
$("addAlbum").addEventListener("click",()=>{
 const name=$("newAlbumName").value.trim();
 if(!name){status("Escribe un nombre para el álbum.","err");return;}
 const id=`${safeName(name)||"album"}-${Date.now()}`;
 data.albums.push({id,name,letters:[]});
 $("newAlbumName").value="";
 renderAlbums();renderPhotos();renderLetters();markUnsaved();
});
$('addLetter').addEventListener("click",()=>{
 const title=$("newLetterTitle").value.trim();
 const body=$("newLetterBody").value.trim();
 if(!title){status("Escribe un título para la carta.","err");return;}
 if(!body){status("Escribe el contenido de la carta.","err");return;}
 data.letters.push({id:`carta-${Date.now()}`,title,date:$("newLetterDate").value.trim(),body,albumId:$("newLetterAlbum").value||""});
 $("newLetterTitle").value="";$("newLetterDate").value="";$("newLetterBody").value="";
 renderLetters();renderAlbums();markUnsaved();
});
$("addBouquet").addEventListener("click",()=>{
 const name=$("newBouquetName").value.trim();if(!name){status("Escribe un nombre para el ramo.","err");return;}
 const file=$("newModelFile").files[0];
 if(!file){status("Selecciona un modelo .GLB para agregar el ramo.","err");return;}
 if(!file.name.toLowerCase().endsWith(".glb")){status("El archivo debe tener formato .GLB.","err");return;}
 const filename=uniqueFilename(file.name);
 const model=`./assets/modelos/${filename}`;
 const b={
  id:safeName(name)+"-"+Date.now(),name,dedication:$("newBouquetDedication").value,
  petal:$("newPetal").value,center:$("newCenter").value,leaf:$("newLeaf").value,
  wrap:$("newWrap").value,ribbon:$("newRibbon").value,
  model,scale:1,rotationX:0,rotationY:0,rotationZ:0,offsetX:0,offsetY:0,offsetZ:0
 };
 pendingFiles.set(model,{file,folder:"modelos",filename});
 data.bouquets.push(b);
 $("newBouquetName").value="";$("newBouquetDedication").value="";$("newModelFile").value="";
 renderBouquets();
 hasUnsavedChanges=true;status("Ramo GLB añadido. Guarda los cambios en la carpeta del proyecto.","ok");
});
$("downloadConfig").addEventListener("click",async()=>{
 try{
  const blob=await makeProjectZip();
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;link.download="nuestro-universo-actualizacion.zip";
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  hasUnsavedChanges=false;
  const files=referencedPendingFiles().length;
  status(`Se descargó el paquete completo con js/content.js y ${files} archivo(s) multimedia nuevo(s). Descomprímelo sobre la carpeta del proyecto y conserva las carpetas internas.`,"ok");
 }catch(err){status("No se pudo crear el paquete ZIP: "+err.message,"err");}
});
$("saveFolder").addEventListener("click",async()=>{
 if(!window.showDirectoryPicker){status("El guardado directo no está disponible aquí. Usa «Descargar paquete completo (.zip)» para guardar la configuración y todos los archivos nuevos juntos.","err");return;}
 try{
  const dir=await window.showDirectoryPicker({mode:"readwrite"});
  try{await dir.getFileHandle("index.html");}
  catch{throw new Error("La carpeta seleccionada no parece ser la raíz del proyecto: no se encontró index.html.");}
  const saved=[];
  for(const [src,item] of referencedPendingFiles()){
   try{
    const assetDir=await dir.getDirectoryHandle("assets",{create:true});
    const sub=await assetDir.getDirectoryHandle(item.folder,{create:true});
    const fh=await sub.getFileHandle(item.filename,{create:true});
    const w=await fh.createWritable();await w.write(item.file);await w.close();
    saved.push(src);
   }catch(error){throw new Error(`No se pudo guardar ${item.filename}: ${error.message}`);}
  }
  const jsDir=await dir.getDirectoryHandle("js",{create:true});
  const fileHandle=await jsDir.getFileHandle("content.js",{create:true});
  const writable=await fileHandle.createWritable();await writable.write(makeContentJS());await writable.close();
  saved.forEach(path=>pendingFiles.delete(path));
  hasUnsavedChanges=false;
  try{
   const matches=await verifyServedContent(saved);
   if(matches) status(`Guardado y verificado: la página abierta sirve la configuración y los ${saved.length} archivo(s) multimedia. Recarga la página principal.`,"ok");
   else status("Los cambios sí se escribieron en la carpeta seleccionada, pero la página abierta sigue leyendo otro js/content.js. Elige la carpeta que sirve esta página. Si estás en GitHub Pages, debes subir los archivos guardados al repositorio para publicar los cambios.","err");
  }catch(error){
   status(`Se escribieron js/content.js y ${saved.length} archivo(s) multimedia, pero no pude verificar el sitio abierto (${error.message}). Confirma que elegiste la misma carpeta que usa el servidor.`,"err");
  }
 }catch(err){if(err.name==="AbortError")status("Guardado cancelado.");else status("No se pudo completar el guardado: "+err.message,"err");}
});
})();
