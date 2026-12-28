// Pruebas integradas para sonidos de motor por carro, cartel de marca/modelo,
// reacción de conductores en choques múltiples y sistema de gasolina.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const __dirname=path.dirname(fileURLToPath(import.meta.url))
const distDir=path.resolve(__dirname,'../dist')

// Extraer todas las claves reales de perfilesCarro en dist/cars.js sin cargar Three.js.
const carsSrc=fs.readFileSync(path.join(distDir,'cars.js'),'utf8')
const bloquePerfiles=carsSrc.slice(carsSrc.indexOf('export const perfilesCarro=['),carsSrc.indexOf('const busesTrafico=['))
const clavesReales=[...bloquePerfiles.matchAll(/'([a-z0-9]+)',\d+\]/g)].map(m=>m[1])
assert.ok(clavesReales.length>=35,'debe detectar los modelos de perfilesCarro')

// 1. Sonidos de motor por carro
const {PERFILES_MOTOR,POR_MODELO_MOTOR,perfilMotor}=await import('../dist/motoresSonido.js')
for(const clave of clavesReales){
 assert.ok(POR_MODELO_MOTOR[clave],`falta mapeo de sonido para modelo ${clave}`)
 const p=perfilMotor({real:clave})
 assert.ok(p&&p.familia,`perfilMotor inválido para ${clave}`)
 if(p.archivo){
  const ruta=path.resolve(distDir,p.archivo)
  assert.ok(fs.existsSync(ruta),`falta archivo de audio ${p.archivo}`)
  assert.ok(fs.statSync(ruta).size>2000,`archivo de audio vacío ${p.archivo}`)
 }
}
assert.equal(perfilMotor({sport:true}).familia,'sport')
assert.equal(perfilMotor({tipo:'moto'}).familia,'moto')
assert.equal(perfilMotor({real:'modely'}).electrico,true)
assert.equal(perfilMotor({real:'modely'}).marchas,false)
assert.equal(perfilMotor({real:'hilux8'}).familia,'diesel')
assert.equal(perfilMotor({real:'desconocido_xyz'}).familia,'sedan')

// Verificar ejecución offline de sonidos.js (encendido, marchas, falla y repostaje)
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}})
let pulsosCreados=0
const acMock={
 state:'running',currentTime:1,sampleRate:24000,destination:{},
 createGain(){return {gain:param(),connect(d){return d},disconnect(){}}},
 createBiquadFilter(){return {type:'lowpass',frequency:param(),Q:param(),connect(d){return d}}},
 createStereoPanner(){return {pan:param(),connect(d){return d}}},
 createDelay(){return {delayTime:param(),connect(d){return d}}},
 createWaveShaper(){return {curve:null,connect(d){return d}}},
 createBuffer(ch,len,sr){return {duration:len/sr,sampleRate:sr,getChannelData:()=>new Float32Array(len)}},
 createBufferSource(){pulsosCreados++;return {buffer:null,loop:false,loopStart:0,loopEnd:0,playbackRate:param(),connect(d){return d},start(){},stop(){}}},
 createOscillator(){pulsosCreados++;return {type:'sine',frequency:param(),detune:param(),connect(d){return d},start(){},stop(){}}}
}
const {sonidos}=await import('../dist/sonidos.js')
const ruidos=sonidos({contexto:()=>acMock,oyente:()=>({x:0,z:0,a:0})})
const carroTest={real:'hilux8',x:0,z:0,a:0,salud:100}
ruidos.puerta(carroTest,true)
assert.ok(pulsosCreados>0,'encendido debe generar sonido')
const pMock={seat:carroTest,x:0,z:0,a:0,v:0,steer:0}
// Acelerar pasando por cambio de marcha
for(let i=0;i<6;i++){acMock.currentTime+=.2;pMock.v=i*3.2;ruidos.actualizar(.2,pMock,{velocidad:0},1,false,[],false,[])}
// Simular daño severo y falla de arranque
carroTest.salud=20
acMock.currentTime+=2
ruidos.actualizar(.1,pMock,{velocidad:0},1,false,[],false,[])
carroTest.salud=0
acMock.currentTime+=2
ruidos.actualizar(.1,pMock,{velocidad:0},1,false,[],false,[])
// Eléctrico sin marchas
pMock.seat={real:'modely',x:0,z:0,a:0,salud:100}
acMock.currentTime+=.2
ruidos.actualizar(.1,pMock,{velocidad:0},1,false,[],false,[])
ruidos.repostar(false)
ruidos.repostar(true)

