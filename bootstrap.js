// Follow Zotero's interface language. Other locales use English.
function stringsFor(locale) {
  const zh=/^zh(?:[-_]|$)/i.test(locale);
  const messages={
    menu: ["多彩标签…","Colorful Tags…"],
    chooseLibrary: ["请先选中一个文献库。","Select a single library first."],
    empty: ["当前库没有标签。请先在 Zotero 中添加标签。","Add a tag to this library in Zotero first."],
    noMatch: ["没有匹配的标签","No matching tags"],
    title: ["多彩标签","Colorful Tags"],
    search: ["搜索标签","Search tags"],
    group: ["分组","Group"],
    groupHint: ["输入组名或选择已有分组","Enter or select a group"],
    colorLabel: ["颜色 · HEX 或 RGB","Color · HEX or RGB"],
    color: ["标签颜色","Tag color"],
    example: ["#377AD7 或 55,122,215","#377AD7 or 55,122,215"],
    apply: ["应用当前颜色","Apply color"],
    reset: ["移除自定义颜色与分组","Remove color and group"],
    deleteTag: ["从库中删除标签…","Delete tag from library…"],
    pending: ["请先保存或取消当前修改，再删除标签。","Save or cancel your edits before deleting a tag."],
    deletePrompt: ["从以下文献库的所有条目中删除此标签？这也会移除它的颜色、分组和快捷键，不会删除文献。","Delete this tag from all items in the following libraries? Its color, group and shortcut will also be removed. Items will be kept."],
    keys: ["本地快捷键 · 1–9","Local shortcuts · 1–9"],
    order: ["仅在插件启用时生效。移除后自动前移。","Active only while enabled. Later tags shift up on removal."],
    useNative: ["沿用原生快捷键","Use Zotero shortcuts"],
    append: ["加入当前标签","Add selected tag"],
    uncolored: ["未配色","Uncolored"],
    cancel: ["取消","Cancel"],
    save: ["保存","Save"],
    remove: ["移除快捷键","Remove shortcut"],
    up: ["上移","Move up"],
    all: ["全部标签","All tags"],
    custom: ["已配置","Customized"],
    none: ["未分组","Ungrouped"],
    local: ["配色、分组和快捷键仅保存在插件本地设置中。","Colors, groups and shortcuts stay in local plugin settings."],
    invalid: ["请输入有效 HEX 或三项 0–255 的 RGB 数值。","Enter a HEX color or three RGB values from 0 to 255."],
    stale: ["配置已在其他窗口更新，请重新打开多彩标签。","Settings changed elsewhere. Reopen Colorful Tags."],
    readonly: ["当前库不可写，无法更新快捷键。","This library is read-only. Shortcuts cannot be changed."],
    warning: ["仅在插件启用时使用以下数字键设置，不更改 Zotero 原生颜色。","Use these shortcuts while the plugin is enabled. Zotero colors will stay unchanged."],
    confirm: ["继续吗？"," Continue?"]
  };
  const ui=Object.fromEntries(Object.entries(messages).map(([k,v])=>[k,v[zh?0:1]]));
  ui.count=(n,m)=>zh ? n+' 个标签 · 已配置 '+m+' 个' :
    n+(n===1?' tag':' tags')+' · '+m+' customized';
  return ui;
}
const ui=stringsFor(Zotero.locale || Services.locale.appLocaleAsBCP47);

const windows = new Map();
const cache = new Map();
const pref = id => 'extensions.zct.rules.' + id;
const keyPref = id => 'extensions.zct.shortcuts.' + id;
// null delegates to Zotero. An empty list explicitly unbinds all nine keys.
function localKeys(id) {
  const raw=Zotero.Prefs.get(keyPref(id),true);
  if (!raw) return null;
  const keys=JSON.parse(raw);
  return Array.isArray(keys) && keys.length<=9 && keys.every(k=>typeof k==='string' && k) ? keys : null;
}
const HTML = 'http://www.w3.org/1999/xhtml';

function color(value) {
  let s = value.trim();
  if (/^#?[a-f0-9]{3}([a-f0-9]{3})?$/i.test(s)) {
    s = s.replace('#','');
    return '#' + (s.length === 3 ? [...s].map(c=>c+c).join('') : s).toUpperCase();
  }
  if (/^rgb\(.*\)$/i.test(s)) s = s.slice(4,-1);
  const parts = s.split(/[,，]/).map(x=>x.trim());
  if (parts.length !== 3 || parts.some(x=>!/^\d{1,3}$/.test(x) || +x>255)) return null;
  return '#' + parts.map(x=>(+x).toString(16).padStart(2,'0')).join('').toUpperCase();
}

