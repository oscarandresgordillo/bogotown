// Sistema de combustible, consumo por peso/motor/trancón y estaciones de servicio
// con islero animado, apagado de motor, elección de monto ($10k-$100k o Full) y pago al final.
import {arsenal,pesos} from './arsenal.js'
import {tr} from './idioma.js'
import {doble,glifo} from './leyendas.js'

export const PRECIO_LITRO=4200 // ~$15.900 COP por galón en Bogotá
export const MONTOS_TANQUEO=[10000,20000,30000,50000,70000,100000]
const ESCALA_CONSUMO=22 // Escala jugable para percibir consumo sin agotar en segundos
const DISTANCIA_BOMBA=18
const DISTANCIA_FUGA=24
const COLOR_BOMBA=0xf59e0b

// Estaciones de servicio reales/representativas en la ciudad (x, z en metros).
export const GASOLINERAS=[
 {nombre:'Terpel Calle 93',marca:'Terpel',x:114.5,z:-138,persona:'obrero01'},
 {nombre:'Primax Unilago',marca:'Primax',x:118,z:1525,persona:'hombre04'},
 {nombre:'Terpel Calle 127',marca:'Terpel',x:280,z:-3470,persona:'hombre12'},
 {nombre:'Texaco Calle 63',marca:'Texaco',x:-636.2,z:3625.9,persona:'hombre17'},
 {nombre:'Primax Calle 13',marca:'Primax',x:-3399,z:7458,persona:'obrero01'},
 {nombre:'Terpel Chapinero',marca:'Terpel',x:402,z:3310,persona:'hombre05'},
 {nombre:'Primax Centro',marca:'Primax',x:1765,z:8890,persona:'hombre03'},
 {nombre:'Terpel Restrepo',marca:'Terpel',x:-110,z:11430,persona:'obrero01'},
 {nombre:'Primax Suba',marca:'Primax',x:-6290,z:-4710,persona:'hombre20'}
]

// Capacidad de tanque (L o kWh), peso (kg), consumo (L/100km) y ralentí (L/h) por modelo.
const SPECS_POR_MODELO={
 picanto3:{tanque:35,peso:950,consumo:5.8,ralenti:.55},
 twingo:{tanque:40,peso:920,consumo:6.1,ralenti:.58},
 grandi10:{tanque:37,peso:990,consumo:6,ralenti:.58},
 swift:{tanque:37,peso:980,consumo:5.9,ralenti:.56},
 hb20:{tanque:50,peso:1090,consumo:6.5,ralenti:.64},
 polo:{tanque:45,peso:1140,consumo:6.4,ralenti:.62},
 logan2:{tanque:50,peso:1130,consumo:7.2,ralenti:.7},
 symbol:{tanque:50,peso:1120,consumo:7.4,ralenti:.72},
 corsa:{tanque:44,peso:1080,consumo:7.8,ralenti:.76},
 mazda3:{tanque:51,peso:1360,consumo:7.6,ralenti:.75},
 ecosport:{tanque:52,peso:1340,consumo:8.4,ralenti:.8},
 vitara:{tanque:47,peso:1240,consumo:7.3,ralenti:.72},
 spin:{tanque:53,peso:1280,consumo:8.2,ralenti:.78},
 corollacross:{tanque:47,peso:1420,consumo:6.8,ralenti:.65},
 duster1:{tanque:50,peso:1360,consumo:8.9,ralenti:.85},
 sportage4:{tanque:62,peso:1580,consumo:9.6,ralenti:.92},
 tucson:{tanque:62,peso:1560,consumo:9.4,ralenti:.9},
 cx5:{tanque:56,peso:1540,consumo:8.8,ralenti:.84},
 hilux8:{tanque:80,peso:2090,consumo:11.4,ralenti:1.15},
 frontier:{tanque:80,peso:2050,consumo:11.2,ralenti:1.12},
 ranger:{tanque:80,peso:2120,consumo:11.6,ralenti:1.18},
 fortuner:{tanque:80,peso:2140,consumo:11.8,ralenti:1.2},
 prado150:{tanque:87,peso:2320,consumo:13.2,ralenti:1.35},
 n300:{tanque:40,peso:1180,consumo:8.5,ralenti:.8},
 kangoo:{tanque:50,peso:1380,consumo:7.9,ralenti:.78},
 h1:{tanque:75,peso:2150,consumo:11.5,ralenti:1.18},
 trafic:{tanque:80,peso:1980,consumo:10.4,ralenti:1.05},
 ducato:{tanque:90,peso:2280,consumo:11.8,ralenti:1.22},
 sprinter:{tanque:75,peso:2450,consumo:12.6,ralenti:1.3},
 nhr:{tanque:100,peso:3100,consumo:15.5,ralenti:1.55},
 ambulancia:{tanque:85,peso:2850,consumo:14.2,ralenti:1.45},
 modely:{tanque:75,peso:1980,consumo:16.5,ralenti:.35,electrico:true},
 dolphin:{tanque:45,peso:1450,consumo:13.2,ralenti:.28,electrico:true},
 padron:{tanque:220,peso:11500,consumo:34,ralenti:2.8},
 dual:{tanque:240,peso:13200,consumo:38,ralenti:3.1},
 buseta:{tanque:150,peso:7400,consumo:24,ralenti:2.1},
 padrongnv:{tanque:200,peso:11200,consumo:32,ralenti:2.6},
 intermunicipal:{tanque:320,peso:14800,consumo:36,ralenti:3}
}

