#!/usr/bin/env node
/**
 * Version-Resilient Build-Time Overlay Patcher for Ayakaleaf / Overleaf 6.x Visual Editor
 *
 * Dynamically locates CodeMirror 6 Visual Mode widget classes via brace-balanced structural scanning:
 *   1. L1 Memory MathJax SVG DOM node LRU cache (4,000 entries, 0ms synchronous cloneNode)
 *   2. L2 Cross-session IndexedDB persistence (`xin_ve_idb_v1`: `math` SVG + `pdf` figure ImageBitmap)
 *   3. Background `requestIdleCallback` formula pre-warmer (paused automatically in Data-Saver mode)
 *   4. Global `window.__xinRenderMathSvg(latex, displayMode, preamble)` bridge for Hover/Tap Peek
 *   5. 0ms synchronous Table Cell HTML cache (`__XIN_HTMLC`) + Table Widget DOM Snapshot Ghost (`__XIN_TBL_SNAP`)
 *   6. 0ms synchronous Theorem Header (`\begin{theorem}[...]`), `\maketitle`, and Beamer Frame title MathJax cache
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const JS_DIR = process.env.OVERLEAF_PUBLIC_JS_DIR || '/overleaf/services/web/public/js';

function findMatchingBrace(src, openBraceIdx) {
  let depth = 0;
  let i = openBraceIdx;
  const len = src.length;
  while (i < len) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < len) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === quote) { i++; break; }
        if (quote === '`' && src[i] === '$' && src[i + 1] === '{') {
          const endSub = findMatchingBrace(src, i + 1);
          if (endSub === -1) return -1;
          i = endSub + 1;
          continue;
        }
        i++;
      }
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      i += 2;
      while (i < len && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const endCom = src.indexOf('*/', i + 2);
      if (endCom === -1) return -1;
      i = endCom + 2;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function locateWidgetClass(src, marker) {
  const mIdx = src.indexOf(marker);
  if (mIdx === -1) return null;
  const searchStart = Math.max(0, mIdx - 900);
  const prefix = src.slice(searchStart, mIdx);
  const re = /class\s+([A-Za-z_$][\w$]*)\s+extends\s+([A-Za-z_$][\w$.]*)\s*\{/g;
  let lastMatch = null;
  let m;
  while ((m = re.exec(prefix)) !== null) {
    lastMatch = m;
  }
  if (!lastMatch) return null;
  const classStart = searchStart + lastMatch.index;
  const openBrace = classStart + lastMatch[0].length - 1;
  const closeBrace = findMatchingBrace(src, openBrace);
  if (closeBrace === -1 || closeBrace < mIdx) return null;
  return {
    start: classStart,
    end: closeBrace + 1,
    className: lastMatch[1],
    baseExpr: lastMatch[2],
    code: src.slice(classStart, closeBrace + 1),
  };
}

function buildRuntimeAndMathClass({ className, baseExpr, dispatchExpr, mjLoaderExpr }) {
  return `
const __XIN_STATS=(window.__xinVisualCacheStats=window.__xinVisualCacheStats||{mathHits:0,mathMisses:0,mathPrewarmed:0,idbMathHydrated:0,idbPdfHydrated:0,idbHtmlHydrated:0,pdfHits:0,pdfMisses:0,svgHits:0,imgHits:0,peekRenders:0,tableCellHits:0,tableCellMisses:0,tableSnapHits:0,headerMathHits:0,headerMathMisses:0});
const __XIN_MC=new Map(),__XIN_MQ=new Map(),__XIN_MET=[null,null],__XIN_PDFC=new Map(),__XIN_SVGC=new Map(),__XIN_IMGC=new Map(),__XIN_HTMLC=new Map(),__XIN_TBL_SNAP=new Map();
let __XIN_LIVE=0,__XIN_PWT=0,__XIN_PWR=!1,__XIN_LAST_PRE="",__XIN_DB=null;
const __XIN_IDB_DIRTY_M=new Map(),__XIN_IDB_DIRTY_H=new Map();
let __XIN_IDB_FT=0,__XIN_IDB_WRITES=0;

function __xinTrimIDBStore(db,storeName,maxKeep){
  if(!db||!db.objectStoreNames.contains(storeName))return;
  try{
    const tx=db.transaction(storeName,"readwrite"),st=tx.objectStore(storeName);
    const cReq=st.count();
    cReq.onsuccess=()=>{
      const excess=(cReq.result||0)-maxKeep;
      if(excess<=200)return;
      let left=excess;
      const curReq=st.openKeyCursor();
      curReq.onsuccess=()=>{
        const cur=curReq.result;
        if(cur&&left>0){
          try{st.delete(cur.primaryKey)}catch{}
          left--;
          cur.continue();
        }
      };
    };
  }catch{}
}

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
  if(!__XIN_DB||(0===__XIN_IDB_DIRTY_M.size&&0===__XIN_IDB_DIRTY_H.size))return;
  const batchM=Array.from(__XIN_IDB_DIRTY_M.values());
  const batchH=Array.from(__XIN_IDB_DIRTY_H.values());
  __XIN_IDB_DIRTY_M.clear();
  __XIN_IDB_DIRTY_H.clear();
  try{
    const stores=[];
    if(batchM.length)stores.push("math");
    if(batchH.length&&__XIN_DB.objectStoreNames.contains("html"))stores.push("html");
    if(!stores.length)return;
    const tx=__XIN_DB.transaction(stores,"readwrite");
    if(batchM.length){
      const st=tx.objectStore("math");
      for(let i=0;i<batchM.length;i++)st.put(batchM[i]);
    }
    if(batchH.length&&stores.includes("html")){
      const stH=tx.objectStore("html");
      for(let i=0;i<batchH.length;i++)stH.put(batchH[i]);
    }
    __XIN_IDB_WRITES+=batchM.length+batchH.length;
    if(__XIN_IDB_WRITES>=80){
      __XIN_IDB_WRITES=0;
      const dbRef=__XIN_DB;
      window.setTimeout(()=>{
        __xinTrimIDBStore(dbRef,"math",3500);
        __xinTrimIDBStore(dbRef,"html",2500);
      },400);
    }
  }catch{}
}
function __xinScheduleIDBFlush(){
  if(__XIN_IDB_FT)window.clearTimeout(__XIN_IDB_FT);
  __XIN_IDB_FT=window.setTimeout(()=>{
    __XIN_IDB_FT=0;
    if("function"==typeof window.requestIdleCallback)window.requestIdleCallback(__xinFlushMathIDB,{timeout:1500});
    else __xinFlushMathIDB();
  },2000);
}
if("undefined"!=typeof document){
  document.addEventListener("visibilitychange",()=>{if(document.hidden)__xinFlushMathIDB()});
}
function __xinQueueHtmlIDB(ck,htmlStr){
  if(!__XIN_DB||!htmlStr||__xinHasMathErr(htmlStr))return;
  try{
    __XIN_IDB_DIRTY_H.set(ck,{k:ck,s:htmlStr,t:Date.now()});
    __xinScheduleIDBFlush();
  }catch{}
}
function __xinHasMathErr(x){
  if(!x)return!0;
  if("string"==typeof x)return x.includes("data-mjx-error")||x.includes('data-mml-node="merror"')||x.includes("mjx-merror")||x.includes("multiply defined");
  return!!(x.querySelector&&x.querySelector('[data-mjx-error],[data-mml-node="merror"],mjx-merror'));
}
function __xinPatchMjOpts(mj){
  try{
    if(mj&&mj.tex)mj.tex.ignoreDuplicateLabels=!0;
    const ins=mj&&mj.startup&&(mj.startup.input||(mj.startup.document&&mj.startup.document.inputJax));
    if(ins)for(const j of ins){
      if(j&&j.options)j.options.ignoreDuplicateLabels=!0;
      if(j&&j.parseOptions&&j.parseOptions.options)j.parseOptions.options.ignoreDuplicateLabels=!0;
      if(j&&j._parseOptions&&j._parseOptions.options)j._parseOptions.options.ignoreDuplicateLabels=!0;
    }
  }catch{}
}
function __xinQueueMathIDB(ck,svgNode,h){
  if(!__XIN_DB||!svgNode||__xinHasMathErr(svgNode))return;
  try{
    __XIN_IDB_DIRTY_M.set(ck,{k:ck,s:svgNode.outerHTML,h:h||0,t:Date.now()});
    __xinScheduleIDBFlush();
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
    const req=indexedDB.open("xin_ve_idb_v1",2);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains("math"))db.createObjectStore("math",{keyPath:"k"});
      if(!db.objectStoreNames.contains("pdf"))db.createObjectStore("pdf",{keyPath:"u"});
      if(!db.objectStoreNames.contains("html"))db.createObjectStore("html",{keyPath:"k"});
    };
    req.onsuccess=()=>{
      const db=(__XIN_DB=req.result);
      try{
        const hasHtml=db.objectStoreNames.contains("html");
        const tx=db.transaction(hasHtml?["math","pdf","html"]:["math","pdf"],"readonly");
        if(hasHtml){
          const hReq=tx.objectStore("html").getAll();
          hReq.onsuccess=()=>{
            const rows=hReq.result||[];
            const start=rows.length>1800?rows.length-1800:0;
            for(let i=start;i<rows.length;i++){
              const r=rows[i];
              if(r&&r.k&&r.s&&!__xinHasMathErr(r.s)&&!__XIN_HTMLC.has(r.k)){
                __XIN_HTMLC.set(r.k,r.s);
                __XIN_STATS.idbHtmlHydrated++;
              }
            }
          };
        }
        const mReq=tx.objectStore("math").getAll();
        mReq.onsuccess=()=>{
          const rows=mReq.result||[];
          const start=rows.length>2500?rows.length-2500:0;
          const badKeys=[];
          for(let i=start;i<rows.length;i++){
            const r=rows[i];
            if(r&&r.k&&r.s){
              if(__xinHasMathErr(r.s)){badKeys.push(r.k);continue}
              if(!__XIN_MC.has(r.k)){
                __XIN_MC.set(r.k,{tpl:null,s:r.s,h:r.h||0});
                __XIN_MQ.delete(r.k);
                __XIN_STATS.idbMathHydrated++;
              }
            }
          }
          if(badKeys.length){
            try{
              const dtx=db.transaction("math","readwrite"),dst=dtx.objectStore("math");
              for(let i=0;i<badKeys.length;i++)dst.delete(badKeys[i]);
            }catch{}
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
        window.setTimeout(()=>{
          __xinTrimIDBStore(db,"math",3500);
          __xinTrimIDBStore(db,"html",2500);
          __xinTrimIDBStore(db,"pdf",60);
        },3500);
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
function __xinTypesetCell(cellEl,ck,mjLoader,view){
  if(!cellEl)return;
  mjLoader().then(async mj=>{
    if(!cellEl.isConnected)return;
    __xinPatchMjOpts(mj);
    await mj.typesetPromise([cellEl]);
    __xinCleanTableText(cellEl);
    if(!__xinHasMathErr(cellEl)){
      __xinPutLRU(__XIN_HTMLC,2500,ck,cellEl.innerHTML);
      __xinQueueHtmlIDB(ck,cellEl.innerHTML);
      __XIN_STATS.tableCellMisses++;
    }
    view.requestMeasure();
    mj.typesetClear([cellEl]);
  }).catch(()=>{});
}
function __xinTypesetBlock(el,widget,mjLoader,view,onErr){
  if(!el)return;
  const subs=(el.classList.contains("ol-cm-maketitle")||el.classList.contains("ol-cm-frame-widget"))
    ?Array.from(el.querySelectorAll(".ol-cm-title,.ol-cm-author,.ol-cm-frame-title,.ol-cm-frame-subtitle"))
    :[el];
  if(!subs.length)return;
  const keys=subs.map(s=>"H\\0"+(__XIN_LAST_PRE||"")+"\\0"+s.innerHTML);
  let allHit=!0;
  const hits=[];
  for(let i=0;i<keys.length;i++){
    const h=__xinTouchLRU(__XIN_HTMLC,keys[i]);
    if(!h){allHit=!1;break}
    hits.push(h);
  }
  if(allHit){
    for(let i=0;i<subs.length;i++)subs[i].innerHTML=hits[i];
    __XIN_STATS.headerMathHits++;
    return;
  }
  mjLoader().then(async mj=>{
    if(widget&&widget.destroyed)return;
    __xinPatchMjOpts(mj);
    await mj.typesetPromise([el]);
    if(!__xinHasMathErr(el)){
      for(let i=0;i<subs.length;i++){
        __xinPutLRU(__XIN_HTMLC,2500,keys[i],subs[i].innerHTML);
        __xinQueueHtmlIDB(keys[i],subs[i].innerHTML);
      }
      __XIN_STATS.headerMathMisses++;
    }
    view.requestMeasure();
    mj.typesetClear([el]);
  }).catch(onErr||(()=>{}));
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
  const mj=await ${mjLoaderExpr}();
  const slot=disp?1:0;
  let met=__XIN_MET[slot];
  if(!met){
    const probe=document.querySelector(".cm-editor.ol-cm-parsed .cm-content")||document.body;
    met=mj.getMetricsFor(probe,disp);
  }
  __xinPatchMjOpts(mj);
  mj.texReset([0]);
  if(pre)try{await mj.tex2svgPromise(pre)}catch{}
  if(__xinPatchMjOpts(mj),mj.texReset([0]),!math)return null;
  const svgNode=await mj.tex2svgPromise(math,{...met,display:disp});
  __XIN_STATS.peekRenders++;
  if(!__xinHasMathErr(svgNode)){
    const cloned=svgNode.cloneNode(!0);
    __xinPutLRU(__XIN_MC,4000,ck,{tpl:cloned,h:0});
    __xinQueueMathIDB(ck,cloned,0);
  }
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
    const mj=await ${mjLoaderExpr}();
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
        __xinPatchMjOpts(mj);
        mj.texReset([0]);
        if(item.preamble)try{await mj.tex2svgPromise(item.preamble)}catch{}
        __xinPatchMjOpts(mj);
        mj.texReset([0]);
        const svgNode=await mj.tex2svgPromise(item.math,{...met,display:item.displayMode});
        if(!__xinHasMathErr(svgNode)){
          const cloned=svgNode.cloneNode(!0);
          __xinPutLRU(__XIN_MC,4000,ck,{tpl:cloned,h:0});
          __xinQueueMathIDB(ck,cloned,0);
          __XIN_STATS.mathPrewarmed++;
        }
      }catch{}
      count++;
    }
  }finally{
    __XIN_PWR=!1;
    if(__XIN_MQ.size>0)__xinSchedulePW(__XIN_LIVE>0?140:0);
  }
}
class ${className} extends ${baseExpr}{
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
    if(this.displayMode)t.addEventListener("mouseup",ev=>{ev.preventDefault();e.dispatch(${dispatchExpr}(e,ev))});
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
      const t=await ${mjLoaderExpr}();
      if(this.destroyed)return;
      __xinPatchMjOpts(t);
      if(t.texReset([0]),this.preamble)try{await t.tex2svgPromise(this.preamble)}catch{}
      if(!e.isConnected)return;
      __xinPatchMjOpts(t);
      t.texReset([0]);
      const met=t.getMetricsFor(e,this.displayMode);
      __XIN_MET[this.displayMode?1:0]=met;
      const n=await t.tex2svgPromise(this.math,{...met,display:this.displayMode});
      e.replaceChildren(n);
      e.style.height="auto";
      const h=e.offsetHeight;
      this.cachedHeight=h;
      __XIN_STATS.mathMisses++;
      if(!__xinHasMathErr(n)){
        const cloned=n.cloneNode(!0);
        __xinPutLRU(__XIN_MC,4000,this._ck,{tpl:cloned,h:h||0});
        __xinQueueMathIDB(this._ck,cloned,h||0);
      }
    }finally{
      __XIN_LIVE--;
    }
  }
}`;
}

function buildFigureClass({ className, baseExpr, dispatchExpr, isEqualExpr, destroyPdfFn, fileFacetExpr, errLogExpr, pdfPrelude, pdfLoaderVar }) {
  return `
class ${className} extends ${baseExpr}{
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
    t.addEventListener("mouseup",ev=>{if(ev.target instanceof HTMLElement&&ev.target.closest(".xin-ve-fig-zoom-btn"))return;ev.preventDefault();e.dispatch(${dispatchExpr}(e,ev))});
    return t;
  }
  eq(e){return e.filePath===this.filePath&&e.centered===this.centered&&${isEqualExpr}(this.figureData,e.figureData)}
  updateDOM(e,t){
    this.destroyed=!1;
    e.classList.toggle("ol-cm-environment-centered",this.centered);
    if(this.filePath!==e.dataset.filepath||e.dataset.width!==String(this.figureData?.width?.toString())){
      if(this.pdfInstance){${destroyPdfFn}(this.pdfInstance);this.pdfInstance=null}
      this.renderGraphic(e,t);
      t.requestMeasure();
    }
    return!0;
  }
  ignoreEvent(e){return"mouseup"!==e.type&&!(e.target instanceof HTMLElement&&e.target.closest(".ol-cm-graphics-edit-button, .xin-ve-fig-zoom-btn"))}
  destroy(){this.destroyed=!0;if(this.pdfInstance){${destroyPdfFn}(this.pdfInstance);this.pdfInstance=null}}
  coordsAt(e){return e.getBoundingClientRect()}
  get estimatedHeight(){return this.height}
  renderGraphic(e,t){
    e.textContent="";
    const n=t.state.facet(${fileFacetExpr})(this.filePath);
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
        this.renderPDF(t,o,n.url).catch(err=>{this.destroyed||${errLogExpr}("Failed to render PDF graphics widget",err)});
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
    ${pdfPrelude}
    const i=await ${pdfLoaderVar}(o).promise;
    this.pdfInstance=i;
    if(this.destroyed){${destroyPdfFn}(i);this.pdfInstance=null;return}
    const a=await i.getPage(1);
    if(this.destroyed){${destroyPdfFn}(i);this.pdfInstance=null;return}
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
    ${destroyPdfFn}(i);
    this.pdfInstance=null;
    e.requestMeasure();
  }
}`;
}

function buildTabularClass({ className, baseExpr, createRootExpr, jsxExpr, vtCompName }) {
  return `
class ${className} extends ${baseExpr}{
  static roots=(()=>new WeakMap)();
  constructor(e,t,n,o,r){
    super();
    this.parsedTableData=e;
    this.tabularNode=t;
    this.content=n;
    this.tableNode=o;
    this.isDirectChildOfTableEnvironment=r;
    this._tk=(o?"1\\0":"0\\0")+(r?"1\\0":"0\\0")+n;
  }
  renderInDOMContainer(e,t){
    const n=${className}.roots.get(t)||${createRootExpr}(t);
    ${className}.roots.has(t)||${className}.roots.set(t,n);
    n.render(e);
  }
  _saveSnap(outerEl){
    if(!outerEl)return;
    const host=outerEl.querySelector(".xin-tbl-live-host")||outerEl;
    if(host.querySelector("table")&&!host.querySelector(".table-generator-cell-input")){
      const h=outerEl.offsetHeight||host.offsetHeight||0;
      __xinPutLRU(__XIN_TBL_SNAP,80,this._tk,{html:host.innerHTML,h});
    }
  }
  toDOM(e){
    const t=document.createElement("div");
    t.classList.add("ol-cm-tabular");
    if(this.tableNode)t.classList.add("ol-cm-environment-table");
    const host=document.createElement("div");
    host.className="xin-tbl-live-host";
    t.appendChild(host);
    const snap=__xinTouchLRU(__XIN_TBL_SNAP,this._tk);
    if(snap&&snap.html){
      __XIN_STATS.tableSnapHits++;
      const ghost=document.createElement("div");
      ghost.className="xin-tbl-snap-ghost";
      ghost.innerHTML=snap.html;
      if(snap.h>0)t.style.minHeight=snap.h+"px";
      host.style.display="none";
      t.appendChild(ghost);
      let swapped=!1;
      const finishSwap=()=>{
        if(swapped)return;
        if(!host.querySelector("table,.notification"))return;
        swapped=!0;
        mo.disconnect();
        ghost.remove();
        host.style.display="";
        t.style.minHeight="";
      };
      const mo=new MutationObserver(finishSwap);
      mo.observe(host,{childList:!0,subtree:!0});
      window.setTimeout(()=>{if(!swapped){swapped=!0;mo.disconnect();ghost.remove();host.style.display="";t.style.minHeight=""}},180);
    }
    this.renderInDOMContainer(${jsxExpr}(${vtCompName},{view:e,tabularNode:this.tabularNode,parsedTableData:this.parsedTableData,tableNode:this.tableNode,directTableChild:this.isDirectChildOfTableEnvironment}),host);
    return t;
  }
  eq(e){return this.tabularNode.from===e.tabularNode.from&&this.tableNode?.from===e.tableNode?.from&&this.tableNode?.to===e.tableNode?.to&&this.content===e.content&&this.isDirectChildOfTableEnvironment===e.isDirectChildOfTableEnvironment}
  updateDOM(e,t){
    const host=e.querySelector(".xin-tbl-live-host")||e;
    this.renderInDOMContainer(${jsxExpr}(${vtCompName},{view:t,tabularNode:this.tabularNode,parsedTableData:this.parsedTableData,tableNode:this.tableNode,directTableChild:this.isDirectChildOfTableEnvironment}),host);
    return!0;
  }
  coordsAt(e){return e.getBoundingClientRect()}
  get estimatedHeight(){return __XIN_TBL_SNAP.get(this._tk)?.h||50*this.parsedTableData.table.rows.length}
  destroy(e){
    this._saveSnap(e);
    const host=e.querySelector(".xin-tbl-live-host")||e;
    const t=${className}.roots.get(host);
    t&&(${className}.roots.delete(host),t.unmount());
  }
}`;
}

const files = fs.readdirSync(JS_DIR).filter((f) => f.endsWith('.js'));
let patchedCount = 0;

for (const f of files) {
  const full = path.join(JS_DIR, f);
  const src = fs.readFileSync(full, 'utf8');
  if (!src.includes('ol-cm-math') || !src.includes('ol-cm-environment-figure') || !src.includes('renderPDF(')) continue;
  if (src.includes('idbHtmlHydrated')) {
    console.log(`[patch-visual-cache] ${f} is already patched (v3), skipping.`);
    patchedCount++;
    continue;
  }

  // 1. Dynamically locate & extract MathJax Widget class
  const mathCls = locateWidgetClass(src, 'classList.add("ol-cm-math")');
  if (!mathCls) throw new Error(`[patch-visual-cache] Could not locate MathJax widget class in ${f}`);
  const dispMatch = mathCls.code.match(/\.dispatch\((\([^)]+\)|[A-Za-z_$][\w$.]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\)\)/);
  const mjMatch = mathCls.code.match(/async\s+renderMath\([A-Za-z_$][\w$]*\)\{const\s+[A-Za-z_$][\w$]*=await(\([^)]+\)|[A-Za-z_$][\w$.]*)\(\)/);
  if (!dispMatch || !mjMatch) {
    throw new Error(`[patch-visual-cache] Failed to extract MathJax helpers in ${f}`);
  }

  // 2. Dynamically locate & extract Figure Preview Widget class
  const figCls = locateWidgetClass(src, 'classList.add("ol-cm-environment-figure")');
  if (!figCls) throw new Error(`[patch-visual-cache] Could not locate Figure widget class in ${f}`);
  const figDispMatch = figCls.code.match(/\.dispatch\((\([^)]+\)|[A-Za-z_$][\w$.]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\)\)/);
  const eqMatch = figCls.code.match(/&&(\([^)]+\)|[A-Za-z_$][\w$.]*)\(this\.figureData,[A-Za-z_$][\w$]*\.figureData\)/);
  const destroyMatch = figCls.code.match(/this\.pdfInstance&&\(([A-Za-z_$][\w$.]*)\(this\.pdfInstance\)/);
  const facetMatch = figCls.code.match(/\.state\.facet\(([A-Za-z_$][\w$.]*)\)\(this\.filePath\)/);
  const errMatch = figCls.code.match(/([A-Za-z_$][\w$.]*)\("Failed to render PDF graphics widget"/);
  const pdfPreludeMatch = figCls.code.match(
    /async\s+renderPDF\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*,([A-Za-z_$][\w$]*)\)\{([\s\S]*?)const\s+[A-Za-z_$][\w$]*=await\s+([A-Za-z_$][\w$]*)\(\1\)\.promise;/
  );
  if (!figDispMatch || !eqMatch || !destroyMatch || !facetMatch || !errMatch || !pdfPreludeMatch) {
    throw new Error(`[patch-visual-cache] Failed to extract Figure widget helpers in ${f}`);
  }
  const pdfUrlArg = pdfPreludeMatch[1];
  const pdfPrelude = pdfPreludeMatch[2].replace(new RegExp(`\\b${pdfUrlArg}\\b`, 'g'), 'o');
  const pdfLoaderVar = pdfPreludeMatch[3];

  // 3. Dynamically locate & extract Tabular Widget class (.ol-cm-tabular)
  const tabCls = locateWidgetClass(src, 'classList.add("ol-cm-tabular")');
  if (!tabCls) throw new Error(`[patch-visual-cache] Could not locate Tabular widget class in ${f}`);
  const rootFnMatch = tabCls.code.match(/\|\|(\([^)]+\)|[A-Za-z_$][\w$.]*)\([A-Za-z_$][\w$]*\);/);
  const jsxVtMatch = tabCls.code.match(/this\.renderInDOMContainer\((\([^)]+\)|[A-Za-z_$][\w$.]*)\(([A-Za-z_$][\w$]*),\{view:/);
  if (!rootFnMatch || !jsxVtMatch) {
    throw new Error(`[patch-visual-cache] Failed to extract Tabular widget helpers in ${f}`);
  }

  const newMathCode = buildRuntimeAndMathClass({
    className: mathCls.className,
    baseExpr: mathCls.baseExpr,
    dispatchExpr: dispMatch[1],
    mjLoaderExpr: mjMatch[1],
  });
  const newFigCode = buildFigureClass({
    className: figCls.className,
    baseExpr: figCls.baseExpr,
    dispatchExpr: figDispMatch[1],
    isEqualExpr: eqMatch[1],
    destroyPdfFn: destroyMatch[1],
    fileFacetExpr: facetMatch[1],
    errLogExpr: errMatch[1],
    pdfPrelude,
    pdfLoaderVar,
  });
  const newTabCode = buildTabularClass({
    className: tabCls.className,
    baseExpr: tabCls.baseExpr,
    createRootExpr: rootFnMatch[1],
    jsxExpr: jsxVtMatch[1],
    vtCompName: jsxVtMatch[2],
  });

  // Replace back-to-front so string offsets stay valid
  const patches = [
    { start: mathCls.start, end: mathCls.end, text: newMathCode },
    { start: figCls.start, end: figCls.end, text: newFigCode },
    { start: tabCls.start, end: tabCls.end, text: newTabCode },
  ].sort((a, b) => b.start - a.start);

  let next = src;
  for (const p of patches) {
    next = next.slice(0, p.start) + p.text + next.slice(p.end);
  }

  // 4. Patch Visual Mode Table Cell useEffect for 0ms synchronous __XIN_HTMLC hit
  const cellEffectRe = /const\s+([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*\.content\.trim\(\));if\(([A-Za-z_$][\w$]*\.current)&&!([A-Za-z_$][\w$]*)\)\{([\s\S]{1,180}?)(\([^)]+\)|[A-Za-z_$][\w$.]*)\(\)\.then\(async\s+([A-Za-z_$][\w$]*)=>\{const\s+([A-Za-z_$][\w$]*)=\3;\8&&\(await\s+\7\.typesetPromise\(\[\8\]\),([A-Za-z_$][\w$]*)\.requestMeasure\(\),\7\.typesetClear\(\[\8\]\)\)\}\)\.catch\(\(\)=>\{\}\)\}/;
  if (!cellEffectRe.test(next)) {
    throw new Error(`[patch-visual-cache] Could not locate table cell typesetPromise pattern in ${f}`);
  }
  next = next.replace(
    cellEffectRe,
    'const $1=$2;if($3&&!$4){const __ck="C\\0"+(__XIN_LAST_PRE||"")+"\\0"+$1,__hit=__xinTouchLRU(__XIN_HTMLC,__ck);if(__hit){__XIN_STATS.tableCellHits++;$3.innerHTML=__hit}else{$5__xinTypesetCell($3,__ck,()=>$6(),$9)}}'
  );

  // 5. Patch \maketitle, Beamer frame title, and Theorem [argument] header typesetPromise for 0ms synchronous __XIN_HTMLC hit
  const headerTypesetRe = /(\([^)]+\)|[A-Za-z_$][\w$.]*)\(\)\.then\(async\s+([A-Za-z_$][\w$]*)=>\{this\.destroyed\|\|\(await\s+\2\.typesetPromise\(\[([A-Za-z_$][\w$]*)\]\),([A-Za-z_$][\w$]*)\.requestMeasure\(\),\2\.typesetClear\(\[\3\]\)\)\}\)\.catch\((\(\)=>\{\3\.classList\.add\("ol-cm-error"\)\})\)/g;
  let hdrMatches = 0;
  next = next.replace(headerTypesetRe, (_m, loader, _mj, elVar, viewVar, catchFn) => {
    hdrMatches++;
    return `__xinTypesetBlock(${elVar},this,()=>${loader}(),${viewVar},${catchFn})`;
  });
  if (hdrMatches < 2) {
    throw new Error(`[patch-visual-cache] Expected >=2 header typesetPromise sites in ${f}, got ${hdrMatches}`);
  }

  // Compile-check resulting bundle with V8 vm.Script before writing
  new vm.Script(next, { filename: f });

  fs.writeFileSync(full, next, 'utf8');
  fs.writeFileSync(path.join(JS_DIR, 'patched-visual-chunk.txt'), f + '\n', 'utf8');
  console.log(`[patch-visual-cache] Resiliently patched & syntax-verified ${f} (${src.length} -> ${next.length} bytes, hdrSites=${hdrMatches})`);
  patchedCount++;
}

if (patchedCount !== 1) {
  throw new Error(`[patch-visual-cache] Expected 1 visual editor bundle patched, got ${patchedCount}`);
}