function readRules(id) {
  if (!cache.has(id)) {
    // Keep the original primary color and group when reading v1.0/1.1 profiles.
    const saved=JSON.parse(Zotero.Prefs.get(pref(id),true) || '[]');
    const rules=new Map(saved.map(([name,{a,group}])=>[name,{a,group:group||''}]));
    const imported='extensions.zct.imported.'+id;
    // An empty palette is also a completed import. Never refill cleared colors.
    if (!Zotero.Prefs.get(imported,true)) {
      for (const entry of nativeList(id)) {
        if (!rules.has(entry.name)) rules.set(entry.name,plain(entry.color));
      }
      Zotero.Prefs.set(pref(id),JSON.stringify([...rules]),true);
      Zotero.Prefs.set(imported,true,true);
    }
    cache.set(id,rules);
  }
  return cache.get(id);
}
function marker(doc,r,name,size=10) {
  const el = doc.createElementNS(HTML,'span');
  el.style.cssText = 'display:inline-block;flex:none;box-sizing:border-box;width:'+size+'px;height:'+size+
    'px;background:'+r.a+';border-radius:50%;box-shadow:inset 0 0 0 1px #0002;margin:0 3px;vertical-align:middle';
  el.setAttribute('title',r.group ? r.group+' · '+name : name);
  return el;
}
function nativeList(id) {
  return Array.from(Zotero.Tags.getColors(id),([name,v])=>({name,color:v.color,position:v.position}))
    .sort((a,b)=>a.position-b.position).map(({name,color})=>({name,color}));
}
function plain(a) {return {a,group:''};}

function saveRules(id,rules) {
  Zotero.Prefs.set(pref(id),JSON.stringify([...rules]),true);
  cache.set(id,rules);
  for (const state of windows.values()) state.schedule();
}

function moveRule(id,from,to) {
  const current=readRules(id);
  const keys=localKeys(id);
  if ((!current.has(from) && !keys?.includes(from)) || from===to) return;
  if (keys?.includes(from)) {
    const nextKeys=[...new Set(keys.map(k=>k===from?to:k).filter(Boolean))];
    Zotero.Prefs.set(keyPref(id),JSON.stringify(nextKeys),true);
  }
  const next=new Map(current);
  if (to && current.has(from) && !next.has(to)) next.set(to,current.get(from));
  next.delete(from);
  saveRules(id,next);
}

// Zotero sends one modification per affected item on a tag rename.
let observerID;
const tagObserver={
  notify(event,type,ids,data) {
    if (event!=='modify' || type!=='item-tag') return;
    const seen=new Set();
    for (const key of ids) {
      const change=data?.[key], old=change?.old?.tag;
      if (!old || !change.tag) continue;
      const id=change.libraryID || Zotero.Items.get(Number(key.split('-')[0]))?.libraryID;
      if (!id || seen.has(id+'\0'+old)) continue;
      seen.add(id+'\0'+old);
      moveRule(id,old,change.tag);
    }
  }
};

async function deleteTag(win,ids,name) {
  if (!ids.length || !name) return false;
  const libraries=ids.map(id=>Zotero.Libraries.get(id));
  if (libraries.some(lib=>!lib?.editable)) return false;
  if (!win.confirm('“'+name+'”\n\n'+ui.deletePrompt+'\n'+libraries.map(l=>l.name).join('\n'))) return false;
  for (const id of ids) {
    const tagID=Zotero.Tags.getID(name);
    if (tagID) await Zotero.Tags.removeFromLibrary(id,tagID);
    if (Zotero.Tags.getColors(id).has(name)) await Zotero.Tags.setColor(id,name,false);
    moveRule(id,name);
  }
  return true;
}

async function splitTag(selector,id,name,event) {
  const tagID=Zotero.Tags.getID(name);
  if (!tagID || !(await Zotero.Tags.getTagItems(id,tagID)).length) return;
  if (selector.contextTag?.name!==name || selector.libraryID!==id) return;
  await selector.openTagSplitterWindow(event);
  // A cancelled native dialog leaves the original associations intact.
  if ((await Zotero.Tags.getTagItems(id,tagID)).length) return;
  moveRule(id,name);
}

