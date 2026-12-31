// كل سطر: الأمر|المجموعة|كلمات مفتاحية|الرد|صفحة المقال
const DATA=`login|الحساب|تسجيل دخول اسجل ادخل حساب جديد|أدخل بريدك في الصفحة الرئيسية، ويصلك رمز لإتمام الدخول.|sign-in
code|الحساب|رمز كود لم يصل|راجع البريد غير المرغوب، وتأكد من العنوان، ثم اطلب رمزا جديدا بعد دقائق.|login-problems
problems|الحساب|مشكلة دخول لا يعمل|حدّث المتصفح وجرّب شبكة أخرى.|login-problems
delete|الحساب|حذف احذف امسح الغاء|راسلنا من بريد حسابك واطلب الحذف.|delete-account
match|الألعاب|مباراه مباشره خصم اسئله|تواجه لاعبا آخر في أسئلة لها وقت محدد.|live-match
helps|الألعاب|وسائل مساعده بطاقات|أربع وسائل: استبعاد، واستبدال، وقلب، واتصال بصديق.|lifelines
exclude|الألعاب|استبعاد حذف اختيار|يحذف اختيارا خاطئا، حتى 3 مرات في السؤال.|lifelines
swap|الألعاب|استبدال تغيير السؤال|يأتيك بسؤال آخر بدل الحالي.|lifelines
flip|الألعاب|قلب للخصم|ينقل التحدي إلى خصمك.|lifelines
friend|الألعاب|صديق اتصل|تختار شخصية من داخل اللعبة لتساعدك، ورأيها ليس مضمونا.|lifelines
withdraw|الألعاب|انسحاب استسلام اخرج|المنسحب يعد خاسرا.|live-match
chess|الألعاب|شطرنج كش مات|مباراة مباشرة، ولكل نقلة 60 ثانية.|chess
draw|الألعاب|تعادل شطرنج جمود|بالاتفاق، أو الجمود، أو التكرار، أو عدم كفاية القطع، أو قاعدة الخمسين.|chess
xo|الألعاب|xo اكس او|الفوز لمن يكسب 3 جولات، ولكل حركة 10 ثوان.|xo
sudoku|الألعاب|سودوكو|لا يتكرر الرقم في صف أو عمود أو مربع.|sudoku
memory|الألعاب|ذاكره بطاقات ازواج|اكتشف كل الأزواج قبل نفاد الوقت.|memory
coins|النقاط|عملات كوين رصيد|العملات افتراضية وليست بمال حقيقي.|points
points|النقاط|نقاط صداره|تتغير نقاط الصدارة بحسب نتائجك.|points
rank|النقاط|ترتيب متصدرين|لوحة المتصدرين ترتب اللاعبين حسب نقاط الصدارة.|leaderboard
terms|القوانين|شروط استخدام قوانين|التزم باللعب النظيف والأدب، ولا تنسخ المحتوى أو تخترق الموقع.|terms
ban|القوانين|حظر محظور اتحظر بلوك|يحظر من خالف الشروط، أو غش، أو حاول سرقة المحتوى أو الاختراق، أو أساء في التعليقات.|terms
cheat|القوانين|غش برامج خبيثه هكر|اكتشاف الغش أو البرمجيات الخبيثة ينتهي بالحظر النهائي.|terms
appeal|القوانين|اعتراض فك رفع الحظر|راسلنا من بريد حسابك بالتفاصيل، ولا تنشئ حسابا آخر.|appeal
age|القوانين|عمر سن اطفال|لا يوجد حد أدنى للعمر.|terms
privacy|القوانين|خصوصيه بيانات معلومات|اقرأ ما نجمعه ولماذا.|privacy
ads|القوانين|اعلانات كوكيز|قد تستخدم الإعلانات ملفات تعريف الارتباط.|privacy
net|الدعم|اتصال نت انترنت تقطيع فصل|أوقف التنزيلات ولا تبدل الشبكة أثناء اللعب.|connection
bug|الدعم|خطا خلل ثغره ابلاغ|أرسل الصفحة والوقت ونوع جهازك وصورة.|report-bug
contact|الدعم|تواصل راسل ايميل بريد تيليجرام دعم|البريد ahmedameen992010@gmail.com أو تيليجرام @ahmedameenmk أو نموذج المراسلة.|
time|الدعم|متى الرد وقت الانتظار|نرد خلال 1 إلى 72 ساعة.|
about|الدعم|من نحن الموقع متى بدا|منصة عربية للمسابقات، بدأ تطويرها في يوليو 2026.|about
howto|الدعم|كيف العب شرح|هذا شرح عام للألعاب.|how-to-play
faq|الدعم|اسئله شائعه|أكثر ما يسأل عنه اللاعبون.|faq`.split('\n').map(l=>{const[c,g,k,a,p]=l.split('|');return{c,g,k:norm(k).split(' '),a,p}});
const groups=[...new Set(DATA.map(d=>d.g))];
const skip=new Set(['في','من','على','عن','ما','هل','انا','هو','كيف','ليه','ازاي','لماذا']);
function match(q){const w=norm(q).replace(/[؟?!.،]/g,' ').split(/\s+/).filter(x=>x.length>1&&!skip.has(x)).map(x=>x.replace(/^ال/,''));
return DATA.map(d=>({d,s:w.filter(x=>d.k.some(k=>k.replace(/^ال/,'')===x)).length})).filter(o=>o.s).sort((a,b)=>b.s-a.s).slice(0,3).map(o=>o.d)}
const log=$('#log'),bar=document.createElement('div');bar.id='chips';log.after(bar);
function say(text,page,me){const p=document.createElement('p');if(me)p.className='me';p.textContent=text;
if(page){const a=document.createElement('a');a.href=page+'.html';a.textContent='\nاقرأ المقال';p.append(a)}log.append(p);log.scrollTop=log.scrollHeight}
function chips(list){bar.replaceChildren(...list.map(c=>{const b=document.createElement('button');b.type='button';b.textContent=c;b.onclick=()=>run(c);return b}))}
const home=()=>chips([...groups,'/all','/random']);
async function run(v){say(v,'',true);let c=v.replace(/^\//,'').trim();const[first,...rest]=c.split(' ');home();
if(['start','help','menu'].includes(c))return say('أهلا بك. اختر قسما من الأزرار، أو اكتب سؤالك.\n/all كل الأوامر\n/search كلمة: بحث في المقالات\n/random معلومة عشوائية\n/clear مسح المحادثة');
if(c==='clear'){log.replaceChildren();return}
if(c==='all')return say(groups.map(g=>g+':\n'+DATA.filter(d=>d.g===g).map(d=>'/'+d.c).join('  ')).join('\n\n'));
if(c==='random'){const d=DATA[Math.random()*DATA.length|0];return say(d.a,d.p)}
if(groups.includes(c)){chips([...DATA.filter(d=>d.g===c).map(d=>'/'+d.c),'/menu']);return say('اختر من قسم '+c)}
const exact=DATA.find(d=>d.c===c.toLowerCase());if(exact)return say(exact.a,exact.p);
if(first!=='search'){const m=match(c);if(m.length){say(m[0].a,m[0].p);if(m.length>1)chips([...m.slice(1).map(d=>'/'+d.c),'/menu']);return}}
const r=await find(first==='search'?rest.join(' '):c);
if(!r.length)return say('لم أفهم سؤالك. جرّب /all أو /contact.');
say('مقالات قد تفيدك:');r.slice(0,5).forEach(x=>say(x.t,x.u.replace('.html','')))}
$('#bot form').onsubmit=e=>{e.preventDefault();const i=e.target.elements.m,v=i.value.trim();i.value='';if(v)run(v)};
run('/start');
