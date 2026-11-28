import {cities,colors,heroes,samara,profiles} from './data.js?v=22';
import {load,save} from './store.js?v=22';
import {startRunner} from './runner.js?v=22';

const app=document.querySelector('#app');
const panel=document.querySelector('#panel');
const notice=document.querySelector('#notice');
const state=load();
state.heroProgress ??= {};
let selectedSkill=0;
save(state);
const route=[2,1,0,3];
function unlocked(index){
  const firstPending=route.findIndex(item=>!passed(item));
  return firstPending<0||route.indexOf(index)<=firstPending;
}
let city=2,stage=0,score=0,stageScore=0,slide=0,zoom=1;
let handoffStart=0;
let runner,screen,panelName,audio,noticeTimer,finishScore=0;
const fmt=n=>Number(n).toLocaleString('ru-RU');
const total=()=>Object.values(state.best).reduce((sum,value)=>sum+value,0);
const passed=index=>Object.hasOwn(state.best,index);
const region=(asset,css='',className='')=>`<div class="region ${className}"><img src="assets/${asset}.webp?v=22" style="${css}" alt=""></div>`;
const cityPhoto=index=>region('landmark-'+index,'','city-photo scene-photo');
const button=(label,action,kind='')=>`<button type="button" class="${kind}" data-action="${action}">${label}</button>`;
const brand='<span class="brand"><span class="plus">+</span> ВСБ</span>';
const bar=back=>`<header class="bar">${back?button('Назад',back):brand}${button('☰','settings','menu-toggle').replace('<button','<button aria-label="Настройки"')}</header>`;
let introTimer;
let introReady=false;
function winterMenu(first){
  return `<section class="screen hub ${first?'intro-menu':''}"><header class="hub-heading">
  ${brand}${first?'':'<button class="menu-toggle" type="button" data-action="settings" aria-label="Настройки">☰</button>'}
  <h1>Вместе с ВСБ</h1><p class="intro">Беги за команду и открывай<br>города России</p>
  <div class="mission"><span>Выбирай<br>героя</span><span>Беги<br>эстафету</span><span>Открывай<br>города</span></div></header>
  <div class="hub-scene">${region('hub-scene','','hero-art season-art')}<div class="actions">
  ${first?`<div id="intro-loading" role="status" ${introReady?'hidden':''}><span class="intro-spinner" aria-hidden="true"></span>Загрузка…</div><div id="intro-play" ${introReady?'':'hidden'}>${button('Играть','hub','primary')}</div>`:button('Играть','heroes','primary')+button('Карта эстафеты','map','light')}
  </div></div></section>`;
}
const views={
  'hero-story':heroStory,
  'hero-tasks':heroTasks,
  cover:()=>winterMenu(true),
  hub:()=>winterMenu(false),
  map:()=>`<section class="screen">${bar('hub')}<h1>Карта эстафеты</h1><p class="progress-pill">✓ Города пройдены: ${Object.keys(state.best).length} из ${cities.length}</p>
  <div class="map-frame"><div class="map-image" style="transform:scale(${zoom})"><img src="assets/map.webp" alt="Зимняя карта России">${cities.map((item,i)=>`<button type="button" class="map-dot" style="--x:${[9,13,20,34][i]}%;--y:${[34,43,57,49][i]}%" data-action="city:${i}" aria-label="${item.name}" aria-pressed="${city===i}" data-state="${passed(i)?'done':unlocked(i)?'open':'locked'}">${passed(i)?'✓':unlocked(i)?'●':'·'}</button>`).join('')}</div></div>
  <div class="row actions">${button('−','zoom-out')}${button('+','zoom-in')}</div>
  <div class="card"><div class="row">${cities.map((item,i)=>`<button type="button" data-action="city:${i}" aria-pressed="${city===i}" class="${city===i?'light':''}">${passed(i)?'✓ ':unlocked(i)?'':'🔒 '}${item.name}</button>`).join('')}</div></div>
  <article class="card city-feature">${cityPhoto(city===2?1:3)}<h2>${cities[city].name}</h2><p>${passed(city)?'✓ Забег пройден':unlocked(city)?'Город открыт для забега':'Сначала заверши предыдущий город'}</p><div class="row">${unlocked(city)?button('К героям','heroes','primary'):''}${button('О городе','story','light')}</div></article></section>`,
  heroes:()=>{
    const profile=profiles[state.hero];
    return `<section class="screen hero-screen">${bar('map')}<h1>Выбери героя <small class="hero-build">v22</small></h1><p>${cities[city].name} · Зимняя эстафета</p>
    <div class="hero-deck" aria-label="Карусель героев">${[-1,0,1].map(offset=>{
      const index=(state.hero+offset+heroes.length)%heroes.length;
      const portrait=region('portrait-'+index,'','portrait scene-photo');
      if(offset)return `<button type="button" class="hero-peek ${offset<0?'previous':'next'}" data-action="hero-${offset<0?'prev':'next'}" aria-label="Выбрать героя: ${heroes[index]}">${portrait}</button>`;
      return `<article class="profile">${portrait}
      <nav class="hero-chapters" aria-label="История героя"><span>История</span>
      ${heroEpisodes(index).map(([title,,art],i)=>`<button type="button" data-action="hero-episode:${i}" aria-label="${title}"><img src="assets/${art}.webp?v=22" alt=""></button>`).join('')}</nav>
      <div class="abilities">${profile.skills.map((skill,i)=>button(`<b aria-hidden="true">${'✦⚡◆'[i]}</b>${skill}`,'hero-skill:'+i)).join('')}</div></article>`;
    }).join('')}</div>
    <div class="hero-picker">${button('‹','hero-prev')}<strong>${heroes[state.hero]}</strong>${button('›','hero-next')}</div>
    <p class="hero-power">${profile.power}</p>${button('На старт','briefing','primary full')}</section>`;
  },
  briefing:()=>`<section class="screen result briefing">${bar('heroes')}<p>${cities[city].name} · 4 этапа</p><h1>Готов к старту?</h1><p>Герой бежит сам. Свайп или стрелки управляют движением.</p><dl class="guide"><dt>← →</dt><dd>Смена дорожки</dd><dt>↑</dt><dd>Прыжок через низкий барьер</dd><dt>↓</dt><dd>Скольжение под высокой перекладиной</dd><dt>⚡</dt><dd>Рывок, чтобы пройти препятствие</dd></dl><p>Три столкновения — повтор этапа.</p>${button('Начать забег','start','primary')}</section>`,
  failed:()=>`<section class="screen result"><p>${cities[city].name} · Этап ${stage+1} из 4</p><h1>Повторим этап?</h1><p>Очки за пройденные этапы сохранены: ${fmt(score)}.</p><div class="actions">${button('Повторить этап','retry','primary')}${button('На карту','map')}</div></section>`,
  race:()=>`<section class="screen race"><div class="hud"><strong>${cities[city].name}</strong><span>Этап ${stage+1} из 4</span><strong id="score">${fmt(score)}</strong><span id="attempts" aria-label="Осталось попыток: 3">♥♥♥</span><button type="button" data-action="pause" aria-label="Пауза">Ⅱ</button></div><canvas aria-label="Трасса с тремя дорожками"></canvas><div class="controls">${button('◀','left')}${button('▶','right')}${button('↑','jump')}${button('↓','slide')}${button('⚡','dash').replace('<button','<button aria-label="Рывок"')}</div></section>`,
  handoff:()=>`<section class="screen result ceremony"><p>Этап ${stage+1} из 4 · ${cities[city].trail[stage]}</p><div class="stars">✦</div><h1>Передача эстафеты</h1><p>${heroes[(state.hero+stage)%4]} передаёт палочку. Следующий герой — ${heroes[(state.hero+stage+1)%4]}.</p><p>${fmt(score)} очков. Передай палочку, когда метка в центре.</p><div class="handoff-meter" aria-hidden="true"><span></span></div><div class="actions">${button('Передать палочку','next','primary')}${button('Выйти на карту','map')}</div></section>`,
  result:()=>`<section class="screen result ceremony finale"><div class="stars">✦ ✦ ✦</div><h1>Забег пройден</h1><p>${cities[city].name} · ${fmt(finishScore)} очков</p><p>${route.find(index=>!passed(index))!==undefined?'Следующий город: '+cities[route.find(index=>!passed(index))].name:'Вся эстафета пройдена'}</p><p>Рекорд города: ${fmt(state.best[city])}</p><div class="actions">${button('Поделиться','share','primary')}${button('О городе','story','light')}${button('Карта эстафеты','map')}</div></section>`,
  story:()=>{
    const stories=city===2?samara:cities[city].trail.map(name=>[name,'Одна из остановок зимней эстафеты.',null]);
    const entry=stories[slide];
    return `<section class="screen">${bar('map')}<h1>${cities[city].name}</h1><article class="card" id="story-card">${entry[2]===null?'':cityPhoto(entry[2])}<h2>${entry[0]}</h2><p>${entry[1]}</p></article><div class="story-dots" aria-label="Выбрать карточку">${stories.map((item,i)=>`<button aria-label="${item[0]}" aria-current="${i===slide}" data-action="story:${i}"></button>`).join('')}</div><div class="row">${slide>0?button('Предыдущая','previous-story'):''}${slide<stories.length-1?button('Следующая','next-story','primary'):button('К карте','map','light')}</div></section>`;
  }
};