// 2. Ficha de marca y modelo
const {datosFichaVehiculo}=await import('../dist/fichaVehiculo.js')
for(const clave of clavesReales){
 const f=datosFichaVehiculo({real:clave})
 assert.ok(f&&f.marca&&f.modelo&&f.logo.includes('<svg'),`ficha incompleta para ${clave}`)
}
assert.equal(datosFichaVehiculo({sport:true}).modelo,'458 Italia')
assert.equal(datosFichaVehiculo({real:'modely'}).marca,'T E S L A')
assert.equal(datosFichaVehiculo({tm:true}).marca,'TransMilenio')

// 3. Reacción de conductores en choques múltiples
const {registrarChoqueConductor,elegirReaccion,limpiarReaccionChoque}=await import('../dist/reaccionChoques.js')
const modos=new Set()
for(let i=0;i<6;i++){
 const m=elegirReaccion({salud:85},5,true)
 if(m)modos.add(m)
}
assert.ok(modos.has('escapar')&&modos.has('revisar'),'en choques múltiples deben existir escapes y revisiones')
const autoAveriado={x:10,z:10,a:0,salud:15,obj:{visible:true}}
const rec=registrarChoqueConductor(autoAveriado,{fuerza:6,multiples:true})
assert.equal(rec.modo,'revisar','un auto muy averiado debe bajar a revisar')
limpiarReaccionChoque(autoAveriado)
assert.equal(autoAveriado.reaccionChoque,null)

// 4. Sistema de gasolina y gasolineras
const {especificacionCombustible,asegurarCombustible,consumirCombustible,porcentajeCombustible,esTableroModerno,GASOLINERAS,MONTOS_TANQUEO}=await import('../dist/combustible.js')
assert.ok(GASOLINERAS.length>=40,'deben existir las gasolineras reales del mapa')
assert.ok(GASOLINERAS.some(g=>g.marca==='Primax'&&Math.hypot(g.x-1165,g.z-909.8)<10),'debe incluir la Primax de Cra. 7 con Cl. 85')
assert.equal(esTableroModerno({sport:true}),false,'Ferrari debe usar aguja E/F analógica')
assert.equal(esTableroModerno({real:'logan2'}),false,'Logan debe usar aguja E/F analógica')
assert.equal(esTableroModerno({real:'modely'}),true,'Tesla Model Y debe usar medidor digital %')
assert.equal(esTableroModerno({real:'corollacross'}),true,'Corolla Cross debe usar medidor digital %')
assert.deepEqual(MONTOS_TANQUEO,[10000,20000,30000,50000,70000,100000])
const picanto={real:'picanto3',x:0,z:0,salud:100}
const hilux={real:'hilux8',x:0,z:0,salud:100}
const bus={real:'padron',x:0,z:0,salud:100}
assert.ok(especificacionCombustible(picanto).tanque<especificacionCombustible(hilux).tanque,'Hilux debe tener tanque mayor que Picanto')
assert.ok(especificacionCombustible(hilux).tanque<especificacionCombustible(bus).tanque,'Bus debe tener tanque mayor que Hilux')
asegurarCombustible(picanto);asegurarCombustible(hilux)
const gNormal=consumirCombustible({...hilux,combustible:50,tanque:80},10,12,.8,false)
const gTrancon=consumirCombustible({...hilux,combustible:50,tanque:80},10,2,.8,true)
const gApagado=consumirCombustible({...hilux,combustible:50,tanque:80,motorApagado:true},10,0,0,false)
assert.ok(gNormal>0&&gTrancon>0,'debe consumir combustible en marcha y en trancón')
assert.equal(gApagado,0,'con motor apagado no consume gasolina')
assert.ok(porcentajeCombustible(picanto)>0&&porcentajeCombustible(picanto)<=100)

console.log('OK: motoresSonido, fichaVehiculo, reaccionChoques y combustible')
