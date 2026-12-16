// A record bench, for the post on aggregates as consistency boundaries. Built with the Anatomy kit (MIT).
// The block in the middle is the stored file: two round pegs for its two checks (down is pending, up is passed)
// and a square peg for its status (down is checking, up is completed). Each carriage is one command. It docks to
// take a copy of the pegs (load), goes home and raises its own check on the copy (decide), then docks again and
// pushes up only the peg it changed (save). The status peg of a copy rises only when both checks of that copy are up.
// Run with `node scripts/consistency/race.mjs`. Add `--page` to also write a standalone preview page.
import * as k from '../../.agents/skills/anatomy/kit/iso-kit.mjs';
import {writeFileSync} from 'node:fs';

const W=800,H=344;
const BASE={x:-168,y:-68,w:336,d:136,r:8},BASE_H=8,FOOT_H=6;
const RAILS=[-27,22],RAIL={from:-152,to:152,d:5,h:3};
const PED={x:-27,y:-33,w:54,d:66,r:3},PED_H=5;
const BODY={x:-24,y:-30,w:48,d:60,r:4},TOP=24;
const PLATE_Z=RAIL.h,PLATE_H=4,BLOCK_H=12,CAR_TOP=PLATE_Z+PLATE_H+BLOCK_H;
const HOME=100,DOCK=PED.w/2+25+.5,FULL=13,LOW=2.4,COLLAR=.8;

const P=k.fitProjection([...k.boxCorners(BASE,-BASE_H-FOOT_H,0),...k.boxCorners(BODY,0,TOP+FULL+4)],W,H,{pad:12,azimuth:72,elevation:36});
const S=(paths,options)=>k.solidSvg(paths,options),L=(d,options)=>k.lineSvg(d,options),D=(points,options)=>k.dotsSvg(points,options);
const at=(x,y,z)=>k.iso([x,y,z],P);
const byDepth=points=>[...points].sort((a,b)=>k.depthOf([a[0],a[1],0],P)-k.depthOf([b[0],b[1],0],P));
const screw=(x,y,z,r=2)=>L(k.ring(x,y,r,z,P,14),{tone:'lo'})+D([at(x,y,z)],{size:1.1,tone:'mid'});
const rules=(plan,z)=>[.28,.5,.72].map((f,i)=>L(k.lineOnTop([plan.x+3,plan.y+plan.d*f],[plan.x+plan.w-(i===2?plan.w*.4:3),plan.y+plan.d*f],z,P),{tone:'lo',free:true})).join('');

// A peg that rises out of a collar. It is built fully raised and the page slides it down; the clip is the column
// above the hole, so whatever is below the collar stays hidden.
let pegs=0;
const peg=(name,shape,top,tone,lit)=>{
 const id=`race-peg-${pegs++}`,z=top+COLLAR,round=shape.r&&!shape.w;
 const collar=round?k.cylinder(shape.x,shape.y,shape.r+1.7,top,COLLAR,P,24):k.slabOf(k.insetPlan(shape,-1.7),top,COLLAR,P,3);
 const hole=round?k.ring(shape.x,shape.y,shape.r+.15,z,P,24):k.planOutline(k.insetPlan(shape,-.15),z,P,3);
 const column=round?k.cylinder(shape.x,shape.y,shape.r+.15,z,FULL+3,P,24):k.slabOf(k.insetPlan(shape,-.15),z,FULL+3,P,3);
 const body=round?k.cylinder(shape.x,shape.y,shape.r,z,FULL,P,24,.5):k.slabOf(shape,z,FULL,P,3,.5);
 const mark=round?L(k.ring(shape.x,shape.y,shape.r*.45,z+FULL,P,14),{tone:'lo'}):L(k.planOutline(k.insetPlan(shape,2.2),z+FULL,P,2),{tone:'lo'});
 return `<g class="peg" data-peg="${name}">${S(collar,{tone:'mid'})}<path class="well" d="${hole}"/><clipPath id="${id}"><path d="${column.fill}"/></clipPath>`
  +`<g clip-path="url(#${id})"><g class="peg-move">${S(body,{tone,lit,crease:'lo'})}${mark}</g></g></g>`;
};
// Both checks sit at the back and the status in front of them, so no peg hides another.
const pegSet=(prefix,top,s,lit)=>{
 const checks=byDepth([[-11*s,-14*s],[11*s,-14*s]]).map(([x,y])=>peg(`${prefix}-${x<0?'c1':'c2'}`,{x,y,r:5.2*s},top,'hi'));
 return checks.join('')+peg(`${prefix}-st`,{x:-6.5*s,y:6*s,w:13*s,d:13*s,r:1.8*s},top,'hi',lit);
};

