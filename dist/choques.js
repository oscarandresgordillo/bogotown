// Los automóviles del jugador y los desplazados usan el suelo libre. Los
// autónomos siguen validando sus carriles en espacio.cabeAuto.
import {cars,traffic,ubicarAuto} from './cars.js'
import {bloqueo} from './espacio.js'
import {cierre,chocaCuerpo} from './calzadaCerrada.js'
import {chocaPilar} from './apoyos.js'
import {registrarChoqueConductor,actualizarReaccionesChoque} from './reaccionChoques.js'
import {enPatioGasolinera} from './combustible.js'
export function reaccionesChoque(dt,p,piso,ops){
 actualizarReaccionesChoque(dt,p,piso,{...ops,ubicarAuto,bloqueo,chocaPilar})
}
const {sin,cos,abs,min,max,hypot,exp}=Math
const listas=[cars,traffic],rodando=new Set(),plan=new Map()
const volcando=new Set(),sacudiendo=new Set()
const tmpEmpuje={d:0,nx:0,nz:0,tipo:0}
const hitFijo={d:0,nx:0,nz:0,tipo:0,x:0,z:0,sinNormal:false}
const antesFijo={d:0,nx:0,nz:0,tipo:0,x:0,z:0,sinNormal:false}
const testFijo={d:0,nx:0,nz:0,tipo:0,x:0,z:0,sinNormal:false}
const esquinas=[[-1,-1],[1,-1],[-1,1],[1,1]]
const MAX_GOLPES=16,golpes=Array.from({length:MAX_GOLPES},()=>({c:null,x:0,z:0,nx:0,nz:0,v:0}))
let numGolpes=0,bx=0,bz=0
function anotarGolpe(c,x,z,nx,nz,v){
 if(!c||c.ride||c.tm||c.avion||!(v>3.5)||numGolpes>=MAX_GOLPES)return
 for(let i=0;i<numGolpes;i++){
  const g=golpes[i]
  if(g.c===c){if(v>g.v){g.x=x;g.z=z;g.nx=nx;g.nz=nz;g.v=v}return}
 }
 const g=golpes[numGolpes++]
 g.c=c;g.x=x;g.z=z;g.nx=nx;g.nz=nz;g.v=v
}
export function drenarChoques(fn){
 for(let i=0;i<numGolpes;i++){const g=golpes[i];fn(g.c,g.x,g.z,g.nx,g.nz,g.v);g.c=null}
 numGolpes=0
}
// Semidimensiones en metros. En dos ruedas cuentan el manubrio y los
// extremos de las llantas, incluido el espacio lateral para el piloto.
const ancho=c=>c.ride?(c.tipo==='bike'?.34:.42):c.sport?.99:c.semiancho?c.semiancho*c.obj.scale.x:c.taxi?.85:c.suv?.957:.917
const largo=c=>c.ride?(c.tipo==='bike'?.93:1.04):c.semilargo&&!c.sport?c.semilargo*c.obj.scale.z:c.taxi?2.04:c.bahia?2.07:2.27
const centro=c=>c.centroZ&&!c.sport?c.centroZ*c.obj.scale.z:0
function bordeAuto(c,tx,tz){
 const u=sin(c.a),v=cos(c.a),cx=c.x-u*centro(c),cz=c.z+v*centro(c)
 const dx=tx-cx,dz=tz-cz,w=ancho(c),l=largo(c)
 const f=max(-l,min(l,dx*u-dz*v)),t=max(-w,min(w,dx*v+dz*u))
 bx=cx+u*f+v*t;bz=cz-v*f+u*t
}
const apoyos=[0,1,-1,.5,-.5]
// A la ciclovía no se entra con motor. Quien ya estaba adentro cuando abrió puede salir.
const cerrada=(c,x,z)=>cierre.dentro&&c.tipo!=='bike'&&(c.nivel||0)<1&&cierre.dentro(x,z)&&!cierre.dentro(c.x,c.z)
function fijo(c,x,z,a,piso,salida=null){
 if(salida){salida.d=0;salida.nx=0;salida.nz=0;salida.tipo=0;salida.x=0;salida.z=0;salida.sinNormal=false}
 let hubo=0
 const nivel=c.nivel||0
 if(piso&&!piso.permiteAuto(x,z,a,c)){if(!salida)return 1;salida.sinNormal=true;hubo=1}
 if(cierre.gente&&c.tipo==='bike'&&nivel<1&&chocaCuerpo(x,z,.42,c.x,c.z)){if(!salida)return 1;salida.sinNormal=true;hubo=1}
 const ca=cos(a),sa=sin(a)
 const w=ancho(c),lt=largo(c),r=w-.018,l=lt-r,u=sa*l,v=-ca*l
 const cx=x-sa*centro(c),cz=z+ca*centro(c)
 function sonda(X,Z,rad){
  if(cerrada(c,X,Z)){if(!salida)return 1;salida.sinNormal=true;hubo=1;return 0}
  if(nivel>=0&&typeof enPatioGasolinera==='function'&&enPatioGasolinera(X,Z))return 0
  const hit=salida?bloqueo(X,Z,rad,c,true,nivel,true,null,false,tmpEmpuje):bloqueo(X,Z,rad,c,true,nivel,true)
  if(hit===2)return 2
  if(hit){
   if(!salida)return 1
   hubo=1
   if(tmpEmpuje.d>salida.d){salida.d=tmpEmpuje.d;salida.nx=tmpEmpuje.nx;salida.nz=tmpEmpuje.nz;salida.tipo=tmpEmpuje.tipo;salida.x=X;salida.z=Z}
   else if(!tmpEmpuje.d)salida.sinNormal=true
   return 0
  }
  if(chocaPilar(X,Z,rad,nivel)){if(!salida)return 1;hubo=1;salida.sinNormal=true}
  return 0
 }
 for(const t of apoyos){
  const res=sonda(cx+t*u,cz+t*v,r)
  if(res)return res
 }
 if(!c.ride&&!c.tm){
  const rc=min(.32,w*.4),ox=max(0,w-rc-.04),oz=max(0,lt-rc-.04)
  for(const [sx,sz] of esquinas){
   const res=sonda(cx+sx*ox*ca+sz*oz*sa,cz+sx*ox*sa-sz*oz*ca,rc)
   if(res)return res
  }
 }
 return hubo
}
// Rectángulos orientados. El eje con menor solape da la normal de contacto.
// Los cuatro ejes son necesarios cuando se empuja el costado de otro carro.
// Dos buses de carretera en fila se tocan con los centros a casi 13 m.
const alcance=(c,q)=>largo(c)+largo(q)>8?14:9
function contacto(c,x,z,a,q,X,Z){
 const lejos=alcance(c,q)
 if(abs(X-x)>lejos||abs(Z-z)>lejos||abs((c.nivel||0)-(q.nivel||0))>2.4)return
 const u=sin(a),v=cos(a),U=sin(q.a),V=cos(q.a)
 const dx=X-x+centro(c)*u-centro(q)*U,dz=Z-z-centro(c)*v+centro(q)*V
 const s=abs(u*V-v*U),b=abs(v*V+u*U)
 const w=ancho(c),l=largo(c),W=ancho(q),L=largo(q)
 const f=dx*u-dz*v,t=dx*v+dz*u,F=dx*U-dz*V,T=dx*V+dz*U
 const d0=l+L*b+W*s-abs(f),d1=w+W*b+L*s-abs(t)
 const d2=L+l*b+w*s-abs(F),d3=W+w*b+l*s-abs(T)
 const d=min(d0,d1,d2,d3)
 if(d<=0)return
 let nx,nz
 if(d===d0){nx=f<0?-u:u;nz=f<0?v:-v}
 else if(d===d1){nx=t<0?-v:v;nz=t<0?-u:u}
 else if(d===d2){nx=F<0?-U:U;nz=F<0?V:-V}
 else {nx=T<0?-V:V;nz=T<0?-U:U}
 return {d,nx,nz}
}
// Armar toda la cadena antes de moverla. Si el último está contra una
// pared, ninguna carrocería atraviesa la que tiene delante.
function probar(c,x,z,a,piso,vel,conductor,origen){
 const hit=fijo(c,x,z,a,piso)
 if(hit)return hit
 for(const lista of listas)for(const q of lista){
  if(q===c||q===origen||abs(q.x-x)>14||abs(q.z-z)>14)continue
  const otro=plan.get(q)
  const X=otro?.x??q.x,Z=otro?.z??q.z
  const golpe=contacto(c,x,z,a,q,X,Z)
  if(!golpe)continue
  const {d,nx,nz}=golpe
  // Un vecino que se metió en el espacio del jugador no le impide salir.
  const antes=contacto(c,c.x,c.z,c.a,q,X,Z)?.d||0
  if(antes>0&&d<=antes+.000001)continue
  // Al topar con un carro, el vehículo ligero se detiene sin empujarlo.
  if(c.ride)return 1
  if(otro||q===conductor||plan.size>=10)return 1
  const distancia=min(.68,d+.003)
  if(d>.85&&antes<.4)return 1
  const avance=hypot(x-c.x,z-c.z)
  const frontal=avance>0?min(1,((x-c.x)*nx+(z-c.z)*nz)/avance):0
  const fuerza=max(0,vel*frontal)
  const destino={x:X+nx*distancia,z:Z+nz*distancia,nx,nz,fuerza,origen:c}
  plan.set(q,destino)
  const error=probar(q,destino.x,destino.z,q.a,piso,fuerza*.73,conductor,c)
  if(error)return error
 }
 return 0
}
const MASAS={
 picanto3:1,twingo:1,grandi10:1.05,swift:1.05,
 hb20:1.15,polo:1.18,corsa:1.18,symbol:1.2,logan2:1.22,mazda3:1.35,dolphin:1.45,
 ecosport:1.45,vitara:1.45,spin:1.48,duster1:1.52,corollacross:1.6,
 sportage4:1.75,tucson:1.78,cx5:1.82,modely:2.0,
 fortuner:2.3,prado150:2.4,hilux8:2.25,frontier:2.25,ranger:2.35,
 n300:1.6,kangoo:1.75,h1:2.4,trafic:2.4,ducato:2.7,
 sprinter:3.5,nhr:3.8,ambulancia:3.6,
 padron:12,dual:12,buseta:9,padrongnv:12,intermunicipal:14
}
const masa=c=>c.tm?24:c.bus?(MASAS[c.real]??11):c.sport?1.45:MASAS[c.real]??(c.taxi?1.05:c.especial?3.5:c.suv?1.9:c.semilargo>2.6?2.6:1.25)
const cgEstabilidad=c=>c.sport?1.32:c.suv?.86:c.especial||c.semilargo>2.6?.90:1
const umbralVuelcoLateral=q=>10.2*cgEstabilidad(q)*Math.sqrt(masa(q)/1.25)
const puedeVolcar=c=>!!c&&!c.ride&&!c.tm&&!c.bus&&!c.avion
// Amortiguación por tipo de vehículo: rigidez, amortiguamiento, tope angular (rad) y respuesta al impacto.
const SUSP_SPORT={kCab:74,kAla:68,amort:9.5,maxCab:.032,maxAla:.038,imp:.42}
const SUSP_AUTO={kCab:52,kAla:46,amort:7.6,maxCab:.048,maxAla:.058,imp:.62}
const SUSP_SUV={kCab:38,kAla:32,amort:6.4,maxCab:.065,maxAla:.082,imp:.78}
const SUSP_CARGA={kCab:34,kAla:28,amort:6.2,maxCab:.045,maxAla:.068,imp:.55}
const SUSP_BUS={kCab:28,kAla:24,amort:6.0,maxCab:.022,maxAla:.035,imp:.35}
const CARGA=new Set(['n300','kangoo','h1','trafic','ducato','sprinter','nhr','ambulancia'])
const suspension=c=>c.bus?SUSP_BUS:c.sport?SUSP_SPORT:(c.especial||c.semilargo>2.62||CARGA.has(c.real))?SUSP_CARGA:c.suv?SUSP_SUV:SUSP_AUTO
function sacudirAuto(c,nx,nz,fuerza){
 if(!c||c.ride||c.tm||c.avion||c.volcado||!(fuerza>1.2))return
 const u=sin(c.a),v=cos(c.a)
 const f=nx*u-nz*v,lat=nx*v+nz*u
 const p=suspension(c)
 const k=min(1.2,fuerza/(10*Math.sqrt(masa(c)/1.25)))*p.imp
 const topCab=p.maxCab*16,topAla=p.maxAla*16
 const s=c.sacudida||(c.sacudida={cab:0,vcab:0,ala:0,vala:0})
 // Tope progresivo: evita que contactos seguidos en varios subpasos acumulen cabeceo irreal.
 const margenCab=f*s.cab>0?max(0,1-abs(s.cab)/p.maxCab):1
 const margenAla=-lat*s.ala>0?max(0,1-abs(s.ala)/p.maxAla):1
 s.vcab=max(-topCab,min(topCab,s.vcab+f*k*.95*margenCab))
 s.vala=max(-topAla,min(topAla,s.vala-lat*k*1.15*margenAla))
 sacudiendo.add(c)
}
function volcarAuto(c,lado,intensidad,vx=0,vz=0,giro=0){
 if(!puedeVolcar(c)||c.volcado)return false
 const dir=lado>=0?1:-1,f=max(0,min(1.25,intensidad)),vm=hypot(vx,vz)
 if(vm>6.5){const k=6.5/vm;vx*=k;vz*=k}
 const g=max(-1.1,min(1.1,giro))
 c.volcado={ang:0,vel:dir*(3.9+f*2.6),cab:0,vcab:dir*(.22+f*.28),y:0,vy:.55+f*1.0,giro:g,quieto:false,t:0,enderezando:0,auto:false,dirEnderezar:0}
 c.desplazado=true;c.bahia=false;c.marcha=0;c.vxGolpe=vx;c.vzGolpe=vz;c.sacudida=null
 rodando.delete(c);sacudiendo.delete(c);volcando.add(c)
 return true
}
function aplicar(origen=null){
 let fuerza=0
 const multiples=plan.size>=2,ox=origen?.x,oz=origen?.z
 for(const [q,d] of plan){
  const previo=(q.vxGolpe||0)*d.nx+(q.vzGolpe||0)*d.nz
  const choque=d.fuerza-previo
  fuerza=max(fuerza,choque)
  if(choque>3.5&&d.origen){
   const o=d.origen
   bordeAuto(q,o.x,o.z)
   anotarGolpe(q,bx,bz,-d.nx,-d.nz,choque)
   bordeAuto(o,q.x,q.z)
   anotarGolpe(o,bx,bz,d.nx,d.nz,choque)
  }
  const mO=d.origen?masa(d.origen):1.25,mQ=masa(q)
  const razonQ=max(.15,min(1.55,2*mO/(mO+mQ)))
  q.desplazado=true;q.bahia=false;q.marcha=0
  const impulso=max(0,min(13,d.fuerza*.72*razonQ)-previo)
  q.vxGolpe=(q.vxGolpe||0)+d.nx*impulso
  q.vzGolpe=(q.vzGolpe||0)+d.nz*impulso
  sacudirAuto(q,d.nx,d.nz,choque*razonQ)
  if(d.origen)sacudirAuto(d.origen,-d.nx,-d.nz,choque*(2-razonQ)*.55)
  ubicarAuto(q,d.x,d.z,q.a)
  const latQ=d.nx*cos(q.a)+d.nz*sin(q.a),impLat=choque*abs(latQ)*razonQ,umbral=umbralVuelcoLateral(q)
  if(puedeVolcar(q)&&!q.volcado&&abs(latQ)>.45&&impLat>=umbral){
   volcarAuto(q,latQ>=0?-1:1,(impLat-umbral)/10,q.vxGolpe*.65,q.vzGolpe*.65,latQ*.75)
  }else rodando.add(q)
  if(!q.volcado&&typeof registrarChoqueConductor==='function'){
   registrarChoqueConductor(q,{fuerza:d.fuerza,multiples,origenX:ox??d.x-d.nx*2,origenZ:oz??d.z-d.nz*2})
  }
 }
 return fuerza
}
export function detenerGolpe(q){
 rodando.delete(q);q.vxGolpe=q.vzGolpe=0
}
export function inercia(dt,p,piso,giroEntrada=0){
 if(rodando.size)for(const q of [...rodando]){
  const v=hypot(q.vxGolpe,q.vzGolpe)
  if(!q.desplazado||q===p.seat||v<.12||!listas.some(l=>l.includes(q))){detenerGolpe(q);continue}
  const x=q.x+dt*q.vxGolpe,z=q.z+dt*q.vzGolpe
  plan.clear()
  const hit=probar(q,x,z,q.a,piso,v,p.seat,null)
  if(hit){
   if(hit===1&&v>3.5){
    const nx=q.vxGolpe/v,nz=q.vzGolpe/v
    bordeAuto(q,q.x+nx*4,q.z+nz*4)
    anotarGolpe(q,bx,bz,nx,nz,v)
   }
   if(hit===1&&v>9.5*cgEstabilidad(q)){
    const lat=(q.vxGolpe*cos(q.a)+q.vzGolpe*sin(q.a))/v
    if(puedeVolcar(q)&&!q.volcado&&abs(lat)>.45){
     volcarAuto(q,lat>=0?-1:1,(v-9.5*cgEstabilidad(q))/10,q.vxGolpe*.25,q.vzGolpe*.25,lat*.65)
     continue
    }
   }
   detenerGolpe(q);continue
  }
  aplicar(q)
  ubicarAuto(q,x,z,q.a)
  const friccion=exp(-dt*(plan.size?3.2:1.1))*max(0,1-1.7*dt/v)
  q.vxGolpe*=friccion;q.vzGolpe*=friccion
 }
 if(p.seat?.volcado){
  const v=p.seat.volcado
  if(v.quieto&&abs(giroEntrada)>.15){
   v.enderezando=1;v.quieto=false;v.auto=false;v.t=0
   v.ang=Math.atan2(sin(v.ang),cos(v.ang))
   v.dirEnderezar=abs(abs(v.ang)-Math.PI)<.2?(giroEntrada>0?-1:1):(v.ang>0?-1:1)
  }
  if(!v.quieto)volcando.add(p.seat)
 }
 if(volcando.size)for(const q of [...volcando]){
  const v=q.volcado
  if(!v||!listas.some(l=>l.includes(q))){volcando.delete(q);continue}
  if(v.enderezando>0){
   v.ang=Math.atan2(sin(v.ang),cos(v.ang))
   const empujando=!!v.auto||(q===p.seat&&abs(giroEntrada)>.15)
   const dir=v.dirEnderezar||(v.ang>0?-1:1)
   if(abs(v.ang)>.62){
    if(empujando){
     v.vel+=(dir*1.95-v.vel)*min(1,3.2*dt)
     v.vel+=-3.2*sin(4*v.ang)*dt
     v.cab+=(.035*sin(v.t*7)-v.cab)*min(1,6*dt)
    }else{
     v.vel+=-9.5*sin(4*v.ang)*dt
     v.vel*=exp(-dt*3.5)
     if(abs(v.vel)<.1&&abs(sin(4*v.ang))<.1){
      v.quieto=true;v.enderezando=0;v.dirEnderezar=0;v.vel=0;v.cab=0;v.y=0;volcando.delete(q)
      if(q===p.seat){p.x=q.x;p.z=q.z;p.a=q.a}
      if(typeof ubicarAuto==='function')ubicarAuto(q,q.x,q.z,q.a)
      continue
     }
    }
   }else{
    v.auto=true
    v.vel+=-15*v.ang*dt
    v.vel*=exp(-dt*4.4)
    v.cab*=exp(-dt*6)
   }
   v.ang+=v.vel*dt;v.t+=dt
   v.y=.14*sin(min(1,abs(v.ang)/Math.PI)*Math.PI)
   if(fijo(q,q.x,q.z,q.a,piso,testFijo)===1&&testFijo.d>0){
    const emp=min(testFijo.d+.01,2.5*dt),nx=q.x+testFijo.nx*emp,nz=q.z+testFijo.nz*emp,dAntes=testFijo.d
    if(!fijo(q,nx,nz,q.a,piso,testFijo)||testFijo.d<dAntes-.0001){q.x=nx;q.z=nz}
   }
   if(q===p.seat){p.x=q.x;p.z=q.z;p.a=q.a}
   if(v.auto&&abs(v.ang)<.035&&abs(v.vel)<.12){
    q.sacudida={cab:0,vcab:.18,ala:0,vala:-v.vel*.45};sacudiendo.add(q)
    q.volcado=null;volcando.delete(q);q.vxGolpe=q.vzGolpe=0
   }
   if(typeof ubicarAuto==='function')ubicarAuto(q,q.x,q.z,q.a)
   continue
  }
  v.t+=dt
  const vx=q.vxGolpe||0,vz=q.vzGolpe||0,velH=hypot(vx,vz)
  if(velH>.05){
   const nx=q.x+dt*vx,nz=q.z+dt*vz
   plan.clear()
   const hit=probar(q,nx,nz,q.a,piso,velH,q===p.seat?q:p.seat,null)
   if(hit){
    q.vxGolpe=-vx*.2;q.vzGolpe=-vz*.2
    if(q===p.seat&&hit===1)p.impacto=max(p.impacto||0,min(6.5,velH*.8))
   }else{
    if(plan.size)aplicar(q)
    q.x=nx;q.z=nz
    const fric=exp(-dt*(v.y>.02?1.2:3.2))
    q.vxGolpe=vx*fric;q.vzGolpe=vz*fric
   }
  }
  if(abs(v.giro)>1e-3){
   const na=q.a+v.giro*dt
   if(!fijo(q,q.x,q.z,na,piso))q.a=na
   v.giro*=exp(-dt*3.8)
  }
  v.vy-=14.5*dt;v.y+=v.vy*dt
  if(v.y<=0){
   v.y=0
   if(v.vy<-1.1){
    if(q===p.seat)p.impacto=max(p.impacto||0,min(6.5,abs(v.vy)*1.5))
    v.vy=-v.vy*.15
   }else v.vy=0
  }
  v.vel+=-5.5*sin(4*v.ang)*dt
  v.vel*=exp(-dt*(v.y>.02?1.25:2.25))
  v.ang+=v.vel*dt
  v.vcab+=-24*v.cab*dt;v.vcab*=exp(-dt*5);v.cab=max(-.14,min(.14,v.cab+v.vcab*dt))
  if(q===p.seat){p.x=q.x;p.z=q.z;p.a=q.a}
  if(v.t>.35&&v.y===0&&abs(v.vel)<.16&&abs(sin(4*v.ang))<.12&&hypot(q.vxGolpe||0,q.vzGolpe||0)<.2||v.t>5){
   const meta=Math.round(v.ang/(Math.PI/2))*(Math.PI/2),norm=Math.atan2(sin(meta),cos(meta))
   if(abs(norm)<.1){q.volcado=null;volcando.delete(q);q.vxGolpe=q.vzGolpe=0}
   else{v.ang=norm;v.vel=v.cab=v.vcab=v.y=v.vy=v.giro=0;v.quieto=true;q.vxGolpe=q.vzGolpe=0;volcando.delete(q)}
  }
  if(typeof ubicarAuto==='function')ubicarAuto(q,q.x,q.z,q.a)
 }
 if(sacudiendo.size)for(const q of [...sacudiendo]){
  const s=q.sacudida
  if(!s||q.volcado||!listas.some(l=>l.includes(q))){sacudiendo.delete(q);continue}
  const pS=suspension(q)
  s.vcab+=-pS.kCab*s.cab*dt;s.vcab*=exp(-dt*pS.amort);s.cab+=s.vcab*dt
  if(abs(s.cab)>pS.maxCab){s.cab=Math.sign(s.cab)*pS.maxCab;if(s.cab*s.vcab>0)s.vcab=0}
  s.vala+=-pS.kAla*s.ala*dt;s.vala*=exp(-dt*pS.amort);s.ala+=s.vala*dt
  if(abs(s.ala)>pS.maxAla){s.ala=Math.sign(s.ala)*pS.maxAla;if(s.ala*s.vala>0)s.vala=0}
  if(abs(s.cab)<.0012&&abs(s.vcab)<.008&&abs(s.ala)<.0012&&abs(s.vala)<.008){
   q.sacudida=null;sacudiendo.delete(q)
  }
  if(q!==p.seat&&typeof ubicarAuto==='function')ubicarAuto(q,q.x,q.z,q.a)
 }
}
// Sólo para el carro conducido. Los demás vehículos conservan las reglas
// de cesión de movilidad. Las personas se miden donde se dibujaron, no en
// el origen de su ruta. Cada subpaso de control dura a lo sumo 16 ms.
function impactoUrbano(p,x,z,a,dt,cola=false){
 const c=p.seat,m=p.movilidad
 if(!m||c.ride||!dt)return
 const anterior=cola?c.b:c.a
 const u=sin(a),v=cos(a),U=sin(anterior),V=cos(anterior)
 const w=c.tm?1.29:ancho(c),l=c.tm?(cola?3.54:5.3):largo(c),h=c.tm?(cola?l:-l):centro(c)
 const nivel=c.nivel??p.nivel??0,alcance=l+abs(h)+2
 let resistencia=0
 function probarPunto(q,ruedas,parqueada=false){
  if(ruedas){
   if(!q.obj.visible||q.vuelco||(parqueada?q.tomado:!q.activo))return
  }else if(!q.g?.visible||q.reaccion)return
  if(abs((q.nivel||0)-nivel)>1.1)return
  const X=ruedas?q.x:q.px,Z=ruedas?q.z:q.pz
  const dx=X-x,dz=Z-z
  const bici=ruedas&&q.tipo==='bike',r=ruedas?(bici?.33:.41):max(.28,.28*q.g.scale.y)
  const eje=ruedas?(bici?.60:.63):0
  const ex=ruedas?sin(q.a):0,ez=ruedas?-cos(q.a):0
  let fuerza=0,nx,nz
  // Cápsula de dos ruedas contra la caja orientada del vehículo. Probar
  // también los extremos para reconocer el contacto con una rueda de lado.
  for(let i=ruedas?-2:0;i<=(ruedas?2:0);i++){
   const A=dx+i*.5*eje*ex,B=dz+i*.5*eje*ez
   const f=A*u-B*v+h,t=A*v+B*u
   if(abs(f)>l+r||abs(t)>w+r)continue
   const df=f-min(l,max(-l,f)),dl=t-min(w,max(-w,t))
   const d2=df*df+dl*dl
   if(d2>r*r)continue
   const D=A+x-c.x,E=B+z-c.z
   const avance=(D*U-E*V+h-f),costado=D*V+E*U-t
   // Al retirarse o rozar en paralelo no aplicar un segundo empujón.
   const d=Math.sqrt(d2)
   const frontal=l-abs(f)<w-abs(t)
   const F=d>1e-6?df/d:frontal?Math.sign(f):0
   const L=d>1e-6?dl/d:frontal?0:Math.sign(t)
   const cierre=(avance*F+costado*L)/dt
   if(cierre<=.01)continue
   const N=F*u+L*v,M=-F*v+L*u
   const relativa=cierre-(ruedas?q.marcha||0:0)*(N*ex+M*ez)
   if(relativa<=fuerza)continue
   fuerza=relativa;nx=N;nz=M
  }
  if(!fuerza)return
  const caida=fuerza>=(bici?2.6:ruedas?3.6:3)
  const lado=dx*v+dz*u<0?-1:1
  // El frente desvía hacia el borde más cercano. Conservar también
  // parte de la marcha propia de la bicicleta o moto en un cruce.
  const lateral=abs(nx*u-nz*v)*(caida?.55:.85)*lado
  const rodar=ruedas?min(4,(q.marcha||0)*.45):0
  const impulso=min(10,max(1.4,fuerza*.72))
  const vx=(nx+lateral*v)*impulso+ex*rodar,vz=(nz+lateral*u)*impulso+ez*rodar
  const velocidad=hypot(vx,vz)||1
  const dist=caida?min(4.8,velocidad*.4):min(1.15,.38+velocidad*.18)
  const rastro={auto:c,t:0,caida,dx:vx/velocidad,dz:vz/velocidad,dist,recorrido:0}
  if(ruedas){
   const giro=vx*cos(q.a)+vz*sin(q.a)
   const ladoPiloto=abs(giro)>.1?Math.sign(giro):lado
   const frontal=nx*ex+nz*ez
   // El chasis y la cadera conservan velocidades distintas. Elegir el
   // costado libre antes de soltar el manillar, incluso junto a un muro.
   let salida=ladoPiloto
   if(caida&&!parqueada&&bloqueo(X-ez*salida*1.3,Z+ex*salida*1.3,.32,c,true,nivel))salida=-salida
   q.vuelco={...rastro,x:X,z:Z,lado:ladoPiloto,parqueada,salida,frontal,
    px:X,pz:Z,desliz:0,altura:min(.34,fuerza*.018),fuerza}
   q.marcha=0;q.hueco=null
  }else{
   q.reaccion={...rastro,a:Math.atan2(-vx,-vz),lado,fuerza}
  }
  if(caida&&!parqueada)m.registrarCaida?.(q,ruedas)
  if(!p.golpeUrbano||p.golpeUrbano.parqueada&&!parqueada||p.golpeUrbano.parqueada===parqueada&&p.golpeUrbano.fuerza<fuerza){
   p.golpeUrbano={tipo:ruedas?q.tipo:'peaton',fuerza,parqueada,caida,x:X,z:Z}
  }
  resistencia+=min(abs(p.v)*.32,fuerza*(ruedas&&!bici?.16:.08))
  // Reutilizar el canal de sonido y misiones. La velocidad relativa del
  // piloto no es la variación de velocidad del ocupante del carro.
  p.impacto=max(p.impacto||0,min(6.5,fuerza*.74))
 }
 if(m.ligeros)for(const q of m.ligeros)if(abs(q.x-x)<alcance&&abs(q.z-z)<alcance)probarPunto(q,true)
 if(m.monturas)for(const q of m.monturas)if(abs(q.x-x)<alcance&&abs(q.z-z)<alcance)probarPunto(q,true,true)
 if(m.peatones)for(const q of m.peatones)if(abs(q.px-x)<alcance&&abs(q.pz-z)<alcance)probarPunto(q,false)
 p.v-=Math.sign(p.v)*min(abs(p.v)*.55,resistencia)
}
// El origen del articulado es el fuelle. El eje trasero, a 4,42 m,
// sigue la trayectoria de la unión, también cuando se da reversa.
function conducirArticulado(p,c,x,z,a,dt,piso){
 const b=c.b+p.v*dt*sin(a-c.b)/4.42
 const angulo=Math.atan2(sin(a-b),cos(a-b))
 if(abs(angulo)>.67)return 1
 for(const t of [-5.84,-4,-2,0,2,4,6,8,9.35]){
  const rumbo=t<0?b:a,X=x+t*sin(rumbo),Z=z-t*cos(rumbo)
  const hit=cerrada(c,X,Z)?1:bloqueo(X,Z,1.26,c,true,c.nivel)
  if(hit||chocaPilar(X,Z,1.26,c.nivel)||!piso.permiteAuto(X,Z,rumbo,c)){
   if(hit!==2)p.impacto=max(p.impacto||0,abs(p.v))
   return hit||1
  }
 }
 impactoUrbano(p,x,z,a,dt,false)
 impactoUrbano(p,x,z,b,dt,true)
 c.x=x;c.z=z;c.a=a;c.b=b;c.v=p.v
 return 0
}
export function conducir(p,x,z,a,piso,dt){
 const c=p.seat
 if(c.tm)return conducirArticulado(p,c,x,z,a,dt,piso)
 if(p.v===0)return 0
 plan.clear()
 const v=abs(p.v),hit=probar(c,x,z,a,piso,v,c,null)
 if(hit===2)return 2
 if(hit===1){
  if(plan.size){
   p.impacto=max(p.impacto||0,v)
   let maxFuerza=0,maxLat=0,lado=1,maxMasaOtro=0
   for(const [q,d] of plan){
    if(d.fuerza>3.5&&d.origen){
     const o=d.origen
     bordeAuto(q,o.x,o.z)
     anotarGolpe(q,bx,bz,-d.nx,-d.nz,d.fuerza)
     bordeAuto(o,q.x,q.z)
     anotarGolpe(o,bx,bz,d.nx,d.nz,d.fuerza)
    }
    const mO=d.origen?masa(d.origen):1.25,mQ=masa(q)
    const razonQ=max(.15,min(1.55,2*mO/(mO+mQ)))
    sacudirAuto(q,d.nx,d.nz,d.fuerza*razonQ)
    if(!q.tm&&!q.volcado&&d.fuerza>1.5){
     const imp=min(6,d.fuerza*.42*razonQ)
     q.desplazado=true;q.bahia=false;q.marcha=0
     q.vxGolpe=(q.vxGolpe||0)+d.nx*imp
     q.vzGolpe=(q.vzGolpe||0)+d.nz*imp
     rodando.add(q)
    }
    const latQ=d.nx*cos(q.a)+d.nz*sin(q.a),impLat=d.fuerza*abs(latQ)*razonQ,umbral=umbralVuelcoLateral(q)
    if(puedeVolcar(q)&&!q.volcado&&abs(latQ)>.45&&impLat>=umbral){
     volcarAuto(q,latQ>=0?-1:1,(impLat-umbral)/7.5,d.nx*2.5*razonQ,d.nz*2.5*razonQ,latQ*1.2)
    }
    if(!q.volcado&&typeof registrarChoqueConductor==='function'){
     registrarChoqueConductor(q,{fuerza:d.fuerza,multiples:plan.size>=2,origenX:c.x,origenZ:c.z})
    }
    if(d.origen===c){
     sacudirAuto(c,-d.nx,-d.nz,d.fuerza*(2-razonQ))
     maxFuerza=max(maxFuerza,d.fuerza)
     maxMasaOtro=max(maxMasaOtro,mQ)
     const lc=d.nx*cos(c.a)+d.nz*sin(c.a)
     if(abs(lc)>abs(maxLat)){maxLat=lc;lado=lc>=0?1:-1}
    }
   }
   const cgC=cgEstabilidad(c),mC=masa(c)
   const razonC=maxMasaOtro?max(.5,min(1.6,2*maxMasaOtro/(mC+maxMasaOtro))):1
   if(puedeVolcar(c)&&!c.volcado&&(abs(maxLat)>.48&&maxFuerza*razonC>=16.5*cgC||maxFuerza>=13*cgC&&abs(p.balance||0)>4.2)){
    const l=(abs(p.balance||0)>3.5?Math.sign(p.balance):lado)||1
    const vx0=sin(c.a)*p.v,vz0=-cos(c.a)*p.v
    const fV=max(0,(maxFuerza*razonC-16.5*cgC)/10)
    volcarAuto(c,l,fV,vx0*.25,vz0*.25,l*(.5+fV*.4))
    p.v=0
   }
   return 1
  }
  const hf=fijo(c,x,z,a,piso,hitFijo),ha=fijo(c,c.x,c.z,c.a,piso,antesFijo)
  // Destrabe: si el vehículo ya estaba encajado, permitir salir o empujarlo afuera.
  if(ha===1&&antesFijo.d>0){
   if(hf===1&&hitFijo.d>0&&hitFijo.d<antesFijo.d-.001){
    p.x=x;p.z=z;p.a=a;p.v*=.85
    return -1
   }
   const push=min(.45,antesFijo.d+.02),px=c.x+antesFijo.nx*push,pz=c.z+antesFijo.nz*push
   plan.clear()
   if(!probar(c,px,pz,c.a,piso,0,c,null)||fijo(c,px,pz,c.a,piso,testFijo)===1&&testFijo.d<antesFijo.d-.001){
    p.x=px;p.z=pz;p.a=c.a;p.v*=.5
    return -1
   }
  }
  // Choque nuevo con normal fija.
  if(hitFijo.d>0){
   const dx=x-c.x,dz=z-c.z,ds=hypot(dx,dz)
   let nx=hitFijo.nx,nz=hitFijo.nz
   // Evitar atravesar muros delgados (segmentos de walls) en un paso largo.
   if(ha===0&&ds>1e-6&&dx*nx+dz*nz>0){nx=-nx;nz=-nz}
   const vn=ds>1e-6?max(0,-(dx*nx+dz*nz)/ds):1
   const vGolpe=v*(vn>.05?vn:.5)
   p.impacto=max(p.impacto||0,vGolpe)
   if(vGolpe>3.5){
    bordeAuto(c,hitFijo.x-nx*2,hitFijo.z-nz*2)
    anotarGolpe(c,bx,bz,-nx,-nz,vGolpe)
   }
   const est=cgEstabilidad(c),lat=nx*cos(c.a)+nz*sin(c.a)
   const desvio=(hitFijo.x-c.x)*cos(c.a)+(hitFijo.z-c.z)*sin(c.a)
   const umbralArbol=20.5*est,umbralMuro=21*est,umbralDerrape=16.5*est
   const vuelcoArbol=hitFijo.tipo===1&&vn>.3&&(abs(lat)>.36||abs(desvio)>.38)&&v>=umbralArbol
   const vuelcoMuro=hitFijo.tipo!==1&&vn>.3&&abs(lat)>.38&&v>=umbralMuro
   const vuelcoDerrape=vn>.25&&abs(p.balance||0)>4.5&&v>=umbralDerrape
   if(puedeVolcar(c)&&!c.volcado&&(vuelcoArbol||vuelcoMuro||vuelcoDerrape)){
    const umbral=vuelcoDerrape?umbralDerrape:vuelcoArbol?umbralArbol:umbralMuro
    const intensidad=max(0,(v-umbral)/11)
    const lado=abs(p.balance||0)>3.5?(p.balance>=0?1:-1):abs(lat)>.15?(lat>=0?-1:1):(desvio>=0?1:-1)
    const vx0=sin(c.a)*p.v,vz0=-cos(c.a)*p.v,intoV=min(0,vx0*nx+vz0*nz)
    const svx=(vx0-intoV*nx)*.35+nx*.8,svz=(vz0-intoV*nz)*.35+nz*.8
    volcarAuto(c,lado,intensidad,svx,svz,lado*(.45+intensidad*.45))
    p.impacto=max(p.impacto||0,v);p.v=0
    return 1
   }
   // Deslizamiento tangencial al rozar en ángulo.
   if(vn<.94&&ds>1e-6){
    const sep=min(.25,hitFijo.d+.008),sx=x+nx*sep,sz=z+nz*sep
    let sa=null
    plan.clear()
    if(!probar(c,sx,sz,a,piso,v,c,null))sa=a
    else{plan.clear();if(!probar(c,sx,sz,c.a,piso,v,c,null))sa=c.a}
    if(sa!==null){
     if(plan.size)aplicar(c)
     if(!c.contacto)p.v*=Math.sqrt(max(0,1-vn*vn))
     p.v*=exp(-dt*2.4)
     c.contacto=.22
     if(abs(p.v)<.35)p.v=0
     p.x=sx;p.z=sz;p.a=sa
     impactoUrbano(p,sx,sz,sa,dt)
     return -1
    }
   }
   if(vn>.25&&v*vn>2.5)sacudirAuto(c,nx,nz,v*vn)
   return 1
  }
  // Choque fijo sin normal (p. ej. chocaPilar o permiteAuto).
  p.impacto=max(p.impacto||0,v)
  if(v>3.5){
   const s=p.v<0?-1:1,nx=sin(a)*s,nz=-cos(a)*s
   bordeAuto(c,c.x+nx*4,c.z+nz*4)
   anotarGolpe(c,bx,bz,nx,nz,v)
  }
  const estSin=cgEstabilidad(c)
  if(puedeVolcar(c)&&!c.volcado&&abs(p.balance||0)>4.2&&v>=17*estSin){
   const lado=(p.balance||p.steer||1)>=0?1:-1
   const intensidad=max(0,(v-17*estSin)/11)
   volcarAuto(c,lado,intensidad,0,0,lado*(.45+intensidad*.45))
   p.v=0
   return 1
  }
  if(v>2.5)sacudirAuto(c,-sin(c.a),cos(c.a),v)
  for(const [sx,sz] of [[x,c.z],[c.x,z]]){
   plan.clear()
   if(!probar(c,sx,sz,c.a,piso,v,c,null)){
    if(plan.size)aplicar(c)
    p.x=sx;p.z=sz;p.a=c.a;p.v*=.7
    return -1
   }
  }
  return 1
 }
 if(plan.size){
   const fuerza=aplicar(c)
  p.impacto=max(p.impacto||0,fuerza)
  let maxLat=0,lado=1,maxMasaOtro=0
  for(const [q,d] of plan){
   if(d.origen===c){
    maxMasaOtro=max(maxMasaOtro,masa(q))
    const lc=d.nx*cos(c.a)+d.nz*sin(c.a)
    if(abs(lc)>abs(maxLat)){maxLat=lc;lado=lc>=0?1:-1}
   }
  }
  const mC=masa(c)
  const ratioPeso=maxMasaOtro?max(.35,min(1.65,2*maxMasaOtro/(mC+maxMasaOtro))):1
  // Un solo intercambio de impulso al primer contacto. Al seguir acelerando
  // hay resistencia al empuje, sin anular la velocidad en cada subpaso.
  if(!c.contacto)p.v*=1-min(.72,.32*ratioPeso*fuerza/max(.1,v))
  p.v*=exp(-dt*min(1.75,.43*plan.size))
  c.contacto=.22
  if(puedeVolcar(c)&&!c.volcado){
   const cgC=cgEstabilidad(c)
   if(abs(maxLat)>.48&&fuerza*ratioPeso>=16.5*cgC||fuerza>=13*cgC&&abs(p.balance||0)>4.2){
    const l=(abs(p.balance||0)>3.5?Math.sign(p.balance):lado)||1
    const vx0=sin(c.a)*p.v,vz0=-cos(c.a)*p.v
    const fV=max(0,(fuerza*ratioPeso-16.5*cgC)/10)
    volcarAuto(c,l,fV,vx0*.3,vz0*.3,l*(.5+fV*.4))
    p.v=0
   }
  }
 }else c.contacto=max(0,(c.contacto||0)-dt)
 impactoUrbano(p,x,z,a,dt)
 return 0
}
