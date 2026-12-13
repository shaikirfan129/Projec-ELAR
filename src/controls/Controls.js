import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { KeyboardControls } from './KeyboardControls.js';
import { MouseControls } from './MouseControls.js';
import { TouchControls } from './TouchControls.js';
import { GyroControls } from './GyroControls.js';
import { GamepadControls } from './GamepadControls.js';
import { VRControls } from './VRControls.js';
import { RemoteGyroControls } from './RemoteGyroControls.js';

export class Controls {
  constructor(camera,player,onMessage){
    this.camera=camera;this.player=player;this.onMessage=onMessage;
    this.yaw=0;this.pitch=-.08;this.jumpV=0;this.grounded=true;this.groundY=0;this.terrain=null;this.paused=false;this.lookSensitivity=.006;this.onGyroChanged=()=>{};
    this.keyboard=new KeyboardControls();
    this.mouse=new MouseControls(document.querySelector("#lookArea"),{pointerLock:true});
    this.touch=new TouchControls();
    this.gamepad=new GamepadControls();
    this.gyro=new GyroControls(camera,player,onMessage,()=>{});
    this.remoteGyro=new RemoteGyroControls(camera, message => { this.remoteStatus=message; this.setGyroCameraPriority(this.gyro.enabled || this.remoteGyro.enabled); this.onRemoteStatus?.(message); });
    this.remoteStatus='Not connected';
    this.vr=new VRControls(this.gyro,this.gamepad);
    this.bindButtons();
    this.setGyroCameraPriority(false);
  }
  setTerrain(terrain, spawn){this.terrain=terrain;if(spawn){this.player.position.copy(spawn);this.groundY=spawn.y;this.grounded=true;this.jumpV=0;}this.updateCamera();}
  get gyroOn(){return this.gyro.enabled || this.remoteGyro.enabled;}
  get gamepadSeen(){return this.gamepad.seen;}
  setPaused(v){this.paused=!!v;if(v){this.mouse.consume();this.touch.consumeLook();}}
  setGyroCameraPriority(enabled){
    const manual=!enabled;
    this.mouse.setEnabled(manual);this.touch.setLookEnabled(manual);
  }
  bindButtons(){
    document.querySelector("#gyroBtn").addEventListener("click",async()=>{
      if(this.gyro.enabled)this.gyro.disable();else await this.gyro.enable();
      this.setGyroCameraPriority(this.gyro.enabled);
      document.querySelector("#gyroBtn").textContent=this.gyro.enabled?"Gyro: ON":"Gyro: OFF";
    });
    document.querySelector("#jumpBtn").addEventListener("pointerdown",e=>{e.preventDefault();this.jump();});
  }
  jump(){if(this.grounded){this.jumpV=7;this.grounded=false;}}
  reset(){if(this.terrain){const spawn=this.terrain.findSpawn(new THREE.Vector3(0,0,17.5));this.player.position.copy(spawn);this.groundY=spawn.y;}else{this.player.position.set(0,0,17.5);this.groundY=0;}this.yaw=0;this.pitch=-.08;this.jumpV=0;this.grounded=true;if(this.gyro.enabled)this.gyro.recalibrate();}
  update(dt){
    if(this.paused){this.updateCamera();return;}
    this.gamepad.poll();
    const k=this.keyboard.getMove(),t=this.touch.move,g=this.gamepad.move;
    let x=k.x+t.x+g.x,y=k.y+t.y+g.y;const mag=Math.hypot(x,y);if(mag>1){x/=mag;y/=mag;}
    if(this.keyboard.jumpPressed||this.gamepad.jump)this.jump();
    // Gyro owns camera rotation while active. All other movement inputs remain live.
    if(!this.gyro.enabled && !this.remoteGyro.enabled){
      const md=this.mouse.consume(),td=this.touch.consumeLook();
      const sensitivity=this.mouse.sensitivity;
      this.yaw-=md.x*sensitivity+td.x*this.lookSensitivity+this.gamepad.look.x*.035;
      const invert=this.mouse.invertY?-1:1;
      this.pitch=Math.max(-1.05,Math.min(.65,this.pitch+(md.y*sensitivity+td.y*this.lookSensitivity*.83+this.gamepad.look.y*.035)*invert));
      this.yaw-=g.x*.035;
    }else{this.mouse.consume();this.touch.consumeLook();}
    if(Math.abs(x)+Math.abs(y)>.04){
      const dir=new THREE.Vector3(0,0,-1).applyQuaternion(this.camera.quaternion);dir.y=0;
      if(dir.lengthSq()<.0001)dir.set(0,0,-1);dir.normalize();
      const fx=dir.x,fz=dir.z,rx=-fz,rz=fx;
      const vx=rx*x+fx*y,vz=rz*x+fz*y;
      const distance=5.2*dt;
      const nextX=this.player.position.x+vx*distance;
      const nextZ=this.player.position.z+vz*distance;
      if(this.terrain){
        const ground=this.terrain.sample(nextX,nextZ,this.player.position.y+this.jumpV*dt+2.0);
        const stepUp=ground ? ground.height-this.groundY : Infinity;
        const stepDown=ground ? this.groundY-ground.height : Infinity;
        if(ground && (this.grounded ? (stepUp<=this.terrain.maxStepHeight && stepDown<=this.terrain.maxStepHeight) : true)){
          this.player.position.x=nextX;this.player.position.z=nextZ;
          if(this.grounded){this.groundY=ground.height;this.player.position.y=this.groundY;}
          this.player.rotation.y=Math.atan2(vx,vz);
        }
      }else{
        this.player.position.x=nextX;this.player.position.z=nextZ;
        this.player.rotation.y=Math.atan2(vx,vz);
      }
    }
    if(this.terrain){
      const b=this.terrain.bounds;
      this.player.position.x=THREE.MathUtils.clamp(this.player.position.x,b.min.x,b.max.x);
      this.player.position.z=THREE.MathUtils.clamp(this.player.position.z,b.min.z,b.max.z);
      if(!this.grounded){
        this.player.position.y+=this.jumpV*dt;this.jumpV-=18*dt;
        const landing=this.terrain.sample(this.player.position.x,this.player.position.z,this.player.position.y+1.0);
        if(landing && this.player.position.y<=landing.height){this.player.position.y=landing.height;this.groundY=landing.height;this.jumpV=0;this.grounded=true;}
      }else{
        const support=this.terrain.sample(this.player.position.x,this.player.position.z,this.groundY+2.0);
        if(support){this.groundY=support.height;this.player.position.y=this.groundY;}
      }
    }else if(!this.grounded){
      this.player.position.y+=this.jumpV*dt;this.jumpV-=18*dt;
      if(this.player.position.y<=0){this.player.position.y=0;this.jumpV=0;this.grounded=true;}
    }
    this.updateCamera();
  }
  updateCamera(){
    this.camera.position.set(this.player.position.x,this.player.position.y+1.62,this.player.position.z);
    if (this.remoteGyro.apply()) return;
    if (!this.gyro.apply(this.yaw,this.pitch)) {
      this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch,this.yaw,0,"YXZ"));
    }
  }
  destroy(){this.keyboard.destroy();this.mouse.destroy();this.gyro.destroy();this.remoteGyro.destroy();}
}