// 1. The bench plate: feet, plate, groove, corner screws, a ruler strip along the front and a label plate.
let base=`<path class="iso-halo" d="${k.haloOf(BASE,-BASE_H-FOOT_H,10,P)}"/>`;
for(const [x,y] of byDepth(k.corners(BASE,18)))base+=S(k.cylinder(x,y,7.5,-BASE_H-FOOT_H,1.6,P,24),{tone:'lo'})+S(k.cylinder(x,y,6,-BASE_H-FOOT_H+1.6,FOOT_H-1.6,P,24),{tone:'lo'});
base+=S(k.slabOf(BASE,-BASE_H,BASE_H,P,8,1.4),{tone:'lo',inner:L(k.sideSeam(BASE,-BASE_H+2.5,P,8),{tone:'faint'})});
base+=L(k.planOutline(k.insetPlan(BASE,5),0,P),{tone:'faint'});
for(const [x,y] of k.corners(BASE,11))base+=screw(x,y,0,2.4);
const strip={x:-140,y:BASE.y+BASE.d-17,w:212,d:7,r:1};
base+=S(k.slabOf(strip,0,.7,P,3),{tone:'mid',flat:true});
const ticks=k.topTicks(strip.x+4,strip.x+strip.w-4,4,5,strip.y,.7,[2.4,4.4],P);
base+=L(ticks.minor,{tone:'lo'})+L(ticks.major,{tone:'mid'});
const label={x:92,y:BASE.y+BASE.d-20,w:54,d:12,r:1.5};
base+=S(k.slabOf(label,0,.8,P,4),{tone:'mid',flat:true})+rules(label,.8);
base+=D([at(label.x+2,label.y+2,.8),at(label.x+label.w-2,label.y+label.d-2,.8)],{size:1,tone:'mid'});

// 2. Two rails, held down by clamps, with a stop at each end.
let rails='';
for(const y of RAILS){
 rails+=S(k.slabOf({x:RAIL.from,y,w:RAIL.to-RAIL.from,d:RAIL.d,r:1},0,RAIL.h,P,3,.4),{tone:'mid'});
 rails+=L(k.lineOnTop([RAIL.from,y+RAIL.d/2],[RAIL.to,y+RAIL.d/2],RAIL.h,P),{tone:'faint'});
}
const stop=x=>S(k.slabOf({x:x-3,y:-35,w:6,d:70,r:1.4},0,9,P,3,.5),{tone:'mid',inner:L(k.sideSeam({x:x-3,y:-35,w:6,d:70,r:1.4},6,P,3),{tone:'faint'})})
 +[-30,0,30].map(y=>D([at(x,y,9)],{size:1.1,tone:'mid'})).join('')
 +S(k.cylinder(x,RAILS[0]+RAIL.d/2,2.6,9,2.2,P,16),{tone:'mid'})+S(k.cylinder(x,RAILS[1]+RAIL.d/2,2.6,9,2.2,P,16),{tone:'mid'});

// 3. The stored file: a pedestal, a block with a seam and a lid groove, three pegs, and the contacts a carriage docks on.
const lid=k.insetPlan(BODY,3.5);
let master=S(k.slabOf(PED,0,PED_H,P,4,.5),{tone:'mid'});
for(const [x,y] of k.corners(PED,0).filter(([x,y])=>Math.abs(y)>20).map(([x,y])=>[x*.92,y*.955]))master+=D([at(x,y,PED_H)],{size:.9,tone:'mid'});
master+=S(k.slabOf(BODY,PED_H,TOP-PED_H,P,6,1),{tone:'hi',crease:'lo',inner:L(k.sideSeam(BODY,TOP-4,P,6),{tone:'lo'})+L(k.sideSeam(BODY,PED_H+3,P,6),{tone:'faint'})});
const right=BODY.x+BODY.w,front=BODY.y+BODY.d;
master+=D([-8,0,8].map(y=>at(right,y,14.5)),{size:1.3,tone:'hi'})+D([-8,0,8].map(y=>at(right,y,18)),{size:.8,tone:'mid'});
const tag=[[-12,front,9],[12,front,9],[12,front,16],[-12,front,16]];
master+=L(k.pathOf(tag.map(p=>k.iso(p,P)),true),{tone:'mid'})+[11,13.5].map((z,i)=>L(k.segment([-9,front,z],[i?4:9,front,z],P),{tone:'lo',free:true})).join('');
master+=D([at(-10.5,front,12.5),at(10.5,front,12.5)],{size:.7,tone:'mid'});
master+=L(k.planOutline(lid,TOP,P,5),{tone:'faint'});
for(const [x,y] of k.corners(BODY,5.5))master+=D([at(x,y,TOP)],{size:1,tone:'mid'});
master+=pegSet('m',TOP,1,true);

