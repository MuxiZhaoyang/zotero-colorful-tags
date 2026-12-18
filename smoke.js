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
 await edit(win);
 const q=s=>doc.querySelector('#zct-editor '+s);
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
 cache.clear();
 const entries=[...readRules(item.libraryID)];
 const result={
   menu:windows.size, rules:entries.length,
   rgb:entries.every(([,r])=>r.a==='#1E64E1'&&r.b==='#FF9900'),
   groups:new Set(entries.map(([,r])=>r.group)).size,
   keys:nativeList(item.libraryID).length,
   key9:Zotero.Tags.getColorByPosition(item.libraryID,8).name,
   dots:doc.querySelector('.zct-dots')?.title.split(' · ').length,
   gradient:doc.querySelector('.zct-dots span')?.style.background,
   labels:doc.querySelectorAll('.zct-label').length,
   unchanged:originalTags===JSON.stringify(item.getTags())
 };
 shutdown();
 result.cleaned=!doc.querySelector('.zct-dots,.zct-hidden,.zct-label');
 await log(JSON.stringify(result));
 }catch(e){await log(String(e)+' '+e.stack);}
};