function swatch(doc,r,name) {
  // Let Zotero size and overlap each 12/13 em slot, including its selected-row border.
  const el=doc.createElementNS(HTML,'span');
  el.className='tag-swatch colored';
  el.style.color=r.a;
  el.dataset.color=r.a.toLowerCase();
  el.setAttribute('title',r.group ? r.group+' · '+name : name);
  return el;
}

// Only the selector's render pass sees extra colors. Native shortcuts and
// synced settings continue to use the original map.
function withLocalColors(original) {
  return function render(...args) {
    const ids=this.libraryIDs, state=this.state;
    const rules=ids?.length===1 && readRules(ids[0]);
    if (!rules || !state?.tagColors || (!rules.size && !state.tagColors.size)) return original.apply(this,args);
    const colors=new Map();
    const visible=new Set(state.tags.map(tag=>tag.tag));
    for (const [name,r] of rules) {
      // Native shortcut colors may be standalone. Local rules never create tags.
      if (!state.tagColors.has(name) && !visible.has(name)) continue;
      colors.set(name,{color:r.a,position:colors.size});
    }
    const keys=localKeys(ids[0]) ?? Array.from(state.tagColors.keys());
    if (keys) {
      let position=0;
      for (const name of new Set([...keys,...colors.keys()])) {
        if (colors.has(name)) colors.get(name).position=position++;
      }
    }
    // Render through a private receiver. Never assign to the React component's
    // state or write computed widths back into its native caches.
    const scope=Object.create(this);
    scope.state={...state,tagColors:colors};
    scope.widths=new Map(this.widths);
    scope.widthsBold=new Map(this.widthsBold);
    scope.divMeasure=null;
    return original.apply(scope,args);
  };
}

