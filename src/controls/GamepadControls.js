export class GamepadControls {
  constructor(){this.seen=false;this.move={x:0,y:0};this.look={x:0,y:0};this.jump=false;}
  poll(){
    this.move={x:0,y:0};this.look={x:0,y:0};this.jump=false;
    const pads=navigator.getGamepads?navigator.getGamepads():[];
    const gp=Array.from(pads).find(p=>p&&p.connected);if(!gp)return;
    this.seen=true;const a=gp.axes||[];
    if(Math.hypot(a[0]||0,a[1]||0)>.16)this.move={x:a[0]||0,y:-(a[1]||0)};
    if(Math.hypot(a[2]||0,a[3]||0)>.18)this.look={x:a[2]||0,y:a[3]||0};
    this.jump=!!gp.buttons?.[0]?.pressed;
  }
}
