export class InputController {
  constructor() {
    this.keys = { forward:false, backward:false, left:false, right:false, drift:false, nitro:false };
    this.onKeyDown=this.onKeyDown.bind(this);
    this.onKeyUp=this.onKeyUp.bind(this);
    window.addEventListener('keydown',this.onKeyDown);
    window.addEventListener('keyup',this.onKeyUp);
    this.wheel=document.getElementById('touch-wheel');
    this.wheelPointer=null;
    this.wheelAngle=0;
    this.lastPointerAngle=0;
    this.touchButtons=[];
    this.releaseAll = () => {
      for (const { key } of this.touchButtons) this.keys[key] = false;
      this.wheelPointer = null;
      this.wheelAngle = 0;
      this.keys.left = false;
      this.keys.right = false;
      if (this.wheel) this.wheel.style.transform = 'rotate(0deg)';
    };
    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    if(this.wheel){
      this.wheel.addEventListener('pointerdown',e=>{
        this.wheelPointer=e.pointerId;
        this.lastPointerAngle=this.pointerAngle(e);
        this.wheel.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      this.wheel.addEventListener('pointermove',e=>{
        if(e.pointerId!==this.wheelPointer)return;
        const a=this.pointerAngle(e);
        let d=a-this.lastPointerAngle;
        if(d>Math.PI)d-=Math.PI*2;
        if(d< -Math.PI)d+=Math.PI*2;
        this.lastPointerAngle=a;
        this.wheelAngle=Math.max(-2.2,Math.min(2.2,this.wheelAngle+d));
        this.wheel.style.transform='rotate('+(-this.wheelAngle*180/Math.PI)+'deg)';
        this.updateSteer();
      });
      const release=e=>{if(e.pointerId!==this.wheelPointer)return;this.wheelPointer=null;};
      this.wheel.addEventListener('pointerup',release);
      this.wheel.addEventListener('pointercancel',release);
    }
    document.querySelectorAll('[data-control]').forEach(button=>{
      const key=button.dataset.control;
      const down=e=>{
        if(e.cancelable)e.preventDefault();
        this.keys[key]=true;
        if(button.setPointerCapture && e.pointerId !== undefined) button.setPointerCapture(e.pointerId);
      };
      const up=e=>{if(e&&e.cancelable)e.preventDefault();this.keys[key]=false;};
      button.addEventListener('pointerdown',down);
      ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>button.addEventListener(ev,up));
      this.touchButtons.push({button,key,up});
    });
  }
  pointerAngle(e){
    const r=this.wheel.getBoundingClientRect();
    return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2);
  }
  updateSteer(){
    const v=this.wheelAngle/2.2;
    this.keys.left=v<-.12;
    this.keys.right=v>.12;
  }
  update(dt){
    if(this.wheel&&!this.wheelPointer){
      this.wheelAngle*=Math.exp(-3.2*dt);
      if(Math.abs(this.wheelAngle)<.012)this.wheelAngle=0;
      this.wheel.style.transform='rotate('+(-this.wheelAngle*180/Math.PI)+'deg)';
      this.updateSteer();
    }
  }
  onKeyDown(e){
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    switch(e.code){
      case 'KeyW':case 'ArrowUp':this.keys.forward=true;break;
      case 'KeyS':case 'ArrowDown':this.keys.backward=true;break;
      case 'KeyA':case 'ArrowLeft':this.keys.left=true;break;
      case 'KeyD':case 'ArrowRight':this.keys.right=true;break;
      case 'Space':this.keys.drift=true;e.preventDefault();break;
      case 'ShiftLeft':case 'ShiftRight':case 'KeyN':this.keys.nitro=true;break;
    }
  }
  onKeyUp(e){
    switch(e.code){
      case 'KeyW':case 'ArrowUp':this.keys.forward=false;break;
      case 'KeyS':case 'ArrowDown':this.keys.backward=false;break;
      case 'KeyA':case 'ArrowLeft':if(!this.wheelPointer)this.keys.left=false;break;
      case 'KeyD':case 'ArrowRight':if(!this.wheelPointer)this.keys.right=false;break;
      case 'Space':this.keys.drift=false;break;
      case 'ShiftLeft':case 'ShiftRight':case 'KeyN':this.keys.nitro=false;break;
    }
  }
  destroy(){
    window.removeEventListener('keydown',this.onKeyDown);
    window.removeEventListener('keyup',this.onKeyUp);
    window.removeEventListener('blur',this.releaseAll);
  }
}