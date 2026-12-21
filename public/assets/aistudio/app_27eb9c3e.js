document.querySelectorAll('#fav,.fav').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true')})});
var d=document.getElementById('desc'),m=document.getElementById('more');
m.addEventListener('click',function(){var c=d.classList.toggle('clamp');m.textContent=c?'عرض المزيد':'عرض أقل'});
document.getElementById('call').addEventListener('click',function(){this.querySelector('span').textContent='05 •• •• •• ••'});
var th=[].slice.call(document.querySelectorAll('#thumbs button')),cur=document.getElementById('cur'),bg=document.getElementById('bg'),cn=document.getElementById('cnt'),pl=document.getElementById('play'),lb=document.getElementById('lb'),lbi=document.getElementById('lbi'),gi=0;
function go(n){gi=(n+th.length)%th.length;var s=th[gi].firstElementChild.src;cur.src=s;lbi.src=s;bg.style.backgroundImage='url('+s+')';cn.textContent=(gi+1)+' / '+th.length;pl.hidden=gi!==th.length-1;th.forEach(function(t,k){t.setAttribute('aria-current',k===gi)})}
th.forEach(function(t,k){t.addEventListener('click',function(){go(k)})});
document.getElementById('gp').onclick=function(){go(gi-1)};document.getElementById('gn').onclick=function(){go(gi+1)};
document.getElementById('lp').onclick=function(){go(gi-1)};document.getElementById('ln').onclick=function(){go(gi+1)};
function op(){lb.hidden=false}function cl(){lb.hidden=true}
cur.onclick=op;document.getElementById('zoom').onclick=op;document.getElementById('lx').onclick=cl;lb.addEventListener('click',function(e){if(e.target===lb)cl()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')cl();if(e.key==='ArrowLeft')go(gi+1);if(e.key==='ArrowRight')go(gi-1)});
var tx=0,st=document.getElementById('stage');st.addEventListener('touchstart',function(e){tx=e.touches[0].clientX},{passive:true});st.addEventListener('touchend',function(e){var d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>40)go(gi+(d<0?1:-1))});
go(0);
var cs=[{id:1,name:'سعد المطيري',text:'السلام عليكم، هل الجذعان متوفرة للمعاينة اليوم بعد العصر؟',time:'قبل ساعتين',ts:Date.now()-72e5,likes:2,liked:false,own:false,replies:[{id:11,name:'مراح العتيبي',seller:true,text:'وعليكم السلام، نعم المراح مفتوح يومياً من بعد العصر. تواصل معنا عبر واتساب لتحديد الموعد.',time:'قبل ساعة',likes:1,liked:false}]},{id:2,name:'عبدالله القحطاني',text:'كم سعر الرأس عند أخذ العدد كامل؟',time:'قبل 45 دقيقة',ts:Date.now()-27e5,likes:0,liked:false,own:false,replies:[]}];
var clst=document.getElementById('clist'),ct=document.getElementById('ct'),cb=document.getElementById('cs'),cc=document.getElementById('cc'),so=document.getElementById('sort');
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function ic(n){return '<svg class="i" style="width:16px;height:16px"><use href="#'+n+'"/></svg>'}
function lk(c){var b=el('button','lk');b.setAttribute('aria-pressed',c.liked);b.innerHTML=ic('heart');var s=el('span','',c.likes>0?String(c.likes):'إعجاب');b.appendChild(s);b.onclick=function(){c.liked=!c.liked;c.likes+=c.liked?1:-1;draw()};return b}
function item(c,list,rp){var w=el('div','cm'+(rp?' rp':'')),a=el('span','av'+(c.seller?' sel':''),c.name.charAt(0)),b=el('div','cb'),h=el('div','ch');
h.appendChild(el('b','',c.name));if(c.seller)h.appendChild(el('span','tag','المربي'));h.appendChild(el('small','',c.time));
b.appendChild(h);b.appendChild(el('p','',c.text));var x=el('div','ca');x.appendChild(lk(c));
var box=null;
if(!rp){var r=el('button','');r.innerHTML=ic('chat')+'<span>رد</span>';r.onclick=function(){if(box){box.remove();box=null;return}box=el('div','rbox');var t=el('textarea');t.placeholder='اكتب ردك…';t.setAttribute('aria-label','اكتب ردك');var q=el('div','acts2'),s=el('button','btn pri','نشر الرد'),z=el('button','btn out','إلغاء');q.appendChild(s);q.appendChild(z);box.appendChild(t);box.appendChild(q);b.insertBefore(box,rep||null);t.focus();
z.onclick=function(){box.remove();box=null};s.onclick=function(){var v=t.value.trim();if(!v)return;c.replies.push({id:Date.now(),name:'أنت',own:true,text:v,time:'الآن',likes:0,liked:false});draw()}};x.appendChild(r)}
if(c.own){var d=el('button','','حذف');d.onclick=function(){var i=list.indexOf(c);if(i>-1)list.splice(i,1);draw()};x.appendChild(d)}
b.appendChild(x);var rep=null;
if(!rp&&c.replies.length){rep=el('div','rep');c.replies.forEach(function(q){rep.appendChild(item(q,c.replies,true))});b.appendChild(rep)}
w.appendChild(a);w.appendChild(b);return w}
function draw(){var l=cs.slice();l.sort(so.value==='top'?function(a,b){return b.likes-a.likes}:function(a,b){return b.ts-a.ts});clst.textContent='';
var n=0;cs.forEach(function(c){n+=1+c.replies.length});cc.textContent=n;
if(!l.length)clst.appendChild(el('div','empty','لا توجد تعليقات بعد. كن أول من يسأل المربي.'));
l.forEach(function(c){clst.appendChild(item(c,cs,false))})}
ct.addEventListener('input',function(){cb.disabled=!ct.value.trim();document.getElementById('cl').textContent=ct.value.length+' / 500 · لا تشارك أرقام الهواتف في التعليقات'});
function post(){var v=ct.value.trim();if(!v)return;cs.push({id:Date.now(),name:'أنت',own:true,text:v,time:'الآن',ts:Date.now(),likes:0,liked:false,replies:[]});ct.value='';ct.dispatchEvent(new Event('input'));so.value='new';draw()}
cb.onclick=post;ct.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='Enter')post()});so.onchange=draw;draw();
var r=document.getElementById('row');
function sc(k){r.scrollBy({left:k*(r.clientWidth*.8),behavior:'smooth'})}
document.getElementById('nx').addEventListener('click',function(){sc(-1)});
document.getElementById('pv').addEventListener('click',function(){sc(1)});
