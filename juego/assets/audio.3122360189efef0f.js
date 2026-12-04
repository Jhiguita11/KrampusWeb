/* Original procedural soundtrack. All audio is generated on this device. */
class WinterAudio {
  constructor(){this.volume=.7;this.enabled=false;this.ctx=null;this.master=null;this.notes=new Set();this.step=0;this.bell=0;this.music=0;this.beat=0;}
  async enable(value){
    try{
      if(value&&!this.ctx){const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return false;this.ctx=new Context();this.master=this.ctx.createGain();this.master.gain.value=.55*this.volume;this.master.connect(this.ctx.destination);this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate*.075,this.ctx.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);}
      if(value)await this.ctx.resume();this.enabled=value;this.master?.gain.setValueAtTime(value ? .55*this.volume : 0,this.ctx.currentTime);if(!value)this.stop();return this.enabled;
    }catch{this.enabled=false;return false;}
  }
  setVolume(value){this.volume=Math.max(0,Math.min(1,Number(value)||0));if(this.master)this.master.gain.setValueAtTime(this.enabled ? .55*this.volume : 0,this.ctx.currentTime);}
  track(node){this.notes.add(node);node.onended=()=>{this.notes.delete(node);node.disconnect()};return node;}
  note(f,d=.2,volume=.1,type='sine',delay=0){if(!this.enabled)return;const at=this.ctx.currentTime+delay,o=this.track(this.ctx.createOscillator()),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,at);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(volume,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+d);o.connect(g);g.connect(this.master);o.start(at);o.stop(at+d+.01);o.onended=()=>{this.notes.delete(o);o.disconnect();g.disconnect()};}
  foot(){if(!this.enabled)return;const n=this.track(this.ctx.createBufferSource()),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();n.buffer=this.noise;f.type='lowpass';f.frequency.value=1700;g.gain.value=.11;n.connect(f);f.connect(g);g.connect(this.master);n.start();n.onended=()=>{this.notes.delete(n);n.disconnect();f.disconnect();g.disconnect()};}
  tick(dt,{danger,speed,grounded}){if(!this.enabled)return;this.step-=dt;this.bell-=dt;this.music-=dt;if(this.step<=0){this.step=Math.PI/Math.max(9,Math.min(14,speed/55+4));if(grounded)this.foot()}if(this.bell<=0){this.bell=1.7-Math.min(2.9,danger)*.43;this.note(660,.3,.025+danger*.014);this.note(990,.2,.016+danger*.008,'sine',.075)}if(this.music<=0){this.music=.36;const tune=[220,0,330,261.63,246.94,0,329.63,293.66,220,0,392,329.63,293.66,246.94,196,0];const f=tune[this.beat++%tune.length];if(f)this.note(f,.55,.023,'triangle');}}
  // Gruñido grave de Krampus (dos sierras desafinadas con trémolo), igual que en la página de la bolsa
  growl(dur=1.3){if(!this.enabled)return;const c=this.ctx,t=c.currentTime,o=c.createOscillator(),o2=c.createOscillator(),f=c.createBiquadFilter(),trem=c.createGain(),lfo=c.createOscillator(),amt=c.createGain(),g=c.createGain();o.type=o2.type='sawtooth';o.frequency.setValueAtTime(62,t);o.frequency.linearRampToValueAtTime(48,t+dur);o2.frequency.setValueAtTime(64.5,t);o2.frequency.linearRampToValueAtTime(50,t+dur);f.type='lowpass';f.frequency.value=380;f.Q.value=4;lfo.frequency.value=23;amt.gain.value=.5;trem.gain.value=.5;lfo.connect(amt);amt.connect(trem.gain);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.42,t+.2);g.gain.setValueAtTime(.42,t+dur-.4);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(f);o2.connect(f);f.connect(trem);trem.connect(g);g.connect(this.master);for(const n of [o,o2,lfo]){this.track(n);n.start(t);n.stop(t+dur+.05)}}
  // La cadena: eslabones que chocan y un latigazo
  chain(lash=false){if(!this.enabled)return;for(let i=0;i<(lash?5:3);i++){const d=i*(.03+Math.random()*.03);this.note(2400+Math.random()*2600,.1,.035,'sine',d)}if(lash){const c=this.ctx,n=this.track(c.createBufferSource()),f=c.createBiquadFilter(),g=c.createGain();n.buffer=this.noise;n.playbackRate.value=.6;f.type='bandpass';f.frequency.setValueAtTime(900,c.currentTime);f.frequency.exponentialRampToValueAtTime(4000,c.currentTime+.12);g.gain.value=.5;n.connect(f);f.connect(g);g.connect(this.master);n.start()}}
  celebrate(){[523.25,659.25,783.99,1046.5].forEach((n,i)=>this.note(n,.5,.09,'sine',i*.13));}
  stop(){for(const n of this.notes){try{n.stop()}catch{}}this.notes.clear();this.step=0;this.bell=.25;this.music=.15;}
}

