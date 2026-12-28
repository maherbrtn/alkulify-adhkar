/* التاريخ الهجري: المعلن رسميًا في بلد المستخدم، وما لم يُعلن أو لم يُدرج بلده فبتقويم أم القرى.
   HMON أول كل شهر كما أُعلن: {'السنة-الشهر':{'أول يوم منه':'رموز البلدان'}}. يُزاد فيه كل شهر من صفحات المشروع الإسلامي لرصد الأهلة:
   https://astronomycenter.net/icop/ ، ويُقابل بإعلان الجهة الرسمية في بعض البلدان. ولا يُكتب فيه متوقع، بل المعلن وحده. */
const HMON={
'1448-7':{'2026-12-10':'TN SA EG AE BH QA KW YE IQ PS SD TR ID','2026-12-11':'MA DZ LY MR JO SY OM SN NG MY BD IN'}
};
/* cc() رمز البلد، وS إعدادات المستخدم: hj تعديله بيوم، وhjm الشهر الذي عدّله، وhjb أول ذلك الشهر قبل تعديله.
   الأيام أعداد صحيحة من ١٩٧٠، والشهر رقم واحد: السنة×١٢ + الشهر − ١ */
const HIJRI=({cc,S})=>{
const F=(()=>{try{return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'})}catch{}})();
const num=(b,k=0)=>Math.round(Date.UTC(b.getFullYear(),b.getMonth(),b.getDate()+k)/864e5),A=20620,AM=1448*12;
const umq=u=>{try{const p={};for(const x of F.formatToParts(new Date(u*864e5+432e5)))p[x.type]=+x.value;if(p.year>1300&&p.year<1700&&p.month>0)return{M:p.year*12+p.month-1,d:p.day}}catch{}return null};
let us={};const ustart=M=>{if(M in us)return us[M];let u=Math.round(A+(M-AM)*29.530588)+10,r=null;for(let i=0;i<4;i++){const q=umq(u);if(!q)break;if(q.M===M){r=u-q.d+1;break}u+=(M-q.M)*29}return us[M]=r};
const OFF={};for(const k in HMON){const[y,m]=k.split('-').map(Number);for(const d in HMON[k])for(const c of HMON[k][d].split(' '))(OFF[c]||={})[y*12+m-1]=Date.parse(d+'T00:00Z')/864e5}
const off=M=>OFF[cc()]?.[M]??null,known=()=>Object.keys(OFF[cc()]||{}).map(Number);
// أول الشهر M: المعلن، وإلا فأم القرى على ألا ينقص الذي قبله عن ٢٩ ولا يزيد على ٣٠. وadj: مع تعديل المستخدم
let mem={},key='';const start=(M,adj=1)=>{const k=cc()+'|'+(S.hj?S.hj+'|'+S.hjm:'');if(k!==key){mem={};key=k}const i=adj+':'+M;if(i in mem)return mem[i];
const ks=known();if(adj&&S.hj)ks.push(S.hjm);const a=ks.length?Math.min(...ks):Infinity,o=off(M),w=ustart(M);let r=o??w;
if(r!==null&&o===null&&M>a&&M-a<240){const p=start(M-1,adj);if(p!==null)r=Math.min(p+30,Math.max(p+29,w))}
if(adj&&S.hj&&M===S.hjm&&r!==null)r-=S.hj;return mem[i]=r};
const at=(u,adj=1)=>{let M=AM+Math.floor((u-A)/29.530588);if(start(M,adj)===null)return null;while(start(M,adj)>u)M--;while(start(M+1,adj)<=u)M++;
return{M,d:Math.min(30,u-start(M,adj)+1),m:M%12+1,y:Math.floor(M/12)}};
// من أين أُخذ: m تعديل المستخدم، وo معلن، وw أم القرى حتى يُعلن، وc محسوب يخالفها لأن الشهر لا يزيد على ثلاثين، وu أم القرى
const src=(u,h=at(u))=>{if(!h)return'';if(S.hj&&(h.M===S.hjm||h.M===S.hjm-1&&u>=S.hjb))return'm';if(off(h.M)!==null&&(h.d<30||off(h.M+1)!==null))return'o';
const q=umq(u),ks=known(),near=ks.length&&h.M-Math.max(...ks)<2;return!q||q.M!==h.M||q.d!==h.d?'c':near?'w':'u'};
// يُختار التعديل لشهره وحده، ويسقط إذا دخل الشهر الذي بعده أو تغيّر ما بُني عليه
const pick=v=>{const h=at(num(new Date()),0);S.hj=h?v:0;S.hjm=h?.M??0;S.hjb=h?start(h.M,0):0};
const tidy=()=>{const o=S.hj+'|'+S.hjm;fix();return o!==S.hj+'|'+S.hjm},fix=()=>{if(!S.hj)return;const u=num(new Date()),h=at(u,0);if(!h){S.hj=0;return}if(!S.hjm){off(h.M)!==null?S.hj=0:pick(S.hj);return}if(start(S.hjm,0)!==S.hjb||at(u).M>S.hjm)S.hj=0};
return{num,at,src,pick,tidy,off,start,hday:(b,k)=>{const h=at(num(b,k));return h?[h.d,h.m]:[0,0]}}};
if(typeof module!=='undefined')module.exports={HIJRI,HMON};
