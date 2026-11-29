import {syncMusic} from './music-crystals.js?v=51';
import {cities,colors,heroes,samara,profiles,relayOrder} from './data.js?v=51';
import {load,save} from './store.js?v=51';
import {startRunner} from './runner.js?v=51';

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
let runners=relayOrder(state.hero);
let city=2,stage=0,score=0,stageScore=0,slide=0,zoom=1;
let handoffStart=0;
let runner,screen,panelName,audio,noticeTimer,finishScore=0;
const fmt=n=>Number(n).toLocaleString('ru-RU');
const total=()=>Object.values(state.best).reduce((sum,value)=>sum+value,0);
const passed=index=>Object.hasOwn(state.best,index);
const region=(asset,css='',className='')=>`<div class="region ${className}"><img src="assets/${asset}.webp?v=51" style="${css}" alt=""></div>`;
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
  map:()=>`<section class="screen relay-map">
  <header class="relay-map-head">
    <div class="relay-map-brand"><button class="map-back" type="button" data-action="hub" aria-label="Выйти с карты">‹</button><span>❄ Зимний сезон</span></div>
    <img class="map-hero" src="assets/map-runner.webp?v=51" alt="">
    <div class="relay-map-title"><h1>Карта<br>эстафеты</h1></div>
    <p class="progress-pill"><span aria-hidden="true">✓</span> Города пройдены: ${Object.keys(state.best).length} из ${cities.length}</p>
  </header>
  <div class="map-frame"><div class="map-image" style="transform:scale(${zoom})"><img src="assets/map-relay.webp?v=51" alt="Зимняя карта России">
    ${cities.map((item,i)=>`<button type="button" class="map-dot" style="--x:${[8.8,12.8,20.1,34][i]}%;--y:${[33.9,42.9,57,48.7][i]}%" data-action="city:${i}" aria-label="${item.name}" aria-pressed="${city===i}" data-state="${passed(i)?'done':unlocked(i)?'open':'locked'}">${passed(i)?'✓':unlocked(i)?'●':'·'}</button>`).join('')}
  </div><div class="map-zoom"><button type="button" data-action="zoom-in" aria-label="Увеличить карту">+</button><button type="button" data-action="zoom-out" aria-label="Уменьшить карту">−</button></div></div>
  
  <nav class="relay-route" aria-label="Маршрут эстафеты">${route.map(i=>`<button type="button" data-action="city:${i}" aria-pressed="${city===i}" data-state="${passed(i)?'done':unlocked(i)?'open':'locked'}"><span class="route-marker" aria-hidden="true">${passed(i)?'✓':route.indexOf(i)+1}</span><span>${cities[i].name}</span></button>`).join('')}</nav>
  <article class="relay-city ${city===2?'samara-card':''}">
    <h2>${cities[city].name}</h2><p class="city-status ${passed(city)?'done':''}">${passed(city)?'✓ Забег пройден':unlocked(city)?'Город открыт для забега':'Сначала заверши предыдущий город'}</p>
    <div class="relay-city-actions">${button('О городе','story','light')}${unlocked(city)?button(passed(city)?'Повторить':'К героям','heroes','primary'):''}</div>
  </article></section>`,
  heroes:()=>{
    const profile=profiles[state.hero];
    return `<section class="screen hero-screen">${bar('map')}<h1>Выбери героя</h1><p>${cities[city].name} · Зимняя эстафета</p>
    <div class="hero-deck" aria-label="Карусель героев">${[-1,0,1].map(offset=>{
      const index=(state.hero+offset+heroes.length)%heroes.length;
      const portrait=region('portrait-'+index,'','portrait scene-photo');
      if(offset)return `<button type="button" class="hero-peek ${offset<0?'previous':'next'}" data-action="hero-${offset<0?'prev':'next'}" aria-label="Выбрать героя: ${heroes[index]}">${portrait}</button>`;
      return `<article class="profile">${portrait}
      <nav class="hero-chapters" aria-label="История героя"><span>История</span>
      ${heroEpisodes(index).map(([title,,art],i)=>`<button type="button" data-action="hero-episode:${i}" aria-label="${title}"><img src="assets/${art}.webp?v=51" alt=""></button>`).join('')}</nav>
      <div class="abilities">${profile.skills.map((skill,i)=>button(`<b aria-hidden="true">${'✦⚡◆'[i]}</b>${skill}`,'hero-skill:'+i)).join('')}</div></article>`;
    }).join('')}</div>
    <div class="hero-picker">${button('‹','hero-prev')}<strong>${heroes[state.hero]}</strong>${button('›','hero-next')}</div>
    <p class="hero-power">${profile.power}</p>${button('На старт','briefing','primary full')}</section>`;
  },
  briefing:()=>`<section class="screen briefing">
    ${bar('heroes')}
    <div class="briefing-scene">
      <div class="briefing-heading"><p>${cities[city].name} · 4 этапа</p><h1>Готов к старту?</h1></div>
      <img src="assets/portrait-${state.hero}.webp?v=51" alt="${heroes[state.hero]}">
      <p class="briefing-hero">${heroes[state.hero]}</p>
    </div>
    <div class="briefing-controls">
      <h2>Управление</h2><p>Герой бежит сам. Используй свайпы или клавиши.</p>
      <ul>${[['← →','Смена дорожки','Свайп влево или вправо'],['↑','Прыжок','Через низкий барьер'],['↓','Скольжение','Под высокой перекладиной'],['ϟ','Рывок','Собирай палочки для заряда']].map(([icon,title,detail])=>`<li><b aria-hidden="true">${icon}</b><span><strong>${title}</strong><small>${detail}</small></span></li>`).join('')}</ul>
    </div>
    <footer><p>Три столкновения — повтор этапа</p>${button('Начать забег','start','primary full')}</footer>
    </section>`,
  failed:()=>`<section class="screen result"><p>${cities[city].name} · Этап ${stage+1} из 4</p><h1>Повторим этап?</h1><p>Очки за пройденные этапы сохранены: ${fmt(score)}.</p><div class="actions">${button('Повторить этап','retry','primary')}${button('На карту','map')}</div></section>`,
  race:()=>`<section class="screen race"><div class="hud"><strong>${cities[city].name}</strong><span>Этап ${stage+1} из 4</span><strong id="score">${fmt(score)}</strong><span id="attempts" aria-label="Осталось попыток: 3">♥♥♥</span><button type="button" data-action="pause" aria-label="Пауза">Ⅱ</button></div><progress class="race-progress" aria-label="Прогресс этапа" value="0" max="1"></progress><div class="race-combo" hidden></div><canvas aria-label="Трасса с тремя дорожками"></canvas><div class="controls">${button('◀','left')}${button('▶','right')}${button('↑','jump')}${button('↓','slide')}${button('⚡ Рывок','dash','race-dash')}</div></section>`,
  handoff:()=>`<section class="screen result ceremony handoff-scene">
    <header><p>Этап ${stage+1} из 4 · ${cities[city].trail[stage]}</p><h1>Передача эстафеты</h1></header>
    <div class="handoff-shot"><img class="handoff-art" src="assets/handoff-${runners[stage]%2===1?'to-woman':'to-man'}.webp?v=51" alt="${runners[stage]%2===1?'Парень передаёт палочку девушке':'Девушка передаёт палочку парню'}"></div>
    <div class="handoff-panel">
    <p><strong>${heroes[runners[stage]]} → ${heroes[runners[stage+1]]}</strong> <span>· ${fmt(score)} очков</span></p>
    <p>Передай палочку, когда метка в центре.</p>
    <div class="handoff-meter" aria-hidden="true"><span></span></div>
    <div class="actions">${button('Передать палочку','next','primary')}${button('Выйти на карту','map')}</div>
    </div></section>`,
  result:()=>`<section class="screen result ceremony finale"><div class="stars">✦ ✦ ✦</div><h1>Забег пройден</h1><p>${cities[city].name} · ${fmt(finishScore)} очков</p><p>${route.find(index=>!passed(index))!==undefined?'Следующий город: '+cities[route.find(index=>!passed(index))].name:'Вся эстафета пройдена'}</p><p>Рекорд города: ${fmt(state.best[city])}</p><div class="actions">${button('Поделиться','share','primary')}${button('О городе','story','light')}${button('Карта эстафеты','map')}</div></section>`,
  story:cityGuide,
  tickets:()=>`<section class="screen ticket-preview">
    <header><strong>+ ВСБ</strong></header>
    <div class="ticket-content">
    <button type="button" class="ticket-back" data-action="story-return" aria-label="Назад к городу">‹</button>
    <h1>ВСБ Авиакасса</h1>
    <form id="ticket-form">
      <div class="ticket-route">
        <label>Откуда<input name="from" required maxlength="80" value="${city===1?'Самара':'Москва'}"></label>
        <label>Куда<input name="to" required maxlength="80" value="${cities[city].name}, Россия"></label>
      </div>
      <div class="ticket-options">
        <label>Дата вылета<input type="date" name="date" required></label>
        <label>Ночей<input type="number" name="nights" min="1" max="30" value="6" required></label>
        <label>Пассажиры<input type="number" name="passengers" min="1" max="9" value="2" required></label>
      </div>
      <button type="submit">Найти тур</button>
      <p class="ticket-feedback" role="status" hidden></p>
    </form></div>
  </section>`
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
      stage,city,hero:runners[stage],color:colors[runners[stage]],
      onScore(value){stageScore=value;app.querySelector('#score').textContent=fmt(score+stageScore);},
      onSound:beep,
      onMomentum(charge,streak,active,progress){
        const dash=app.querySelector('.race-dash');
        const combo=app.querySelector('.race-combo');
        const percent=Math.round(charge*100);
        dash.disabled=charge<1||active;
        dash.textContent=active?'⚡ Рывок':percent===100?'⚡ Рывок':'⚡ '+percent+'%';
        dash.style.setProperty('--charge',percent+'%');
        combo.hidden=streak<2;
        if(streak>=2)combo.textContent='Серия '+streak+' · ×'+Math.min(4,1+Math.floor(streak/3));
        app.querySelector('.race-progress').value=progress;
      },
      onHit(value){
        const indicator=app.querySelector('#attempts');
        indicator.textContent='♥'.repeat(value)+'♡'.repeat(3-value);
        indicator.setAttribute('aria-label','Осталось попыток: '+value);
      },
      onFail(){go('failed');},
      onFinish(value){
        const hero=runners[stage];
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
let heroEpisode=0;
function heroEpisodes(hero){
  const name=heroes[hero];
  return [
    ['Знакомство','Здесь герои выкладывают свои сторис о том, как знакомятся с продуктами банка.','hero-life-'+hero],
    ['Знакомство с инвестициями',name+' открывает раздел «Инвестиции» и смотрит, как устроен брокерский счёт и где найти акции компаний.','landmark-0'],
    ['Первая покупка акций',name+' выбирает акцию в учебном примере, проверяет количество и сумму и подтверждает заявку.','landmark-1']
  ];
}
function heroStory(){
  const hero=state.hero;
  const episodes=heroEpisodes(hero);
  const [title,description,art]=episodes[heroEpisode];
  return `<section class="screen hero-story-view" aria-label="Сторис · ${heroes[hero]}">
    <img class="hero-story-background" src="assets/${art}.webp?v=51" alt="">
    ${heroEpisode>0?`<img class="hero-story-person" src="assets/portrait-${hero}.webp?v=51" alt="">`:''}
    <div class="story-tap-areas">
      <button type="button" data-action="hero-episode-prev" aria-label="Предыдущая история"></button>
      <button type="button" data-action="hero-episode-next" aria-label="Следующая история"></button>
    </div>
    <header class="hero-story-top">
      <nav aria-label="Истории героя">${episodes.map(([label],i)=>`<button type="button" data-action="hero-episode:${i}" aria-label="${label}" aria-current="${i===heroEpisode?'step':'false'}"></button>`).join('')}</nav>
      <div><strong>${heroes[hero]}</strong><button type="button" data-action="heroes" aria-label="Закрыть сторис">×</button></div>
    </header>
    <div class="hero-story-caption"><h1>${title}</h1><p>${description}</p></div>
  </section>`;
}
function stepHeroEpisode(step){
  const next=heroEpisode+step;
  if(next>=heroEpisodes(state.hero).length){go('heroes');return;}
  if(next<0)return;
  heroEpisode=next;go('hero-story');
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
  if(event.target.id==='sound'){state.sound=event.target.checked;save(state);syncMusic(state.sound);}
});
const actions={
  close:()=>panel.close(), settings:()=>open('settings'), share:()=>open('share'),
  ranking:()=>open('ranking'),help:()=>open('help'),
  copy:async()=>{try{await navigator.clipboard.writeText(state.team);toast('Номер команды скопирован');}catch{window.prompt('Номер команды',state.team);}},
  'share-score':()=>share(`Вместе с ВСБ · ${cities[city].name} · ${fmt((screen==='result'?finishScore:state.best[city])||0)} очков`),
  'share-city':()=>share(`Вместе с ВСБ · Зимняя эстафета · ${cities[city].name}`),
  'zoom-in':()=>{zoom=Math.min(1.5,zoom+.25);app.querySelector('.map-image').style.transform=`scale(${zoom})`;},
  'zoom-out':()=>{zoom=Math.max(1,zoom-.25);app.querySelector('.map-image').style.transform=`scale(${zoom})`;},
  'hero-episode-prev':()=>stepHeroEpisode(-1),'hero-episode-next':()=>stepHeroEpisode(1),
  'previous-story':()=>changeSlide(-1),'next-story':()=>changeSlide(1),
  story:()=>{slide=0;go('story');},
  'story-return':()=>go('story'),
  'hero-prev':()=>selectHero(-1),'hero-next':()=>selectHero(1),
  start:()=>{
    if(!unlocked(city)){go('map');return;}
    if(state.sound){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(Audio){try{audio??=new Audio();audio.resume().catch(()=>{});}catch{}}
    }
    runners=relayOrder(state.hero);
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
const samaraGuideCopy=[
  ['У Самары особая связь с космосом. Здесь создают ракеты, которые выводят аппараты на орбиту. Поэтому знакомство с городом можно начать с места, где о полётах рассказывают через настоящую технику.',
   'У входа в музей «Самара Космическая» стоит ракета-носитель «Союз». Рядом особенно заметно, насколько ракета выше привычных городских зданий. Хороший ракурс для фотографии — с площади перед музеем.',
   'Внутри можно узнать, как устроены ракеты и как люди готовятся к полётам. После прогулки вокруг ракеты интересно посмотреть, какие детали космического старта обычно остаются за кадром.',
   'Для прогулки можно выделить время и на площадь, и на сам музей: снаружи виден масштаб ракеты, а внутри раскрывается история того, как она связана с Самарой.'],
  ['Самарская набережная тянется вдоль Волги больше чем на четыре километра. Здесь можно долго идти рядом с водой, выбирая между тенистыми аллеями и открытыми площадками с видом на реку.',
   'У воды приятно остановиться, посмотреть на проходящие суда и передохнуть после прогулки. Песчаный пляж и аллеи дают два разных способа провести время у Волги.',
   'К вечеру фонари загораются, а на воде отражается закат. Даже если пройти один и тот же участок утром и вечером, набережная выглядит по-разному.',
   'Для неспешной прогулки удобно начать с одного участка и идти вдоль реки столько, сколько хочется. По пути всегда можно остановиться ради вида или развернуться обратно.'],
  ['В Самарской Луке Волга огибает Жигулёвские горы. Из-за изгиба реки здесь особенно хорошо видно, как вода, лес и холмы складываются в один пейзаж.',
   'По лесной тропе можно подняться на Молодецкий курган. С высоты река кажется шире, а противоположный берег больше похож на линию горизонта.',
   'В такую поездку стоит выбраться ради самого маршрута: виды меняются по мере подъёма, и на открытых участках хочется задержаться, чтобы рассмотреть изгиб Волги.',
   'После городской набережной это совсем другой взгляд на ту же реку. В Самаре ты гуляешь у воды, а здесь смотришь на неё сверху, среди леса и холмов.']
];
function cityGuideEntries(){
  if(city===2)return samara.map(([title,,index])=>({
    title,art:'city-guide-'+index,paragraphs:samaraGuideCopy[index]
  }));
  return cities[city].trail.map(title=>({title,paragraphs:['Остановка эстафеты · '+cities[city].name]}));
}
function cityGuide(){
  const entries=cityGuideEntries();
  const entry=entries[slide];
  const heading=`<header class="city-guide-head"><span class="brand"><span class="plus">+</span> ВСБ</span><button type="button" data-action="map">‹ К карте</button></header>`;
  return `<section class="screen city-guide">${heading}${entry
    ?`<article class="city-guide-card">${entry.art?`<img src="assets/${entry.art}.webp?v=51" alt="">`:''}<div class="guide-reading"><h1>${entry.title}</h1><div class="guide-scroll" tabindex="0" aria-label="Описание места">${entry.paragraphs.map(text=>`<p>${text}</p>`).join('')}</div></div></article>`
    :`<article class="city-guide-finale"><h1>${passed(city)?'✓ Забег пройден':cities[city].name}</h1>${passed(city)?`<p>${cities[city].name}</p>`:''}${button('Купить авиабилеты','tickets','light')}</article>`}
    <nav class="story-dots" aria-label="Слайды о городе">${[...entries.map(item=>item.title),'Авиабилеты'].map((label,i)=>`<button type="button" aria-label="${label}" aria-current="${i===slide}" data-action="story:${i}"></button>`).join('')}</nav>
  </section>`;
}
function changeSlide(step){
  const next=Math.max(0,Math.min(cityGuideEntries().length,slide+step));
  if(next!==slide){slide=next;go('story');}
}
document.addEventListener('submit',event=>{
  if(event.target.id!=='ticket-form')return;
  event.preventDefault();
  const form=event.target;
  const values=new FormData(form);
  const result=form.querySelector('.ticket-feedback');
  result.textContent=values.get('from').trim()+' → '+values.get('to').trim()+' · '+values.get('date')+' · Пассажиров: '+values.get('passengers')+' · Ночей: '+values.get('nights')+'. Демо: поиск и покупка билетов недоступны.';
  result.hidden=false;
});
document.addEventListener('click',event=>{
  syncMusic(state.sound);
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
app.addEventListener('touchstart',event=>{if(screen==='story'||screen==='hero-story'||(screen==='heroes'&&event.target.closest('.hero-deck')))swipe={screen,x:event.changedTouches[0].clientX,y:event.changedTouches[0].clientY};},{passive:true});
app.addEventListener('touchend',event=>{
  if(!swipe)return;
  const start=swipe;swipe=undefined;
  if(screen!==start.screen)return;
  const delta=event.changedTouches[0].clientX-start.x;
  if(Math.abs(delta)<=45||Math.abs(delta)<=Math.abs(event.changedTouches[0].clientY-start.y))return;
  if(event.cancelable)event.preventDefault();
  if(screen==='hero-story')stepHeroEpisode(delta<0?1:-1);
  else if(screen==='heroes')selectHero(delta<0?1:-1);else changeSlide(delta<0?1:-1);
},{passive:false});
app.addEventListener('touchcancel',()=>{swipe=undefined;});
document.addEventListener('keydown',event=>{
  if(screen==='hero-story'&&!panel.open){
    if(event.key==='Escape')go('heroes');
    else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();stepHeroEpisode(event.key==='ArrowLeft'?-1:1);}
    return;
  }
  if(screen!=='race'||panel.open)return;
  const control={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'slide',' ':'dash',Escape:'pause'}[event.key];
  if(control&&(event.key!==' '||event.target.tagName!=='BUTTON')){event.preventDefault();actions[control]();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='race'&&!panel.open)actions.pause();});
go('cover');
