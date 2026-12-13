export class TouchControls {
  constructor() {
    this.move = { x: 0, y: 0 };
    this.lookDelta = { x: 0, y: 0 };
    this.lookEnabled = true;
    const pad = document.querySelector("#leftPad"), stick = document.querySelector("#stick");
    let pointer = null;
    const padMove = e => {
      const r = pad.getBoundingClientRect(), dx0=e.clientX-(r.left+r.width/2), dy0=e.clientY-(r.top+r.height/2);
      let dx=dx0,dy=dy0,len=Math.hypot(dx,dy),max=42;
      if(len>max){dx=dx/len*max;dy=dy/len*max;}
      stick.style.transform=`translate(${dx}px,${dy}px)`;
      this.move.x=dx/max; this.move.y=-dy/max;
    };
    pad.addEventListener("pointerdown",e=>{pointer=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e);});
    pad.addEventListener("pointermove",e=>{if(e.pointerId===pointer)padMove(e);});
    const end=e=>{if(e.pointerId===pointer){pointer=null;this.move.x=this.move.y=0;stick.style.transform="translate(0,0)";}};
    pad.addEventListener("pointerup",end); pad.addEventListener("pointercancel",end);
    this.lookArea=document.querySelector("#lookArea");
    let lookPointer=null,lastX=0,lastY=0;
    this.lookArea.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch"||!this.lookEnabled)return;lookPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;this.lookArea.setPointerCapture(e.pointerId);});
    this.lookArea.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"||!this.lookEnabled||e.pointerId!==lookPointer)return;this.lookDelta.x+=e.clientX-lastX;this.lookDelta.y+=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;});
    const lookEnd=e=>{if(e.pointerId===lookPointer)lookPointer=null;};
    this.lookArea.addEventListener("pointerup",lookEnd);this.lookArea.addEventListener("pointercancel",lookEnd);
  }
  consumeLook(){const d={...this.lookDelta};this.lookDelta.x=this.lookDelta.y=0;return d;}
  setLookEnabled(v){this.lookEnabled=!!v;if(!v)this.consumeLook();}
}