export function especificacionCombustible(q){
 if(!q)return null
 if(q.avion||q.tipo==='bike'||q.tipo==='ebike')return {exento:true,tanque:0,peso:0,consumo:0,ralenti:0}
 if(q.tm)return {tanque:360,peso:18500,consumo:44,ralenti:3.6,electrico:false}
 if(q.sport)return {tanque:86,peso:1485,consumo:21.5,ralenti:1.85,electrico:false}
 if(q.tipo==='moto')return {tanque:13,peso:165,consumo:3.8,ralenti:.28,electrico:false}
 const clave=q.real||q.modeloClave||''
 if(SPECS_POR_MODELO[clave])return {electrico:false,...SPECS_POR_MODELO[clave]}
 if(q.bus)return {tanque:220,peso:11500,consumo:34,ralenti:2.8,electrico:false}
 if(q.taxi)return {tanque:37,peso:980,consumo:6,ralenti:.58,electrico:false}
 if(q.suv)return {tanque:65,peso:1750,consumo:10.2,ralenti:.98,electrico:false}
 return {tanque:50,peso:1260,consumo:7.6,ralenti:.74,electrico:false}
}

export function asegurarCombustible(q){
 const spec=especificacionCombustible(q)
 if(!spec||spec.exento)return null
 if(q.tanque==null){
  q.tanque=spec.tanque
  // Nivel inicial variado (48% a 90%) según posición/modelo del auto.
  const semilla=Math.abs(Math.round((q.x||0)*7+(q.z||0)*13+(spec.tanque||50)*3))%43
  q.combustible=spec.tanque*(.48+semilla/100)
  q.sinCombustible=false
 }
 return spec
}

// Calcula el consumo instantáneo considerando peso, motor/acelerador y trancón.
export function consumirCombustible(q,dt,v,gas,trancon=false){
 const spec=asegurarCombustible(q)
 if(!spec||spec.exento||!dt)return 0
 if(q.motorApagado||q.salud===0||q.sinCombustible)return 0
 const vel=Math.abs(v||0)
 const acel=Math.min(1,Math.abs(gas||0))
 const factorPeso=.72+.28*(spec.peso/1300)
 const factorMotor=1+acel*.82+(vel>22?(vel-22)*.03:0)
 const factorTrancon=trancon?(vel<3.5?1.6:1.25):1
 const litrosDistancia=(spec.consumo/100)*(vel*dt/1000)*factorPeso*factorMotor*factorTrancon
 const litrosRalenti=(spec.ralenti/3600)*dt*(trancon?1.45:1)
 const gasto=(litrosDistancia+litrosRalenti)*ESCALA_CONSUMO
 q.combustible=Math.max(0,q.combustible-gasto)
 if(q.combustible<=0){
  q.combustible=0
  q.sinCombustible=true
  q.motorApagado=true
 }
 return gasto
}

export function porcentajeCombustible(q){
 const spec=asegurarCombustible(q)
 if(!spec||spec.exento||!q.tanque)return null
 return Math.max(0,Math.min(100,(q.combustible/q.tanque)*100))
}

