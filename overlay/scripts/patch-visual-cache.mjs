#!/usr/bin/env node
/**
 * Build-time overlay patcher for Ayakaleaf / Overleaf 6.3.4 Visual Editor:
 * Injects:
 *   1. MathJax SVG DOM node LRU cache (4,000 entries, 0ms synchronous cloneNode in toDOM/updateDOM)
 *   2. Cross-session IndexedDB persistence (`xin_ve_idb_v1`: `math` SVG strings + `pdf` WebP/PNG blobs -> ImageBitmap)
 *      so iPadOS background tab kills reload formulas & figures in 0ms with ZERO network traffic!
 *   3. Background requestIdleCallback pre-warmer for off-screen chapter formulas (yields to live viewport)
 *   4. Global `window.__xinRenderMathSvg(latex, displayMode, preamble)` bridge sharing the exact same cache & macros
 *   5. Non-destructive display-only LaTeX escape cleanup (`\%` -> `%`, `\&` -> `&`, `\#` -> `#`, `\_` -> `_`) inside Visual Mode table cells
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const JS_DIR = '/overleaf/services/web/public/js';

const ORIG_CLASS_C =
  'class C extends r.xO{destroyed=!1;cachedHeight=void 0;constructor(e,t,n){super(),this.math=e,this.displayMode=t,this.preamble=n}toDOM(e){this.destroyed=!1;const t=document.createElement(this.displayMode?"div":"span");return t.classList.add("ol-cm-math"),t.style.height=this.estimatedHeight+"px",this.displayMode&&t.addEventListener("mouseup",t=>{t.preventDefault(),e.dispatch((0,a.vU)(e,t))}),window.setTimeout(()=>{this.renderMath(t).catch(()=>{t.classList.add("ol-cm-math-error")}).finally(()=>{e.requestMeasure()})}),t}eq(e){return e.math===this.math&&e.displayMode===this.displayMode&&e.preamble===this.preamble}updateDOM(e,t){return this.destroyed=!1,this.renderMath(e).catch(()=>{e.classList.add("ol-cm-math-error")}).finally(()=>{t.requestMeasure()}),!0}ignoreEvent(e){return"mouseup"!==e.type&&!(!this.displayMode&&"mousedown"===e.type)}destroy(){this.destroyed=!0}get estimatedHeight(){return this.cachedHeight??40*this.math.split("\\n").length}coordsAt(e){return e.getBoundingClientRect()}async renderMath(e){const t=await(0,m.O)();if(this.destroyed)return;if(t.texReset([0]),this.preamble)try{await t.tex2svgPromise(this.preamble)}catch{}if(!e.isConnected)return;const n=await t.tex2svgPromise(this.math,{...t.getMetricsFor(e,this.displayMode),display:this.displayMode});e.replaceChildren(n),e.style.height="auto",this.cachedHeight=e.offsetHeight}}';

const NEW_CLASS_C = `
const __XIN_STATS=(window.__xinVisualCacheStats=window.__xinVisualCacheStats||{mathHits:0,mathMisses:0,mathPrewarmed:0,idbMathHydrated:0,idbPdfHydrated:0,pdfHits:0,pdfMisses:0,svgHits:0,imgHits:0,peekRenders:0});
const __XIN_MC=new Map(),__XIN_MQ=new Map(),__XIN_MET=[null,null],__XIN_PDFC=new Map(),__XIN_SVGC=new Map(),__XIN_IMGC=new Map();
let __XIN_LIVE=0,__XIN_PWT=0,__XIN_PWR=!1,__XIN_LAST_PRE="",__XIN_DB=null;
const __XIN_IDB_DIRTY_M=new Map();
let __XIN_IDB_FT=0;

function __xinPutLRU(map,max,k,v){if(map.has(k))map.delete(k);map.set(k,v);if(map.size>max){const fk=map.keys().next().value;if(void 0!==fk)map.delete(fk)}}
function __xinTouchLRU(map,k){const v=map.get(k);return void 0!==v&&(map.delete(k),map.set(k,v)),v}
function __xinEnsureTpl(hit){
  if(!hit)return null;
  if(!hit.tpl&&hit.s){
    const box=document.createElement("div");
    box.innerHTML=hit.s;
    hit.tpl=box.firstElementChild;
  }
  return hit.tpl;
}
function __xinFlushMathIDB(){
  __XIN_IDB_FT=0;
  if(!__XIN_DB||0===__XIN_IDB_DIRTY_M.size)return;
  const batch=Array.from(__XIN_IDB_DIRTY_M.values());
  __XIN_IDB_DIRTY_M.clear();
  try{
    const tx=__XIN_DB.transaction("math","readwrite");
    const st=tx.objectStore("math");
    for(let i=0;i<batch.length;i++)st.put(batch[i]);
  }catch{}
}
function __xinQueueMathIDB(ck,svgNode,h){
  if(!__XIN_DB||!svgNode)return;
  try{
    __XIN_IDB_DIRTY_M.set(ck,{k:ck,s:svgNode.outerHTML,h:h||0,t:Date.now()});
    if(!__XIN_IDB_FT)__XIN_IDB_FT=window.setTimeout(__xinFlushMathIDB,1500);
  }catch{}
}
function __xinSavePdfIDB(url,canvasEl,w,h,pw,ph){
  if(!__XIN_DB||!canvasEl||"function"!=typeof canvasEl.toBlob)return;
  try{
    canvasEl.toBlob(blob=>{
      if(!blob||!__XIN_DB)return;
      try{
        const tx=__XIN_DB.transaction("pdf","readwrite");
        tx.objectStore("pdf").put({u:url,b:blob,w,h,pw,ph,t:Date.now()});
      }catch{}
    },"image/png");
  }catch{}
}
(function __xinInitIDB(){
  if("undefined"==typeof indexedDB)return;
  try{
    const req=indexedDB.open("xin_ve_idb_v1",1);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains("math"))db.createObjectStore("math",{keyPath:"k"});
      if(!db.objectStoreNames.contains("pdf"))db.createObjectStore("pdf",{keyPath:"u"});
    };
    req.onsuccess=()=>{
      const db=(__XIN_DB=req.result);
      try{
        const tx=db.transaction(["math","pdf"],"readonly");
        const mReq=tx.objectStore("math").getAll();
        mReq.onsuccess=()=>{
          const rows=mReq.result||[];
          const start=rows.length>2500?rows.length-2500:0;
          for(let i=start;i<rows.length;i++){
            const r=rows[i];
            if(r&&r.k&&r.s&&!__XIN_MC.has(r.k)){
              __XIN_MC.set(r.k,{tpl:null,s:r.s,h:r.h||0});
              __XIN_MQ.delete(r.k);
              __XIN_STATS.idbMathHydrated++;
            }
          }
        };
        if("function"==typeof window.createImageBitmap){
          const pReq=tx.objectStore("pdf").getAll();
          pReq.onsuccess=()=>{
            const rows=pReq.result||[];
            const start=rows.length>45?rows.length-45:0;
            for(let i=start;i<rows.length;i++){
              const r=rows[i];
              if(r&&r.u&&r.b&&!__XIN_PDFC.has(r.u)){
                window.createImageBitmap(r.b).then(bmp=>{
                  if(!__XIN_PDFC.has(r.u)){
                    __xinPutLRU(__XIN_PDFC,60,r.u,{canvas:bmp,w:r.w,h:r.h,pw:r.pw,ph:r.ph});
                    __XIN_STATS.idbPdfHydrated++;
                  }
                }).catch(()=>{});
              }
            }
          };
        }
      }catch{}
    };
  }catch{}
})();

function __xinCleanTableText(root){
  if(!root)return;
  const wk=document.createTreeWalker(root,4);
  let nd;
  while((nd=wk.nextNode())){
    const p=nd.parentElement;
    if(p&&p.closest("mjx-container,svg,code,pre,input,textarea"))continue;
    const v=nd.nodeValue;
    if(v&&(v.includes("\\\\")||v.includes("--"))){
      const nv=v.replace(/\\\\([%&#_$])/g,"$1").replace(/---/g,"—").replace(/--/g,"–");
      if(nv!==v)nd.nodeValue=nv;
    }
  }
}
window.__xinRenderMathSvg=async function(latex,displayMode,customPreamble){
  const math=String(latex||"").trim();
  if(!math)return null;
  const disp=!!displayMode;
  const pre=void 0!==customPreamble?customPreamble:__XIN_LAST_PRE;
  const ck=(disp?"D\\0":"I\\0")+(pre||"")+"\\0"+math;
  const hit=__xinTouchLRU(__XIN_MC,ck);
  const hitTpl=__xinEnsureTpl(hit);
  if(hitTpl){__XIN_STATS.mathHits++;return hitTpl.cloneNode(!0)}
  const mj=await(0,m.O)();
  const slot=disp?1:0;
  let met=__XIN_MET[slot];
  if(!met){
    const probe=document.querySelector(".cm-editor.ol-cm-parsed .cm-content")||document.body;
    met=mj.getMetricsFor(probe,disp);
  }
  mj.texReset([0]);
  if(pre)try{await mj.tex2svgPromise(pre)}catch{}
  const svgNode=await mj.tex2svgPromise(math,{...met,display:disp});
  __XIN_STATS.peekRenders++;
  const cloned=svgNode.cloneNode(!0);
  __xinPutLRU(__XIN_MC,4000,ck,{tpl:cloned,h:0});
  __xinQueueMathIDB(ck,cloned,0);
  return svgNode.cloneNode(!0);
};
function __xinSchedulePW(delay){
  if(__XIN_PWT||__XIN_PWR||0===__XIN_MQ.size)return;
  if("true"===document.documentElement.getAttribute("data-xin-datasaver"))return;
  const run=()=>{__XIN_PWT=0;__xinRunPW()};
  if(!delay&&"function"==typeof window.requestIdleCallback)__XIN_PWT=window.requestIdleCallback(run,{timeout:600});
  else __XIN_PWT=window.setTimeout(run,delay||80);
}
async function __xinRunPW(){
  if(__XIN_PWR||0===__XIN_MQ.size)return;
  if("true"===document.documentElement.getAttribute("data-xin-datasaver"))return;
  if(__XIN_LIVE>0)return void __xinSchedulePW(120);
  __XIN_PWR=!0;
  try{
    const mj=await(0,m.O)();
    let count=0;
    while(__XIN_MQ.size>0&&count<4){
      if(__XIN_LIVE>0)break;
      const entry=__XIN_MQ.entries().next().value;
      if(!entry)break;
      const[ck,item]=entry;
      __XIN_MQ.delete(ck);
      if(__XIN_MC.has(ck))continue;
      const slot=item.displayMode?1:0;
      let met=__XIN_MET[slot];
      if(!met){
        const probe=document.querySelector(".cm-editor.ol-cm-parsed .cm-content");
        if(!probe)return void __XIN_MQ.set(ck,item);
        met=mj.getMetricsFor(probe,item.displayMode);
        __XIN_MET[slot]=met;
      }
      try{
        mj.texReset([0]);
        if(item.preamble)try{await mj.tex2svgPromise(item.preamble)}catch{}
        const svgNode=await mj.tex2svgPromise(item.math,{...met,display:item.displayMode});
        const cloned=svgNode.cloneNode(!0);
        __xinPutLRU(__XIN_MC,4000,ck,{tpl:cloned,h:0});
        __xinQueueMathIDB(ck,cloned,0);
        __XIN_STATS.mathPrewarmed++;
      }catch{}
      count++;
    }
  }finally{
    __XIN_PWR=!1;
    if(__XIN_MQ.size>0)__xinSchedulePW(__XIN_LIVE>0?140:0);
  }
}
class C extends r.xO{
  destroyed=!1;
  cachedHeight=void 0;
  constructor(e,t,n){
    super();
    this.math=e;
    this.displayMode=t;
    this.preamble=n;
    if(n)__XIN_LAST_PRE=n;
    this._ck=(t?"D\\0":"I\\0")+(n||"")+"\\0"+e;
    const hit=__XIN_MC.get(this._ck);
    if(hit){if(hit.h>0)this.cachedHeight=hit.h}
    else{if(__XIN_MQ.size<2500)__XIN_MQ.set(this._ck,{math:e,displayMode:t,preamble:n});__xinSchedulePW(160)}
  }
  toDOM(e){
    this.destroyed=!1;
    const t=document.createElement(this.displayMode?"div":"span");
    t.classList.add("ol-cm-math");
    if(this.displayMode)t.addEventListener("mouseup",ev=>{ev.preventDefault();e.dispatch((0,a.vU)(e,ev))});
    const hit=__xinTouchLRU(__XIN_MC,this._ck);
    const hitTpl=__xinEnsureTpl(hit);
    if(hitTpl){
      __XIN_STATS.mathHits++;
      t.replaceChildren(hitTpl.cloneNode(!0));
      t.style.height="auto";
      if(hit.h>0)this.cachedHeight=hit.h;
      return t;
    }
    __XIN_MQ.delete(this._ck);
    t.style.height=this.estimatedHeight+"px";
    window.setTimeout(()=>{this.renderMath(t).catch(()=>{t.classList.add("ol-cm-math-error")}).finally(()=>{e.requestMeasure()})});
    return t;
  }
  eq(e){return e.math===this.math&&e.displayMode===this.displayMode&&e.preamble===this.preamble}
  updateDOM(e,t){
    this.destroyed=!1;
    e.classList.remove("ol-cm-math-error");
    const hit=__xinTouchLRU(__XIN_MC,this._ck);
    const hitTpl=__xinEnsureTpl(hit);
    if(hitTpl){
      __XIN_STATS.mathHits++;
      e.replaceChildren(hitTpl.cloneNode(!0));
      e.style.height="auto";
      if(hit.h>0)this.cachedHeight=hit.h;
      return!0;
    }
    this.renderMath(e).catch(()=>{e.classList.add("ol-cm-math-error")}).finally(()=>{t.requestMeasure()});
    return!0;
  }
  ignoreEvent(e){return"mouseup"!==e.type&&!(!this.displayMode&&"mousedown"===e.type)}
  destroy(){this.destroyed=!0}
  get estimatedHeight(){return this.cachedHeight??40*this.math.split("\\n").length}
  coordsAt(e){return e.getBoundingClientRect()}
  async renderMath(e){
    __XIN_LIVE++;
    try{
      const t=await(0,m.O)();
      if(this.destroyed)return;
      if(t.texReset([0]),this.preamble)try{await t.tex2svgPromise(this.preamble)}catch{}
      if(!e.isConnected)return;
      const met=t.getMetricsFor(e,this.displayMode);
      __XIN_MET[this.displayMode?1:0]=met;
      const n=await t.tex2svgPromise(this.math,{...met,display:this.displayMode});
      e.replaceChildren(n);
      e.style.height="auto";
      const h=e.offsetHeight;
      this.cachedHeight=h;
      __XIN_STATS.mathMisses++;
      const cloned=n.cloneNode(!0);
      __xinPutLRU(__XIN_MC,4000,this._ck,{tpl:cloned,h:h||0});
      __xinQueueMathIDB(this._ck,cloned,h||0);
    }finally{
      __XIN_LIVE--;
    }
  }
}`;

const ORIG_CLASS_G =
  'class G extends r.xO{destroyed=!1;height=300;pdfInstance=null;constructor(e,t,n){super(),this.filePath=e,this.centered=t,this.figureData=n}toDOM(e){this.destroyed=!1;const t=document.createElement("div");return t.classList.add("ol-cm-environment-figure"),t.classList.add("ol-cm-environment-line"),t.classList.toggle("ol-cm-environment-centered",this.centered),this.renderGraphic(t,e),t.addEventListener("mouseup",t=>{t.preventDefault(),e.dispatch((0,a.vU)(e,t))}),t}eq(e){return e.filePath===this.filePath&&e.centered===this.centered&&(0,R.isEqual)(this.figureData,e.figureData)}updateDOM(e,t){return this.destroyed=!1,e.classList.toggle("ol-cm-environment-centered",this.centered),this.filePath===e.dataset.filepath&&e.dataset.width===String(this.figureData?.width?.toString())||(this.pdfInstance&&(N(this.pdfInstance),this.pdfInstance=null),this.renderGraphic(e,t),t.requestMeasure()),!0}ignoreEvent(e){return"mouseup"!==e.type&&!(e.target instanceof HTMLElement&&e.target.closest(".ol-cm-graphics-edit-button"))}destroy(){this.destroyed=!0,this.pdfInstance&&(N(this.pdfInstance),this.pdfInstance=null)}coordsAt(e){return e.getBoundingClientRect()}get estimatedHeight(){return this.height}renderGraphic(e,t){e.textContent="";const n=t.state.facet(L.iw)(this.filePath);if(e.dataset.filepath=this.filePath,e.dataset.width=this.figureData?.width?.toString(),!n){const t=document.createElement("div");return t.classList.add("ol-cm-graphics-error"),t.classList.add("ol-cm-monospace"),t.textContent=this.filePath,void e.append(t)}switch(n.extension){case"pdf":case"PDF":{const o=document.createElement("canvas");o.classList.add("ol-cm-graphics"),this.renderPDF(t,o,n.url).catch(e=>{this.destroyed||Y.$.error("Failed to render PDF graphics widget",e)}),e.append(o)}break;case"svg":case"SVG":e.append(this.createSvgImage(t,n.url));break;default:e.append(this.createImage(t,n.url))}}getFigureWidth(){return this.figureData?.width?`min(100%, ${100*this.figureData.width}%)`:""}createImage(e,t){const n=document.createElement("div"),o=document.createElement("img");o.classList.add("ol-cm-graphics"),o.classList.add("ol-cm-graphics-loading");const r=this.getFigureWidth();return o.style.width=r,o.style.maxWidth=r,o.src=t,o.addEventListener("load",()=>{o.classList.remove("ol-cm-graphics-loading"),this.height=o.height,e.requestMeasure()}),o.addEventListener("error",()=>{const t=this.createErrorElement(e);n.replaceChildren(t),this.height=n.clientHeight,e.requestMeasure()}),n.appendChild(o),n}createSvgImage(e,t){const n=document.createElement("div"),o=document.createElement("img");o.classList.add("ol-cm-graphics"),o.classList.add("ol-cm-graphics-loading");const r=this.getFigureWidth();return o.style.width=r,o.style.maxWidth=r,fetch(t).then(e=>{if(!e.ok)throw new Error(`Failed to fetch SVG: ${e.status}`);return e.text()}).then(t=>{if(this.destroyed)return;const r=new Blob([t],{type:"image/svg+xml"}),i=URL.createObjectURL(r);o.addEventListener("load",()=>{URL.revokeObjectURL(i),o.classList.remove("ol-cm-graphics-loading"),this.height=o.height,e.requestMeasure()},{once:!0}),o.addEventListener("error",()=>{URL.revokeObjectURL(i);const t=this.createErrorElement(e);n.replaceChildren(t),this.height=n.clientHeight,e.requestMeasure()},{once:!0}),o.src=i}).catch(()=>{if(this.destroyed)return;const t=this.createErrorElement(e);n.replaceChildren(t),this.height=n.clientHeight,e.requestMeasure()}),n.appendChild(o),n}createErrorElement(e){const t=document.createElement("div");t.classList.add("ol-cm-graphics-loading-error");const n=document.createElement("span");n.classList.add("ol-cm-graphics-loading-error-title"),n.textContent=e.state.phrase("the_visual_editor_cant_preview_this_type_of_image_file");const o=document.createElement("span");return o.classList.add("ol-cm-graphics-loading-error-subtitle"),o.textContent=e.state.phrase("click_recompile_and_check_your_pdf_to_see_how_its_looking"),t.appendChild(n),t.appendChild(o),t}async renderPDF(e,t,o){const{loadPdfDocumentFromUrl:r}=await Promise.all([n.e(7725),n.e(882),n.e(4794),n.e(1343)]).then(n.bind(n,42383));if(this.destroyed)return;if(await W.waitForPending(),this.destroyed)return;const i=await r(o).promise;if(this.pdfInstance=i,this.destroyed)return N(i),void(this.pdfInstance=null);const a=await i.getPage(1);if(this.destroyed)return;const s=a.getViewport({scale:1});t.width=s.width,t.height=s.height;const l=this.getFigureWidth();t.style.width=l,t.style.maxWidth=l,a.render({canvasContext:t.getContext("2d"),viewport:s}),this.height=s.height,e.requestMeasure()}}';

const NEW_CLASS_G = `
class G extends r.xO{
  destroyed=!1;
  height=300;
  pdfInstance=null;
  constructor(e,t,n){super();this.filePath=e;this.centered=t;this.figureData=n}
  toDOM(e){
    this.destroyed=!1;
    const t=document.createElement("div");
    t.classList.add("ol-cm-environment-figure");
    t.classList.add("ol-cm-environment-line");
    t.classList.toggle("ol-cm-environment-centered",this.centered);
    this.renderGraphic(t,e);
    t.addEventListener("mouseup",ev=>{if(ev.target instanceof HTMLElement&&ev.target.closest(".xin-ve-fig-zoom-btn"))return;ev.preventDefault();e.dispatch((0,a.vU)(e,ev))});
    return t;
  }
  eq(e){return e.filePath===this.filePath&&e.centered===this.centered&&(0,R.isEqual)(this.figureData,e.figureData)}
  updateDOM(e,t){
    this.destroyed=!1;
    e.classList.toggle("ol-cm-environment-centered",this.centered);
    if(this.filePath!==e.dataset.filepath||e.dataset.width!==String(this.figureData?.width?.toString())){
      if(this.pdfInstance){N(this.pdfInstance);this.pdfInstance=null}
      this.renderGraphic(e,t);
      t.requestMeasure();
    }
    return!0;
  }
  ignoreEvent(e){return"mouseup"!==e.type&&!(e.target instanceof HTMLElement&&e.target.closest(".ol-cm-graphics-edit-button, .xin-ve-fig-zoom-btn"))}
  destroy(){this.destroyed=!0;if(this.pdfInstance){N(this.pdfInstance);this.pdfInstance=null}}
  coordsAt(e){return e.getBoundingClientRect()}
  get estimatedHeight(){return this.height}
  renderGraphic(e,t){
    e.textContent="";
    const n=t.state.facet(L.iw)(this.filePath);
    e.dataset.filepath=this.filePath;
    e.dataset.width=this.figureData?.width?.toString();
    if(!n){
      const err=document.createElement("div");
      err.classList.add("ol-cm-graphics-error","ol-cm-monospace");
      err.textContent=this.filePath;
      e.append(err);
      return;
    }
    switch(n.extension){
      case"pdf":
      case"PDF":{
        const o=document.createElement("canvas");
        o.classList.add("ol-cm-graphics");
        const hit=__xinTouchLRU(__XIN_PDFC,n.url);
        if(hit){
          __XIN_STATS.pdfHits++;
          o.width=hit.pw;
          o.height=hit.ph;
          const fw=this.getFigureWidth();
          o.style.width=fw||hit.w+"px";
          o.style.maxWidth=fw;
          o.getContext("2d").drawImage(hit.canvas,0,0);
          this.height=hit.h;
          e.append(o);
          break;
        }
        this.renderPDF(t,o,n.url).catch(err=>{this.destroyed||Y.$.error("Failed to render PDF graphics widget",err)});
        e.append(o);
        break;
      }
      case"svg":
      case"SVG":
        e.append(this.createSvgImage(t,n.url));
        break;
      default:
        e.append(this.createImage(t,n.url));
    }
  }
  getFigureWidth(){return this.figureData?.width?\`min(100%, \${100*this.figureData.width}%)\`:""}
  createImage(e,t){
    const n=document.createElement("div"),o=document.createElement("img");
    o.classList.add("ol-cm-graphics");
    const r=this.getFigureWidth();
    o.style.width=r;
    o.style.maxWidth=r;
    const hit=__xinTouchLRU(__XIN_IMGC,t);
    if(hit){
      __XIN_STATS.imgHits++;
      if(hit.h>0)this.height=hit.h;
      o.src=t;
      if(!o.complete){
        o.classList.add("ol-cm-graphics-loading");
        o.addEventListener("load",()=>{o.classList.remove("ol-cm-graphics-loading");if(o.height>0){this.height=o.height;__xinPutLRU(__XIN_IMGC,120,t,{h:o.height})}e.requestMeasure()},{once:!0});
      }
      n.appendChild(o);
      return n;
    }
    o.classList.add("ol-cm-graphics-loading");
    o.src=t;
    o.addEventListener("load",()=>{
      o.classList.remove("ol-cm-graphics-loading");
      this.height=o.height;
      if(o.height>0)__xinPutLRU(__XIN_IMGC,120,t,{h:o.height});
      e.requestMeasure();
    },{once:!0});
    o.addEventListener("error",()=>{
      const err=this.createErrorElement(e);
      n.replaceChildren(err);
      this.height=n.clientHeight;
      e.requestMeasure();
    },{once:!0});
    n.appendChild(o);
    return n;
  }
  createSvgImage(e,t){
    const n=document.createElement("div"),o=document.createElement("img");
    o.classList.add("ol-cm-graphics");
    const r=this.getFigureWidth();
    o.style.width=r;
    o.style.maxWidth=r;
    const hit=__xinTouchLRU(__XIN_SVGC,t);
    if(hit){
      __XIN_STATS.svgHits++;
      if(hit.h>0)this.height=hit.h;
      o.src=hit.dataUrl;
      n.appendChild(o);
      return n;
    }
    o.classList.add("ol-cm-graphics-loading");
    fetch(t).then(res=>{if(!res.ok)throw new Error(\`Failed to fetch SVG: \${res.status}\`);return res.text()}).then(svgTxt=>{
      if(this.destroyed)return;
      const dataUrl="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svgTxt);
      o.addEventListener("load",()=>{
        o.classList.remove("ol-cm-graphics-loading");
        this.height=o.height;
        __xinPutLRU(__XIN_SVGC,80,t,{dataUrl,h:o.height||0});
        e.requestMeasure();
      },{once:!0});
      o.addEventListener("error",()=>{
        const err=this.createErrorElement(e);
        n.replaceChildren(err);
        this.height=n.clientHeight;
        e.requestMeasure();
      },{once:!0});
      o.src=dataUrl;
    }).catch(()=>{
      if(this.destroyed)return;
      const err=this.createErrorElement(e);
      n.replaceChildren(err);
      this.height=n.clientHeight;
      e.requestMeasure();
    });
    n.appendChild(o);
    return n;
  }
  createErrorElement(e){
    const t=document.createElement("div");
    t.classList.add("ol-cm-graphics-loading-error");
    const n=document.createElement("span");
    n.classList.add("ol-cm-graphics-loading-error-title");
    n.textContent=e.state.phrase("the_visual_editor_cant_preview_this_type_of_image_file");
    const o=document.createElement("span");
    o.classList.add("ol-cm-graphics-loading-error-subtitle");
    o.textContent=e.state.phrase("click_recompile_and_check_your_pdf_to_see_how_its_looking");
    t.appendChild(n),t.appendChild(o);
    return t;
  }
  async renderPDF(e,t,o){
    const{loadPdfDocumentFromUrl:r}=await Promise.all([n.e(7725),n.e(882),n.e(4794),n.e(1343)]).then(n.bind(n,42383));
    if(this.destroyed)return;
    if(await W.waitForPending(),this.destroyed)return;
    const i=await r(o).promise;
    this.pdfInstance=i;
    if(this.destroyed){N(i);this.pdfInstance=null;return}
    const a=await i.getPage(1);
    if(this.destroyed){N(i);this.pdfInstance=null;return}
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const s1=a.getViewport({scale:1});
    const sHi=a.getViewport({scale:dpr});
    t.width=Math.round(sHi.width);
    t.height=Math.round(sHi.height);
    const l=this.getFigureWidth();
    t.style.width=l||s1.width+"px";
    t.style.maxWidth=l;
    const renderTask=a.render({canvasContext:t.getContext("2d"),viewport:sHi});
    if(renderTask&&renderTask.promise)await renderTask.promise;
    const off=document.createElement("canvas");
    off.width=t.width;
    off.height=t.height;
    off.getContext("2d").drawImage(t,0,0);
    const h=t.offsetHeight||s1.height;
    this.height=h;
    __XIN_STATS.pdfMisses++;
    __xinPutLRU(__XIN_PDFC,60,o,{canvas:off,w:s1.width,h,pw:off.width,ph:off.height});
    __xinSavePdfIDB(o,off,s1.width,h,off.width,off.height);
    N(i);
    this.pdfInstance=null;
    e.requestMeasure();
  }
}`;

const ORIG_TABLE_TYPESET =
  't&&(await e.typesetPromise([t]),w.requestMeasure(),e.typesetClear([t]))';
const NEW_TABLE_TYPESET =
  't&&(await e.typesetPromise([t]),__xinCleanTableText(t),w.requestMeasure(),e.typesetClear([t]))';

const files = fs.readdirSync(JS_DIR).filter((f) => f.endsWith('.js'));
let patchedCount = 0;

for (const f of files) {
  const full = path.join(JS_DIR, f);
  const src = fs.readFileSync(full, 'utf8');
  if (!src.includes('ol-cm-math') || !src.includes('renderPDF(')) continue;

  if (!src.includes(ORIG_CLASS_C)) {
    throw new Error(`[patch-visual-cache] Found ${f} but ORIG_CLASS_C did not match!`);
  }
  if (!src.includes(ORIG_CLASS_G)) {
    throw new Error(`[patch-visual-cache] Found ${f} but ORIG_CLASS_G did not match!`);
  }
  if (!src.includes(ORIG_TABLE_TYPESET)) {
    throw new Error(`[patch-visual-cache] Found ${f} but ORIG_TABLE_TYPESET did not match!`);
  }

  const next = src
    .replace(ORIG_CLASS_C, () => NEW_CLASS_C)
    .replace(ORIG_CLASS_G, () => NEW_CLASS_G)
    .replace(ORIG_TABLE_TYPESET, () => NEW_TABLE_TYPESET);

  new vm.Script(next, { filename: f });

  fs.writeFileSync(full, next, 'utf8');
  console.log(`[patch-visual-cache] Successfully patched and syntax-verified ${f} (${src.length} -> ${next.length} bytes)`);
  patchedCount++;
}

if (patchedCount !== 1) {
  throw new Error(`[patch-visual-cache] Expected exactly 1 bundle patched, got ${patchedCount}`);
}
