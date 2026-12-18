// Follow Zotero's interface language. Other locales use English.
function stringsFor(locale) {
  const zh=/^zh(?:[-_]|$)/i.test(locale);
  const messages={
    menu: ["多彩标签…","Colorful Tags…"],
    chooseLibrary: ["请先选中一个文献库。","Select a single library first."],
    empty: ["当前库没有标签。请先在 Zotero 中添加标签。","Add a tag to this library in Zotero first."],
    title: ["多彩标签","Colorful Tags"],
    search: ["搜索标签","Search tags"],
    group: ["分组","Group"],
    groupHint: ["输入组名或选择已有分组","Enter or select a group"],
    colorLabel: ["颜色 · HEX 或 RGB","Color · HEX or RGB"],
    color: ["标签颜色","Tag color"],
    example: ["#377AD7 或 55,122,215","#377AD7 or 55,122,215"],
    apply: ["应用当前颜色","Apply color"],
    reset: ["移除自定义颜色与分组","Remove color and group"],
    keys: ["原生快捷键 · 1–9","Zotero shortcuts · 1–9"],
    order: ["顺序对应数字键，移除后自动前移。","Removing a tag shifts later tags up."],
    append: ["加入当前标签","Add selected tag"],
    importColors: ["导入原生配色","Import Zotero colors"],
    cancel: ["取消","Cancel"],
    save: ["保存","Save"],
    remove: ["移除快捷键","Remove shortcut"],
    up: ["上移","Move up"],
    all: ["全部标签","All tags"],
    custom: ["已配置","Customized"],
    none: ["未分组","Ungrouped"],
    local: ["配色仅保存在本机。修改快捷键会更新库的同步设置。","Colors stay on this device. Shortcut changes sync with the library."],
    invalid: ["请输入有效 HEX 或三项 0–255 的 RGB 数值。","Enter a HEX color or three RGB values from 0 to 255."],
    stale: ["配置已在其他窗口更新，请重新打开多彩标签。","Settings changed elsewhere. Reopen Colorful Tags."],
    readonly: ["当前库不可写，无法更新快捷键。","This library is read-only. Shortcuts cannot be changed."],
    warning: ["将替换原生快捷键和颜色，未选中的标签将失去原生颜色。","This replaces Zotero shortcuts and colors. Tags outside the list will lose their native colors."],
    confirm: ["启用数据同步后会影响其他设备。继续吗？"," If data sync is enabled, this affects other devices. Continue?"]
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
    cache.set(id,new Map(saved.map(([name,{a,group}])=>[name,{a,group:group||''}])));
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

function swatch(doc,r,name) {
  // Let Zotero size and overlap each 12/13 em slot, including its selected-row border.
  const el=doc.createElementNS(HTML,'span');
  el.className='tag-swatch colored';
  el.style.color=r.a;
  el.dataset.color=r.a.toLowerCase();
  el.setAttribute('title',r.group ? r.group+' · '+name : name);
  return el;
}

function paint(win,clean=false) {
  const doc=win.document, pane=win.ZoteroPane;
  for (const row of doc.querySelectorAll('#zotero-items-tree .row[id*="-row-"]')) {
    const cell=row.querySelector('.cell.title');
    const label=cell?.querySelector('.cell-text');
    if (!label) continue;
    const old=cell.querySelector('.zct-dots');
    const index=Number(row.id.split('-').pop());
    const item=clean ? null : pane.itemsView?.getRow(index)?.ref;
    const rules=item?.getTags && readRules(item.libraryID);
    let dots=[], native=[];
    if (rules?.size) {
      const tags=item.getTags();
      if (tags.some(t=>rules.has(t.tag))) {
        native=item.getItemsListTags().filter(t=>!Zotero.Utilities.Internal.containsEmoji(t.tag));
        const seen=new Set(native.map(t=>t.tag));
        dots=native.map(t=>[t.tag,rules.get(t.tag)||plain(t.color)]);
        for (const {tag} of tags) if (!seen.has(tag) && rules.has(tag)) dots.push([tag,rules.get(tag)]);
      }
    }
    const original=cell.querySelector('.colored-tag-swatches:not(.zct-dots)');
    if (original) original.classList.toggle('zct-hidden',!!dots.length);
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
    if (Zotero.Prefs.get('ui.tagsAfterTitle')) label.after(box);
    else label.before(box);
  }
  let id;
  try { const ids=pane.getSelectedLibraryIDs(); id=ids.length===1 && ids[0]; } catch {}
  const rules=!clean && id && readRules(id);
  for (const el of doc.querySelectorAll('.tag-selector-item > span')) {
    const r=rules && rules.get(el.textContent);
    el.classList.toggle('zct-label',!!r);
    if (r) el.parentElement.style.setProperty('--zct',r.a);
    else el.parentElement.style.removeProperty('--zct');
  }
}
function attach(win) {
  if (windows.has(win)) return;
  const doc=win.document;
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
  function assignColor(event) {
    if (event.target.id!=='assign-color-tag') return;
    const name=win.ZoteroPane.tagSelector?.contextTag?.name;
    if (!name) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    edit(win,name).catch(e=>{Zotero.logError(e);win.alert(String(e));});
  }
  doc.addEventListener('command',assignColor,true);
  const style=doc.createElementNS(HTML,'style');
  style.textContent=`
    .zct-hidden{display:none!important}
    .tag-selector-item:not(.selected) > .zct-label{
      color:var(--zct)!important;
      border-bottom:2px solid var(--zct);
    }
    .tag-selector-item.selected:has(> .zct-label){
      background-color:color-mix(in srgb,var(--zct) 18%,Canvas)!important;
      background-image:linear-gradient(var(--zct),var(--zct));
      background-size:100% 2px;
      background-position:bottom;
      background-repeat:no-repeat;
      color:CanvasText!important;
      opacity:1;
    }
    .tag-selector-item.selected > .zct-label{color:CanvasText!important}
    .tag-selector-item.colored.selected:has(> .zct-label)::before{
      background-color:var(--zct)!important;
      border-color:CanvasText!important;
    }
  `;
  doc.documentElement.append(style);
  let frame=0;
  function schedule() {
    if (!frame) frame=win.setTimeout(()=>{
      frame=0;
      try { paint(win); } catch(e) { Zotero.logError(e); }
    }, 20);
  }
  const resize=new win.ResizeObserver(schedule);
  const tree=doc.getElementById('zotero-items-tree');
  if(tree) resize.observe(tree);
  const observer=new win.MutationObserver(schedule);
  observer.observe(doc.documentElement,{subtree:true,childList:true,characterData:true});
  windows.set(win,{schedule,close(){
    doc.removeEventListener('popupshowing',onPopup,true);
    doc.removeEventListener('command',assignColor,true);
    observer.disconnect(); resize.disconnect();
    if (frame) win.clearTimeout(frame);
    doc.querySelector('#zct-editor')?.remove();
    button.remove(); style.remove(); paint(win,true);
  }});
  schedule();
}
async function startup() {
  await Zotero.initializationPromise;
  for (const win of Zotero.getMainWindows()) attach(win);
}
function onMainWindowLoad({window}) {attach(window);}
function onMainWindowUnload({window}) {windows.delete(window);}
function shutdown() {
  for (const state of windows.values()) state.close();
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
  const original=nativeList(id);
  let keys=original.map(t=>t.name);
  const base=readRules(id), rules=new Map(base);
  const names=Array.from(new Set([...tags.map(t=>t.tag),...keys,...rules.keys()])).sort((a,b)=>a.localeCompare(b));
  if (!names.length) return win.alert(ui.empty);
  let selected=names.includes(targetName)?targetName:names[0], draft, busy=false;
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
  add(right,'strong',ui.keys);
  add(right,'div',ui.order,'muted');
  const slots=add(right,'div');
  const append=button(right,ui.append,()=>{
    if (keys.length<9 && !keys.includes(selected)) { keys.push(selected); renderKeys(); }
  },'wide');
  button(right,ui.importColors,()=>{
    for (const t of original) if (!rules.has(t.name)) rules.set(t.name,plain(t.color));
    load();
  },'wide');
  const footer=add(dialog,'div',null,'rowz');
  const message=add(footer,'div','','grow muted');
  button(footer,ui.cancel,()=>{if(!busy) dialog.close();});
  const save=button(footer,ui.save,commit,'primary');
  const fallback=name=>plain(original.find(t=>t.name===name)?.color || '#4366CB');
  function renderKeys() {
    slots.replaceChildren();
    for (let i=0;i<9;i++) {
      const name=keys[i], row=add(slots,'div',null,'slot');
      add(row,'strong',String(i+1));
      if (!name) {add(row,'span','—','muted');continue;}
      row.append(marker(doc,rules.get(name)||fallback(name),name));
      add(row,'span',name,'grow clip').title=name;
      const up=button(row,'↑',()=>{[keys[i-1],keys[i]]=[keys[i],keys[i-1]];renderKeys();});
      up.disabled=!i; up.title=ui.up;
      button(row,'×',()=>{keys.splice(i,1);renderKeys();}).title=ui.remove;
    }
    append.disabled=keys.length>=9 || keys.includes(selected);
  }
  function renderList() {
    const term=search.value.toLowerCase(), f=filter.value;
    const matches=names.filter(n=>n.toLowerCase().includes(term) &&
      (!f || (f==='custom'?rules.has(n):f==='none'?!rules.get(n)?.group:rules.get(n)?.group===f.slice(1))));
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
    do { more(); } while(end<matches.length && list.scrollHeight<pos+400);
    list.onscroll=()=>{if(end<matches.length && list.scrollHeight-list.scrollTop<500) more();};
    list.scrollTop=pos;
    count.textContent=ui.count(matches.length,rules.size);
  }
  function refresh(){
    const current=filter.value;
    filter.replaceChildren(); groups.replaceChildren();
    for (const [k,v] of [['',ui.all],['custom',ui.custom],['none',ui.none]]) add(filter,'option',v).value=k;
    for(const g of new Set([...rules.values()].map(r=>r.group).filter(Boolean))) {
      add(filter,'option',g).value=':'+g; add(groups,'option',g).value=g;
    }
    filter.value=current;
    if (filter.selectedIndex<0) filter.selectedIndex=0;
    preview.replaceChildren(marker(doc,draft,selected,17));
    add(preview,'strong',selected);
    preview.title=selected;
    reset.disabled=!rules.has(selected);
    message.textContent=ui.local;
    save.disabled=false;
    renderKeys(); renderList();
  }
  function load(){
    draft=rules.get(selected)||fallback(selected);
    group.value=draft.group;
    picker.value=value.value=draft.a;
    refresh();
  }
  function change(){
    const a=color(value.value);
    if (!a) {
      save.disabled=true; message.textContent=ui.invalid;return;
    }
    draft={a,group:group.value.trim()};
    picker.value=a;
    rules.set(selected,draft); refresh();
  }
  async function commit(){
    if (busy || save.disabled) return;
    const changed=JSON.stringify(keys)!==JSON.stringify(original.map(t=>t.name));
    const entries=keys.map(name=>({name,color:(rules.get(name)||fallback(name)).a.toLowerCase()}));
    if (base!==readRules(id) || (changed && JSON.stringify(original)!==JSON.stringify(nativeList(id)))) {
      return win.alert(ui.stale);
    }
    if (changed && !lib.editable) return win.alert(ui.readonly);
    const warning=ui.warning;
    if (changed && !win.confirm(warning+ui.confirm+'\n'+entries.map((t,i)=>(i+1)+'  '+t.name+'  '+t.color).join('\n'))) return;
    busy=true; grid.inert=true;
    try {
      if (changed) {
        if (entries.length) await Zotero.SyncedSettings.set(id,'tagColors',entries);
        else await Zotero.SyncedSettings.clear(id,'tagColors');
      }
      Zotero.Prefs.set(pref(id),JSON.stringify([...rules]),true);
      cache.set(id,rules);
      for (const state of windows.values()) state.schedule();
      dialog.close();
    } catch(e) {Zotero.logError(e);win.alert(String(e));}
    finally {busy=false;grid.inert=false;}
  }
  search.oninput=filter.onchange=()=>{list.scrollTop=0;renderList();};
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

