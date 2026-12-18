const startReal=startup;
startup=async function(){
 const dir=Services.dirsvc.get('ProfD',Components.interfaces.nsIFile).path;
 const sep=Zotero.isWin?'\\':'/';
 const log=msg=>Zotero.File.putContentsAsync(dir+sep+'result.txt',String(msg));
 try {
 await log('loaded');
 await startReal();
 await Zotero.uiReadyPromise;
 await Zotero.Promise.delay(1500);
 const win=Zotero.getMainWindow(),doc=win.document;
 if(!Zotero.DataDirectory.dir.startsWith(dir+sep))throw Error('wrong profile');
 await log('ready '+windows.size);
 const item=new Zotero.Item('book');
 item.setField('title','Test');
 for(let i=0;i<12;i++)item.addTag('Tag'+i);
 await item.saveTx();
 await win.ZoteroPane.selectItem(item.id);
 await Zotero.Promise.delay(500);
 const q=s=>doc.querySelector('#zct-editor '+s);
 async function openTag(name) {
   win.ZoteroPane.tagSelector.contextTag={name};
   const cmd=doc.getElementById('assign-color-tag');
   const guard=e=>{e.stopImmediatePropagation();e.preventDefault();};
   cmd.addEventListener('command',guard,true);
   try {cmd.doCommand();} finally {cmd.removeEventListener('command',guard,true);}
   for(let i=0;i<40&&!q('.preview');i++)await Zotero.Promise.delay(50);
   if(q('.preview')?.title!==name)throw Error('Context command did not select '+name);
 }
 Zotero.Prefs.set(pref(item.libraryID),JSON.stringify([['Tag8',{a:'#8944CC',b:'#112233',group:'Legacy',shape:'diamond',split:'lr'}]]),true);
 cache.clear();
 await openTag('Tag8');
 const locale=Zotero.locale;
 const zh=locale.startsWith('zh');
 if(q('.primary').textContent!==(zh?'保存':'Save') || doc.getElementById('zct-tools').label!==(zh?'多彩标签…':'Colorful Tags…')) throw Error('Localization failure '+locale);
 if(q('.preview span').style.borderRadius!=='50%' || q('input[type=color]').value!=='#8944cc'
    || q('input[type=text]').value!=='Legacy' || q('input[type=checkbox]') || q('.panel:nth-child(2) select')) throw Error('Migration/UI failure');
 q('input[type=search]').value='';
 q('input[type=search]').oninput();
 const originalTags=JSON.stringify(item.getTags());
 const all=s=>Array.from(doc.querySelectorAll('#zct-editor '+s));
 for(let i=0;i<12;i++){
   all('.list button')[i].click();
   const [group,primary]=all('input[type=text]');
   group.value='Group'+(i%2);
   primary.value='rgb(30,100,225)';
   primary.oninput();
   if(i<9) q('.panel:last-child button.wide').click();
 }
 const savedConfirm=win.confirm;
 try{
   win.confirm=()=>true;
   await q('.primary').onclick();
 }finally{win.confirm=savedConfirm;}
 await Zotero.Promise.delay(800);
 await openTag('Tag0');
 const primary=all('input[type=text]')[1];
 primary.value='#123456';primary.oninput();
 q('.preview').dispatchEvent(new win.KeyboardEvent('keydown',{bubbles:true,code:'KeyS',metaKey:Zotero.isMac,ctrlKey:!Zotero.isMac}));
 await Zotero.Promise.delay(600);
 const marks=doc.querySelectorAll('.zct-dots .tag-swatch');
 const stride=marks[1].getBoundingClientRect().left-marks[0].getBoundingClientRect().left;
 const expected=parseFloat(win.getComputedStyle(marks[0]).fontSize)*7/13;
 if(Math.abs(stride-expected)>0.1 || nativeList(item.libraryID)[0].color!=='#1e64e1') throw Error('Spacing or shortcut failure '+stride+' vs '+expected);
 if(![...marks].every(m=>!m.children.length && m.classList.contains('colored') && !m.style.background))throw Error('Non-native marker');
 if(!doc.getElementById('zct-tools') || q('.preview'))throw Error('Menu or keyboard failure');
 const label=name=>Array.from(doc.querySelectorAll('.tag-selector-item > .zct-label')).find(el=>el.textContent===name);
 const checks=[];
 for(const name of ['Tag0','Tag9']){
   const originalColor=win.getComputedStyle(label(name)).color;
   label(name).click();
   await Zotero.Promise.delay(450);
   const text=label(name), tag=text.parentElement;
   const ink=win.getComputedStyle(text).color, background=win.getComputedStyle(tag).backgroundColor;
   if(!tag.classList.contains('selected') || ink===originalColor || ink===background || background==='rgba(0, 0, 0, 0)')throw Error('Selected label: '+name+' '+ink+' '+background);
   checks.push({name,ink,background});
   text.click();
   await Zotero.Promise.delay(450);
   if(label(name).parentElement.classList.contains('selected') || win.getComputedStyle(label(name)).color!==originalColor)throw Error('Reset failed '+name);
 }
 cache.clear();
 const entries=[...readRules(item.libraryID)];
 const result={
   locale,menu:windows.size, rules:entries.length,checks,
   stride,expected,context:true,migration:true,nativeCircles:true,
   rgb:entries.every(([name,r])=>r.a===(name==='Tag0'?'#123456':'#1E64E1')&&Object.keys(r).length===2),
   groups:new Set(entries.map(([,r])=>r.group)).size,
   keys:nativeList(item.libraryID).length,
   key9:Zotero.Tags.getColorByPosition(item.libraryID,8).name,
   dots:doc.querySelector('.zct-dots')?.title.split(' · ').length,
   labels:doc.querySelectorAll('.zct-label').length,
   unchanged:originalTags===JSON.stringify(item.getTags())
 };
 shutdown();
 result.cleaned=!doc.querySelector('.zct-dots,.zct-hidden,.zct-label,#zct-tools');
 await log(JSON.stringify(result));
 }catch(e){await log(String(e)+' '+e.stack);}
};
