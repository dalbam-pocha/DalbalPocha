import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Vector3} from 'three';
import {loadActors,createActor,poseActor} from '../src/actor.js';

test('the toast holds the glass upright past the chest, and the sip reaches the face',async()=>{
 // Three's file loader emits this browser event even for an in-memory GLB.
 globalThis.ProgressEvent??=class extends Event{constructor(type,init){super(type);Object.assign(this,init);}};
 const bytes=await readFile(new URL('../client/assets/jelly.glb',import.meta.url));
 await loadActors('data:model/gltf-binary;base64,'+bytes.toString('base64'));
 for(const yaw of [0,2.3]){
  const actor=createActor(0);
  function hold(pose){
   for(let i=0;i<65;i++)poseActor(actor,{pose,seat:0,mode:'idle',x:1,z:-2,yaw,glass:'dal'},1/60,i/60);
   const shoulder=actor.b.RArm.getWorldPosition(new Vector3());
   const elbow=actor.b.RForearm.getWorldPosition(new Vector3());
   const wrist=actor.b.RHand.getWorldPosition(new Vector3());
   const base=actor.cup.getWorldPosition(new Vector3()),rim=actor.cup.localToWorld(new Vector3(0,.12,0));
   const mouth=actor.b.Head.localToWorld(new Vector3(0,.15,.27));
   return {forward:actor.root.worldToLocal(base.clone()).z-actor.root.worldToLocal(shoulder.clone()).z,
    upright:rim.clone().sub(base).normalize().y,mouth:rim.distanceTo(mouth),
    extension:wrist.distanceTo(shoulder)/(elbow.distanceTo(shoulder)+wrist.distanceTo(elbow))};
  }
  const toast=hold('cheers'),sip=hold('drink');
  assert.ok(actor.cup.visible);
  assert.ok(toast.forward>.48&&toast.extension>.92,JSON.stringify(toast));
  assert.ok(toast.upright>.98&&toast.mouth>.34,JSON.stringify(toast));
  assert.ok(sip.mouth<toast.mouth-.16&&sip.upright<.8,JSON.stringify({toast,sip}));
 }
});
