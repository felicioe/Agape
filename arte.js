// Convite e certificado: um só desenho, exportado em PDF, JPG ou PNG.
const CG=['Venerável Mestre','Chanceler'];
const AW=595.35,AH=419.6,AK=2480/AW;const abre=u=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=u});
const dt=s=>new Date(s+'T12:00'),D=s=>dt(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}),DL=s=>dt(s).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
const dl=s=>dt(s).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'}),hh=h=>h.slice(0,5).replace(':','h');
export async function arte(d){
 const img=await abre(d.fundo);try{await Promise.all(['400 40px "Crimson Text"','700 40px "Crimson Text"'].map(f=>document.fonts.load(f)))}catch{}
 // com convite de terceiro, a página cresce para baixo e o recebido entra dentro da moldura
 const ter=d.terceiro?await abre(d.terceiro):null,TY=278;let tw=0,th=0,PH=AH;if(ter){const k=Math.min(446/ter.width,464/ter.height);tw=ter.width*k;th=ter.height*k;PH=Math.max(TY+th+100,520)}
 const c=document.createElement('canvas');c.width=2480;c.height=Math.round(PH*AK);const g=c.getContext('2d');g.scale(AK,AK);g.fillStyle='#fff';g.fillRect(0,0,AW,PH);g.imageSmoothingQuality='high';
 if(!ter)g.drawImage(img,4.5,3,584.5,413.25);else{const h=img.height,w=img.width,a=.4*413.25,b=.24*413.25,m=PH-6-a-b;g.drawImage(img,0,h*.55,w,h*.05,4.5,3+a-.5,584.5,m+1);g.drawImage(img,0,0,w,h*.4,4.5,3,584.5,a);g.drawImage(img,0,h*.76,w,h*.24,4.5,PH-3-b,584.5,b)}
 const fo=(b,s)=>g.font=`${b?700:400} ${s}px "Crimson Text","Liberation Serif",Georgia,serif`;
 const lg=(t,b,s)=>{fo(b,s);return t.split('∴').reduce((a,p,i)=>a+g.measureText(p).width+(i?s*.42:0),0)};
 const es=(t,x,y,b,s,k='#000')=>{fo(b,s);g.fillStyle=k;t.split('∴').forEach((p,i)=>{if(i){for(const[a,h]of[[.1,.1],[.32,.1],[.21,.32]]){g.beginPath();g.arc(x+a*s,y-h*s,s*.062,0,7);g.fill()}x+=s*.42}g.fillText(p,x,y);x+=g.measureText(p).width})};
 const ce=(t,x,y,b,s,k)=>es(t,x-lg(t,b,s)/2,y,b,s,k);
 const qb=(t,b,s,L)=>{const o=[''];for(const w of t.split(/\s+/)){const n=o.at(-1)?o.at(-1)+' '+w:w;if(o.at(-1)&&lg(n,b,s)>L)o.push(w);else o[o.length-1]=n}return o};
 const cabe=(t,b,s,L)=>{while(s>7&&lg(t,b,s)>L)s-=.5;return s},az='#1f4e79';
 if(d.tipo=='cert'){
  ce('Certificado de Presença',AW/2,186,1,25,az);
  const pal=[];[['Certificamos que o',0],['Ir∴ '+d.nome,1],[`, ${d.grau}${d.loja?', da '+d.loja:''}, participou ${d.externo?`do evento ${d.externo.nome}, realizado em ${dl(d.data)}${d.externo.local?', em '+d.externo.local:''}`:`da ${d.sessao} realizada por esta Loja em ${dl(d.data)}, no Oriente de Camboriú, Santa Catarina`}.`,0]].forEach(([t,b])=>t.split(/\s+/).filter(Boolean).forEach(p=>/^[,.]/.test(p)&&pal.length?pal.at(-1).push([p,b]):pal.push([[p,b]])));
  const L=453,q=s=>{const e=lg(' ',0,s),l=[[]];let x=0;for(const p of pal){const w=p.reduce((a,[t,b])=>a+lg(t,b,s),0);if(x&&x+e+w>L){l.push([]);x=0}l.at(-1).push({p,w});x+=(x?e:0)+w}return{e,l}};
  let s=14,o=q(s);while(o.l.length>4&&s>10)o=q(s-=.5);let y=214;
  o.l.forEach((l,i)=>{const u=i==o.l.length-1||l.length<2,v=u?o.e:(L-l.reduce((a,w)=>a+w.w,0))/(l.length-1);let x=71;for(const{p,w}of l){let z=x;for(const[t,b]of p){es(t,z,y,b,s);z+=lg(t,b,s)}x+=w+v}y+=s*1.35});
  ce('Oriente de Camboriú, '+dl(d.data),AW/2,y+6,0,11.5);for(const[i,a]of d.ass.entries()){const x=i?AW-155:155,y=347.6;if(a?.ass){const im=await abre(a.ass),k=Math.min(130/im.width,38/im.height);g.drawImage(im,x-im.width*k/2,y+3-im.height*k,im.width*k,im.height*k)}g.fillRect(x-72,y,144,.6);const n=a?'Ir∴ '+a.nome:'';if(n)ce(n,x,y+11,0,cabe(n,0,10,150));ce(CG[i],x,y+(n?21:11),0,9)}
  if(d.modelo)ce('Demonstração, sem validade',AW/2,322,1,11,'#a8261c');
 }else{const e=d.e,ss=e.sessao;
  ce('Convite',AW/2,184,1,25,az);const vn=d.vm,tx=`O Venerável Mestre${vn?' Ir∴ '+vn:''}, da A∴R∴L∴S∴ Cavaleiros de Adonhiram nº 204, convida para ${ss?'a':'o encontro'}`;ce(tx,AW/2,202,0,cabe(tx,0,12,453));
  const t1=ss?ss.titulo:e.nome;ce(t1,AW/2,221,1,cabe(t1,1,18,453));ce(`${DL(e.data)} de ${e.data.slice(0,4)}, às ${hh(ss?ss.hora:e.hora)}`,AW/2,237,1,13);const lo=ss?ss.local||'Templo da Loja':e.local;if(lo)ce(lo,AW/2,250,0,cabe(lo,0,11,453));
  if(ter){ce('Confirme a sua presença até '+dl(e.prazo),AW/2,265,0,11,az);const x=(AW-tw)/2,y=TY+(PH-100-TY-th)/2;g.drawImage(ter,x,y,tw,th);g.strokeStyle='#cfa543';g.lineWidth=1;g.strokeRect(x-.5,y-.5,tw+1,th+1);return c}
  const col=(h,l,x,L)=>{if(!l.length)return;let s=11,f;const m=s=>l.map(([t,a])=>[...qb(t,0,s,L).map(z=>[z,'#000']),...(a?qb(a,0,s*.9,L).map(z=>[z,'#4d5a6e']):[])]);f=m(s);while(f.flat().length*s*1.2+f.length*2>98&&s>8)f=m(s-=.5);
   es(h,x,272,1,12,az);let y=272+s*1.35+1,k=0;for(const it of f){if(y+(it.length-1)*s*1.2>374&&k){es(`e mais ${f.length-k}`,x,Math.min(y,380),0,s);break}for(const[z,q]of it){es(z,x,y,0,s,q);y+=s*1.2}y+=2;k++}};
  const esq=ss?(e.ordc?e.ord.map(o=>[o]):[]):e.menu.map(o=>[o]);col(ss?'Ordem do dia':'Cardápio',esq,71,176);col('Apresentação de trabalhos',ss?e.trab:[],350,174);
  const mx=AW/2;const ag=ss&&e.aga!==false;if(ag){ce('Ágape',mx,272,1,12,az);ce('às '+hh(e.hora),mx,286,0,11)}ce('Confirme até',mx,ag?303:286,0,10);ce(D(e.prazo),mx,ag?315:299,1,11);
 }return c}
export const blob=(c,t,q)=>new Promise(o=>c.toBlob(o,t,q));
export async function emPDF(c){const j=new Uint8Array(await(await blob(c,'image/jpeg',.9)).arrayBuffer()),en=new TextEncoder,p=[],of=[];let n=0;const w=x=>{const b=typeof x=='string'?en.encode(x):x;p.push(b);n+=b.length},ob=(i,f)=>{of[i]=n;w(i+' 0 obj\n');f();w('\nendobj\n')},AP=+(AW*c.height/c.width).toFixed(2),st=`q ${AW} 0 0 ${AP} 0 0 cm /I Do Q`;
 w('%PDF-1.4\n');ob(1,()=>w('<</Type/Catalog/Pages 2 0 R>>'));ob(2,()=>w('<</Type/Pages/Kids[3 0 R]/Count 1>>'));ob(3,()=>w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${AW} ${AP}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`));
 ob(4,()=>{w(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n`);w(j);w('\nendstream')});ob(5,()=>w(`<</Length ${st.length}>>\nstream\n${st}\nendstream`));
 const x=n;w('xref\n0 6\n0000000000 65535 f \n'+of.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(p,{type:'application/pdf'})}
