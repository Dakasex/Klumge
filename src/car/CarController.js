import * as CANNON from 'cannon-es';

/**
 * Six-degree-of-freedom VAZ-2107 vehicle model.
 * Four independent tyre contact patches apply forces and moments to a dynamic
 * chassis body. Cannon-es integrates translation, pitch, roll and yaw.
 */
export class CarController {
  constructor(carMeshObj, physicsManager, inputController, config = {}) {
    this.meshObj = carMeshObj;
    this.carMesh = carMeshObj.mesh;
    this.carBody = physicsManager.carBody;
    this.input = inputController;
    this.mass = 1000;
    this.maxSpeed = config.maxSpeed ?? 38.3;
    this.maxSteerAngle = config.maxSteerAngle ?? 0.52;
    this.wheelbase = 2.42;
    this.track = 1.42;
    this.wheelRadius = 0.31;
    this.cgHeight = 0.52;
    this.frontBias = 0.52;
    this.peakGrip = config.peakGrip ?? 0.72;
    this.brakeForce = config.maxBrakeForce ?? 10500;
    this.steerRate = 4.2;
    this.currentSteerAngle = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.yawRate = 0;
    this.longitudinalAccel = 0;
    this.lateralAccel = 0;
    this.isDrifting = false;
    this.enabled = true;
    this.gear = 1;
    this.rpm = 900;
    this.shiftTimer = 0;
    this.engineTorque = [[900,105],[1800,118],[2800,125],[3800,123],[4800,112],[5600,94]];
    this.gearRatios = [3.67,2.10,1.36,1.00];
    this.finalDrive = 3.90;
    this._up = new CANNON.Vec3(0,1,0);
    this._forward = new CANNON.Vec3();
    this._right = new CANNON.Vec3();
    this._localPoint = new CANNON.Vec3();
    this._worldPoint = new CANNON.Vec3();
    this._velocityAtPoint = new CANNON.Vec3();
    this._rotVelocity = new CANNON.Vec3();
    this._force = new CANNON.Vec3();
    this._torque = new CANNON.Vec3();
    this.wheelSpecs = [
      {x:-this.track/2,z:-this.wheelbase/2,front:true},
      {x:this.track/2,z:-this.wheelbase/2,front:true},
      {x:-this.track/2,z:this.wheelbase/2,front:false},
      {x:this.track/2,z:this.wheelbase/2,front:false}
    ];
  }

  syncVisual() {\n    if (!this.carBody || !this.carMesh) return;\n    this.carMesh.position.copy(this.carBody.position);\n    this.carMesh.quaternion.copy(this.carBody.quaternion);\n  }\n\n  _torqueAt(rpm) {
    const c=this.engineTorque;
    if(rpm<=c[0][0])return c[0][1];
    for(let i=1;i<c.length;i++){
      if(rpm<=c[i][0]){
        const t=(rpm-c[i-1][0])/(c[i][0]-c[i-1][0]);
        return c[i-1][1]+(c[i][1]-c[i-1][1])*t;
      }
    }
    return c[c.length-1][1];
  }