// Choose readable text on custom backgrounds, including very light HEX colors.
function selectionInk(hex) {
  const [r,g,b]=[1,3,5].map(i=>{
    const c=parseInt(hex.slice(i,i+2),16)/255;
    return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b>.179?'#000':'#fff';
}

function paint(win,clean=false,rows=null,labels=true) {
  const doc=win.document, pane=win.ZoteroPane;
  for (const row of rows ?? doc.querySelectorAll('#zotero-items-tree .row[id*="-row-"]')) {
    if (!row.isConnected) continue;
    const cell=row.querySelector('.cell.title');
    const label=cell?.querySelector('.cell-text');
    if (!label) continue;
    const old=cell.querySelector('.zct-dots');
    const index=Number(row.id.split('-').pop());
    const item=clean ? null : pane.itemsView?.getRow(index)?.ref;
    const rules=item?.getTags && item.getItemsListTags && readRules(item.libraryID);
    const dots=[];
    if (rules?.size) {
      for (const {tag} of item.getTags()) {
        if (rules.has(tag) && !Zotero.Utilities.Internal.containsEmoji(tag)) dots.push([tag,rules.get(tag)]);
      }
      if (dots.length>1) {
        const keys=localKeys(item.libraryID) ?? Array.from(Zotero.Tags.getColors(item.libraryID).keys());
        const rank=name=>{const i=keys.indexOf(name);return i<0?Infinity:i;};
        dots.sort(([a],[b])=>rank(a)-rank(b));
      }
    }
    const original=cell.querySelector('.colored-tag-swatches:not(.zct-dots)');
    if (original) original.classList.toggle('zct-hidden',!!rules);
    if (!dots.length) { old?.remove(); continue; }
    const em=parseFloat(win.getComputedStyle(cell).fontSize)||13;
    const key=cell.clientWidth+':'+em+JSON.stringify(dots);
    if (old?.dataset.key===key) continue;
    old?.remove();
    const box=doc.createElementNS(HTML,'span');
    box.className='colored-tag-swatches zct-dots';
    box.dataset.key=key;
    box.style.cssText='align-items:center;flex:none';
    box.setAttribute('title',dots.map(x=>x[0]).join(' · '));
    const limit=Math.max(1,Math.floor((cell.clientWidth*0.45*13/em-5)/7));
    const visible=dots.length>limit ? Math.max(1,limit-4) : dots.length;
    dots.slice(0,visible).forEach(([name,r])=>box.append(swatch(doc,r,name)));
    if (visible<dots.length) {
      const more=doc.createElementNS(HTML,'span');
      more.textContent='+'+(dots.length-visible);
      more.style.cssText='font-size:.85em;margin-inline-start:3px';
      box.append(more);
    }
    if (original) original.before(box);
    else if (Zotero.Prefs.get('ui.tagsAfterTitle')) label.after(box);
    else (cell.querySelector('.tag-swatch.emoji') || label).before(box);
  }
  if (!labels) return;
  let id;
  try { const ids=pane.getSelectedLibraryIDs(); id=ids.length===1 && ids[0]; } catch {}
  const rules=!clean && id && readRules(id);
  for (const el of doc.querySelectorAll('.tag-selector-item > span')) {
    const r=rules && rules.get(el.textContent);
    el.classList.toggle('zct-label',!!r);
    const style=el.parentElement.style;
    if (r) {
      style.setProperty('--zct',r.a);
      style.setProperty('--zct-ink',selectionInk(r.a));
    } else {
      style.removeProperty('--zct');
      style.removeProperty('--zct-ink');
    }
  }
}
function shortcut(win,event) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey ||
      event.shiftKey || event.metaKey || !/^(Digit|Numpad)[1-9]$/.test(event.code) ||
      event.key!==event.code.slice(-1)) return;
  const target=event.target;
  if (!target.closest?.('#zotero-items-tree .virtualized-table') ||
      target.isContentEditable || target.closest('input,textarea,select,button,[contenteditable=true]') ||
      win.document.getElementById('zct-editor')) return;
  const pane=win.ZoteroPane,ids=pane.getSelectedLibraryIDs();
  if (ids.length!==1 || !Zotero.Libraries.get(ids[0])?.editable) return;
  const keys=localKeys(ids[0]);
  if (!keys) return;
  const name=keys[Number(event.key)-1];
  if (!name && !Zotero.Tags.getColorByPosition(ids[0],Number(event.key)-1)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!name || event.repeat) return;
  const items=pane.itemsView.getSelectedItems();
  if (!items.length || items.some(item=>item.libraryID!==ids[0] || !item.isEditable())) return;
  // Match Zotero's multi-selection toggle. Only a user's digit command edits tags.
  Zotero.DB.executeTransaction(async()=>{
    const remove=items.some(item=>item.hasTag(name));
    Zotero.UndoHistory.stageAction(remove?'undo-action-remove-tag':'undo-action-add-tag',{count:items.length});
    for (const item of items) {
      if (remove ? item.removeTag(name) : item.addTag(name)) await item.save();
    }
  }).catch(e=>{Zotero.logError(e);win.alert(String(e));});
}
function attach(win) {
  if (windows.has(win)) return;
  const doc=win.document;
  const keydown=event=>shortcut(win,event);
  doc.addEventListener('keydown',keydown,true);
  // The macOS global menu can be rebuilt while the library window is open.
  const button=doc.createXULElement('menuitem');
  button.setAttribute('label',ui.menu);
  button.addEventListener('command',()=>edit(win).catch(e=>{Zotero.logError(e);win.alert(String(e));}));
  button.id='zct-tools';
  function mountMenu(){
    const popup=doc.getElementById('menu_ToolsPopup');
    if (popup && !button.isConnected) popup.append(button);
  }
  mountMenu();
  function onPopup(e){if(e.target.id==='menu_ToolsPopup') mountMenu();}
  doc.addEventListener('popupshowing',onPopup,true);
  function tagCommand(event) {
    const cmd=event.target.id;
    if (!['assign-color-tag','delete-tag','split-tag'].includes(cmd)) return;
    const selector=win.ZoteroPane.tagSelector;
    const name=selector?.contextTag?.name;
    if (!name) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const ids=Array.from(selector.libraryIDs);
    if (event.target.disabled || selector.state.viewOnly || !ids.length) return;
    if (cmd!=='delete-tag' && ids.length!==1) return;
    const action=cmd==='delete-tag' ? deleteTag(win,ids,name) :
      cmd==='split-tag' ? splitTag(selector,ids[0],name,event) : edit(win,name);
    action.catch(e=>{Zotero.logError(e);win.alert(String(e));});
  }
  // Zotero cancels the first document-level event and dispatches it again
  // after closing the popup. Handle only the event that reaches this menu.
  const tagMenu=doc.getElementById('tag-menu');
  tagMenu?.addEventListener('command',tagCommand,true);
  const style=doc.createElementNS(HTML,'style');
  style.textContent=`
    .zct-hidden{display:none!important}
    /* Let Zotero draw its dot and keep the native hover, focus and disabled states. */
    .tag-selector-item.colored:not(.emoji):has(> .zct-label)::before{
      background-color:var(--zct);
    }
    .tag-selector-item.colored.selected:not(.emoji):has(> .zct-label){
      background-color:var(--zct);
    }
    .tag-selector-item.colored.selected:not(.emoji) > .zct-label{
      color:var(--zct-ink);
    }
  `;
  doc.documentElement.append(style);
  let selector,restoreRender;
  function ensureSelector(force=false) {
    const current=win.ZoteroPane?.tagSelector;
    if (current!==selector) {
      restoreRender?.();
      selector=current;
      restoreRender=null;
      if (typeof current?.render!=='function') return;
      const original=current.render;
      const own=Object.hasOwn(current,'render');
      const render=withLocalColors(original);
      current.render=render;
      restoreRender=()=>{
        if(current.render!==render) return;
        if(own) current.render=original;
        else delete current.render;
      };
      force=true;
    }
    if (force) selector?.forceUpdate?.();
  }
  function schedule() {
    try { ensureSelector(true); paint(win); } catch(e) { Zotero.logError(e); }
  }
  const resize=new win.ResizeObserver(()=>paint(win,false,null,false));
  const tree=doc.getElementById('zotero-items-tree');
  if(tree) resize.observe(tree);
  // Mutation callbacks run before the next paint, even when Zotero recycles rows.
  const observer=new win.MutationObserver(records=>{
    const rows=new Set();
    let full=false,labels=false;
    for (const rec of records) {
      const target=rec.target.nodeType===1 ? rec.target : rec.target.parentElement;
      if (!target || target.closest('.zct-dots,#zct-editor')) continue;
      if (target.closest('#zotero-items-tree')) {
        if (rec.type==='childList' && [...rec.addedNodes,...rec.removedNodes].every(n=>n.classList?.contains('zct-dots'))) continue;
        const row=target.closest('.row[id*="-row-"]');
        if (row) rows.add(row);
        else full=true;
        continue;
      }
      if (target.closest('#zotero-tag-selector,.tag-selector-list,.tag-selector-item')) labels=true;
      if (!labels || !full) for (const node of rec.addedNodes) {
        if (node.nodeType!==1) continue;
        if (!labels && (node.matches('.tag-selector-item') || node.querySelector('.tag-selector-item'))) labels=true;
        if (!full && (node.id==='zotero-items-tree' || node.querySelector('#zotero-items-tree'))) full=true;
      }
    }
    if (!full && !rows.size && !labels) return;
    try {
      if (labels) ensureSelector();
      paint(win,false,full?null:rows,labels);
    } catch(e) { Zotero.logError(e); }
  });
  observer.observe(doc.documentElement,{subtree:true,childList:true,characterData:true});
  windows.set(win,{schedule,close(){
    doc.removeEventListener('keydown',keydown,true);
    doc.removeEventListener('popupshowing',onPopup,true);
    tagMenu?.removeEventListener('command',tagCommand,true);
    observer.disconnect(); resize.disconnect();
    restoreRender?.();
    doc.querySelector('#zct-editor')?.remove();
    button.remove(); style.remove();
    for (const node of doc.querySelectorAll('.zct-dots')) node.remove();
    for (const node of doc.querySelectorAll('.zct-hidden')) node.classList.remove('zct-hidden');
    for (const node of doc.querySelectorAll('.zct-label')) {
      node.classList.remove('zct-label');
      node.parentElement.style.removeProperty('--zct');
      node.parentElement.style.removeProperty('--zct-ink');
    }
    selector?.forceUpdate?.();
    win.ZoteroPane?.itemsView?.tree?.invalidate();
  }});
  schedule();
}
async function startup() {
  await Zotero.initializationPromise;
  observerID=Zotero.Notifier.registerObserver(tagObserver,['item-tag'],'zct');
  for (const win of Zotero.getMainWindows()) attach(win);
}
function onMainWindowLoad({window}) {attach(window);}
function onMainWindowUnload({window}) {
  const state=windows.get(window);
  windows.delete(window);
  if (!window.closed) state?.close();
}
function shutdown() {
  if (observerID!=null) Zotero.Notifier.unregisterObserver(observerID);
  observerID=null;
  for (const state of windows.values()) {
    try { state.close(); } catch(e) { Zotero.logError(e); }
  }
  windows.clear(); cache.clear();
}
function install(){}
function uninstall(){}

