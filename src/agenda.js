/* المواعيد: المصدر الواحد لبطاقة «أمامك» في الرئيسة ولإشعارات الهاتف. لا يلمس الصفحة، ولا يحفظ شيئًا.
   times(تاريخ) أوقات اليوم، وar وhm للأرقام والأوقات، وS إعدادات المستخدم: hj تعديل الهجري، وamm الاثنين والخميس، وamw البيض، وqd أيام القضاء.
   من أراد نوعًا جديدًا من التذكير زاده في plan، فيصل إلى البطاقة والإشعار معًا. */
const AGENDA=({times,ar,hm,S})=>{
const MIN=6e4,HM=['المحرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذي القعدة','ذي الحجة'],WD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const HF=(()=>{try{return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'})}catch{}})();
const dn=(n,g)=>n===1?'يوم':n===2?(g?'يومين':'يومان'):ar(n)+(n>10?' يومًا':' أيام'),inD=k=>k===0?'اليوم':k===1?'غدًا':k===2?'بعد غد':'بعد '+dn(k,1);
const plus=(b,k)=>new Date(b.getFullYear(),b.getMonth(),b.getDate()+k,12);
let hc={};const hday=(b,k)=>{const u=Date.UTC(b.getFullYear(),b.getMonth(),b.getDate()+k+S.hj,12);if(hc[u])return hc[u];let r=[0,0];try{const p={};for(const x of HF.formatToParts(new Date(u)))p[x.type]=+x.value;if(p.year<1700&&p.month>0)r=[p.day,p.month]}catch{}return hc[u]=r};
// كم بقي على رمضان بعد b. لا جواب (-١) في رمضان نفسه أو حيث لا يُعرف التاريخ الهجري
const toRam=b=>{const m0=hday(b,0)[1];if(m0&&m0!==9)for(let k=1;k<360;k++)if(hday(b,k)[1]===9)return k;return-1};
// لا يُذكَّر بنافلة في رمضان، ولا العيدين وأيام التشريق، ولا اليومين قبل رمضان
const barred=(b,k,rk)=>{const[d,m]=hday(b,k);return m===9||m===10&&d===1||m===12&&d>=10&&d<=13||rk>0&&rk-k<=2&&rk-k>0},white=(b,k)=>{const[d]=hday(b,k);return d>=13&&d<=15};
// صوم اليوم الذي بعد b بـ k يومًا، إن كان مما يُذكَّر به
const fastOn=(b,k,rk)=>{if(barred(b,k,rk))return null;const[d,mo]=hday(b,k),wd=(b.getDay()+k)%7,w=white(b,k)&&!!S.amw,m=(wd===1||wd===4)&&!!S.amm,s=mo===12&&d===9?'يوم عرفة':mo===1&&d===10?'عاشوراء':mo===1&&d===9?'تاسوعاء':'';return w||m||s?{k,w,m,s,d,mo,wd}:null};
// نصه: يُستعمل في البطاقة والإشعار بلا فرق
const fastText=(b,f)=>({t:'صوم '+(f.s||WD[f.wd]),s:S.qd&&!f.s?`اجعله من القضاء، فعليك ${dn(S.qd)}`:f.s==='يوم عرفة'?'لغير الحاج':f.s?`${ar(f.d)} المحرم`:f.w?`${ar(f.d)} ${HM[f.mo-1]}، من الأيام البيض`:'يوم تُفتح فيه أبواب الجنة',f:`الفجر احتياطًا للصوم ${hm(times(plus(b,f.k)).stop)}`});
// أقرب صوم قادم: ما طلع فجره مضى
function ahead(n=Date.now()){const b=new Date(n),t=times(b),k0=n<t.stop?0:1,rk=toRam(b),[hd,m0]=hday(b,0);let f=null,wk=-1;
for(let k=k0;k<70&&!f;k++)f=fastOn(b,k,rk);if(f&&rk>0&&f.k>rk)f=null;
if(m0&&S.amw)for(let k=k0;k<75;k++)if(white(b,k)&&!barred(b,k,rk)){if(rk<0||k<rk)wk=k;break}
return{n,b,t,hd,hm:m0,rk,f,wk}}
const qplan=rk=>{if(rk<1)return'';const w=Math.floor(rk/7),p=w?Math.ceil(S.qd/w):0;return p&&p<7&&S.qd<=rk?(p===1?'يوم كل أسبوع يكفيك':p===2?'يومان كل أسبوع يكفيانك':dn(p)+' كل أسبوع تكفيك')+' قبل رمضان':`وبقي على رمضان ${dn(rk)}`};
// يوم الجمعة: الصلاة على النبي ﷺ من الفجر إلى العصر، ثم الدعاء إلى الغروب
const FRI={jum:{t:'يوم الجمعة: أكثر من الصلاة على النبي ﷺ',go:'salat'},saa:{t:'آخر ساعة من الجمعة: أكثر من الدعاء',go:'du'}};
const friday=(n,t)=>new Date(n).getDay()!==5?null:n>=t.asr&&n<t.set?FRI.saa:n>=t.fajr&&n<t.asr?FRI.jum:null;
// قائمة الإشعارات القادمة مرتبة: {at الموعد، k النوع، t العنوان، s النص، go ما يُفتح}. want: الأنواع المطلوبة، وpray دقائق التذكير قبل الصلاة (٠ بلا تذكير)
const PN={fajr:'الفجر',dhuhr:'الظهر',asr:'العصر',magh:'المغرب',isha:'العشاء'};
function plan(n=Date.now(),days=7,want={fast:1,fri:1,pray:0}){const b=new Date(n),rk=toRam(b),o=[],add=(at,k,t,s,go)=>{if(at>n)o.push({at:Math.round(at/MIN)*MIN,k,t,s,go})};
for(let k=0;k<days;k++){const D=plus(b,k),t=times(D);
if(want.fast){const f=fastOn(b,k+1,rk);if(f){const x=fastText(b,f);add(t.magh+20*MIN,'fast','غدًا '+x.t,x.s+'. '+x.f,'amamak')}}
if(want.fri&&D.getDay()===5){add(t.d0+60*MIN,'jum',FRI.jum.t,'',FRI.jum.go);add(Math.max(t.asr+20*MIN,t.set-60*MIN),'saa',FRI.saa.t,`إلى المغرب ${hm(t.magh)}`,FRI.saa.go)}
if(want.pray)for(const p in PN)add(t[p]-want.pray*MIN,'pray',`${PN[p]} ${hm(t[p])}`,`بقي ${ar(want.pray)} دقيقة`,'home')}
return o.sort((a,b)=>a.at-b.at)}
return{ahead,fastText,qplan,friday,plan,dn,inD,hday,HM,WD}};
if(typeof module!=='undefined')module.exports=AGENDA;
