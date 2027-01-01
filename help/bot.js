/* مساعد مركز المساعدة: يعمل داخل المتصفح ولا يرسل ما تكتبه إلى أي خادم */
window.HelpBot=function(api){
'use strict';
var MAIL='ahmedameen992010@gmail.com',TG='https://t.me/ahmedameenmk',KEY='help_bot_v1';
var title={};api.docs.forEach(function(d){title[d.u]=d.t});
var fab=document.createElement('button');fab.className='fab';fab.textContent='المساعد \u2066/start\u2069';
var box=document.createElement('section');box.className='bot';box.setAttribute('aria-label','مساعد المساعدة');
box.innerHTML='<header><span>مساعد دوري العباقرة</span><span><button type="button" data-a="clear">مسح المحادثة</button><button type="button" data-a="close">إغلاق</button></span></header><div class="log" aria-live="polite"></div><form><input placeholder="اكتب سؤالك أو /start" maxlength="600" aria-label="رسالتك"><button class="btn solid" style="margin:0">إرسال</button></form>';
document.body.appendChild(fab);document.body.appendChild(box);
var log=box.querySelector('.log'),input=box.querySelector('input');
var state={h:[],step:null,ticket:{}};
try{state=JSON.parse(sessionStorage.getItem(KEY))||state}catch(e){}
function save(){try{sessionStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
function draw(m){
  var el=document.createElement('div');
  if(m.o){el.className='opts';m.o.forEach(function(o){
    var b;
    if(o[1].indexOf('http')===0||o[1].indexOf('mailto:')===0||/\.html$/.test(o[1])){b=document.createElement('a');b.href=o[1];if(!/\.html$/.test(o[1])){b.target='_blank';b.rel='noopener'}}
    else{b=document.createElement('button');b.type='button';b.onclick=function(){user(o[0],o[1])}}
    b.textContent=o[0];el.appendChild(b)})}
  else{el.className='msg '+m.w;el.textContent=m.t}
  log.appendChild(el);log.scrollTop=log.scrollHeight;
}
function push(m){state.h.push(m);if(state.h.length>60)state.h.shift();draw(m);save()}
function say(t,o){push({w:'b',t:t});if(o)push({o:o})}
function art(u,label){return[label||title[u]||u,u+'.html']}
var HOME=['القائمة الرئيسية','/start'];
var MENU={
 '/start':['أهلاً بك في مساعد دوري العباقرة.\nاختر موضوعاً من الأزرار، أو اكتب سؤالك بكلماتك.',[['كيف ألعب؟','/play'],['حسابي','/account'],['النقاط والكوينز','/points'],['القواعد والحظر','/rules'],['الخصوصية','/privacy'],['مشكلة تقنية','/problem'],['مراسلة الدعم','/contact'],['كل الأوامر','/help']]],
 '/help':['الأوامر المتاحة:\n/start القائمة الرئيسية\n/play شرح الألعاب\n/account الحساب\n/points النقاط والكوينز والمتجر\n/rules الشروط والحظر\n/ban متى يحظر الحساب\n/appeal الاستئناف\n/privacy الخصوصية\n/problem حل المشكلات\n/contact تجهيز رسالة للدعم\n/about من نحن\n/cancel إلغاء الخطوة الحالية',[HOME]],
 '/play':['أي لعبة تريد شرحها؟',[art('match-online','المباراة المباشرة'),art('match-solo','اللعب المنفرد'),art('match-tools','أدوات المباراة'),art('xo','XO'),art('chess','الشطرنج'),art('sudoku','السودوكو'),art('kanji','ذاكرة الكانجي'),art('weekly-events','ألعاب الأسبوع'),HOME]],
 '/account':['ما الذي تحتاجه في حسابك؟',[art('create-account','إنشاء حساب'),art('login-problems','لا أستطيع الدخول'),art('my-account','صفحة حسابي'),art('public-profile','ملفي العام'),art('delete-account','حذف الحساب'),HOME]],
 '/points':['نقاط الصدارة تحدد ترتيبك، والكوينز للشراء من المتجر.',[art('points-rank','الترتيب والنقاط'),art('coins','الكوينز'),art('store','المتجر'),art('daily-checkin','التسجيل اليومي'),art('gifts-share','الهدايا والمشاركة'),HOME]],
 '/rules':['قواعد الاستخدام:',[art('terms','شروط الاستخدام'),['متى يتم الحظر؟','/ban'],art('fair-play','منع الغش'),art('comments-conduct','التعليقات والسلوك'),art('security-content','المحتوى والأمان'),HOME]],
 '/ban':['يحظر الحساب عند:\n1. مخالفة أي بند من شروط الاستخدام.\n2. استخدام أي وسيلة غش في أي مباراة.\n3. محاولة سرقة المحتوى أو اختراق الموقع.\n4. ترك تعليقات مسيئة أو مضللة.\n\nالعقوبة حسب حجم المخالفة: تحذير أو حظر مؤقت أو دائم.',[art('ban'),['كيف أستأنف؟','/appeal'],HOME]],
 '/appeal':['يمكنك طلب مراجعة الحظر بالبريد أو تيليجرام. اذكر اسم حسابك وبريده وما حدث بصدق. الرد خلال 1 إلى 72 ساعة.',[art('appeal'),['جهّز رسالة استئناف','/contact'],HOME]],
 '/privacy':['ما الذي تريد معرفته عن بياناتك؟',[art('privacy','سياسة الخصوصية'),art('ads-storage','الإعلانات والتخزين'),art('children','العمر وولي الأمر'),art('delete-account','حذف حسابي'),HOME]],
 '/problem':['اختر المشكلة الأقرب:',[art('login-problems','تسجيل الدخول'),art('troubleshooting','الموقع أو اللعبة لا تعمل'),art('faq','الأسئلة الشائعة'),['مراسلة الدعم','/contact'],HOME]],
 '/about':['دوري العباقرة منصة عربية للألعاب الذهنية، بدأ تطويرها في يوليو 2026.',[art('about','من نحن'),HOME]]
};
var KEYS=[[/^(السلام|سلام|مرحبا|اهلا|هاي|hi|hello)/,'/start'],[/(حظر|محظور|اتحظر|بان|ban)/,'/ban'],[/(استئناف|تظلم|فك الحظر|رفع الحظر)/,'/appeal'],[/(دعم|اتواصل|تواصل|ادمن|الاداره|راسل)/,'/contact']];
function run(cmd){
  var m=MENU[cmd];
  if(m){say(m[0],m[1]&&m[1].filter(function(o){var x=/^([a-z-]+)\.html$/.exec(o[1]);return!x||title[x[1]]}));return true}
  if(cmd==='/contact'){state.step='name';state.ticket={};say('سأجهز لك رسالة للدعم. ما اسم حسابك في الموقع؟\n(اكتب /cancel للإلغاء)');return true}
  return false;
}
function ticket(v){
  var t=state.ticket;
  if(state.step==='name'){t.name=v;state.step='email';say('ما البريد المسجل به حسابك؟')}
  else if(state.step==='email'){if(!/^\S+@\S+\.\S+$/.test(v)){say('صيغة البريد غير صحيحة، حاول مرة أخرى.');return}t.email=v;state.step='text';say('اشرح المشكلة بالتفصيل. لا تكتب رموز تحقق أو بيانات حساسة.')}
  else{t.text=v;state.step=null;
    var body='اسم الحساب: '+t.name+'\nالبريد: '+t.email+'\n\nالمشكلة:\n'+t.text;
    say('هذه رسالتك:\n\n'+body+'\n\nلم تُرسل بعد. أرسلها بإحدى الطريقتين:',[['إرسال بالبريد','mailto:'+MAIL+'?subject='+encodeURIComponent('دعم دوري العباقرة')+'&body='+encodeURIComponent(body)],['فتح تيليجرام','https://t.me/share/url?url='+encodeURIComponent('https://dawry-el-3bakera.vercel.app')+'&text='+encodeURIComponent(body)],['محادثة @ahmedameenmk',TG],HOME])}
}
function user(label,value){
  push({w:'u',t:label});
  var v=(value||label).trim(),c=v.toLowerCase().split(/\s+/)[0];
  if(c==='/cancel'){state.step=null;say('تم الإلغاء.',[HOME])}
  else if(c.charAt(0)==='/'){state.step=null;if(!run(c))say('لا أعرف هذا الأمر. اكتب /help لعرض الأوامر.',[HOME])}
  else if(state.step)ticket(v);
  else{
    var n=api.norm(v),k=null;
    KEYS.forEach(function(p){if(!k&&p[0].test(n))k=p[1]});
    if(k)run(k);
    else{var r=api.search(v).slice(0,4);
      if(r.length)say('وجدت هذه المقالات:',r.map(function(x){return art(x.d.u)}).concat([['لم أجد إجابتي','/contact'],HOME]));
      else say('لم أجد إجابة لسؤالك. جرّب كلمات أخرى، أو راسل الدعم.',[['مراسلة الدعم','/contact'],HOME])}
  }
  save();
}
function open(){box.classList.add('open');fab.hidden=true;if(!state.h.length)run('/start');input.focus()}
function close(){box.classList.remove('open');fab.hidden=false}
fab.onclick=open;
box.querySelector('[data-a=close]').onclick=close;
box.querySelector('[data-a=clear]').onclick=function(){state={h:[],step:null,ticket:{}};log.innerHTML='';run('/start')};
box.querySelector('form').onsubmit=function(e){e.preventDefault();var v=input.value.trim();if(!v)return;input.value='';user(v)};
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&box.classList.contains('open'))close()});
state.h.forEach(draw);
[].forEach.call(document.querySelectorAll('[data-bot]'),function(b){b.onclick=open});
if(location.hash==='#start')open();
};
