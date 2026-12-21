const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium', args:['--no-sandbox']});
  try {
    const page = await browser.newPage({baseURL:'http://pellicule'});
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => {console.error(e.message); process.exitCode = 1});
    page.on('console', m => {if(m.type()==='error') console.log(m.text().split('?')[0])});
    require('node:child_process').execSync('node --test tests/*.test.js',{stdio:'inherit'});
    const email = Date.now()+'@example.org';
    const password = crypto.randomUUID();
    await page.setViewportSize({width:320,height:780});
    await page.goto('/');
    assert.equal((await page.request.post('/index.php',{data:{action:'save'}})).status(),403);
    await page.goto('/watchlist.html');
    for (const url of ['/watchlist.html','/watchlist.html#favoris']) {
      await page.goto(url);
      await page.waitForSelector('[data-empty-state]');
      assert.equal(await page.locator('.film-card').count(),0);
    }
    await page.evaluate(()=>{
      const sample = {title:'Dune',type:'film',status:'to-watch',favorite:true};
      localStorage.setItem('pellicule.watchlist.v1',JSON.stringify([
        {...sample,id:'starter-dune'}, {...sample,id:'personal',title:'Mon film'}
      ]));
    });
    await page.goto('/watchlist.html');
    await page.reload();
    assert.deepEqual(await page.locator('.film-name').allTextContents(),['Mon film']);
    await page.click('.film-card:first-child .heart');
    await page.reload();
    assert.equal(await page.getAttribute('.film-card:first-child .heart','aria-pressed'),'false');
    console.log('Invité OK');
    await page.goto('/');
    await page.click('[href="/connexion"]');
    await page.click('[href="/inscription"]');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
    await page.fill('[name=nickname]','Test');
    await page.fill('[name=email]',email);
    await page.fill('[name=password]',password);
    await page.fill('[name=confirmation]',password);
    await page.click('form button');
    await page.waitForURL('**/watchlist.html');
    assert.equal(await page.evaluate(()=>pellicule.user.nickname),'Test');
    assert.equal(await page.evaluate(()=>pellicule.user.collection.items.length),0);
    console.log('Inscription et bibliothèque vide OK');
    await page.click('summary');
    await Promise.all([page.waitForNavigation(),page.click('.member-menu button')]);
    await page.waitForURL('http://pellicule/');
    assert.equal(await page.evaluate(()=>pellicule.user),null);
    await page.click('[href="/connexion"]');
    await page.fill('[name=email]',email);
    await page.fill('[name=password]',password);
    await page.click('form button');
    await page.waitForURL('**/watchlist.html');
    console.log('Déconnexion et connexion OK');
    const saved = async () => {
      for (let i=0; i<100; i++) {
        if (await page.evaluate(()=>!saving && !dirty)) return;
        await page.waitForTimeout(60);
      }
      throw new Error(await page.textContent('[data-storage-warning]'));
    };
    await page.goto('/profil');
    await page.fill('[name=nickname]','Essai');
    console.log('Avatar',await page.inputValue('[name=avatar]'));
    await page.fill('[name=bio]','Mon cinéma');
    await Promise.all([page.waitForNavigation(),page.click('#profile button')]);
    assert.equal(await page.textContent('.bio'),'Mon cinéma');
    await page.fill('[name=current]',password);
    await page.fill('[name=password]',password+'Z');
    await page.fill('[name=confirmation]',password+'Z');
    await Promise.all([page.waitForNavigation(),page.click('#password button')]);
    await page.click('summary');
    await Promise.all([page.waitForNavigation(),page.click('.member-menu button')]);
    await page.waitForURL('http://pellicule/');
    await page.goto('/connexion');
    await page.fill('[name=email]',email);
    await page.fill('[name=password]',password+'Z');
    await page.click('form button');
    await page.waitForURL('**/watchlist.html');
    console.log('Profil et changement de mot de passe OK');
    await page.click('[data-lists]');
    await page.click('[data-create-playlist]');
    await page.fill('#playlist-name','Sélection');
    await page.click('[data-playlist-submit]');
    await saved();
    await page.click('[data-tmdb-search]');
    await page.click('[data-open-add]');
    await page.fill('#media-title','Essai');
    await page.selectOption('#media-rating','9');
    await page.click('[data-add-dialog] [type=submit]');
    await saved();
    await page.click('.film-card .heart');
    await saved();
    await page.reload();
    const library = await page.evaluate(()=>pellicule.user.collection);
    assert.equal(library.items[0].favorite,true);
    assert.equal(library.items[0].rating,9);
    assert.equal(library.items[0].playlistId,library.playlists[0].id);
    console.log('Playlist, favori, ajout, note et persistance OK');
    const second = await browser.newPage({baseURL:'http://pellicule'});
    await second.goto('/inscription');
    await second.fill('[name=email]','two'+email);
    await second.fill('[name=nickname]','Deux');
    await second.fill('[name=password]',password);
    await second.fill('[name=confirmation]',password);
    await second.click('form button');
    await second.waitForURL('**/watchlist.html');
    assert.equal(await second.evaluate(()=>pellicule.user.collection.items.length),0);
    const conflicting = await page.request.post('/index.php',{
      headers:{'X-CSRF':await page.evaluate(()=>pellicule.csrf)},
      data:{action:'save',revision:0,items:[],playlists:[]}
    });
    assert.equal(conflicting.status(),409);
    await second.close();
    page.once('dialog',dialog=>dialog.accept());
    await page.click('.pencil');
    await page.click('[data-remove-title]');
    await saved();
    await page.reload();
    assert.equal(await page.evaluate(()=>pellicule.user.collection.items.length),0);
    console.log('Isolation et suppression OK');
    const search = await page.request.get('/tmdb.php?q=Interstellar');
    assert.equal(search.status(),200);
    assert.ok((await search.json()).results.some(row=>row.id===157336));
    const tv = await page.request.get('/tmdb.php?action=detail&type=tv&id=1399');
    assert.equal((await tv.json()).media_type,'tv');
    console.log('TMDB film et série OK');
    await page.goto('/titre?type=movie&id=157336',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#member h1',{timeout:15000}).catch(async()=>console.log((await page.textContent('#member')).slice(0,100)));
    assert.equal(await page.textContent('#member h1'),'Interstellar');
    await page.check('[name=favorite]');
    await page.fill('[name=notes]','Excellent');
    await page.selectOption('[name=rating]','7');
    await page.click('#member form button');
    await saved();
    await page.goto('/watchlist.html#favoris',{waitUntil:'domcontentloaded'});
    assert.equal(await page.textContent('.film-note'),'Excellent');
    assert.equal(await page.textContent('.stars'),'3.5');
    await page.selectOption('#year-filter','2014');
    assert.equal(await page.locator('.film-card').count(),1);
    console.log('Fiche, avis, favoris et filtre OK');
    for(const url of ['/','/watchlist.html','/watchlist.html#favoris','/profil']){
      await page.goto(url,{waitUntil:'domcontentloaded'});
      for(const width of [320,375,390,430,768,1024,1440,1920,2560]){
        await page.setViewportSize({width,height:820});
        const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.equal(overflow,0,url+' '+width);
      }
    }
    await page.setViewportSize({width:320,height:780});
    await page.click('.main-nav a');
    await page.waitForURL('http://pellicule/');
    console.log('Navigation OK');
    await page.click('summary');
    await Promise.all([page.waitForNavigation(),page.click('.member-menu button')]);
    await page.waitForURL('http://pellicule/');
    await page.goto('/profil');
    await page.waitForURL('**/connexion');
    for (const url of ['/connexion','/inscription','/titre?type=movie&id=157336']) {
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('h1');
      for (const width of [320,375,390,430,768,1024,1440,1920,2560]) {
        await page.setViewportSize({width,height:820});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,url+' '+width);
      }
    }
    console.log('Sept vues et neuf largeurs OK');
  } finally { await browser.close(); }
})();
