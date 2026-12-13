import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export class GyroControls {
  constructor(camera, player, onMessage, onState) {
    this.camera=camera; this.player=player; this.onMessage=onMessage; this.onState=onState||(()=>{});
    this.enabled=false; this.latest={alpha:null,beta:null,gamma:null}; this.calibrated=false;
    this.deviceEuler=new THREE.Euler(); this.screenQuat=new THREE.Quaternion();
    this.worldQuat=new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2);
    this.sensorQuat=new THREE.Quaternion(); this.baseQuat=new THREE.Quaternion();
    this.viewOffset=new THREE.Quaternion(); this.manualEuler=new THREE.Euler(0,0,0,'YXZ');
    this.manualQuat=new THREE.Quaternion();
    this.onOrientation=this.onOrientation.bind(this);
    this.onScreenChange=()=>{this.calibrated=false;};
    window.addEventListener('orientationchange',this.onScreenChange);
  }
  getScreenAngle(){if(screen.orientation&&Number.isFinite(screen.orientation.angle))return screen.orientation.angle;return Number.isFinite(window.orientation)?window.orientation:0;}
  makeDeviceQuaternion(a,b,g,angle){
    const d=Math.PI/180;this.deviceEuler.set(b*d,a*d,-g*d,'YXZ');this.sensorQuat.setFromEuler(this.deviceEuler);
    const half=-(angle*d)/2;this.screenQuat.set(0,Math.sin(half),0,Math.cos(half));
    this.sensorQuat.multiply(this.screenQuat).multiply(this.worldQuat);
  }
  onOrientation(e){
    if(e.alpha==null||e.beta==null||e.gamma==null)return;
    this.latest={alpha:e.alpha,beta:e.beta,gamma:e.gamma};
    if(!this.calibrated){this.makeDeviceQuaternion(e.alpha,e.beta,e.gamma,this.getScreenAngle());this.baseQuat.copy(this.sensorQuat);this.calibrated=true;}
  }
  async enable(){
    try{
      if(!('DeviceOrientationEvent'in window)){this.onMessage('This browser does not expose device orientation.');return false;}
      if(typeof DeviceOrientationEvent.requestPermission==='function'){
        const p=await DeviceOrientationEvent.requestPermission();if(p!=='granted'){this.onMessage('Motion permission was not granted.');return false;}
      }
      window.removeEventListener('deviceorientation',this.onOrientation,true);
      window.addEventListener('deviceorientation',this.onOrientation,true);
      this.enabled=true;this.calibrated=false;this.onState(true);
      this.onMessage('Gyro enabled. Face forward, then use Reset View to recalibrate.');
      return true;
    }catch{this.onMessage('Could not enable gyro.');return false;}
  }
  disable(){
    window.removeEventListener('deviceorientation',this.onOrientation,true);
    this.enabled=false;this.calibrated=false;this.onState(false);this.onMessage('Gyro off. Manual camera look is available.');
  }
  toggle(){return this.enabled?(this.disable(),Promise.resolve(false)):this.enable();}
  recalibrate(){
    if(this.latest.alpha===null){this.onMessage('No sensor reading yet. Enable gyro and move the phone first.');return;}
    this.makeDeviceQuaternion(this.latest.alpha,this.latest.beta,this.latest.gamma,this.getScreenAngle());
    this.baseQuat.copy(this.sensorQuat);this.calibrated=true;this.onMessage('View recalibrated. Current direction is forward.');
  }
  apply(yaw,pitch){
    if(!this.enabled||!this.calibrated)return false;
    const l=this.latest;if(l.alpha===null)return false;
    this.makeDeviceQuaternion(l.alpha,l.beta,l.gamma,this.getScreenAngle());
    this.viewOffset.copy(this.baseQuat).invert().multiply(this.sensorQuat);
    this.manualEuler.set(pitch,yaw,0,'YXZ');this.manualQuat.setFromEuler(this.manualEuler);
    this.camera.quaternion.copy(this.viewOffset).premultiply(this.manualQuat);
    return true;
  }
  destroy(){this.disable();window.removeEventListener('orientationchange',this.onScreenChange);}
}