async function edit(win,targetName) {
  const doc=win.document;
  if (doc.getElementById('zct-editor')) return;
  const ids=win.ZoteroPane.getSelectedLibraryIDs();
  const id=ids.length===1 && ids[0];
  if (!id) return win.alert(ui.chooseLibrary);
  const lib=Zotero.Libraries.get(id);
  const tags=await Zotero.Tags.getAll(id);
  if (!windows.has(win) || doc.getElementById('zct-editor')) return;
  const currentIDs=win.ZoteroPane.getSelectedLibraryIDs();
  if (currentIDs.length!==1 || currentIDs[0]!==id) return;
  const nativeKeys=nativeList(id).map(t=>t.name);
  const previous=localKeys(id);
  const initialKeys=previous ?? nativeKeys;
  let keys=initialKeys.slice(), delegate=previous===null;
  const base=readRules(id);
  const names=Array.from(new Set([...tags.map(t=>t.tag),...nativeKeys,...keys])).sort((a,b)=>a.localeCompare(b));
  const existing=new Set(names);
  const rules=new Map([...base].filter(([n])=>existing.has(n)));
  const initial=JSON.stringify([...rules]);
  if (!names.length) return win.alert(ui.empty);
  let selected=existing.has(targetName)?targetName:(names.find(n=>!rules.has(n))??names[0]), draft, busy=false;
  function add(parent,type,text,cls) {
    const node=doc.createElementNS(HTML,type);
    if (text!=null) node.textContent=text;
    if (cls) node.className=cls;
    parent.append(node);
    return node;
  }
  function button(parent,label,fn,cls) {
    const b=add(parent,'button',label,cls);
    b.onclick=fn;
    return b;
  }
  function input(parent,hint,type='text') {
    const e=add(parent,'input');
    e.type=type; e.placeholder=hint; e.setAttribute('aria-label',hint);
    return e;
  }
  function select(parent,options) {
    const e=add(parent,'select');
    for (const [v,t] of options) add(e,'option',t).value=v;
    return e;
  }
  const dialog=add(doc.documentElement,'dialog');
  dialog.id='zct-editor';
  add(dialog,'style',`
  #zct-editor{color-scheme:light dark;box-sizing:border-box;width:min(890px,96vw);max-height:94vh;overflow:auto;background:Canvas;color:CanvasText;border:1px solid #8885;border-radius:16px;padding:20px;box-shadow:0 20px 70px #0003;font:14px/1.5 system-ui}
  #zct-editor::backdrop{background:#10182755}
  #zct-editor *{box-sizing:border-box;min-width:0}
  #zct-editor :is(button,input,select){font:inherit;color:inherit;background:transparent;border:1px solid #8886;border-radius:7px;padding:6px 9px}
  #zct-editor option{background:Canvas;color:CanvasText}
  #zct-editor button{appearance:none;cursor:pointer;margin:0;max-height:none}
  #zct-editor .palette{flex-wrap:wrap}
  #zct-editor .palette button{flex:none}
  #zct-editor button:hover,#zct-editor .active{background:#3985dc22}
  #zct-editor button.primary{background:#2466be;color:white;border-color:transparent;padding-inline:18px}
  #zct-editor .rowz{display:flex;gap:8px;align-items:center;margin:8px 0}
  #zct-editor .grow{flex:1}
  #zct-editor .grid{display:grid;grid-template-columns:29% 41% 30%;margin:16px 0;border-block:1px solid #8884}
  #zct-editor .panel{padding:15px 12px}
  #zct-editor .panel+.panel{border-left:1px solid #8884}
  #zct-editor .panel[inert] > :not(.preview){display:none}
  #zct-editor .list{height:320px;overflow:auto}
  #zct-editor .list button{display:block;text-align:left;width:100%;border:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #zct-editor .wide{width:100%;margin:4px 0}
  #zct-editor .clip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #zct-editor .muted{font-size:12px;opacity:.75}
  #zct-editor .preview{background:#8881;padding:15px;border-radius:9px;font-size:16px;margin:6px 0 16px}
  #zct-editor .slot{display:flex;align-items:center;gap:4px;margin:4px 0;height:31px}
  #zct-editor .slot button{padding:2px 6px;border:0}
  #zct-editor input[type=color]{padding:2px;width:42px;height:35px}
  #zct-editor button:disabled{opacity:.4;cursor:default}
  `);
  const header=add(dialog,'div',null,'rowz');
  add(header,'strong',ui.title,'grow').style.fontSize='20px';
  add(header,'span',lib.name,'clip');
  const grid=add(dialog,'div',null,'grid');
  const left=add(grid,'div',null,'panel'), mid=add(grid,'div',null,'panel'), right=add(grid,'div',null,'panel');
  const search=input(left,ui.search,'search'); search.className='wide';
  const filter=select(left,[]); filter.className='wide';
  const list=add(left,'div',null,'list');
  const count=add(left,'div','','muted');
  const preview=add(mid,'div',null,'preview clip');
  add(mid,'div',ui.group);
  const group=input(mid,ui.groupHint); group.className='wide';
  const groups=add(mid,'datalist'); groups.id='zct-groups'; group.setAttribute('list',groups.id);
  
  add(mid,'div',ui.colorLabel);
  const row=add(mid,'div',null,'rowz');
  const picker=input(row,ui.color,'color'), value=input(row,ui.example);
  value.className='grow';
  picker.oninput=()=>{value.value=picker.value.toUpperCase(); change();};
  value.oninput=change;
  const palette=add(mid,'div',null,'rowz palette');
  for (const c of ['#DA5252','#E48B38','#D4AF38','#299875','#318BAD','#4366CB','#8956C1','#CE5892']) {
    const dot=button(palette,'',()=>{value.value=c; change();});
    dot.setAttribute('aria-label',c);
    dot.title=c;
    dot.style.cssText='background:'+c+';border-radius:50%;width:22px;height:22px;padding:0';
  }
  button(mid,ui.apply,change,'wide');
  const reset=button(mid,ui.reset,()=>{rules.delete(selected);load();},'wide');
  const removeTag=button(mid,ui.deleteTag,async()=>{
    if (busy || mid.inert || !lib.editable) return;
    if (save.disabled || JSON.stringify([...rules])!==initial || keysChanged()) return win.alert(ui.pending);
    if (base!==readRules(id)) return win.alert(ui.stale);
    busy=true; grid.inert=true;
    try {
      if (await deleteTag(win,[id],selected)) dialog.close();
    } catch(e) {Zotero.logError(e);win.alert(String(e));}
    finally {busy=false;grid.inert=false;}
  },'wide zct-delete');
  removeTag.disabled=!lib.editable;
  removeTag.style.color='var(--accent-red, #c33)';
  add(right,'strong',ui.keys);
  add(right,'div',ui.order,'muted');
  const slots=add(right,'div');
  const append=button(right,ui.append,()=>{
    if (keys.length<9 && !keys.includes(selected)) { delegate=false; keys.push(selected); renderKeys(); }
  },'wide');
  const useNative=button(right,ui.useNative,()=>{
    delegate=true; keys=nativeKeys.slice(); renderKeys();
  },'wide');
  const footer=add(dialog,'div',null,'rowz');
  const message=add(footer,'div','','grow muted');
  button(footer,ui.cancel,()=>{if(!busy) dialog.close();});
  const save=button(footer,ui.save,commit,'primary');
  function renderKeys() {
    slots.replaceChildren();
    for (let i=0;i<9;i++) {
      const name=keys[i], row=add(slots,'div',null,'slot');
      add(row,'strong',String(i+1));
      if (!name) {add(row,'span','—','muted');continue;}
      if (rules.has(name)) row.append(marker(doc,rules.get(name),name));
      add(row,'span',name,'grow clip').title=name;
      const up=button(row,'↑',()=>{delegate=false;[keys[i-1],keys[i]]=[keys[i],keys[i-1]];renderKeys();});
      up.disabled=!i || !lib.editable; up.title=ui.up;
      const remove=button(row,'×',()=>{delegate=false;keys.splice(i,1);renderKeys();});
      remove.title=ui.remove; remove.disabled=!lib.editable;
    }
    append.disabled=!lib.editable || mid.inert || keys.length>=9 || keys.includes(selected);
    useNative.disabled=delegate || !lib.editable;
  }
  function renderList(navigate=false) {
    const term=search.value.toLowerCase(), f=filter.value;
    const pending=[],configured=[];
    for (const n of names) {
      if (!n.toLowerCase().includes(term)) continue;
      const r=rules.get(n);
      if (f && !(f==='custom'?r:f==='uncolored'?!r:f==='none'?!r?.group:r?.group===f.slice(1))) continue;
      (r?configured:pending).push(n);
    }
    const matches=pending.concat(configured);
    // Keep the editor on the tag being edited if its group changes mid-entry.
    if (!navigate && f && !matches.includes(selected) && selected.toLowerCase().includes(term)) {
      filter.value='';
      return renderList();
    }
    if (navigate) {
      const next=matches.find(n=>n===search.value) ??
        (matches.includes(selected)?selected:matches[0]);
      if (next && (mid.inert || next!==selected)) {
        selected=next;
        load();
        return;
      }
    }
    if (!matches.length && (navigate || !selected.toLowerCase().includes(term))) {
      mid.inert=true;
      preview.textContent=ui.noMatch;
      preview.removeAttribute('title');
      append.disabled=true;
    }
    const pos=list.scrollTop;
    list.replaceChildren();
    let end=0;
    function more(){
      for(const n of matches.slice(end,end+150)) {
        const el=button(list,'',()=>{if(!save.disabled){selected=n;load();}},n===selected?'active':'');
        const r=rules.get(n);
        if(r) el.append(marker(doc,r,n));
        add(el,'span',n); el.title=n;
      }
      end+=150;
    }
    // A closed dialog has zero height. Never expand the entire library before opening.
    do { more(); } while(pos>0 && end<matches.length && list.scrollHeight<pos+400);
    list.onscroll=()=>{if(end<matches.length && list.scrollHeight-list.scrollTop<500) more();};
    list.scrollTop=pos;
    count.textContent=ui.count(matches.length,rules.size);
  }
  function refresh(){
    mid.inert=false;
    search.readOnly=filter.disabled=false;
    const current=filter.value;
    filter.replaceChildren(); groups.replaceChildren();
    for (const [k,v] of [['',ui.all],['uncolored',ui.uncolored],['custom',ui.custom],['none',ui.none]]) add(filter,'option',v).value=k;
    for(const g of new Set([...rules.values()].map(r=>r.group).filter(Boolean))) {
      add(filter,'option',g).value=':'+g; add(groups,'option',g).value=g;
    }
    filter.value=current;
    if (filter.selectedIndex<0) filter.selectedIndex=0;
    preview.replaceChildren();
    if (rules.has(selected)) preview.append(marker(doc,draft,selected,17));
    else add(preview,'span',ui.uncolored+' · ','muted');
    add(preview,'strong',selected);
    preview.title=selected;
    reset.disabled=!rules.has(selected);
    message.textContent=lib.editable?ui.local:ui.readonly;
    save.disabled=false;
    renderKeys(); renderList();
  }
  function load(){
    draft=rules.get(selected)||plain('#4366CB');
    group.value=draft.group;
    picker.value=value.value=draft.a;
    refresh();
  }
  function change(){
    if (mid.inert) return;
    const a=color(value.value);
    if (!a) {
      search.readOnly=filter.disabled=true;
      save.disabled=true; message.textContent=ui.invalid;return;
    }
    draft={a,group:group.value.trim()};
    picker.value=a;
    rules.set(selected,draft); refresh();
  }
  function keysChanged(){return JSON.stringify(delegate?null:keys)!==JSON.stringify(previous);}
  async function commit(){
    if (busy || save.disabled) return;
    const changed=keysChanged();
    if (base!==readRules(id) || (changed && JSON.stringify(previous)!==JSON.stringify(localKeys(id)))) {
      return win.alert(ui.stale);
    }
    if (changed && !lib.editable) return win.alert(ui.readonly);
    const warning=ui.warning;
    if (changed && !win.confirm(warning+ui.confirm+'\n'+keys.map((name,i)=>(i+1)+'  '+name).join('\n'))) return;
    busy=true; grid.inert=true;
    try {
      if (changed) {
        if (delegate) Zotero.Prefs.clear(keyPref(id),true);
        else Zotero.Prefs.set(keyPref(id),JSON.stringify(keys),true);
      }
      saveRules(id,rules);
      dialog.close();
    } catch(e) {Zotero.logError(e);win.alert(String(e));}
    finally {busy=false;grid.inert=false;}
  }
  search.oninput=filter.onchange=()=>{list.scrollTop=0;renderList(true);};
  group.oninput=change;
  dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
  dialog.addEventListener('close',()=>dialog.remove());
  dialog.addEventListener('keydown',ev=>{
    ev.stopPropagation();
    if ((Zotero.isMac ? ev.metaKey : ev.ctrlKey) && !ev.altKey && !ev.shiftKey && ev.code==='KeyS') {
      ev.preventDefault();
      if (!ev.repeat) commit();
    }
  });
  if (targetName) search.value=selected;
  load(); dialog.showModal(); search.focus(); search.select();
}