function go(next){
  clearTimeout(introTimer);
  runner?.stop();runner=undefined;
  if(panel.open)panel.close();
  screen=next;
  app.dataset.screen=next;
  app.innerHTML=views[next]();
  if(next!=='race'&&next!=='hub')app.firstElementChild?.classList.add('arrival');
  if(next==='cover'&&!introReady){
    introTimer=setTimeout(()=>{
      introReady=true;
      app.querySelector('#intro-loading').hidden=true;
      app.querySelector('#intro-play').hidden=false;
    },3000);
  }
  window.scrollTo(0,0);
  if(next==='handoff')handoffStart=performance.now();
  if(next==='race'){
    stageScore=0;
    runner=startRunner(app.querySelector('canvas'),{
      stage,city,hero:(state.hero+stage)%4,color:colors[(state.hero+stage)%4],
      onScore(value){stageScore=value;app.querySelector('#score').textContent=fmt(score+stageScore);},
      onSound:beep,
      onHit(value){
        const indicator=app.querySelector('#attempts');
        indicator.textContent='♥'.repeat(value)+'♡'.repeat(3-value);
        indicator.setAttribute('aria-label','Осталось попыток: '+value);
      },
      onFail(){go('failed');},
      onFinish(value){
        const hero=(state.hero+stage)%heroes.length;
        const progress=state.heroProgress[hero]??={stages:0,best:0};
        progress.stages++;
        progress.best=Math.max(progress.best,value);
        save(state);
        score+=value;
        if(stage<3){go('handoff');return;}
        finishScore=score;
        state.best[city]=Math.max(state.best[city]||0,score);save(state);go('result');
      }
    });
  }
}
function beep(frequency){
  if(!state.sound||!audio||audio.state!=='running')return;
  const tone=audio.createOscillator(),gain=audio.createGain();
  tone.frequency.value=frequency;gain.gain.setValueAtTime(.07,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.1);
  tone.connect(gain).connect(audio.destination);tone.start();tone.stop(audio.currentTime+.11);
}
function toast(message){
  clearTimeout(noticeTimer);notice.textContent=message;
  noticeTimer=setTimeout(()=>{notice.textContent='';},2800);
}
async function share(text){
  if(navigator.share){
    try{await navigator.share({title:'Вместе с ВСБ',text});return;}
    catch(error){if(error.name==='AbortError')return;}
  }
  try{await navigator.clipboard.writeText(text);toast('Текст скопирован');}
  catch{window.prompt('Скопируй текст',text);}
}
const settingsIcons={
  briefcase:'M3 8h18v13H3zM8 8V4h8v4M3 13l9 2 9-2m-11 1h4v3h-4z',
  coins:'M20 6c0 2-4 3-8 3S4 8 4 6s4-3 8-3 8 1 8 3ZM4 6v11c0 2 4 3 8 3s8-1 8-3V6M4 11c0 2 4 3 8 3s8-1 8-3',
  trophy:'M8 3h8v7a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-4 2 4-2 4 2H8Z',
  sound:'M3 9h4l5-4v14l-5-4H3V9Zm13 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12',
  person:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  copy:'M8 8H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3M10 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
  rank:'M2 21V12h7v9m0 0V4h6v17m0 0V14h7v7H2m10-13v3',
  share:'M12 16V3m-4 4 4-4 4 4M7 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2'
};
const settingsIcon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${settingsIcons[name]}"/></svg>`;
const heroPageHeader=title=>`<header class="hero-page-header"><button type="button" data-action="heroes" aria-label="Назад к герою">‹</button><h1>${title}</h1></header>`;
const heroStories=[
  ['Миры','Селфи с хаски','Мира собралась сделать селфи, но хаски стащил её варежку и рванул по снегу. Пришлось на ходу искать короткий путь.'],
  ['Лёвы','Блины на скорость','Лёва донёс до стола целую башню блинов. На последнем шаге стопка накренилась, но он успел подхватить тарелку.'],
  ['Анастасии','Кот на трассе','Анастасия почти выиграла гонку, когда рыжий кот улёгся прямо перед экраном. До финиша пришлось ехать на слух.'],
  ['Макса','Снеговик в команде','Макс одолжил снеговику свои лыжные очки. Теперь у команды есть запасной участник, который точно не убежит со старта.']
];
const exampleTasks=[
  ['Открой брокерский счёт или ИИС','Пример задания на открытие брокерского счёта или ИИС.','briefcase'],
  ['Пополни брокерский счёт','Пример задания на пополнение брокерского счёта.','coins'],
  ['Купи ценные бумаги','Пример задания на покупку ценных бумаг.','rank']
];
function heroAbilityCard(description){
  return `<article class="hero-feature"><i class="ability-emblem" aria-hidden="true"><span>${['✦','ϟ','◆','↑'][state.hero]}</span></i><div><h2>${profiles[state.hero].power}</h2><p>${description}</p></div></article>`;
}
function heroTasks(){
  return `<section class="screen hero-page hero-tasks-page">${heroPageHeader('Задания')}
    <article class="hero-feature"><i class="ability-emblem" aria-hidden="true"><span>💪🏻</span></i><div><h2>Мощный рывок</h2><p>Выполни задания, чтобы активировать суперсилу Антона.</p></div></article>
    <ul class="hero-tasks">${exampleTasks.map(([label,,icon],i)=>`<li><button type="button" data-action="task-detail:${i}">${settingsIcon(icon)}<span>${label}</span><b aria-hidden="true">›</b></button></li>`).join('')}</ul></section>`;
}
const bankingStories=[
  [
    ['Копилка на поездку','После прогулки с хаски Мира решила отложить деньги на зимнюю экспедицию.','landmark-2','Накопительный счёт','Мира держит деньги на поездку отдельно от повседневных расходов.'],
    ['Какао для команды','На набережной Мира заказала какао на всех, пока остальные снимали снег.','landmark-1','Дебетовая карта','Мира оплачивает заказ картой и смотрит сумму в истории операций.']
  ],
  [
    ['Завтрак вскладчину','Лёва приготовил блины, а друзья решили поровну разделить расходы на продукты.','landmark-1','Переводы','Друзья отправляют Лёве свою часть, а он проверяет поступления в приложении.'],
    ['Долгая дистанция','После завтрака Лёва открыл приложение и посмотрел, как изменились котировки за неделю.','landmark-0','ВСБ Мои Инвестиции','Лёва следит за котировками и смотрит, какие бумаги доступны.']
  ],
  [
    ['Геймпад мечты','После гонки с котом Анастасия решила накопить на второй геймпад, чтобы играть с друзьями.','landmark-3','Накопительный счёт','Анастасия откладывает деньги на покупку небольшими суммами.'],
    ['Гонка за подарком','Анастасия выбирает другу зимний подарок и проверяет, сколько уже потратила за неделю.','landmark-0','История расходов','В приложении она сверяет покупки по карте и планирует остаток бюджета.']
  ],
  [
    ['Украшения для двора','Макс принёс гирлянду, а соседи перевели ему свою часть за украшения.','landmark-3','Переводы','Макс проверяет, кто уже отправил деньги за общую покупку.'],
    ['Новые лыжные очки','Посмотрев на снеговика, Макс решил оставить ему старые очки и отложить на новые.','landmark-2','Накопительный счёт','Макс держит деньги на экипировку отдельно и сверяет сумму перед покупкой.']
  ]
];
const firstProducts=[
  ['Приложение ВСБ','После прогулки Мира проверяет расходы за день в истории операций.'],
  ['Дебетовая карта','Перед завтраком Лёва оплатил продукты картой и сохранил чек.'],
  ['Приложение ВСБ','После гонки Анастасия проверяет, сколько осталось на новый геймпад.'],
  ['Дебетовая карта','Макс оплатил украшения для снеговика картой и проверил сумму покупки.']
];
let heroEpisode=0;
function heroEpisodes(hero){
  const [,title,description]=heroStories[hero];
  return [[title,description,'hero-life-'+hero,...firstProducts[hero]],...bankingStories[hero]];
}
function heroStory(){
  const hero=state.hero;
  const [name]=heroStories[hero];
  const episodes=heroEpisodes(hero);
  const [title,description,art,product,productCopy]=episodes[heroEpisode];
  return `<section class="screen hero-page hero-story-page">${heroPageHeader('История '+name)}
    <div class="hero-story-art"><img class="hero-life" src="assets/${art}.webp?v=22" alt="${title}"></div>
    <p class="hero-story-copy">${description}</p>
    <nav class="story-dots" aria-label="Истории героя">${episodes.map(([label],i)=>`<button type="button" data-action="hero-episode:${i}" aria-label="${label}" aria-current="${i===heroEpisode?'step':'false'}"></button>`).join('')}</nav>
    <article class="hero-feature story-product"><i aria-hidden="true">${settingsIcon('rank')}</i><div><p class="story-product-label">Как герой пользуется продуктом банка</p><h2>${product}</h2><p>${productCopy}</p></div></article>
    ${button('К заданиям','hero-tasks','primary full')}</section>`;
}
let taskDetail=0;
function taskDetailContent(){
  const [title,description]=exampleTasks[taskDetail];
  return [title,`<p>${description}</p>`];
}
function open(name){
  panelName=name;
  panel.dataset.panel=name;
  const cityName=cities[city].name;
  const contents={
    settings:['Настройки',`<div class="score"><span class="trophy">${settingsIcon('trophy')}</span><span>Всего очков<strong>${fmt(total())}</strong></span></div>
    <label class="setting">${settingsIcon('sound')}<span>Звук</span><input id="sound" type="checkbox" role="switch" ${state.sound?'checked':''}></label>
    <div class="setting team-setting">${settingsIcon('person')}<span>Номер команды</span><strong>${state.team}</strong><button type="button" class="copy-icon" data-action="copy" aria-label="Копировать номер команды">${settingsIcon('copy')}</button></div>
    <div class="actions">${button('Как играть','help','primary')}${button(settingsIcon('rank')+'Рейтинг команд','ranking','settings-rank')}${button(settingsIcon('share')+'Поделиться','share','settings-share')}</div>`],
    'hero-skill':[profiles[state.hero].skills[selectedSkill],`${heroAbilityCard(profiles[state.hero].story)}<div class="actions">${button('Задания героя','hero-tasks','primary')}</div>`],
    'task-detail':taskDetailContent(),

    help:['Как играть','<p>Свайпни влево или вправо, чтобы сменить дорожку. На компьютере используй клавиши со стрелками. Свайп вверх перепрыгивает барьер, вниз — помогает проскользнуть под ним. На клавиатуре работают все четыре стрелки. Собирай палочки по пути. Кнопка «Рывок» или пробел ускоряет героя. На каждом финише передай палочку следующему участнику.</p>'],
    ranking:['Личные рекорды',Object.keys(state.best).length?`<ol>${Object.entries(state.best).sort((a,b)=>b[1]-a[1]).map(([index,value])=>`<li>${cities[index].name} · ${fmt(value)} очков</li>`).join('')}</ol>`:'<p>Заверши первый забег, чтобы записать рекорд.</p>'],
    share:['Поделиться',`<article class="card">${region('winter-track','','city-photo scene-photo')}<h3>Результат забега</h3><p>${cityName} · ${fmt((screen==='result'?finishScore:state.best[city])||0)} очков</p>${button('Поделиться результатом','share-score')}</article><article class="card">${city===2?cityPhoto(0):''}<h3>Карточка города</h3><p>${cityName}</p>${button('Поделиться городом','share-city')}</article>`],
    pause:['Пауза',`<p>Этап ${stage+1} из 4</p><div class="actions">${button('Продолжить','close','primary')}${button('Начать заново','start')}${button('Выйти на карту','map')}</div>`]
  };
  const [title,content]=contents[name];
  panel.innerHTML=`<header><h2 id="panel-title">${title}</h2><button type="button" data-action="close" aria-label="Закрыть">×</button></header>${content}${['help','ranking','share'].includes(name)&&screen!=='result'?`<div class="actions">${button('К настройкам','settings')}</div>`:''}`;
  if(!panel.open)panel.showModal();
}
panel.addEventListener('close',()=>{if(!panel.open&&panelName==='pause')runner?.pause(false);});
panel.addEventListener('change',event=>{
  if(event.target.id==='sound'){state.sound=event.target.checked;save(state);}
});
const actions={
  close:()=>panel.close(), settings:()=>open('settings'), share:()=>open('share'),
  ranking:()=>open('ranking'),help:()=>open('help'),
  copy:async()=>{try{await navigator.clipboard.writeText(state.team);toast('Номер команды скопирован');}catch{window.prompt('Номер команды',state.team);}},
  'share-score':()=>share(`Вместе с ВСБ · ${cities[city].name} · ${fmt((screen==='result'?finishScore:state.best[city])||0)} очков`),
  'share-city':()=>share(`Вместе с ВСБ · Зимняя эстафета · ${cities[city].name}`),
  'zoom-in':()=>{zoom=Math.min(2,zoom+.25);app.querySelector('.map-image').style.transform=`scale(${zoom})`;},
  'zoom-out':()=>{zoom=Math.max(1,zoom-.25);app.querySelector('.map-image').style.transform=`scale(${zoom})`;},
  'previous-story':()=>changeSlide(-1),'next-story':()=>changeSlide(1),
  story:()=>{slide=0;go('story');},
  'hero-prev':()=>selectHero(-1),'hero-next':()=>selectHero(1),
  start:()=>{
    if(!unlocked(city)){go('map');return;}
    if(state.sound){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(Audio){try{audio??=new Audio();audio.resume().catch(()=>{});}catch{}}
    }
    stage=0;score=0;go('race');
  },
  next:()=>{
    const phase=((performance.now()-handoffStart)%1600)/1600;
    if(Math.abs(phase-.5)<=.14){score+=120;toast('Точная передача · +120');}
    stage++;go('race');
  },
  retry:()=>go('race'),
  pause:()=>{runner?.pause(true);open('pause');},
  left:()=>runner?.move(-1),right:()=>runner?.move(1),dash:()=>runner?.dash(),jump:()=>runner?.jump(),slide:()=>runner?.slide()
};
function selectHero(step){state.hero=(state.hero+step+heroes.length)%heroes.length;save(state);go('heroes');}
function changeSlide(step){
  const length=city===2?samara.length:cities[city].trail.length;
  const next=Math.max(0,Math.min(length-1,slide+step));
  if(next!==slide){slide=next;go('story');}
}
document.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  if(action.startsWith('hero-episode:')){heroEpisode=Number(action.slice(13));go('hero-story');return;}
  if(action.startsWith('task-detail:')){taskDetail=Number(action.slice(12));open('task-detail');return;}
  if(action.startsWith('hero-skill:')){selectedSkill=Number(action.slice(11));open('hero-skill');return;}
  if(action.startsWith('city:')){city=Number(action.slice(5));go('map');return;}
  if(action.startsWith('story:')){slide=Number(action.slice(6));go('story');return;}
  if(action==='heroes'&&!unlocked(city)){city=route.find(index=>!passed(index));}
  if(Object.hasOwn(actions,action))actions[action]();
  else if(Object.hasOwn(views,action))go(action);
});
let swipe;
app.addEventListener('touchstart',event=>{if(screen==='story'||(screen==='heroes'&&event.target.closest('.hero-deck')))swipe={screen,x:event.changedTouches[0].clientX,y:event.changedTouches[0].clientY};},{passive:true});
app.addEventListener('touchend',event=>{
  if(!swipe)return;
  const start=swipe;swipe=undefined;
  if(screen!==start.screen)return;
  const delta=event.changedTouches[0].clientX-start.x;
  if(Math.abs(delta)<=45||Math.abs(delta)<=Math.abs(event.changedTouches[0].clientY-start.y))return;
  if(event.cancelable)event.preventDefault();
  if(screen==='heroes')selectHero(delta<0?1:-1);else changeSlide(delta<0?1:-1);
},{passive:false});
app.addEventListener('touchcancel',()=>{swipe=undefined;});
document.addEventListener('keydown',event=>{
  if(screen!=='race'||panel.open)return;
  const control={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'slide',' ':'dash',Escape:'pause'}[event.key];
  if(control&&(event.key!==' '||event.target.tagName!=='BUTTON')){event.preventDefault();actions[control]();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='race'&&!panel.open)actions.pause();});
go('cover');
