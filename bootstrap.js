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
  if (!cache.has(id)) cache.set(id,new Map(JSON.parse(Zotero.Prefs.get(pref(id),true) || '[]')));
  return cache.get(id);
}
function marker(doc,r,name,size=10) {
  const el = doc.createElementNS(HTML,'span');
  const bg = r.split === 'solid' ? r.a :
    'linear-gradient('+(r.split==='lr'?'90':'180')+'deg,'+r.a+' 50%,'+r.b+' 50%)';
  el.style.cssText = 'display:inline-block;flex:none;box-sizing:border-box;width:'+size+'px;height:'+size+
    'px;background:'+bg+';border-radius:'+({circle:'50%',square:'22%',diamond:'12%'})[r.shape]+
    ';box-shadow:inset 0 0 0 1px #0002,0 0 0 0.5px #fff5;margin:0 3px;vertical-align:middle';
  if (r.shape==='diamond') {
    el.style.clipPath='polygon(50% 0,100% 50%,50% 100%,0 50%)';
  }
  el.setAttribute('title',r.group ? r.group+' · '+name : name);
  return el;
}
function nativeList(id) {
  return Array.from(Zotero.Tags.getColors(id),([name,v])=>({name,color:v.color,position:v.position}))
    .sort((a,b)=>a.position-b.position).map(({name,color})=>({name,color}));
}
function plain(a) {return {a,b:'#E8AE57',split:'solid',shape:'circle',group:''};}

