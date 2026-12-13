import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Receives phone orientation over the ELARION WebSocket relay.
// This is deliberately separate from the proven local GyroControls module.
export class RemoteGyroControls {
  constructor(camera, onStatus = () => {}) {
    this.camera = camera;
    this.onStatus = onStatus;
    this.socket = null;
    this.room = '';
    this.connected = false;
    this.phoneReady = false;
    this.latest = null;
    this.calibrated = false;
    this.enabled = false;

    this.deviceEuler = new THREE.Euler();
    this.sensorQuat = new THREE.Quaternion();
    this.screenQuat = new THREE.Quaternion();
    this.worldQuat = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
    this.baseQuat = new THREE.Quaternion();
    this.viewOffset = new THREE.Quaternion();
    this.peerConnection = null;
    this.videoStream = null;
    this.pendingIce = [];
  }

  makeQuaternion(alpha, beta, gamma, screenAngle = 0) {
    const d = Math.PI / 180;
    this.deviceEuler.set(beta * d, alpha * d, -gamma * d, 'YXZ');
    this.sensorQuat.setFromEuler(this.deviceEuler);
    const half = -(screenAngle * d) / 2;
    this.screenQuat.set(0, Math.sin(half), 0, Math.cos(half));
    this.sensorQuat.multiply(this.screenQuat).multiply(this.worldQuat);
    return this.sensorQuat;
  }

  connect(room = this.makeRoom()) {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) {
      this.disconnect();
    }
    this.room = String(room).trim().toUpperCase().slice(0, 8);
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${scheme}//${location.host}/ws`;
    try {
      this.socket = new WebSocket(url);
    } catch {
      this.onStatus('Could not create remote connection.');
      return this.room;
    }

    this.socket.addEventListener('open', () => {
      this.socket.send(JSON.stringify({ type: 'hello', role: 'desktop', room: this.room }));
      this.connected = true;
      this.onStatus(`Waiting for phone · code ${this.room}`);
    });
    this.socket.addEventListener('message', event => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg.type === 'peers') {
        this.phoneReady = !!msg.phone;
        this.enabled = false;
        this.latest = null;
        this.calibrated = false;
        this.onStatus(this.phoneReady ? `Phone connected · code ${this.room}` : `Waiting for phone · code ${this.room}`);
      } else if (msg.type === 'sensor' && msg.room === this.room) {
        if (![msg.alpha, msg.beta, msg.gamma].every(Number.isFinite)) return;
        this.latest = {
          alpha: msg.alpha, beta: msg.beta, gamma: msg.gamma,
          screenAngle: Number.isFinite(msg.screenAngle) ? msg.screenAngle : 0
        };
        if (!this.calibrated) this.calibrate();
      } else if (msg.type === 'calibrate') {
        this.calibrate();
      } else if (msg.type === 'phone-status') {
        this.onStatus(msg.message || 'Phone sensor status updated.');
      } else if (msg.type === 'rtc-answer' && this.peerConnection && msg.sdp) {
        this.peerConnection.setRemoteDescription({type:'answer',sdp:msg.sdp}).then(async () => {
          for (const candidate of this.pendingIce.splice(0)) {
            try { await this.peerConnection.addIceCandidate(candidate); } catch {}
          }
        }).catch(err=>this.onStatus(`Video answer error: ${err.message}`));
      } else if (msg.type === 'rtc-ice' && this.peerConnection && msg.candidate) {
        if (this.peerConnection.remoteDescription) this.peerConnection.addIceCandidate(msg.candidate).catch(()=>{});
        else this.pendingIce.push(msg.candidate);
      }
    });
    this.socket.addEventListener('close', () => {
      this.connected = false;
      this.phoneReady = false;
      this.enabled = false;
      this.calibrated = false;
      this.onStatus('Remote phone disconnected. Manual/local controls restored.');
    });
    this.socket.addEventListener('error', () => this.onStatus('Remote connection error. Check the server and try again.'));
    return this.room;
  }

  makeRoom() {
    return Math.random().toString(36).slice(2, 8).toUpperCase();
  }

  calibrate() {
    if (!this.latest) {
      this.onStatus('Waiting for the phone sensor before calibration.');
      return false;
    }
    this.makeQuaternion(this.latest.alpha, this.latest.beta, this.latest.gamma, this.latest.screenAngle);
    this.baseQuat.copy(this.sensorQuat);
    this.calibrated = true;
    this.enabled = true;
    this.onStatus(`Remote gyro calibrated · code ${this.room}`);
    return true;
  }

  apply() {
    if (!this.enabled || !this.phoneReady || !this.latest || !this.calibrated) return false;
    const v = this.latest;
    this.makeQuaternion(v.alpha, v.beta, v.gamma, v.screenAngle);
    this.viewOffset.copy(this.baseQuat).invert().multiply(this.sensorQuat);
    this.camera.quaternion.copy(this.viewOffset);
    return true;
  }


  async startVideoShare(canvas) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.phoneReady) {
      this.onStatus('Connect the phone first, then start the VR view.');
      return false;
    }
    if (!canvas || typeof canvas.captureStream !== 'function') {
      this.onStatus('This browser cannot capture the game canvas.');
      return false;
    }
    this.stopVideoShare(false);
    this.pendingIce = [];
    try {
      this.videoStream = canvas.captureStream(24);
      this.peerConnection = new RTCPeerConnection({
        iceServers: [{urls:'stun:stun.l.google.com:19302'}]
      });
      this.peerConnection.onicecandidate = event => {
        if (event.candidate) this.socket?.readyState === WebSocket.OPEN &&
          this.socket.send(JSON.stringify({type:'rtc-ice',candidate:event.candidate}));
      };
      this.peerConnection.onconnectionstatechange = () => {
        this.onStatus(`Phone VR video: ${this.peerConnection?.connectionState || 'closed'}`);
      };
      this.videoStream.getTracks().forEach(track=>this.peerConnection.addTrack(track,this.videoStream));
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);
      this.socket.send(JSON.stringify({type:'rtc-offer',sdp:offer.sdp}));
      this.onStatus('Sending live game view to phone…');
      return true;
    } catch (err) {
      this.onStatus(`Could not start phone VR view: ${err.message}`);
      this.stopVideoShare();
      return false;
    }
  }

  stopVideoShare(updateStatus = true) {
    this.pendingIce = [];
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    if (this.videoStream) {
      this.videoStream.getTracks().forEach(track=>track.stop());
      this.videoStream = null;
    this.pendingIce = [];
    }
    if (updateStatus) this.onStatus('Phone VR video stopped.');
  }

  disconnect() {
    this.enabled = false;
    this.phoneReady = false;
    this.calibrated = false;
    this.stopVideoShare(false);
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.connected = false;
    this.onStatus('Remote phone disconnected.');
  }

  destroy() { this.disconnect(); }
}
