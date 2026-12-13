const KEY="project-elar-modular-v01.settings";
const DEFAULTS={gyro:false,pointerLock:true,mouseSensitivity:0.0025,lookSensitivity:0.006,invertY:false};
export class SettingsStorage {
  static load(){try{return {...DEFAULTS,...JSON.parse(localStorage.getItem(KEY)||"{}")};}catch{return {...DEFAULTS};}}
  static save(settings){try{localStorage.setItem(KEY,JSON.stringify(settings));}catch{}}
  static defaults(){return {...DEFAULTS};}
}