function swatch(doc,r,name,previous) {
  // Let Zotero size and overlap each 12/13 em slot, including its selected-row border.
  const el=doc.createElementNS(HTML,'span');
  el.className='tag-swatch colored';
  el.style.color=r.a;
  el.dataset.color=r.a.toLowerCase();
  el.setAttribute('title',r.group ? r.group+' · '+name : name);
  if (r.shape!=='circle' || r.split!=='solid' || (previous && previous.shape!=='circle')) {
    const inner=marker(doc,r,name);
    el.style.background='none';
    el.style.position='relative';
    inner.style.cssText+=';position:absolute;inset:8.333%;margin:0;width:auto;height:auto';
    if (previous) {
      // Preserve both halves of a split marker in the exposed part of the stack.
      if (r.split==='lr') inner.style.background='linear-gradient(90deg,'+r.a+' 64%,'+r.b+' 64%)';
      el.style.maskImage='radial-gradient(circle at -8.333% 50%,transparent 47%,black 51%)';
    }
    el.append(inner);
  }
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
    dots.slice(0,visible).forEach(([name,r],i)=>box.append(swatch(doc,r,name,dots[i-1]?.[1])));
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
    if (r) el.style.setProperty('--zct',r.a);
    else el.style.removeProperty('--zct');
  }
}
function attach(win) {
  if (windows.has(win)) return;
  const doc=win.document, menu=doc.getElementById('menu_ToolsPopup');
  if (!menu) return;
  const button=doc.createXULElement('menuitem');
  button.setAttribute('label','多彩标签…');
  button.addEventListener('command',()=>edit(win).catch(e=>{Zotero.logError(e);win.alert(String(e));}));
  menu.append(button);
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
  style.textContent='.zct-hidden{display:none!important}.zct-label{color:var(--zct)!important;border-bottom:2px solid var(--zct)}';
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
  if (!id) return win.alert('请先选中一个文献库。');
  const lib=Zotero.Libraries.get(id);
  const tags=await Zotero.Tags.getAll(id);
  if (!windows.has(win) || doc.getElementById('zct-editor')) return;
  const original=nativeList(id);
  let keys=original.map(t=>t.name);
  const base=readRules(id), rules=new Map(base);
  const names=Array.from(new Set([...tags.map(t=>t.tag),...keys,...rules.keys()])).sort((a,b)=>a.localeCompare(b));
  if (!names.length) return win.alert('当前库没有标签。请先在 Zotero 中添加标签。');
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
  #zct-editor button{cursor:pointer}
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
  add(header,'strong','多彩标签','grow').style.fontSize='20px';
  add(header,'span',lib.name,'clip');
  const grid=add(dialog,'div',null,'grid');
  const left=add(grid,'div',null,'panel'), mid=add(grid,'div',null,'panel'), right=add(grid,'div',null,'panel');
  const search=input(left,'搜索标签','search'); search.className='wide';
  const filter=select(left,[]); filter.className='wide';
  const list=add(left,'div',null,'list');
  const count=add(left,'div','','muted');
  const preview=add(mid,'div',null,'preview clip');
  add(mid,'div','分组');
  const group=input(mid,'输入组名或选择已有分组'); group.className='wide';
  const groups=add(mid,'datalist'); groups.id='zct-groups'; group.setAttribute('list',groups.id);
  const mode=add(mid,'div',null,'rowz');
  const shape=select(mode,[['circle','圆形'],['square','圆角方形'],['diamond','菱形']]);
  const split=select(mode,[['solid','单色'],['lr','左右二分'],['tb','上下二分']]);
  shape.className=split.className='grow';
  add(mid,'div','颜色 · HEX 或 RGB');
  function field(label) {
    const row=add(mid,'div',null,'rowz');
    const picker=input(row,label,'color'), value=input(row,'#377AD7 或 55,122,215');
    value.className='grow';
    picker.oninput=()=>{value.value=picker.value.toUpperCase(); change();};
    value.oninput=change;
    return {row,picker,value};
  }
  const a=field('主色'), b=field('副色');
  const palette=add(mid,'div',null,'rowz');
  for (const c of ['#DA5252','#E48B38','#D4AF38','#299875','#318BAD','#4366CB','#8956C1','#CE5892']) {
    const dot=button(palette,'',ev=>{
      const f=ev.shiftKey && split.value!=='solid'?b:a;
      f.value.value=c; change();
    });
    dot.title=c;
    dot.style.cssText='background:'+c+';border-radius:50%;width:22px;height:22px;padding:0';
  }
  add(mid,'div','点击色块设置主色，Shift + 点击设置副色。','muted');
  button(mid,'应用当前样式',change,'wide');
  const reset=button(mid,'移除自定义样式与分组',()=>{rules.delete(selected);load();},'wide');
  add(right,'strong','原生快捷键 · 1–9');
  add(right,'div','顺序对应数字键，移除后自动前移。','muted');
  const slots=add(right,'div');
  const append=button(right,'加入当前标签',()=>{
    if (keys.length<9 && !keys.includes(selected)) { keys.push(selected); renderKeys(); }
  },'wide');
  button(right,'导入原生配色到样式',()=>{
    for (const t of original) if (!rules.has(t.name)) rules.set(t.name,plain(t.color));
    load();
  },'wide');
  const syncLabel=add(right,'label',null,'rowz muted');
  const sync=input(syncLabel,'更新快捷标签主色','checkbox');
  sync.disabled=!lib.editable;
  add(syncLabel,'span','本次将快捷标签主色写入原生同步设置（含 iOS）');
  const footer=add(dialog,'div',null,'rowz');
  const message=add(footer,'div','','grow muted');
  button(footer,'取消',()=>{if(!busy) dialog.close();});
  const save=button(footer,'保存',commit,'primary');
  const fallback=name=>plain(original.find(t=>t.name===name)?.color || '#4366CB');
  function renderKeys() {
    slots.replaceChildren();
    for (let i=0;i<9;i++) {
      const name=keys[i], row=add(slots,'div',null,'slot');
      add(row,'strong',String(i+1));
      if (!name) {add(row,'span','—','muted');continue;}
      row.append(marker(doc,rules.get(name)||fallback(name),name));
      add(row,'span',name,'grow clip').title=name;
      button(row,'↑',()=>{[keys[i-1],keys[i]]=[keys[i],keys[i-1]];renderKeys();}).disabled=!i;
      button(row,'×',()=>{keys.splice(i,1);renderKeys();}).title='移除快捷键';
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
    count.textContent=matches.length+' 个标签 · 已配置 '+rules.size+' 个';
  }
  function refresh(){
    const current=filter.value;
    filter.replaceChildren(); groups.replaceChildren();
    for (const [k,v] of [['','全部标签'],['custom','已配置'],['none','未分组']]) add(filter,'option',v).value=k;
    for(const g of new Set([...rules.values()].map(r=>r.group).filter(Boolean))) {
      add(filter,'option',g).value=':'+g; add(groups,'option',g).value=g;
    }
    filter.value=current;
    if (filter.selectedIndex<0) filter.selectedIndex=0;
    preview.replaceChildren(marker(doc,draft,selected,17));
    add(preview,'strong',selected);
    preview.title=selected;
    reset.disabled=!rules.has(selected);
    b.row.style.display=draft.split==='solid'?'none':'flex';
    message.textContent='样式仅保存在本机。修改快捷键会更新库的同步设置。';
    save.disabled=false;
    renderKeys(); renderList();
  }
  function load(){
    draft=rules.get(selected)||fallback(selected);
    group.value=draft.group; shape.value=draft.shape; split.value=draft.split;
    a.picker.value=a.value.value=draft.a;
    b.picker.value=b.value.value=draft.b;
    refresh();
  }
  function change(){
    const first=color(a.value.value), second=color(b.value.value);
    if (!first || (!second && split.value!=='solid')) {
      save.disabled=true; message.textContent='请输入有效 HEX 或三项 0–255 的 RGB 数值。';return;
    }
    draft={a:first,b:second||draft.b,group:group.value.trim(),shape:shape.value,split:split.value};
    a.picker.value=draft.a; b.picker.value=draft.b;
    rules.set(selected,draft); refresh();
  }
  async function commit(){
    if (busy || save.disabled) return;
    const reordered=JSON.stringify(keys)!==JSON.stringify(original.map(t=>t.name));
    const entries=keys.map(name=>({name,color:(rules.get(name)||fallback(name)).a.toLowerCase()}));
    const changed=reordered || (sync.checked && entries.some((t,i)=>t.color!==original[i].color.toLowerCase()));
    if (base!==readRules(id) || (changed && JSON.stringify(original)!==JSON.stringify(nativeList(id)))) {
      return win.alert('配置已在其他窗口更新，请重新打开多彩标签。');
    }
    if (changed && !lib.editable) return win.alert('当前库不可写，无法更新快捷键。');
    const warning=reordered ? '将替换原生快捷键和主色，未选中的标签将失去原生颜色。' : '将更新原生主色，快捷键顺序保持不变。';
    if (changed && !win.confirm(warning+'启用数据同步后会影响其他设备。继续吗？\n'+entries.map((t,i)=>(i+1)+'  '+t.name+'  '+t.color).join('\n'))) return;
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
  group.oninput=shape.onchange=split.onchange=change;
  dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
  dialog.addEventListener('close',()=>dialog.remove());
  dialog.addEventListener('keydown',ev=>ev.stopPropagation());
  if (targetName) search.value=selected;
  load(); dialog.showModal(); search.focus(); search.select();
}

