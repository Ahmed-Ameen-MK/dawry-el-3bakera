// أضف أي مقال جديد هنا فقط فيظهر في القائمة والبحث والبوت
const PAGES=[['center.html','مركز المساعدة'],['terms.html','شروط الاستخدام والحظر'],['privacy.html','سياسة الخصوصية'],['about.html','من نحن'],['how-to-play.html','كيف تلعب'],['faq.html','الأسئلة الشائعة'],['live-match.html','المباراة المباشرة'],['lifelines.html','وسائل المساعدة'],['chess.html','الشطرنج'],['xo.html','لعبة XO'],['sudoku.html','دليل سودوكو'],['memory.html','لعبة الذاكرة'],['sign-in.html','إنشاء الحساب وتسجيل الدخول'],['login-problems.html','مشاكل تسجيل الدخول'],['delete-account.html','حذف الحساب'],['points.html','نقاط الصدارة والعملات'],['leaderboard.html','لوحة المتصدرين'],['appeal.html','الاعتراض على الحظر'],['connection.html','مشاكل الاتصال أثناء اللعب'],['report-bug.html','الإبلاغ عن خطأ']];
const here=location.pathname.split('/').pop().replace('.html','')||'center';
const $=s=>document.querySelector(s);
document.body.insertAdjacentHTML('afterbegin','<header><b>مساعدة دوري العباقرة</b><input id="q" type="search" placeholder="ابحث في المركز" aria-label="ابحث"><a href="/">الموقع الرئيسي</a></header>');
const main=$('main'),wrap=document.createElement('div');wrap.className='wrap';main.before(wrap);
wrap.innerHTML='<nav>'+PAGES.map(([u,t])=>`<a href="${u}"${u===here+'.html'?' aria-current="page"':''}>${t}</a>`).join('')+'</nav>';wrap.append(main);
main.insertAdjacentHTML('afterbegin','<div id="results" aria-live="polite"></div>');
const norm=s=>s.toLowerCase().replace(/[\u064B-\u0652]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
let index;const load=()=>index||=Promise.all(PAGES.map(async([u,t])=>{const d=new DOMParser().parseFromString(await(await fetch(u)).text(),'text/html');return{u,t,x:norm(t+' '+d.querySelector('main').textContent)}}));
async function find(q){const w=norm(q).split(/\s+/).filter(Boolean);return w.length?(await load()).filter(p=>w.every(k=>p.x.includes(k))):[]}
const link=p=>`<a href="${p.u}">${p.t}</a>`;
$('#q').oninput=async e=>{const v=e.target.value,r=await find(v);if(v===e.target.value)$('#results').innerHTML=v.trim()?r.map(link).join('')||'<p>لا توجد نتائج، جرّب كلمة أخرى.</p>':''};