export function crearSistemaCombustible({hud,p,say,gente,liberar,ley,ruidos,autos,alPagar}){
 // Estilos del indicador HUD junto al estado del motor y del panel de la gasolinera.
 const estilo=document.createElement('style')
 estilo.textContent=`#tanqueHud{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;
  background:#0e1b20d4;border:1px solid #ffffff30;font-size:12px;font-weight:700;color:#f1f5f9;
  font-variant-numeric:tabular-nums;pointer-events:none;vertical-align:middle}
  #tanqueHud[hidden]{display:none}
  #tanqueHud svg{width:15px;height:15px;flex:0 0 15px;fill:currentColor}
  #tanqueHud .barra{width:46px;height:6px;border-radius:4px;background:#ffffff24;overflow:hidden}
  #tanqueHud .barra i{display:block;height:100%;border-radius:4px;background:var(--gas-color,#22c55e);transition:width .2s}
  #tanqueHud.bajo{color:#fbbf24;border-color:#fbbf2470}
  #tanqueHud.critico{color:#f87171;border-color:#ef444499;animation:gasParpadeo .9s ease-in-out infinite}
  #tanqueHud .motorOff{font-size:10px;padding:1px 5px;border-radius:6px;background:#ef444438;color:#fca5a5;letter-spacing:.05em}
  @keyframes gasParpadeo{0%,100%{opacity:1}50%{opacity:.55}}
  #gasolineraPanel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,94vw);
   pointer-events:auto;background:#101920f2;border:2px solid #f59e0b;border-radius:18px;padding:16px 18px;
   box-shadow:0 10px 34px #000b;font-size:14px;color:#f8fafc;z-index:20}
  #gasolineraPanel[hidden]{display:none}
  #gasolineraPanel header{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
  #gasolineraPanel h3{margin:0;font-size:18px;color:#fcd34d}
  #gasolineraPanel .plata{font-weight:700;color:var(--lime)}
  #gasolineraPanel .salir{background:#ffffff24;color:#fff;padding:5px 12px;border-radius:14px;font-weight:600}
  #gasolineraPanel .resumen{display:flex;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:12px;
   background:#ffffff10;margin-bottom:10px;font-size:13px}
  #gasolineraPanel .aviso{padding:8px 10px;border-radius:12px;margin-bottom:10px;font-size:13px;font-weight:600}
  #gasolineraPanel .aviso.alerta{background:#ef444428;border:1px solid #ef444480;color:#fecaca}
  #gasolineraPanel .aviso.ok{background:#22c55e24;border:1px solid #22c55e70;color:#bbf7d0}
  #gasolineraPanel .montos{display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;margin:10px 0}
  #gasolineraPanel button.op{padding:9px 10px;border-radius:12px;background:#f59e0b;color:#1c1204;font-weight:750;font-size:13px}
  #gasolineraPanel button.op.full{background:#22c55e;color:#052010}
  #gasolineraPanel button.op.motor{background:#38bdf8;color:#061b29;width:100%;margin-bottom:8px}
  #gasolineraPanel button.op.pagar{background:#22c55e;color:#04200f;width:100%;font-size:15px;padding:11px}
  #gasolineraPanel button.op:disabled{background:#ffffff18;color:#ffffff66;cursor:default}
  #gasolineraPanel .progreso{height:10px;border-radius:6px;background:#ffffff1c;overflow:hidden;margin:8px 0}
  #gasolineraPanel .progreso i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#22c55e);transition:width .12s}`
 if(typeof document!=='undefined'&&document.head)document.head.appendChild(estilo)

 // Indicador en el HUD justo al lado de #estadoAuto (estado del motor).
 let tanqueEl=null,panelEl=null
 if(typeof document!=='undefined'&&hud){
  tanqueEl=document.createElement('span')
  tanqueEl.id='tanqueHud'
  tanqueEl.hidden=true
  tanqueEl.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 10a1 1 0 0 1-1-1V5.4l1.3-1.3-1.4-1.4-3.2 3.2V19H5V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4h1a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0v-6l-2.3-2.3 1.4-1.4L22.4 8.6A2 2 0 0 1 23 10v6a3.5 3.5 0 0 1-7 0v-5h-1v8h2v2H3v-2h2V5h8v4a3 3 0 0 0 3 3h2ZM7 7v4h4V7H7Z"/></svg><span class="barra"><i></i></span><span class="pct">100%</span><span class="motorOff" hidden>OFF</span>'
  const estadoAuto=hud.querySelector?.('#estadoAuto')
  if(estadoAuto?.parentElement)estadoAuto.insertAdjacentElement('afterend',tanqueEl)
  else hud.appendChild(tanqueEl)

  panelEl=document.createElement('div')
  panelEl.id='gasolineraPanel'
  panelEl.hidden=true
  panelEl.addEventListener('pointerdown',e=>e.stopPropagation())
  panelEl.addEventListener('click',e=>e.stopPropagation())
  hud.appendChild(panelEl)
 }

 // Isleros 3D en cada gasolinera usando el sistema existente de personajes.js.
 const isleros=gente?GASOLINERAS.map(d=>gente.crear({
  ...d,modelo:0,color:COLOR_BOMBA,etiqueta:tr('Tanquear vehículo'),
  alHablar(){abrir(this)}
 })):[]

 let estacionActual=null
 let llenando=null // {estacion, auto, litrosObjetivo, litrosCargados, costoObjetivo, costoActual, sonoroT}
 let deuda=null // {estacion, auto, monto, litros}
 let avisoBajo=false,avisoVacio=false

 const panelObj={
  get q(){return estacionActual},
  e:cerrar,
  raton:true,
  cerrar(){if(panelEl)panelEl.hidden=true;estacionActual=null}
 }

 function autoEnBomba(est){
  const c=p.seat||p.ultimoAuto
  if(!c)return null
  const spec=asegurarCombustible(c)
  if(!spec||spec.exento)return null
  if(Math.hypot(c.x-est.x,c.z-est.z)>DISTANCIA_BOMBA)return null
  return c
 }

 function abrir(est){
  estacionActual=est
  pintarPanel()
  if(panelEl)panelEl.hidden=false
  gente?.abrir(panelObj)
  liberar?.()
 }
 function cerrar(){
  gente?.soltar(panelObj)
  panelObj.cerrar()
 }

 function alternarMotor(q=p.seat){
  if(!q)return false
  const spec=asegurarCombustible(q)
  if(!spec||spec.exento)return false
  if(!q.motorApagado){
   q.motorApagado=true
   say?.(tr('Motor apagado'))
   if(!panelEl?.hidden)pintarPanel()
   return true
  }
  if(q.sinCombustible||q.combustible<=0){
   ruidos?.arrancar?.(q)
   say?.(tr('Sin gasolina: tanquea primero'))
   return false
  }
  if(q.salud===0){
   ruidos?.arrancar?.(q)
   say?.(tr('El motor está averiado'))
   return false
  }
  q.motorApagado=false
  ruidos?.arrancar?.(q)
  say?.(tr('Motor encendido'))
  if(!panelEl?.hidden)pintarPanel()
  return true
 }

 function iniciarLlenado(c,monto){
  const spec=asegurarCombustible(c)
  if(!spec||spec.exento)return false
  if(!c.motorApagado){
   say?.(tr('Apaga el motor antes de tanquear'))
   return false
  }
  const faltan=Math.max(0,c.tanque-c.combustible)
  if(faltan<.2){
   say?.(tr('El tanque ya está lleno'))
   return false
  }
  const litros=monto==='full'?faltan:Math.min(faltan,monto/PRECIO_LITRO)
  const costo=Math.round(litros*PRECIO_LITRO)
  llenando={
   estacion:estacionActual,
   auto:c,
   litrosObjetivo:litros,
   litrosCargados:0,
   costoObjetivo:costo,
   costoActual:0,
   sonoroT:0,
   faseAnim:0
  }
  pintarPanel()
  return true
 }

 function pagarDeuda(){
  if(!deuda)return false
  const monto=deuda.monto
  if(!arsenal.pagar(monto)){
   say?.(tr('No te alcanza la plata ({valor})',{valor:pesos(monto)}))
   return false
  }
  alPagar?.()
  ruidos?.compra?.()
  say?.(tr('Tanqueo pagado ({valor}). ¡Buen viaje!',{valor:pesos(monto)}))
  deuda=null
  pintarPanel()
  return true
 }

 function pintarPanel(){
  if(!panelEl||!estacionActual)return
  const c=autoEnBomba(estacionActual)
  const spec=c?asegurarCombustible(c):null
  const pct=c?Math.round(porcentajeCombustible(c)??0):0
  const faltan=c?Math.max(0,c.tanque-c.combustible):0
  const costoFull=Math.round(faltan*PRECIO_LITRO)
  const unidad=spec?.electrico?'kWh':'L'
  let cuerpo=''
  if(deuda&&deuda.estacion===estacionActual){
   cuerpo=`<div class="aviso ok">${tr('Tanqueo terminado: {litros} {u} · Total {valor}',{litros:deuda.litros.toFixed(1),u:unidad,valor:pesos(deuda.monto)})}</div>
    <button class="op pagar" data-op="pagar">${tr('Pagar {valor}',{valor:pesos(deuda.monto)})}</button>
    <p style="margin:8px 0 0;font-size:12px;opacity:.75">${tr('Si te vas sin pagar la policía te buscará con 2 estrellas.')}</p>`
  }else if(llenando&&llenando.estacion===estacionActual){
   const prog=Math.min(100,Math.round((llenando.litrosCargados/Math.max(.01,llenando.litrosObjetivo))*100))
   cuerpo=`<div class="aviso ok">${tr('El islero está llenando el tanque…')}</div>
    <div class="resumen"><span>${llenando.litrosCargados.toFixed(1)} / ${llenando.litrosObjetivo.toFixed(1)} ${unidad}</span><b>${pesos(Math.round(llenando.costoActual))}</b></div>
    <div class="progreso"><i style="width:${prog}%"></i></div>`
  }else if(!c){
   cuerpo=`<p>${tr('Acerca tu vehículo a los surtidores (menos de {n} m) para tanquear.',{n:DISTANCIA_BOMBA})}</p>`
  }else{
   const botones=MONTOS_TANQUEO.map(m=>`<button class="op" data-monto="${m}" ${!c.motorApagado||faltan<.2?'disabled':''}>${pesos(m)}</button>`).join('')
   cuerpo=`<div class="resumen">
     <span>${tr('Tanque: {actual} / {max} {u} ({pct}%)',{actual:c.combustible.toFixed(1),max:c.tanque,u:unidad,pct})}</span>
     <span>${tr('Motor: {estado}',{estado:c.motorApagado?tr('Apagado'):tr('Encendido')})}</span>
    </div>
    ${!c.motorApagado?`<div class="aviso alerta">${tr('Apaga el motor para que el islero pueda tanquear.')}</div>
     <button class="op motor" data-op="motor">${tr('Apagar motor (O)')}</button>`:`<button class="op motor" data-op="motor">${tr('Encender motor (O)')}</button>`}
    <div class="montos">${botones}
     <button class="op full" data-monto="full" ${!c.motorApagado||faltan<.2?'disabled':''}>${tr('Full')} (${pesos(costoFull)})</button>
    </div>`
  }
  panelEl.innerHTML=`<header><h3>${estacionActual.nombre}</h3><span class="plata">${pesos(arsenal.plata)}</span>
   <button class="salir">${doble(tr('Salir (E)'),tr('Salir')+' '+glifo('B'))}</button></header>${cuerpo}`
  panelEl.querySelector('.salir').onclick=cerrar
  const btnMotor=panelEl.querySelector('[data-op=motor]')
  if(btnMotor)btnMotor.onclick=()=>alternarMotor(c)
  const btnPagar=panelEl.querySelector('[data-op=pagar]')
  if(btnPagar)btnPagar.onclick=pagarDeuda
  for(const b of panelEl.querySelectorAll('[data-monto]')){
   b.onclick=()=>{
    const v=b.dataset.monto
    iniciarLlenado(c,v==='full'?'full':Number(v))
   }
  }
 }

 function actualizarHud(q){
  if(!tanqueEl)return
  const pct=porcentajeCombustible(q)
  if(pct==null){tanqueEl.hidden=true;return}
  tanqueEl.hidden=false
  const r=Math.round(pct)
  const color=r<18?'#ef4444':r<40?'#f59e0b':'#22c55e'
  tanqueEl.style.setProperty('--gas-color',color)
  tanqueEl.classList.toggle('bajo',r>=18&&r<40)
  tanqueEl.classList.toggle('critico',r<18)
  const bar=tanqueEl.querySelector('.barra i')
  if(bar)bar.style.width=r+'%'
  const lbl=tanqueEl.querySelector('.pct')
  if(lbl)lbl.textContent=r+'%'
  const off=tanqueEl.querySelector('.motorOff')
  if(off)off.hidden=!q.motorApagado
 }

 function hayTrancon(q){
  if(!q||!autos)return false
  let cerca=0
  for(const o of autos){
   if(!o||o===q||!o.obj?.visible)continue
   const dx=o.x-q.x,dz=o.z-q.z
   if(dx*dx+dz*dz<18*18&&Math.abs(o.marcha||0)<2.5){
    cerca++
    if(cerca>=2)return true
   }
  }
  return false
 }

 function estacionCercana(){
  for(const q of isleros){
   if(Math.hypot(q.x-p.x,q.z-p.z)<DISTANCIA_BOMBA)return q
  }
  return null
 }

 function actualizar(dt,gas){
  const q=p.seat
  // 1. Consumo de combustible mientras se maneja
  if(q){
   const spec=asegurarCombustible(q)
   if(spec&&!spec.exento){
    const antes=q.combustible
    consumirCombustible(q,dt,p.v,gas,hayTrancon(q))
    const pct=porcentajeCombustible(q)
    if(pct<18&&!avisoBajo&&pct>0){avisoBajo=true;say?.(tr('Combustible bajo · busca una gasolinera'))}
    if(pct>=22)avisoBajo=false
    if(antes>0&&q.combustible<=0&&!avisoVacio){avisoVacio=true;say?.(tr('¡Sin gasolina! El motor se apagó'))}
    if(q.combustible>0)avisoVacio=false
   }
  }else{avisoBajo=avisoVacio=false}
  actualizarHud(q)

  // 2. Animación del islero y avance del llenado
  if(llenando){
   const {estacion,auto}=llenando
   const tasa=Math.max(4.5,llenando.litrosObjetivo/3.2) // ~3.2 s de llenado
   const paso=Math.min(llenando.litrosObjetivo-llenando.litrosCargados,tasa*dt)
   llenando.litrosCargados+=paso
   auto.combustible=Math.min(auto.tanque,auto.combustible+paso)
   auto.sinCombustible=false
   llenando.costoActual=(llenando.litrosCargados/Math.max(.01,llenando.litrosObjetivo))*llenando.costoObjetivo
   llenando.sonoroT-=dt
   if(llenando.sonoroT<=0){ruidos?.repostar?.(false);llenando.sonoroT=.28}
   // Mover al islero junto al costado del vehículo haciendo el movimiento de llenado.
   if(estacion?.g){
    llenando.faseAnim+=dt*4.5
    const tx=auto.x+Math.cos(auto.a)*1.45,tz=auto.z+Math.sin(auto.a)*1.45
    estacion.g.position.x+=(tx-estacion.g.position.x)*Math.min(1,dt*4)
    estacion.g.position.z+=(tz-estacion.g.position.z)*Math.min(1,dt*4)
    estacion.g.rotation.y=Math.atan2(auto.x-estacion.g.position.x,auto.z-estacion.g.position.z)
    estacion.g.rotation.x=Math.sin(llenando.faseAnim)*.14
   }
   if(!panelEl?.hidden)pintarPanel()
   if(llenando.litrosCargados>=llenando.litrosObjetivo-.01){
    ruidos?.repostar?.(true)
    if(estacion?.g)estacion.g.rotation.x=0
    deuda={estacion,auto,monto:llenando.costoObjetivo,litros:llenando.litrosObjetivo}
    llenando=null
    if(!panelEl?.hidden)pintarPanel()
    else say?.(tr('Tanqueo listo ({valor}) · acércate al islero para pagar',{valor:pesos(deuda.monto)}))
   }
  }

  // 3. Control de fuga sin pagar: si se aleja con deuda pendiente, suben 2 estrellas de policía.
  if(deuda){
   const d=Math.hypot(p.x-deuda.estacion.x,p.z-deuda.estacion.z)
   if(d>DISTANCIA_FUGA){
    deuda=null
    if(!panelEl?.hidden)cerrar()
    ley?.crimen?.('fugaGasolina')
   }
  }
 }

 return {
  actualizar,
  alternarMotor,
  abrirCercana(){
   const est=estacionCercana()
   if(!est)return false
   abrir(est)
   return true
  },
  estacionCercana,
  enDeuda:()=>!!deuda,
  mini(map,pos,scale,puntoMini){if(!puntoMini)return;for(const q of isleros)if(Math.hypot(q.x-pos.x,q.z-pos.z)<700)puntoMini(map,pos,q.x,q.z,scale,'#f59e0b')},
  puntos:()=>isleros.map(q=>({x:q.x,z:q.z,nombre:tr('Gasolinera'),color:'#f59e0b'}))
 }
}
