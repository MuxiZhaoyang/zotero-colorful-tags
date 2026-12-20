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
 item.addTag('ZZZ-plain');
 await item.saveTx();
 await win.ZoteroPane.selectItem(item.id);
 await Zotero.Promise.delay(500);
 const snapshot=async()=>JSON.stringify({
   native:nativeList(item.libraryID),
   synced:Zotero.SyncedSettings.get(item.libraryID,'tagColors'),
   db:await Zotero.DB.columnQueryAsync("SELECT value FROM syncedSettings WHERE libraryID=? AND setting='tagColors'",[item.libraryID]),
   tags:await Zotero.DB.columnQueryAsync("SELECT tagID||'-'||type FROM itemTags WHERE itemID=? ORDER BY tagID",[item.id]),
   methods:JSON.stringify(item.getTags())
 });
 const baseline=await snapshot();
 if(nativeList(item.libraryID).length)throw Error('Expected an uncolored library');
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
 if(all('.list button').at(-1)?.title!=='Tag8')throw Error('Legacy colored tag should be last');
 const targets=Array.from({length:12},(_,i)=>'Tag'+i).sort((a,b)=>a.localeCompare(b));
 for(let i=0;i<12;i++){
   all('.list button').find(el=>el.title===targets[i]).click();
   const [group,primary]=all('input[type=text]');
   group.value='Group'+(i%2);
   primary.value='rgb(30,100,225)';
   primary.oninput();
   if(q('.list button').title!=='ZZZ-plain' && i===11)throw Error('Uncolored tag was not first');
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
 if(Math.abs(stride-expected)>0.1 || baseline!==await snapshot()) throw Error('Spacing or isolation failure '+stride+' vs '+expected);
 if(![...marks].every(m=>!m.children.length && m.classList.contains('colored') && !m.style.background))throw Error('Non-native marker');
 if(!doc.getElementById('zct-tools') || q('.preview'))throw Error('Menu or keyboard failure');
 const label=name=>Array.from(doc.querySelectorAll('.tag-selector-item > .zct-label')).find(el=>el.textContent===name);
 const checks=[];
 const panel=Array.from(doc.querySelectorAll('.tag-selector-item'));
 const plainTag=panel.find(el=>el.textContent==='ZZZ-plain');
 const colored=panel.filter(el=>el.classList.contains('colored'));
 if(!plainTag || colored.length!==12 || panel.at(-1)!==plainTag ||
    colored.some((el,i)=>el!==panel[i] || win.getComputedStyle(el).fontWeight!=='600') ||
    colored.slice(0,9).some((el,i)=>el.textContent!==localKeys(item.libraryID)[i]) ||
    win.getComputedStyle(plainTag).fontWeight==='600' ||
    plainTag.getBoundingClientRect().top<=colored.at(-1).getBoundingClientRect().bottom ||
    win.ZoteroPane.tagSelector.state.tagColors.size!==0)
   throw Error('Tag partition: '+panel.map(el=>[el.textContent,el.className,win.getComputedStyle(el).fontWeight,el.offsetTop].join('/')).join(','));
 function dot(name){
   const css=win.getComputedStyle(label(name).parentElement,'::before');
   return css.content==='none' ? 'missing' : css.backgroundColor;
 }
 for(const name of ['Tag0','Tag9']){
   const originalColor=win.getComputedStyle(label(name)).color;
   const idleDot=dot(name);
   label(name).click();
   await Zotero.Promise.delay(450);
   const text=label(name), tag=text.parentElement;
   const ink=win.getComputedStyle(text).color, background=win.getComputedStyle(tag).backgroundColor;
   if(!tag.classList.contains('selected') || ink===background || background!==idleDot)throw Error('Selected label: '+name+' '+ink+' '+background);
   checks.push({name,ink,background,idleDot,selectedDot:dot(name),originalColor});
   text.click();
   await Zotero.Promise.delay(450);
   if(label(name).parentElement.classList.contains('selected') || win.getComputedStyle(label(name)).color!==originalColor)throw Error('Reset failed '+name);
 }
 const second=new Zotero.Item('book');
 second.setField('title','Second');
 second.addTag('Tag0'); second.addTag('Tag9');
 await second.saveTx();
 await win.ZoteroPane.selectItem(second.id);
 await Zotero.Promise.delay(400);
 const view=win.ZoteroPane.itemsView;
 let redraws=0,stale=0;
 for(const target of [item,second,item,second]){
   await win.ZoteroPane.selectItem(target.id);
   view.tree.invalidate();
   await Promise.resolve();
   for(const row of doc.querySelectorAll('#zotero-items-tree .row[id*="-row-"]')){
     const ref=view.getRow(+row.id.split('-').pop())?.ref;
     if(![item.id,second.id].includes(ref?.id))continue;
     redraws++;
     const stack=row.querySelector('.zct-dots');
     if(!stack?.title.split(' · ').includes('Tag9') ||
        !stack.querySelector('[data-color="#123456"]') ||
        row.querySelector('.colored-tag-swatches:not(.zct-dots):not(.zct-hidden)'))stale++;
   }
 }
 await win.ZoteroPane.selectItem(item.id);
 await Zotero.Promise.delay(300);

 if(!redraws || stale || checks.some(c=>c.idleDot!==c.selectedDot || c.idleDot!==(c.name==='Tag0'?'rgb(18, 52, 86)':'rgb(30, 100, 225)')))
   throw Error(JSON.stringify({checks,redraws,stale}));
 cache.clear();
 const entries=[...readRules(item.libraryID)];
 const result={
   locale,menu:windows.size, rules:entries.length,checks,redraws,stale,partition:true,
   stride,expected,context:true,migration:true,nativeCircles:true,
   rgb:entries.every(([name,r])=>r.a===(name==='Tag0'?'#123456':'#1E64E1')&&Object.keys(r).length===2),
   groups:new Set(entries.map(([,r])=>r.group)).size,
   keys:localKeys(item.libraryID).length,
   key9:localKeys(item.libraryID)[8],
   dots:Math.max(...Array.from(doc.querySelectorAll('.zct-dots'),el=>el.title.split(' · ').length)),
   labels:doc.querySelectorAll('.zct-label').length,
   unchanged:originalTags===JSON.stringify(item.getTags())
 };
 second.addTag('NewTag');
 await second.saveTx();
 await Zotero.Promise.delay(500);
 await openTag('NewTag');
 const added=all('input[type=text]')[1];
 added.value='#CA2042';added.oninput();
 await q('.primary').onclick();
 await Zotero.Promise.delay(500);
 result.newTag=dot('NewTag');
 if(result.newTag!=='rgb(202, 32, 66)') throw Error('Missing newly assigned dot');
 const rects=Array.from(doc.querySelectorAll('.tag-selector-item > .zct-label'),el=>el.parentElement.getBoundingClientRect());
 if(rects.some((a,i)=>rects.slice(i+1).some(b=>a.top===b.top && a.right>b.left && b.right>a.left)))throw Error('Overlapping tag cells');
 const delay=ms=>Zotero.Promise.delay(ms);
 const assert=(ok,why)=>{if(!ok)throw Error(why);};
 shutdown();await delay(350);
 assert(baseline===await snapshot() && !doc.querySelector('.tag-selector-item.colored,.zct-label,.zct-dots,.zct-hidden,[style*="--zct"],#zct-tools,#zotero-items-tree .tag-swatch.colored'),'Empty palette not restored');
 await startReal();await delay(350);
 assert(baseline===await snapshot() && dot('Tag0')==='rgb(18, 52, 86)','Local colors lost');
 result.emptyIsolation=true;
 await openTag('NewTag');
 const light=all('input[type=text]')[1];
 light.value='#FFEE99';light.oninput();
 await q('.primary').onclick();await delay(350);
 label('NewTag').click();await delay(400);
 assert(win.getComputedStyle(label('NewTag')).color==='rgb(0, 0, 0)' &&
   win.getComputedStyle(label('NewTag').parentElement).backgroundColor==='rgb(255, 238, 153)','Light contrast');
 label('NewTag').click();await delay(400);
 await openTag('NewTag');
 all('.panel:nth-child(2) button.wide')[1].click();
 await q('.primary').onclick();await delay(350);
 const resetTag=Array.from(doc.querySelectorAll('.tag-selector-item')).find(el=>el.textContent==='NewTag');
 assert(resetTag && !resetTag.classList.contains('colored') && !label('NewTag') &&
   resetTag.offsetTop>label('Tag9').parentElement.offsetTop,'Reset did not restore plain tag');
 result.reset=true;
 async function menuDelete(name,answer) {
   const selector=win.ZoteroPane.tagSelector;
   selector.contextTag={name};
   let asked=0;
   try {
     win.confirm=message=>{if(message.includes(name))asked++;return answer;};
     doc.getElementById('delete-tag').doCommand();
     await delay(250);
   } finally {win.confirm=savedConfirm;}
   assert(asked===1,'Unexpected deletion prompt count '+asked);
   await delay(400);
 }
 const hasLabel=name=>Array.from(doc.querySelectorAll('.tag-selector-item > span')).some(el=>el.textContent===name);
 await menuDelete('Tag9',false);
 assert(item.hasTag('Tag9') && second.hasTag('Tag9') && label('Tag9'),'Cancel lost tag');
 await menuDelete('Tag9',true);
 assert(!item.hasTag('Tag9') && !second.hasTag('Tag9') && !hasLabel('Tag9') && !readRules(item.libraryID).has('Tag9'),'Ghost tag');
 const oldRule=readRules(item.libraryID).get('Tag8');
 await Zotero.Tags.rename(item.libraryID,'Tag8','Renamed');
 await delay(400);
 assert(!hasLabel('Tag8') && label('Renamed') && readRules(item.libraryID).get('Renamed')?.group===oldRule.group,'Rename lost group');
 await openTag('Renamed');
 try {
   win.confirm=()=>false;
   await q('.zct-delete').onclick();
   assert(item.hasTag('Renamed') && q('.preview'),'Editor cancel lost tag');
   win.confirm=()=>true;
   await q('.zct-delete').onclick();
 }finally{win.confirm=savedConfirm;}
 await delay(400);
 assert(!item.hasTag('Renamed') && !hasLabel('Renamed') && !readRules(item.libraryID).has('Renamed'),'Editor deletion failed');
 result.tagActions=true;
 const before=Zotero.Prefs.get(pref(item.libraryID),true);
 const beforeKeys=JSON.stringify(nativeList(item.libraryID));
 doc.getElementById('zct-tools').doCommand();
 for(let i=0;i<50&&!q('.preview');i++)await delay(40);
 const search=q('input[type=search]'),filter=q('select');
 assert(q('.preview').title===q('.list button').title && q('.preview').title==='NewTag','Initial editor selection');
 filter.value='uncolored';filter.onchange();
 assert(all('.list button').map(el=>el.title).join(',')==='NewTag,ZZZ-plain','Uncolored filter');
 filter.value='';filter.onchange();
 result.uncoloredFirst=true;
 const find=s=>{search.value=s;search.oninput();};
 find('Tag7');
 result.search=q('.preview').title;
 assert(result.search==='Tag7','Wrong search target');
 find('missing-tag');
 result.emptySearch=q('.panel:nth-child(2)').inert;
 assert(result.emptySearch,'Empty search allows editing');
 find('');
 filter.value=':Group1'; filter.onchange();
 assert(all('.list button').length===5,'Group filter');
 assert(q('.list button.active')?.title===q('.preview').title,'Wrong group target');
 const input=all('input[type=text]')[1];
 input.value='rgb(256,0,1)'; input.oninput();
 assert(q('.primary').disabled,'Invalid RGB accepted');
 input.value='#3bf'; input.oninput();
 assert(q('input[type=color]').value==='#33bbff','HEX shorthand');
 assert(q('.panel:last-child button.wide').disabled,'Shortcut limit');
 all('.slot')[1].querySelector('button').click();
 try {
   win.confirm=()=>false;
   await q('.primary').onclick();
 } finally {win.confirm=savedConfirm;}
 assert(q('.preview') && beforeKeys===JSON.stringify(nativeList(item.libraryID)),'Rejected change saved');
 doc.querySelector('#zct-editor > .rowz:last-child button').click();
 await delay(150);
 assert(before===Zotero.Prefs.get(pref(item.libraryID),true) && !q('.preview'),'Cancel persisted');
 result.cancel=true;
 await win.ZoteroPane.selectItem(second.id);
 const key=localKeys(item.libraryID)[8];
 for(const expected of [true,false]){
   doc.querySelector('#zotero-items-tree .virtualized-table').dispatchEvent(new win.KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'9',code:'Digit9'}));
   for(let i=0;i<30 && second.hasTag(key)!==expected;i++)await delay(50);
   assert(second.hasTag(key)===expected,'Digit9 toggle');
   await delay(250);
 }
 result.keyToggle=true;
 const library=new Zotero.Group({groupID:9012345,name:'Test library',description:'',version:1,editable:true,filesEditable:true});
 await library.saveTx();
 await library.waitForDataLoad('item');
 const other=new Zotero.Item('book');
 other.libraryID=library.libraryID;
 other.setField('title','Other library');other.addTag('Tag0');
 await other.saveTx();
 await win.ZoteroPane.selectItem(other.id);
 await delay(550);
 assert(win.ZoteroPane.getSelectedLibraryIDs()[0]===library.libraryID,'Library selection');
 assert(!label('Tag0') && !doc.querySelector('.zct-dots'),'Library color leak');
 await openTag('Tag0');
 const otherColor=all('input[type=text]')[1];
 otherColor.value='#BA55D3';otherColor.oninput();
 await q('.primary').onclick();await delay(350);
 assert(dot('Tag0')==='rgb(186, 85, 211)','Second library color');
 for(let i=0;i<320;i++)other.addTag('测试-'+i);
 await other.saveTx();
 library.editable=false;library.filesEditable=false;await library.saveTx();
 await delay(400);
 await edit(win);
 result.firstBatch=all('.list button').length;
 assert(result.firstBatch===150,'Unbounded initial list');
 const largeSearch=q('input[type=search]');
 largeSearch.value='测试-319';largeSearch.oninput();
 assert(q('.preview').title==='测试-319','Search outside first batch');
 assert(q('.panel:last-child button.wide').disabled,'Read-only shortcut allowed');
 assert(q('.zct-delete').disabled,'Read-only deletion allowed');
 q('.palette button').click();
 await q('.primary').onclick();await delay(300);
 assert(readRules(library.libraryID).has('测试-319') && !nativeList(library.libraryID).length,'Read-only local settings');
 result.readOnly=true;
 await win.ZoteroPane.selectItem(item.id);await delay(450);
 assert(dot('Tag0')==='rgb(18, 52, 86)','First library color lost');
 result.libraries=true;
 shutdown();
 await delay(300);
 assert(doc.querySelectorAll('.tag-selector-item.colored').length===0,'Native selector not restored');
 result.cleaned=!doc.querySelector('.zct-dots,.zct-hidden,.zct-label,#zct-tools');
 await Zotero.Tags.setColor(item.libraryID,'Tag0','#ff6666');
 await Zotero.Tags.setColor(item.libraryID,'Tag4','#5fb236');
 await delay(350);
 const nativeBefore=await snapshot();
 await startReal();await delay(350);
 await openTag('Tag0');
 all('input[type=text]')[0].value='LocalOnly'; all('input[type=text]')[0].oninput();
 await q('.primary').onclick();await delay(350);
 assert(nativeBefore===await snapshot() && dot('Tag0')==='rgb(18, 52, 86)','Existing palette overwritten');
 shutdown();await delay(350);
 assert(nativeBefore===await snapshot() && doc.querySelectorAll('.tag-selector-item.colored').length===2 &&
   doc.querySelector('.tag-selector-item[data-color="#ff6666"]') && !doc.querySelector('[style*="--zct"],.zct-dots,.zct-label'),'Native palette not restored');
 result.existingIsolation=true;
 await startReal();await delay(350);
 assert(dot('Tag0')==='rgb(18, 52, 86)' && doc.querySelectorAll('#zct-tools').length===1,'Re-enable');
 const savedDialog=win.openDialog;
 try {
   const selector=win.ZoteroPane.tagSelector;
   let splits=0;
   selector.contextTag={name:'Tag1'};
   win.openDialog=(url,title,flags,source,out)=>{
     assert(url.includes('longTagFixer') && source.oldTag==='Tag1','Wrong split target');
     if(++splits===2) out.result={op:'split',tags:['PartA','PartB']};
   };
   doc.getElementById('split-tag').doCommand();await delay(400);
   assert(splits===1 && item.hasTag('Tag1') && label('Tag1'),'Split cancellation');
   doc.getElementById('split-tag').doCommand();await delay(700);
   assert(splits===2 && item.hasTag('PartA') && item.hasTag('PartB') && !item.hasTag('Tag1')
     && !hasLabel('Tag1') && !readRules(item.libraryID).has('Tag1') && !Zotero.Tags.getColor(item.libraryID,'Tag1'),'Split cleanup');
   result.split=true;
 } finally {win.openDialog=savedDialog;}
 await menuDelete('Tag0',true);
 assert(!item.hasTag('Tag0') && !second.hasTag('Tag0') && other.hasTag('Tag0') &&
   readRules(library.libraryID).has('Tag0') && !hasLabel('Tag0') &&
   !Zotero.Tags.getColor(item.libraryID,'Tag0'),'Shortcut deletion / library isolation');
 result.nativeDelete=true;
 shutdown();
 result.reloaded=true;
 await log(JSON.stringify(result));
 }catch(e){await log(String(e)+' '+e.stack);}
};
