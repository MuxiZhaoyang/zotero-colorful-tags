const startReal=startup;
startup=async function(){
 const dir=Services.dirsvc.get('ProfD',Components.interfaces.nsIFile).path;
 const log=msg=>Zotero.File.putContentsAsync(dir+'\\result.txt',String(msg));
 try {
 await log('loaded');
 await startReal();
 await Zotero.uiReadyPromise;
 await Zotero.Promise.delay(1500);
 const win=Zotero.getMainWindow(),doc=win.document;
 if(!Zotero.DataDirectory.dir.startsWith(dir+'\\'))throw Error('wrong profile');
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
 await openTag('Tag8');
 q('input[type=search]').value='';
 q('input[type=search]').oninput();
 const originalTags=JSON.stringify(item.getTags());
 const all=s=>Array.from(doc.querySelectorAll('#zct-editor '+s));
 for(let i=0;i<12;i++){
   all('.list button')[i].click();
   const [group,primary,secondary]=all('input[type=text]');
   group.value='Group'+(i%2);
   const [,shape,split]=all('select');
   shape.value=['circle','square','diamond'][i%3];
   split.value=['lr','tb','solid'][i%3];
   primary.value='rgb(30,100,225)';
   secondary.value='#F90';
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
 q('input[type=checkbox]').checked=true;
 try {
   win.confirm=()=>true;
   await q('.primary').onclick();
 } finally {win.confirm=savedConfirm;}
 await Zotero.Promise.delay(600);
 const marks=doc.querySelectorAll('.zct-dots .tag-swatch');
 const stride=marks[1].getBoundingClientRect().left-marks[0].getBoundingClientRect().left;
 const expected=parseFloat(win.getComputedStyle(marks[0]).fontSize)*7/13;
 if(Math.abs(stride-expected)>0.1 || nativeList(item.libraryID)[0].color!=='#123456') throw Error('Spacing or sync failure '+stride+' vs '+expected);
 cache.clear();
 const entries=[...readRules(item.libraryID)];
 const result={
   menu:windows.size, rules:entries.length,
   stride,expected,context:true,sync:true,
   rgb:entries.every(([name,r])=>r.a===(name==='Tag0'?'#123456':'#1E64E1')&&r.b==='#FF9900'),
   groups:new Set(entries.map(([,r])=>r.group)).size,
   keys:nativeList(item.libraryID).length,
   key9:Zotero.Tags.getColorByPosition(item.libraryID,8).name,
   dots:doc.querySelector('.zct-dots')?.title.split(' · ').length,
   gradient:doc.querySelector('.zct-dots span span')?.style.background,
   labels:doc.querySelectorAll('.zct-label').length,
   unchanged:originalTags===JSON.stringify(item.getTags())
 };
 shutdown();
 result.cleaned=!doc.querySelector('.zct-dots,.zct-hidden,.zct-label');
 await log(JSON.stringify(result));
 }catch(e){await log(String(e)+' '+e.stack);}
};