  update(dt, boostMultiplier=1, accelMultiplier=1) {
    const body=this.carBody;
    if(!body)return;
    dt=Math.min(Math.max(dt||0,0),1/30);
    if(dt<=0)return;
    const keys=this.input.keys;
    const throttle=this.enabled&&keys.forward?1:0;
    const brake=this.enabled&&keys.backward?1:0;
    const handbrake=this.enabled&&keys.drift;
    const steer=(keys.left?1:0)-(keys.right?1:0);
    const speed=body.velocity.length();
    const steerLock=this.maxSteerAngle*(1-0.48*Math.min(speed/40,1));
    const steerTarget=steer*steerLock;
    const blend=1-Math.exp(-this.steerRate*dt);
    this.currentSteerAngle+=(steerTarget-this.currentSteerAngle)*blend;
    if(this.meshObj.frontLeftPivot)this.meshObj.frontLeftPivot.rotation.y=this.currentSteerAngle;
    if(this.meshObj.frontRightPivot)this.meshObj.frontRightPivot.rotation.y=this.currentSteerAngle;

    const forward=body.quaternion.vmult(new CANNON.Vec3(0,0,-1));
    const right=body.quaternion.vmult(new CANNON.Vec3(1,0,0));
    const u=body.velocity.dot(forward);
    const v=body.velocity.dot(right);
    this.forwardSpeed=u;
    this.lateralSpeed=v;
    this.yawRate=body.angularVelocity.y;

    const ratio=this.gearRatios[this.gear-1]*this.finalDrive;
    this.rpm=Math.max(900,Math.abs(u)/this.wheelRadius*ratio*60/(2*Math.PI));
    if(this.shiftTimer>0)this.shiftTimer=Math.max(0,this.shiftTimer-dt);
    if(this.shiftTimer===0&&throttle&&this.rpm>5200&&this.gear<4){this.gear++;this.shiftTimer=.24;}
    else if(this.shiftTimer===0&&this.rpm<1750&&this.gear>1){this.gear--;this.shiftTimer=.2;}
    const activeRatio=this.gearRatios[this.gear-1]*this.finalDrive;
    const engineForce=this.shiftTimer>0?0:
      this._torqueAt(Math.min(this.rpm,5600))*activeRatio*.82/this.wheelRadius*
      throttle*Math.min(1.15,Math.max(1,accelMultiplier||1))*Math.max(1,boostMultiplier||1);
    const brakeTotal=brake*this.brakeForce;
    const baseLoads=[this.mass*9.81*this.frontBias/2,this.mass*9.81*this.frontBias/2,
      this.mass*9.81*(1-this.frontBias)/2,this.mass*9.81*(1-this.frontBias)/2];
    let slipSum=0;
    let totalLong=0,totalLat=0;

    for(let i=0;i<4;i++){
      const wheel=this.wheelSpecs[i];
      this._localPoint.set(wheel.x,-.28,wheel.z);
      body.quaternion.vmult(this._localPoint,this._worldPoint);
      this._velocityAtPoint.setZero();
      body.angularVelocity.cross(this._worldPoint,this._rotVelocity);
      this._velocityAtPoint.copy(body.velocity).vadd(this._rotVelocity,this._velocityAtPoint);
      const steerAngle=wheel.front?this.currentSteerAngle:0;
      const cs=Math.cos(steerAngle),sn=Math.sin(steerAngle);
      const localForward=cs*this._velocityAtPoint.dot(forward)+sn*this._velocityAtPoint.dot(right);
      const localLateral=-sn*this._velocityAtPoint.dot(forward)+cs*this._velocityAtPoint.dot(right);
      const slipAngle=Math.atan2(localLateral,Math.max(Math.abs(localForward),2));
      const load=baseLoads[i];
      const grip=this.peakGrip*((handbrake && !wheel.front) ? 0.48 : 1);
      const maxForce=grip*load;
      let fx=wheel.front?0:engineForce/2;
      if(brakeTotal>0)fx-=Math.sign(localForward||1)*brakeTotal*.25;
      // Smooth saturating tyre curve: no discontinuous grip snap at the limit.
      let fy=-Math.tanh(slipAngle*5.2)*maxForce;
      const combined=Math.hypot(fx,fy);
      if(combined>maxForce){const s=maxForce/combined;fx*=s;fy*=s;}
      const worldF=new CANNON.Vec3(
        forward.x*(fx*cs-fy*sn)+right.x*(fx*sn+fy*cs),
        0,
        forward.z*(fx*cs-fy*sn)+right.z*(fx*sn+fy*cs)
      );
      body.applyForce(worldF,this._worldPoint);
      totalLong+=fx;
      totalLat+=fy;
      slipSum+=Math.abs(slipAngle);
    }

    // Rolling resistance and aerodynamic drag; natural body inertia remains intact.
    const drag=16+0.42*speed*speed;
    const dragForce=new CANNON.Vec3(-body.velocity.x*drag/Math.max(speed,.1),0,-body.velocity.z*drag/Math.max(speed,.1));
    body.applyForce(dragForce,new CANNON.Vec3(0,0,0));
    if(!throttle&&Math.abs(u)>.1){
      const engineBrake=Math.min(480,Math.abs(u)*65);
      body.applyForce(new CANNON.Vec3(-forward.x*Math.sign(u)*engineBrake,0,-forward.z*Math.sign(u)*engineBrake),new CANNON.Vec3(0,0,0));
    }
    if(!this.enabled&&speed<.25){body.velocity.setZero();body.angularVelocity.scale(.1,body.angularVelocity);}
    this.longitudinalAccel=totalLong/this.mass;
    this.lateralAccel=totalLat/this.mass;
    this.isDrifting=speed>4&&(slipSum/4>.19||handbrake);
    const wheelDelta=(u/this.wheelRadius)*dt;
    if(this.meshObj.wheels)for(const wheel of this.meshObj.wheels)wheel.rotation.x+=wheelDelta;
    this.carMesh.position.copy(body.position);
    this.carMesh.quaternion.copy(body.quaternion);
  }
}
