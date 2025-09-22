import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import dotenv from 'dotenv';
dotenv.config();

puppeteer.use(StealthPlugin());

let state = {
  browser: null,
  page: null,
  running: false,
  lastMessage: 'Hazır',
  processed: 0,
  total: 0
};

export async function startSessionIfNeeded({ email, password, proxy }){
  if(state.browser) return state;

  const launchArgs = ['--no-sandbox', '--disable-setuid-sandbox'];
  if(proxy) launchArgs.push(`--proxy-server=${proxy}`);

  state.browser = await puppeteer.launch({ headless: true, args: launchArgs });
  state.page = await state.browser.newPage();
  await state.page.setViewport({ width: 1200, height: 800 });
  await state.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/117 Safari/537.36');

  // Login URL (mobil uygulama screenshot verildi; web login varsa onu kullan)
  const LOGIN_URL = 'https://next.social/login';
  await state.page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });

  // NOT: screenshot'a göre login ekranında placeholder'lar Türkçe.
  // Daha dayanıklı bir seçim olarak placeholder değerlerine göre input'ları seçiyoruz.
  try {
    // Kullanıcı adı input (placeholder içinde 'Kullanıcı adınızı girin')
    const usernameHandle = await state.page.$x("//input[contains(@placeholder, 'Kullanıcı adınızı') or contains(@aria-label,'Kullanıcı') or contains(@name,'user')]");
    const passwordHandle = await state.page.$x("//input[contains(@placeholder, 'Şifrenizi') or contains(@type,'password') or contains(@name,'pass')]");
    if(usernameHandle.length > 0){
      await usernameHandle[0].focus();
      await usernameHandle[0].type(email, {delay: randomInt(50,120)});
    } else {
      // fallback: try common selectors
      await state.page.type('input[name="username"]', email, {delay: randomInt(50,120)}).catch(()=>{});
      await state.page.type('input[name="email"]', email, {delay: randomInt(50,120)}).catch(()=>{});
    }
    if(passwordHandle.length > 0){
      await passwordHandle[0].focus();
      await passwordHandle[0].type(password, {delay: randomInt(50,120)});
    } else {
      await state.page.type('input[name="password"]', password, {delay: randomInt(50,120)}).catch(()=>{});
    }

    // Click login button by text "Giriş Yap" or button[type=submit]
    const [btn] = await state.page.$x("//button[contains(., 'Giriş Yap') or contains(., 'Giriş')]") ;
    if(btn){
      await Promise.all([
        btn.click(),
        state.page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(()=>{})
      ]);
    } else {
      await Promise.all([
        state.page.click('button[type="submit"]').catch(()=>{}),
        state.page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(()=>{})
      ]);
    }

    state.lastMessage = 'Giriş yapıldı (kontrol et)';
  } catch(err){
    console.error('login selectors error', err);
    state.lastMessage = 'Giriş sırasında selector hatası: ' + err.message;
  }

  return state;
}

function randomInt(min, max){ return Math.floor(Math.random()*(max-min+1))+min; }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }

export function getStatus(){
  return {
    running: state.running,
    lastMessage: state.lastMessage,
    processed: state.processed,
    total: state.total
  };
}

export async function followUserBatch(stateRef, targets, delaySec=5){
  if(state.running) throw new Error('Zaten bir işlem çalışıyor');
  state.running = true;
  state.total = targets.length;
  state.processed = 0;

  (async ()=>{
    for(const user of targets){
      try{
        state.lastMessage = `@${user} sayfasına gidiliyor`;
        const profileUrl = user.startsWith('http') ? user : `https://next.social/${user}`;
        await state.page.goto(profileUrl, { waitUntil: 'networkidle2' });
        await sleep(randomInt(800,1400));

        // Buton bulma: sayfadaki button'ları tara
        const buttons = await state.page.$$('button');
        let clicked = false;
        for(const b of buttons){
          const text = (await (await b.getProperty('innerText')).jsonValue()) || '';
          const aria = (await (await b.getProperty('ariaLabel')).jsonValue()) || '';
          if(/takip/i.test(text) || /follow/i.test(text) || /takip et/i.test(aria)){
            if(!/takiptesin|following/i.test(text)){
              await b.click();
              clicked = true;
              state.lastMessage = `@${user} takip edildi`;
              break;
            }
          }
        }

        if(!clicked) state.lastMessage = `@${user} için takip butonu bulunmadı veya zaten takip ediliyor`;

        state.processed++;
        await sleep(delaySec*1000 + randomInt(0,2000));

        if(state.processed % 20 === 0) await sleep(randomInt(60_000, 180_000));

      }catch(err){
        console.error('follow error for', user, err);
        state.lastMessage = `Hata: ${err.message}`;
        await sleep(3000);
      }
    }
    state.running = false;
    state.lastMessage = 'İşlem tamamlandı';
  })();
}
