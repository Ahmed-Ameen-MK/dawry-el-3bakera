(function(){
'use strict';
var IDX=window.HELP_INDEX||[];
var $=function(s){return document.querySelector(s)};
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function norm(s){return String(s).toLowerCase().replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')}
var STOP=['في','من','علي','الي','عن','ما','هو','هي','هل','كيف','انا','و','او','يا','مع','ان','لا','اريد','عايز','ازاي','ايه','ممكن'];
var DOCS=IDX.map(function(d){return{d:d,t:norm(d.t),h:norm(d.h.join(' ')+' '+d.s),x:norm(d.x)}});
function words(q){return norm(q).split(/[^0-9a-z\u0621-\u064A]+/).filter(function(w){return w.length>1&&STOP.indexOf(w)<0})}
function search(q){
  var ws=words(q);if(!ws.length)return[];
  return DOCS.map(function(o){
    var score=0,hit=0;
    ws.forEach(function(w){
      var v=w.length>4&&w.indexOf('ال')===0?w.slice(2):w,s=0;
      if(o.t.indexOf(v)>=0)s+=20;
      if(o.h.indexOf(v)>=0)s+=6;
      var n=o.x.split(v).length-1;
      if(n)s+=Math.min(n,8);
      if(s)hit++;score+=s;
    });
    return{d:o.d,score:score*(hit/ws.length),ws:ws};
  }).filter(function(r){return r.score>0}).sort(function(a,b){return b.score-a.score}).slice(0,8);
}
function snippet(r){
  var x=r.d.x,n=norm(x),p=-1,w;
  for(var i=0;i<r.ws.length&&p<0;i++){w=r.ws[i];p=n.indexOf(w)}
  if(p<0)return esc(r.d.s);
  var a=Math.max(0,p-45);
  /* النص خالٍ من التشكيل بعد البناء، فالمواضع متطابقة */
  return '…'+esc(x.slice(a,p))+'<mark>'+esc(x.slice(p,p+w.length))+'</mark>'+esc(x.slice(p+w.length,p+90))+'…';
}
[].forEach.call(document.querySelectorAll('.search'),function(box){
  var inp=box.querySelector('input'),out=box.querySelector('.results'),sel=-1;
  function run(){
    var q=inp.value.trim();sel=-1;
    if(q.length<2){out.classList.remove('open');return}
    var r=search(q);
    out.innerHTML=r.length?r.map(function(e){return'<a href="'+e.d.u+'.html"><b>'+esc(e.d.t)+'</b><small>'+snippet(e)+'</small></a>'}).join('')
      :'<p>لا توجد نتائج. جرّب كلمات أخرى أو <a href="contact.html">تواصل معنا</a>.</p>';
    out.classList.add('open');
  }
  inp.addEventListener('input',run);inp.addEventListener('focus',run);
  inp.addEventListener('keydown',function(e){
    var a=out.querySelectorAll('a');
    if(e.key==='Escape'){out.classList.remove('open');return}
    if(!a.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+a.length)%a.length;[].forEach.call(a,function(x,i){x.classList.toggle('sel',i===sel)});a[sel].scrollIntoView({block:'nearest'})}
    if(e.key==='Enter'){e.preventDefault();a[Math.max(sel,0)].click()}
  });
  document.addEventListener('click',function(e){if(!box.contains(e.target))out.classList.remove('open')});
});
var mb=$('.menu-btn');
if(mb){mb.onclick=function(){document.body.classList.toggle('nav')};$('.backdrop').onclick=function(){document.body.classList.remove('nav')}}
var on=$('.side a.on');if(on)$('.side').scrollTop=on.offsetTop-160;
[].forEach.call(document.querySelectorAll('[data-vote]'),function(b){b.onclick=function(){
  var box=b.parentNode;
  box.innerHTML=b.dataset.vote==='yes'?'<p>شكراً لك.</p>':'<p>يمكنك إخبارنا بما ينقص المقال عبر <a href="contact.html">صفحة التواصل</a>.</p>';
}});
if(window.HelpBot)window.HelpBot({search:search,docs:IDX,esc:esc,norm:norm});
})();
