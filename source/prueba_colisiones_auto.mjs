import assert from 'node:assert/strict'
import {copyFile, mkdtemp, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const base = new URL('../dist/', import.meta.url)
const tmp = await mkdtemp(join(tmpdir(), 'bogotown-colisiones-'))

try {
  // Preparar entorno aislado con espacio.js, choques.js y control.js reales.
  await Promise.all([
    ...['espacio.js', 'choques.js', 'control.js', 'carriles.js', 'calzadaCerrada.js'].map(nombre =>
      copyFile(new URL(nombre, base), join(tmp, nombre))
    ),
    writeFile(join(tmp, 'package.json'), '{"type":"module"}'),
    writeFile(join(tmp, 'barrio.js'), 'export const walls=[],obstacles=[]; export const nearRoad=()=>[99,"Bogotá"]'),
    writeFile(join(tmp, 'autoNorte.js'), 'export const obstaculosAutoNorte=()=>{}'),
    writeFile(join(tmp, 'autoSur.js'), 'export const obstaculosAutoSur=()=>{}'),
    writeFile(join(tmp, 'patioLiceo.js'), 'export const obstaculosLiceo=()=>{}'),
    writeFile(join(tmp, 'estacion69.js'), 'export const idEstacion=-1,obstaculosEstacion=()=>{}'),
    writeFile(join(tmp, 'obras.js'), 'export const obstaculosObras=()=>{}'),
    writeFile(join(tmp, 'eje93.js'), 'export const obstaculosEje93=()=>{}'),
    writeFile(join(tmp, 'parque.js'), 'export const obstaculosParque=()=>{}'),
    writeFile(join(tmp, 'torres.js'), 'export const obstaculosTorres=()=>{}'),
    writeFile(join(tmp, 'metro.js'), 'export const obstaculosMetro=()=>{}'),
    writeFile(join(tmp, 'hundido.js'), 'export const hueco94=()=>false,offset94=()=>0,permite94=()=>true'),
    writeFile(join(tmp, 'desniveles.js'), 'export const excavado=()=>false,offsetPaso=()=>0,permitePaso=()=>true'),
    writeFile(join(tmp, 'apoyos.js'), 'export const chocaPilar=()=>false'),
    writeFile(join(tmp, 'reaccionChoques.js'), 'export const registrarChoqueConductor=()=>{},actualizarReaccionesChoque=()=>{}'),
    writeFile(join(tmp, 'combustible.js'), 'export const enPatioGasolinera=()=>false'),
    writeFile(join(tmp, 'sedes.js'), `
      export const obstaculosAndino=()=>{},obstaculosUnilago=()=>{},obstaculosNoroccidente=()=>{}
      export const solidosNorte=null,huellaHacienda=null,murosSector=()=>null,pasarPorPatio=()=>false,pisoMuelle=null
      export const apoyoMonumento=()=>0,apoyoRosa=()=>0,apoyoAndino=()=>0,apoyoUnilago=()=>0,apoyoNoroccidente=()=>0,apoyoSantaAna=()=>0
    `),
    writeFile(join(tmp, 'cars.js'), `
      export const cars=[],traffic=[]
      export function ubicarAuto(c,x,z,a){
        c.x=x;c.z=z;c.a=a
        const escala=c.obj.scale
        const via=(c.sport?.806:.78)*escala.x
        const f=(c.sport?1.1553:c.taxi?1.442:1.387)*escala.z
        const r=(c.sport?1.4963:c.taxi?1.465:1.369)*escala.z
        let y=.187
        let rx=0,rz=0
        if(c.sacudida){
          const cab=c.sacudida.cab,ala=c.sacudida.ala
          y+=(cab<0?f:r)*Math.abs(Math.sin(cab))+via*Math.abs(Math.sin(ala))
          rx+=cab
          rz+=ala
        }
        if(c.volcado){
          const v=c.volcado,ang=v.ang,sa=Math.abs(Math.sin(ang)),ca=Math.cos(ang),cab=v.cab||0
          const w=c.contorno?.ancho??(c.sport?.99:c.suv?.957:.917)
          const alto=c.techo?c.techo*escala.y:c.sport?1.29:c.suv?1.71:1.45
          y+=Math.max(w*sa,w*.8*sa-alto*ca)+(cab<0?f:r)*Math.abs(Math.sin(cab))+(v.y||0)
          rx+=cab
          rz+=ang
        }
        c.obj.position.set(x,y,z)
        c.obj.rotation.set(rx,-a,rz,'YXZ')
      }
    `),
    writeFile(join(tmp, 'rides.js'), 'export const rides=[]; export const pose=()=>{},devolverPiloto=()=>{}')
  ])

  const importar = nombre => import(pathToFileURL(join(tmp, nombre + '.js')))
  const [espacio, barrio, carsMod, choques, control] = await Promise.all(
    ['espacio', 'barrio', 'cars', 'choques', 'control'].map(importar)
  )
  const {bloqueo, registrar} = espacio
  const {cars, traffic, ubicarAuto} = carsMod
  const {conducir, inercia} = choques
  const {actor, enter, step} = control

  const crearAuto = (lista, x, z, a = 0, extra = {}) => {
    const obj = {
      visible: true,
      scale: {x: 1, y: 1, z: 1},
      position: {x, y: .187, z, set(px, py, pz) { this.x = px; this.y = py; this.z = pz }},
      rotation: {x: 0, y: -a, z: 0, set(rx, ry, rz) { this.x = rx; this.y = ry; this.z = rz }}
    }
    const c = {x, z, a, obj, salud: 100, desplazado: false, volcado: null, ...extra}
    lista.push(c)
    ubicarAuto(c, x, z, a)
    return c
  }
  const piso = {offset: 0, permiteAuto: () => true}

  // Registrar celda 0_0 ([-128,128] x [-243,13]) con un árbol, un edificio y un muro delgado.
  barrio.walls.push([-15, -130, -15, -100, 30])
  registrar('0_0', [
    [],
    [[1, 0, 0, [[20, -120], [30, -120], [30, -110], [20, -110]]]],
    [],
    [[10, -100, 14]]
  ])

  // 1. Normales y penetración en espacio.js
  const empuje = {d: 0, nx: 0, nz: 0, tipo: 0}
  assert.equal(bloqueo(0, -115, .9, null, false, 0, true, null, false, empuje), 0)
  assert.equal(empuje.d, 0)

  // Árbol (círculo) en (10, -100), radio = 14 * 0.018 = 0.252
  assert.equal(bloqueo(10.6, -100, .9, null, false, 0, true), 1)
  assert.equal(bloqueo(10.6, -100, .9, null, false, 0, true, null, false, empuje), 1)
  assert.equal(empuje.tipo, 1)
  assert.ok(Math.abs(empuje.d - (.252 + .9 - .6)) < .01)
  assert.ok(empuje.nx > .99 && Math.abs(empuje.nz) < .01)

  // Muro delgado (segmento) en x = -15
  assert.equal(bloqueo(-14.5, -115, .9, null, false, 0, true, null, false, empuje), 1)
  assert.equal(empuje.tipo, 2)
  assert.ok(Math.abs(empuje.d - .4) < .01)
  assert.ok(empuje.nx > .99 && Math.abs(empuje.nz) < .01)

  // Edificio (polígono) tocando borde izquierdo x = 20
  assert.equal(bloqueo(19.4, -115, .9, null, false, 0, true, null, false, empuje), 1)
  assert.equal(empuje.tipo, 2)
  assert.ok(Math.abs(empuje.d - .3) < .01)
  assert.ok(empuje.nx < -.99 && Math.abs(empuje.nz) < .01)

  // Edificio (polígono) con centro adentro
  assert.equal(bloqueo(22, -115, .9, null, false, 0, true, null, false, empuje), 1)
  assert.equal(empuje.tipo, 2)
  assert.ok(Math.abs(empuje.d - 2.9) < .01)
  assert.ok(empuje.nx < -.99 && Math.abs(empuje.nz) < .01)

  // 2. Esquinas del parachoques detectan un árbol fuera de la cápsula del eje
  registrar('0_0', [
    [],
    [[1, 0, 0, [[20, -120], [30, -120], [30, -110], [20, -110]]]],
    [],
    [[10, -100, 14], [.85, -117.35, 14]]
  ])
  const cEsq = crearAuto(cars, 0, -114.8, 0)
  const pEsq = {seat: cEsq, v: 5, x: 0, z: -114.8, a: 0, impacto: 0}
  const hEsq = conducir(pEsq, 0, -115.05, 0, piso, .016)
  assert.notEqual(hEsq, 0, 'La esquina delantera debe detectar el árbol (no atravesarlo)')
  if (hEsq === -1) assert.ok(pEsq.v < 5 && pEsq.x < 0, 'Al rozar con la esquina el carro se desvía y frena')

  // Restaurar celda sin el árbol de esquina para el resto de pruebas
  registrar('0_0', [
    [],
    [[1, 0, 0, [[20, -120], [30, -120], [30, -110], [20, -110]]]],
    [],
    [[10, -100, 14]]
  ])

  // 3. Deslizamiento tangencial al rozar muro en ángulo (~30°)
  const aMuro = -Math.PI / 6
  const cDes = crearAuto(cars, -13.2, -115, aMuro)
  const pDes = {seat: cDes, v: 10, x: cDes.x, z: cDes.z, a: aMuro, impacto: 0}
  let deslizo = false
  for (let i = 0; i < 20; i++) {
    const nx = pDes.x + Math.sin(pDes.a) * pDes.v * .016
    const nz = pDes.z - Math.cos(pDes.a) * pDes.v * .016
    const hit = conducir(pDes, nx, nz, pDes.a, piso, .016)
    if (hit === -1) deslizo = true
    else if (hit === 0) { pDes.x = nx; pDes.z = nz }
    else { pDes.v = 0; break }
    ubicarAuto(cDes, pDes.x, pDes.z, pDes.a)
  }
  assert.ok(deslizo, 'Rozar un muro en ángulo debe deslizar (-1)')
  assert.ok(pDes.v > 0 && pDes.v < 10, 'El deslizamiento conserva velocidad tangencial reducida')
  assert.ok(pDes.z < -116, 'El carro avanza a lo largo del muro')
  assert.ok(pDes.x > -14.8, 'El carro no cruza el muro')

  // 4. Destrabe cuando el carro empieza incrustado en edificio o árbol
  const cTrap = crearAuto(cars, 19.4, -115, 0)
  const pTrap = {seat: cTrap, v: 4, x: 19.4, z: -115, a: 0, impacto: 0}
  for (let i = 0; i < 15; i++) {
    const hit = conducir(pTrap, pTrap.x, pTrap.z - pTrap.v * .016, 0, piso, .016)
    assert.ok(hit <= 0, 'El destrabe no debe dejar congelado el carro')
    ubicarAuto(cTrap, pTrap.x, pTrap.z, pTrap.a)
  }
  assert.ok(pTrap.x < 19.09, 'El carro logra salir del borde del edificio')

  const cTrapArbol = crearAuto(cars, 10.6, -100, 0)
  const pTrapArbol = {seat: cTrapArbol, v: 3, x: 10.6, z: -100, a: 0, impacto: 0}
  const hArbol = conducir(pTrapArbol, 10.6, -100 - .05, 0, piso, .016)
  assert.equal(hArbol, -1)
  assert.ok(pTrapArbol.z < -100, 'Si el movimiento reduce la penetración, permite salir')
  ubicarAuto(cTrapArbol, 10.6, -100, 0)
  Object.assign(pTrapArbol, {x: 10.6, z: -100, v: 3})
  const hEmpuje = conducir(pTrapArbol, 10.55, -100, 0, piso, .016)
  assert.equal(hEmpuje, -1)
  assert.ok(pTrapArbol.x > 10.6, 'Si intenta meterse más, el destrabe lo empuja fuera del árbol')

  // 5. Protección contra atravesar muro delgado (walls) en un paso largo
  const cDelg = crearAuto(cars, -13.9, -115, -Math.PI / 2)
  const pDelg = {seat: cDelg, v: 20, x: -13.9, z: -115, a: -Math.PI / 2, impacto: 0}
  const hDelg = conducir(pDelg, -15.1, -115, -Math.PI / 2, piso, .05)
  assert.equal(hDelg, 1, 'No debe atravesar el muro delgado al saltar su eje')
  assert.ok(pDelg.x > -15, 'Permanece del lado correcto del muro')

  // 6. Sistema de pesos, reacción de chasis y volcamiento lateral
  cars.length = 0; traffic.length = 0
  const golpeador = crearAuto(cars, -3.3, -135, Math.PI / 2, {real: 'picanto3'})
  const sedan = crearAuto(traffic, 0, -135, 0, {real: 'logan2'})
  const pGolpe = {seat: golpeador, v: 6, x: golpeador.x, z: golpeador.z, a: golpeador.a, impacto: 0}
  conducir(pGolpe, golpeador.x + .25, golpeador.z, golpeador.a, piso, .016)
  assert.equal(sedan.volcado, null, 'Un toque suave (< 8 m/s) no vuelca el carro')
  assert.ok(sedan.sacudida, 'El carro golpeado reacciona con sacudida de suspensión')

  // Liviano (Picanto 1 t) vs pesado (Hilux 2.25 t) a 11 m/s lateral: no vuelca la Hilux, pero sí la sacude y desplaza.
  cars.length = 0; traffic.length = 0
  const picantoAtacante = crearAuto(cars, -3.3, -145, Math.PI / 2, {real: 'picanto3'})
  const hiluxPesada = crearAuto(traffic, 0, -145, 0, {real: 'hilux8', suv: true})
  const pLivVsPes = {seat: picantoAtacante, v: 11, x: picantoAtacante.x, z: picantoAtacante.z, a: picantoAtacante.a, impacto: 0}
  assert.equal(conducir(pLivVsPes, picantoAtacante.x + .25, picantoAtacante.z, picantoAtacante.a, piso, .016), 0)
  assert.equal(hiluxPesada.volcado, null, 'Un Picanto a 11 m/s no debe volcar una Hilux')
  assert.ok(hiluxPesada.sacudida && Math.hypot(hiluxPesada.vxGolpe || 0, hiluxPesada.vzGolpe || 0) > 0, 'La Hilux igual reacciona al golpe')

  // Pesado (Hilux 2.25 t) vs liviano (Picanto 1 t) a 10 m/s lateral: sí vuelca al Picanto.
  cars.length = 0; traffic.length = 0
  const hiluxAtacante = crearAuto(cars, -3.3, -145, Math.PI / 2, {real: 'hilux8', suv: true})
  const picanto = crearAuto(traffic, 0, -145, 0, {real: 'picanto3'})
  const pPesVsLiv = {seat: hiluxAtacante, v: 10, x: hiluxAtacante.x, z: hiluxAtacante.z, a: hiluxAtacante.a, impacto: 0}
  assert.equal(conducir(pPesVsLiv, hiluxAtacante.x + .25, hiluxAtacante.z, hiluxAtacante.a, piso, .016), 0)
  assert.ok(picanto.volcado, 'Una Hilux a 10 m/s sí debe volcar un Picanto de lado')

  for (let i = 0; i < 400 && picanto.volcado && !picanto.volcado.quieto; i++) inercia(.016, pPesVsLiv, piso, 0)
  assert.ok(picanto.volcado?.quieto, 'El Picanto se asienta de costado o boca arriba')
  assert.ok(Math.abs(picanto.volcado.ang) >= Math.PI / 2 - .01)
  // Verificar que el pivote eleva el costado/techo por encima del asfalto
  const esTecho = Math.abs(Math.abs(picanto.volcado.ang) - Math.PI) < .2
  if (esTecho) assert.ok(picanto.obj.position.y - 1.45 >= .18, 'El techo no se hunde en el suelo')
  else assert.ok(picanto.obj.position.y - .917 >= .18, 'El costado no se hunde en el suelo')

  // Choque frontal: Picanto (1 t) contra Prado (2.4 t) a 15 m/s -> no vuelca el Picanto y la Prado sí reacciona.
  cars.length = 0; traffic.length = 0
  const picantoFrente = crearAuto(cars, 0, -150, 0, {real: 'picanto3'})
  const pradoFrente = crearAuto(traffic, 0, -154.6, Math.PI, {real: 'prado150', suv: true})
  const pFrontal = {seat: picantoFrente, v: 15, x: picantoFrente.x, z: picantoFrente.z, a: 0, impacto: 0}
  conducir(pFrontal, 0, -150.3, 0, piso, .016)
  assert.equal(picantoFrente.volcado, null, 'Un choque frontal plano no debe volcar al carro liviano')
  assert.ok(pradoFrente.sacudida && Math.hypot(pradoFrente.vxGolpe || 0, pradoFrente.vzGolpe || 0) > 0, 'El vehículo grande reacciona y se mueve al recibir el choque frontal')

  // 7. Choque contra árbol a ~80 km/h (22.2 m/s): recto no vuelca; de refilón vuelca de costado de forma moderada,
  // bloquea conducción, impide salir rodando, permite bajar quieto y enderezar orgánicamente con dirección (A/D).
  cars.length = 0; traffic.length = 0
  const propio = crearAuto(cars, 10, -97.4, 0)
  Object.assign(actor, {seat: propio, x: propio.x, z: propio.z, a: 0, v: 22.2, steer: 0, balance: 0, empuje: 0, arrastre: 0})
  const hRecto = conducir(actor, 10, -97.75, 0, piso, .016)
  assert.equal(hRecto, 1)
  assert.equal(propio.volcado, null, 'Un choque frontal recto a 80 km/h contra un árbol no debe volcar el carro')
  assert.ok(propio.sacudida, 'Un choque frontal recto contra un árbol sí sacude la suspensión')

  // 7b: Golpe descentrado (de refilón) a 80 km/h contra el mismo árbol
  propio.sacudida = null
  ubicarAuto(propio, 10.6, -97.4, 0)
  Object.assign(actor, {seat: propio, x: propio.x, z: propio.z, a: 0, v: 22.2, steer: 0, balance: 0, empuje: 0, arrastre: 0})
  const hVuelco = conducir(actor, 10.6, -97.75, 0, piso, .016)
  assert.equal(hVuelco, 1)
  assert.ok(propio.volcado, 'Chocar de refilón a 80 km/h contra un árbol puede volcar el carro')
  assert.ok(Math.abs(propio.volcado.vel) < 5.0, `Velocidad angular moderada al volcar (${propio.volcado.vel})`)
  assert.ok(propio.volcado.vy < 1.1, `Salto vertical moderado al volcar (${propio.volcado.vy})`)
  assert.equal(enter(piso), 'Espera a que el carro se detenga', 'No se puede bajar mientras gira')
  assert.equal(step(.016, 1, 0, false, false, piso), 0)
  assert.equal(actor.v, 0, 'Conducción bloqueada mientras está volcado')

  let maxY = 0
  for (let i = 0; i < 400 && propio.volcado && !propio.volcado.quieto; i++) {
    inercia(.016, actor, piso, 0)
    if (propio.volcado) maxY = Math.max(maxY, propio.volcado.y)
  }
  assert.ok(propio.volcado?.quieto, 'El carro del jugador se asienta volcado')
  assert.ok(maxY < .08, `El carro se mantiene pegado al piso al volcar (maxY=${maxY})`)
  assert.ok(Math.abs(Math.abs(propio.volcado.ang) - Math.PI / 2) < .05, `Queda volcado de costado a 90° sin dar varias vueltas (ang=${propio.volcado.ang})`)

  // Animación orgánica desde boca arriba (180°): soltar muy pronto devuelve al carro al techo.
  propio.volcado = {ang: Math.PI, vel: 0, cab: 0, vcab: 0, y: 0, vy: 0, giro: 0, quieto: true, t: 0, enderezando: 0, auto: false, dirEnderezar: 0}
  for (let i = 0; i < 15; i++) inercia(.016, actor, piso, 1) // ~0.24 s
  assert.ok(propio.volcado && !propio.volcado.quieto, 'A los 0.24 s apenas empieza a balancearse')
  for (let i = 0; i < 200 && propio.volcado && !propio.volcado.quieto; i++) inercia(.016, actor, piso, 0)
  assert.ok(propio.volcado?.quieto, 'Soltar A/D antes de vencer el equilibrio deja caer el carro de nuevo')

  // Mantener dirección A/D desde 180°: no termina de golpe a los 0.4 s, y completa alrededor de ~2.2 s.
  for (let i = 0; i < 25; i++) inercia(.016, actor, piso, 1) // 0.4 s
  assert.ok(propio.volcado && !propio.volcado.quieto, 'El enderezado es gradual y no termina en 0.4 s')
  for (let i = 0; i < 220 && propio.volcado; i++) inercia(.016, actor, piso, 1)
  assert.equal(propio.volcado, null, 'Mantener dirección A/D termina de enderezar el carro')

  // Verificar salida segura una vez volcado y quieto
  propio.volcado = {ang: Math.PI / 2, vel: 0, cab: 0, vcab: 0, y: 0, vy: 0, giro: 0, quieto: true, t: 1, enderezando: 0, auto: false, dirEnderezar: 0}
  assert.equal(enter(piso), '', 'Se puede bajar de un carro volcado y quieto')
  assert.equal(actor.seat, null)

  // Verificar que volver a subir a un carro volcado lo endereza automáticamente sin mantener tecla
  assert.equal(enter(piso), '')
  assert.equal(propio.volcado.enderezando, 1)
  assert.equal(propio.volcado.auto, true)
  for (let i = 0; i < 220 && propio.volcado; i++) inercia(.016, actor, piso, 0)
  assert.equal(propio.volcado, null, 'Subir a un carro volcado lo endereza automáticamente')

  // 8. Choque frontal repetido sin hundimiento y amortiguación diferenciada por tipo
  // 8a: Ferrari (sport) chocando por detrás a un sedán (logan2) a 22 m/s durante 8 subpasos consecutivos
  cars.length = 0; traffic.length = 0
  const ferrari = crearAuto(cars, 0, -150, 0, {sport: true})
  const sedanChoque = crearAuto(traffic, 0, -154.6, 0, {real: 'logan2'})
  const pF8 = {seat: ferrari, v: 22, x: ferrari.x, z: ferrari.z, a: 0, impacto: 0}
  const revisarAltura = (auto, f, r, holgura, etiqueta) => {
    const rx = auto.obj.rotation.x
    const dy = auto.obj.position.y - .187
    const ruedaMin = dy - (rx < 0 ? f : r) * Math.abs(Math.sin(rx))
    assert.ok(ruedaMin >= -.001, `${etiqueta}: las ruedas no deben hundirse (${ruedaMin})`)
    const parachoquesMin = dy + holgura * Math.cos(rx) - 2.27 * Math.abs(Math.sin(rx))
    assert.ok(parachoquesMin > 0, `${etiqueta}: el parachoques no debe cruzar el asfalto (${parachoquesMin})`)
  }
  let vioCabFerrari = false, vioCabSedan = false
  for (let i = 0; i < 8; i++) {
    pF8.v = 22
    conducir(pF8, ferrari.x, ferrari.z - .35, 0, piso, .016)
    inercia(.016, pF8, piso, 0)
    ubicarAuto(ferrari, pF8.x, pF8.z, pF8.a)
    if (i === 0) {
      assert.ok((ferrari.sacudida?.cab || 0) < 0, 'El deportivo que frena de golpe debe hundir la nariz (cab < 0)')
      assert.ok((sedanChoque.sacudida?.cab || 0) > 0, 'El sedán golpeado atrás debe agachar la cola (cab > 0)')
    }
    if (ferrari.sacudida?.cab < 0) vioCabFerrari = true
    if (sedanChoque.sacudida?.cab > 0) vioCabSedan = true
    assert.ok(Math.abs(ferrari.sacudida?.cab || 0) <= .0321, 'Cabeceo Ferrari acotado por maxCab')
    assert.ok(Math.abs(sedanChoque.sacudida?.cab || 0) <= .0481, 'Cabeceo sedán acotado por maxCab')
    revisarAltura(ferrari, 1.1553, 1.4963, .11, 'Ferrari subpaso')
    revisarAltura(sedanChoque, 1.387, 1.369, .16, 'Sedán subpaso')
  }
  assert.ok(vioCabFerrari && vioCabSedan, 'Ambos autos deben cabecear en el impacto')
  for (let i = 0; i < 90; i++) {
    inercia(.016, pF8, piso, 0)
    ubicarAuto(ferrari, pF8.x, pF8.z, pF8.a)
    assert.ok(Math.abs(ferrari.sacudida?.cab || 0) <= .0321, 'Cabeceo Ferrari acotado en amortiguación')
    assert.ok(Math.abs(sedanChoque.sacudida?.cab || 0) <= .0481, 'Cabeceo sedán acotado en amortiguación')
    revisarAltura(ferrari, 1.1553, 1.4963, .11, 'Ferrari inercia')
    revisarAltura(sedanChoque, 1.387, 1.369, .16, 'Sedán inercia')
  }
  assert.equal(ferrari.sacudida, null, 'La sacudida del Ferrari debe amortiguarse por completo')
  assert.equal(sedanChoque.sacudida, null, 'La sacudida del sedán debe amortiguarse por completo')

  // 8b: Comparación de amortiguación contra muro fijo (x = -15) a 12 m/s: deportivo vs Prado SUV
  cars.length = 0; traffic.length = 0
  const sportMuro = crearAuto(cars, -12.6, -115, -Math.PI / 2, {sport: true})
  const pSportM = {seat: sportMuro, v: 12, x: sportMuro.x, z: sportMuro.z, a: -Math.PI / 2, impacto: 0}
  assert.equal(conducir(pSportM, -12.95, -115, -Math.PI / 2, piso, .016), 1)
  let picoSport = 0
  for (let i = 0; i < 60; i++) {
    inercia(.016, pSportM, piso, 0)
    picoSport = Math.max(picoSport, Math.abs(sportMuro.sacudida?.cab || 0))
  }

  cars.length = 0; traffic.length = 0
  const suvMuro = crearAuto(cars, -12.6, -115, -Math.PI / 2, {real: 'prado150', suv: true})
  const pSuvM = {seat: suvMuro, v: 12, x: suvMuro.x, z: suvMuro.z, a: -Math.PI / 2, impacto: 0}
  assert.equal(conducir(pSuvM, -12.95, -115, -Math.PI / 2, piso, .016), 1)
  let picoSuv = 0
  for (let i = 0; i < 60; i++) {
    inercia(.016, pSuvM, piso, 0)
    picoSuv = Math.max(picoSuv, Math.abs(suvMuro.sacudida?.cab || 0))
  }

  assert.ok(picoSport > .005 && picoSuv > .005, `Ambos deben cabecear contra el muro (sport=${picoSport}, suv=${picoSuv})`)
  assert.ok(picoSport < picoSuv, `El deportivo debe cabecear menos que la SUV (sport=${picoSport}, suv=${picoSuv})`)
  assert.ok(picoSport <= .0321 && picoSuv <= .0651, 'Los cabeceos pico respetan sus topes por tipo')

  console.log('Pruebas superadas: normales, esquinas, deslizamiento, destrabe, muro delgado, pesos, sacudida, suspensión y volcamiento.')
} finally {
  await rm(tmp, {recursive: true, force: true})
}