// 4. A command: a carriage on four bushings with a copy block, a docking head that faces the stored file,
// a lamp that is on while the copy still matches the stored file, and a knurled grip at the outer end.
const carriage=(name,dir)=>{
 const outer=-dir,plate={x:dir>0?-38:-25,y:-31,w:63,d:62,r:3},block={x:-19,y:-19,w:38,d:38,r:3};
 const zb=PLATE_Z+PLATE_H;
 const bushing=(x,y)=>S(k.slabOf({x:x-4.5,y:y-4.5,w:9,d:9,r:2},PLATE_Z,7.5,P,3,.5),{tone:'mid'})+L(k.ring(x,y,2,PLATE_Z+7.5,P,12),{tone:'lo'})+D([at(x,y,PLATE_Z+7.5)],{size:1,tone:'mid'});
 const xs=[plate.x+6,plate.x+plate.w-6].sort((a,b)=>k.depthOf([a,0,0],P)-k.depthOf([b,0,0],P));
 const grip={x:outer*30.5,y:6};
 const knob=S(k.cylinder(grip.x,grip.y,5.6,zb,1.4,P,24),{tone:'mid'})+S(k.cylinder(grip.x,grip.y,4.3,zb+1.4,6.5,P,24,.5),{tone:'mid',inner:L(k.knurl(grip.x,grip.y,4.3,zb+1.4,zb+7.9,20,P,0),{tone:'lo'})})
  +L(k.lineOnTop([grip.x-4.3,grip.y],[grip.x+4.3,grip.y],zb+7.9,P),{tone:'mid'});
 const lampAt={x:outer*30.5,y:-12};
 const lamp=S(k.cylinder(lampAt.x,lampAt.y,4.4,zb,2.4,P,20),{tone:'mid'})+`<circle class="pip" data-pip="${name}" cx="${at(lampAt.x,lampAt.y,zb+2.4)[0].toFixed(1)}" cy="${at(lampAt.x,lampAt.y,zb+2.4)[1].toFixed(1)}" r="2.9"/>`;
 const head={x:dir>0?19:-29,y:-12,w:10,d:24,r:1.5};
 const dock=S(k.slabOf(head,zb+3,7,P,3,.5),{tone:'mid'})+(dir>0?D([-7,0,7].map(y=>at(head.x+head.w,y,zb+6.5)),{size:1.2,tone:'hi'}):'')
  +L(k.lineOnTop([head.x+head.w/2,head.y],[head.x+head.w/2,head.y+head.d],zb+10,P),{tone:'faint'});
 const body=S(k.slabOf(block,zb,BLOCK_H,P,5,.8),{tone:'hi',crease:'lo',inner:L(k.sideSeam(block,zb+BLOCK_H-3.5,P,5),{tone:'lo'})})
  +L(k.planOutline(k.insetPlan(block,2.6),CAR_TOP,P,4),{tone:'faint'})+pegSet(name,CAR_TOP,.86,false);
 let g=S(k.slabOf(plate,PLATE_Z,PLATE_H,P,4,.6),{tone:'mid'})+L(k.planOutline(k.insetPlan(plate,2.2),zb,P,3),{tone:'faint'});
 g+=xs.map(x=>bushing(x,RAILS[0]+RAIL.d/2)).join('');
 const rivets=D(Array.from({length:8},(_,i)=>at(plate.x+14+i*5,plate.y+plate.d-2.2,zb)),{size:.8,tone:'mid'});
 // Far parts first: for the left carriage the grip is behind the block and the head in front of it, and the other way round on the right.
 g+=dir>0?lamp+knob+body+dock:dock+body+lamp+knob;
 g+=rivets+xs.map(x=>bushing(x,RAILS[1]+RAIL.d/2)).join('');
 return `<g class="carriage" data-carriage="${name}" transform="${k.translateAlong(P,[-dir*HOME,0,0])}">${g}</g>`;
};

const ux=k.axisVector(P,[1,0,0]),uz=k.axisVector(P,[0,0,1]);
const spec={ux,uz,home:HOME,dock:DOCK,full:FULL,low:LOW};
const svg=`<svg class="iso-svg" viewBox="0 0 ${W} ${H}" role="img" data-spec='${JSON.stringify(spec,(key,value)=>typeof value==='number'?Math.round(value*1e4)/1e4:value)}' aria-label="A bench with two rails. A block in the middle is the stored file, with two round pegs for its two checks and a square peg for its status. A carriage at each end is one command: it carries its own smaller copy of the three pegs, slides to the block to copy it, and slides back.">`
 +`<g class="bench">${base}${rails}${stop(-RAIL.to+3)}</g>${carriage('a',1)}<g class="master">${master}</g>${carriage('b',-1)}<g class="bench">${stop(RAIL.to-3)}</g></svg>`;
writeFileSync('src/lib/consistency/race.js',`// Generated by scripts/consistency/race.mjs\nexport const raceMarkup=${JSON.stringify(svg)};\n`);
console.log(`Record bench: ${(svg.match(/class="iso-solid/g)||[]).length} solids, ${(svg.match(/<path/g)||[]).length} paths, ${Math.round(svg.length/1024)} kB.`);
if(process.argv.includes('--page')){
 const out=process.argv[process.argv.indexOf('--page')+1];
 const css=`.well{fill:var(--anatomy-shade-0);stroke:var(--anatomy-lo);stroke-width:.6}.pip{fill:#30a46c}`;
 writeFileSync(out,k.pageHtml({title:'Record bench',theme:'light',width:860,body:`<style>${css}</style>`+k.plateHtml({fig:'Fig 1',title:'Two commands, one file',hint:'preview',readout:'',body:svg})}));
}
