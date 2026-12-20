// Test-only companion. Packaged exclusively by smoke.ps1 -Lifecycle.
async function startup() {
  const dir=Services.dirsvc.get('ProfD',Components.interfaces.nsIFile).path;
  const log=msg=>Zotero.File.putContentsAsync(dir+'\\result.txt',String(msg));
  if (!/\\zct-[0-9a-f-]{36}$/i.test(dir)) return;
  try {
    await Zotero.uiReadyPromise;
    if (Zotero.DataDirectory.dir!==dir+'\\data' ||
        !(await Zotero.File.getContentsAsync(dir+'\\zct-test-only')).includes('isolation-test@zct.local')) return;
    const {AddonManager}=ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');
    const plugin=await AddonManager.getAddonByID('colorful-tags@zct.local');
    const win=Zotero.getMainWindow(),doc=win.document;
    const delay=ms=>Zotero.Promise.delay(ms);
    const assert=(cond,msg)=>{if(!cond)throw Error(msg);};
    await delay(1200);
    assert(plugin?.isActive && plugin.getResourceURI().spec.includes(dir.replaceAll('\\','/').split('/').pop()),'Wrong test package');
    await plugin.disable();await delay(550);
    const item=new Zotero.Item('book');
    item.setField('title','Lifecycle');
    item.addTag('Alpha');item.addTag('Beta');
    await item.saveTx();
    await win.ZoteroPane.selectItem(item.id);
    await delay(400);
    const id=item.libraryID;
    const snapshot=async()=>JSON.stringify({
      colors:[...Zotero.Tags.getColors(id)],
      synced:Zotero.SyncedSettings.get(id,'tagColors'),
      settings:await Zotero.DB.columnQueryAsync("SELECT value FROM syncedSettings WHERE libraryID=? AND setting='tagColors'",[id]),
      tags:await Zotero.DB.columnQueryAsync("SELECT tagID||':'||type FROM itemTags WHERE itemID=? ORDER BY tagID",[item.id]),
      item:await Zotero.DB.columnQueryAsync("SELECT dateModified||':'||version||':'||synced FROM items WHERE itemID=?",[item.id])
    });
    const ui=()=>JSON.stringify([...doc.querySelectorAll('.tag-selector-item')].map(el=>[
      el.textContent,el.classList.contains('colored'),el.dataset.color,
      win.getComputedStyle(el).fontWeight,win.getComputedStyle(el,'::before').backgroundColor
    ]));
    const q=s=>doc.querySelector('#zct-editor '+s);
    const clean=()=>!doc.querySelector('#zct-tools,.zct-label,.zct-hidden,.zct-dots,[style*="--zct"],#zct-editor');
    const render=win.ZoteroPane.tagSelector.render;
    const result={locale:Zotero.locale};
    for(const populated of [false,true]){
      if(populated){
        // Simulate an installation with no plugin preferences and one native color.
        for (const key of ['rules','shortcuts','imported']) {
          Zotero.Prefs.clear('extensions.zct.'+key+'.'+id,true);
        }
        await Zotero.Tags.setColor(id,'Alpha','#ff6666');
        await delay(500);
      }
      const before=await snapshot(), display=ui();
      assert(clean() && doc.querySelectorAll('.tag-selector-item.colored').length===Number(populated),'Initial state');
      const writes=[];
      const observer=Zotero.Notifier.registerObserver({notify(e,t,ids){
        if(t==='item-tag' || t==='setting' && ids.includes(id+'/tagColors'))writes.push([e,t]);
      }},['setting','item-tag'],'zct-isolation');
      await plugin.enable();await delay(550);
      const palette=()=>new Map(JSON.parse(Zotero.Prefs.get('extensions.zct.rules.'+id,true)));
      assert(Zotero.Prefs.get('extensions.zct.imported.'+id,true),'Missing import marker');
      assert(populated?palette().get('Alpha')?.a==='#ff6666':palette().size===0,'First-launch palette');
      doc.getElementById('zct-tools').doCommand();
      await delay(350);
      if(populated){
        assert(q('.list button').title==='Beta' && q('.preview').title==='Beta','Uncolored priority');
        q('.list button[title="Alpha"]').click();
        assert(q('input[type=color]').value==='#ff6666','Wrong imported color');
      }
      const input=doc.querySelectorAll('#zct-editor input[type=text]')[1];
      input.value=populated?'#00AA55':'#663399';input.oninput();
      if(!populated)q('.panel:last-child button.wide').click();
      const confirm=win.confirm;
      try{win.confirm=()=>true;await q('.primary').onclick();}finally{win.confirm=confirm;}
      await delay(400);
      assert(doc.querySelector('.zct-dots') && doc.querySelector('.zct-label'),'Preview missing');
      assert(before===await snapshot(),'Native changes while enabled');
      if(populated){
        assert(palette().get('Alpha')?.a==='#00AA55','Local override');
        await plugin.disable();await delay(450);
        assert(display===ui(),'Native display not restored');
        await plugin.enable();await delay(550);
        assert(doc.querySelector('.tag-selector-item[data-color="#00aa55"]'),'Local edit overwritten on re-enable');
        doc.getElementById('zct-tools').doCommand();await delay(350);
        q('.list button[title="Alpha"]').click();
        doc.querySelectorAll('#zct-editor .panel:nth-child(2) button.wide')[1].click();
        await q('.primary').onclick();await delay(350);
        await plugin.disable();await delay(450);
        await plugin.enable();await delay(550);
        assert(palette().size===0 && !doc.querySelector('.tag-selector-item.colored,.zct-dots'),'Empty palette was re-imported');
        assert([...doc.querySelectorAll('#zotero-items-tree .colored-tag-swatches')].every(el=>win.getComputedStyle(el).display==='none'),'Native dots leaked');
        assert(before===await snapshot(),'Reset modified native settings');
        result.importOnce=true;
      }
      if(populated)await plugin.uninstall();else await plugin.disable();
      await delay(850);
      Zotero.Notifier.unregisterObserver(observer);
      assert(!writes.length,'Unexpected writes '+JSON.stringify(writes));
      assert(before===await snapshot(),'Database changed');
      assert(clean() && win.ZoteroPane.tagSelector.render===render,'Cleanup failed');
      assert(display===ui(),'Native UI mismatch '+display+' => '+ui());
      if(populated)result.uninstalled=!(await AddonManager.getAddonByID(plugin.id));
      else result.disabled=!plugin.isActive;
    }
    result.preserved=true;
    await log(JSON.stringify(result));
  }catch(e){await log('Error: '+e+' '+e.stack);}
}
