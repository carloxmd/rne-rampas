const R = require('./calc.js'); const N = R.NORMAS;
let fails = 0;
const eq = (name, got, want, tol=1e-6) => { const ok = Math.abs(got-want) <= tol; if(!ok) fails++; console.log((ok?'OK  ':'FAIL'), name, got, 'esperado', want); };
const a = N.peatonal.a120;
// A.120: 0.30 m @10% -> 3.00 m
let d = R.disenarPeatonal(a, 0.30); eq('H=0.30 n', d.n, 1); eq('H=0.30 L', d.desarrolloH, 3.00);
// 0.72 m @8% -> 9.00 m, 1 tramo
d = R.disenarPeatonal(a, 0.72); eq('H=0.72 n', d.n, 1); eq('H=0.72 L', d.desarrolloH, 9.00);
// 0.73 -> 2 tramos
d = R.disenarPeatonal(a, 0.73); eq('H=0.73 nMin', d.nMin, 2);
// 0.90: n=2 -> 12.75 ; n=3 -> 12.00 (mínimo)
d = R.disenarPeatonal(a, 0.90); eq('H=0.90 n2', d.alternativas[0].desarrolloH, 12.75); eq('H=0.90 n3', d.alternativas[1].desarrolloH, 12.00);
console.log('min alt:', d.alternativas.filter(x=>x.esMinimo).map(x=>x.n));
// 1.44 -> exactamente 2 tramos de 0.72
d = R.disenarPeatonal(a, 1.44); eq('H=1.44 nMin', d.nMin, 2); eq('H=1.44 L', d.desarrolloH, 2*9+1.5);
// n menor al mínimo
d = R.disenarPeatonal(a, 1.0, 1); eq('error n<nMin', d.ok?1:0, 0);
// verificar: tramo 0.50 m en 5 m = 10% > 8% -> falla
let v = R.verificarPeatonal(a, {H:0.5,tramos:[{h:0.5,l:5}],descanso:null,ancho:1.0,transversal:1.5}); eq('v falla pend', v.incumple?1:0, 1);
v = R.verificarPeatonal(a, {H:0.5,tramos:[{h:0.5,l:6.25}],descanso:null,ancho:1.0,transversal:1.5}); eq('v cumple', v.cumple?1:0, 1);
// tramo > 0.72
v = R.verificarPeatonal(a, {H:0.8,tramos:[{h:0.8,l:10}],ancho:1.2}); eq('v h>0.72 falla', v.incumple?1:0, 1);
// transversal = 2% no cumple (debe ser menor)
v = R.verificarPeatonal(a, {H:0.3,tramos:[{h:0.3,l:3}],ancho:1.0,transversal:2}); eq('transversal 2% falla', v.incumple?1:0, 1);
// A.010 general 12%
d = R.disenarPeatonal(N.peatonal.a010, 1.2); eq('A010 L', d.desarrolloH, 10); eq('A010 n', d.n, 1);
// vehicular H=2.50 @15%, acceso 3m @6% (0.18): rampa (2.32/0.15)=15.4667
const vh = N.vehicular.a010;
let dv = R.disenarVehicular(vh,{H:2.5,pend:15,accPend:6,uso:'residencial',nVeh:30}); eq('veh Lrampa', dv.lRampa, 2.32/0.15); eq('veh total', dv.desarrolloH, 3+2.32/0.15); eq('veh ancho', dv.anchoMin, 3.00);
eq('ancho 41', R.anchoIngresoMin(vh,'residencial',41), 3.25); eq('ancho 100', R.anchoIngresoMin(vh,'residencial',100), 6.00); eq('ancho com 300', R.anchoIngresoMin(vh,'comercio',300), 6.00);
dv = R.disenarVehicular(vh,{H:2.5,pend:16,uso:'residencial',nVeh:30}); eq('veh pend 16 error', dv.ok?1:0, 0);
let vv = R.verificarVehicular(vh,{H:2.5,pend:15,L:15.47,accL:3,accPend:6,uso:'residencial',nVeh:30,anchoIng:3.0}); eq('veh verif cumple', vv.cumple?1:0, 1);
vv = R.verificarVehicular(vh,{H:2.5,pend:18,L:15,accL:2,accPend:8,uso:'comercio',nVeh:50,anchoIng:4,curva:true,radio:4}); console.log(vv.checks.filter(c=>c.estado==='fail').map(c=>c.titulo)); eq('veh incumple', vv.incumple?1:0, 1);
// pendiente simple
let g = R.pendienteDe({z1:100, z2:100.45, d:6, medida:'horiz'}); eq('simple pend', g.pend, 7.5); eq('simple ang', g.angulo, Math.atan(0.075)*180/Math.PI); eq('simple 1:n', g.relacion, 6/0.45);
g = R.pendienteDe({z1:0, z2:-0.6, d:10, medida:'horiz'}); eq('simple desc', g.pend, -6); eq('simple desc abs', g.pendAbs, 6);
g = R.pendienteDe({z1:0, z2:3, d:5, medida:'incl'}); eq('simple incl dH', g.dH, 4); eq('simple incl pend', g.pend, 75);
g = R.pendienteDe({z1:0, z2:3, d:2, medida:'incl'}); eq('simple incl < dh error', g.ok?1:0, 0);
g = R.distanciaPara({z1:-3, z2:0, pend:15}); eq('simple dist', g.dH, 20);
g = R.cotaFinal({z1:100, d:12.5, pend:8, sentido:'desc', medida:'horiz'}); eq('simple cota', g.z2, 99);
g = R.cotaFinal({z1:0, d:5, pend:75, sentido:'asc', medida:'incl'}); eq('simple cota incl', g.z2, 3);
g = R.pendienteDe({z1:100, z2:100.45, d:6, medida:'horiz'});
let pts = R.cotasIntermedias(g, 2.5); eq('intermedias n', pts.length, 4); eq('intermedia 2', pts[1].z, 100.1875); eq('intermedia fin', pts[3].z, 100.45);
let u = R.compararUsos(g); eq('usos a010', u[0].cumple?1:0, 1); eq('usos a120 (0.45 m -> 8%)', u[1].cumple?1:0, 1); eq('usos acceso 6%', u[3].cumple?1:0, 0);
u = R.compararUsos(R.pendienteDe({z1:0, z2:0.8, d:12, medida:'horiz'})); eq('usos a120 h>0.72', u[1].cumple?1:0, 0);
console.log(fails? 'FALLAS: '+fails : 'TODO OK'); process.exit(fails?1:0);
