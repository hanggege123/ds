// Small pentatonic score and event sounds. All oscillators are local.
export class Sound {
  constructor(enabled){this.on=enabled;this.last={};this.beat=-1}
  unlock(){
    if(!this.on)return;
    try{
      if(!this.ctx){
        const Context=window.AudioContext||window.webkitAudioContext;
        this.ctx=new Context();
        this.master=this.ctx.createGain();this.master.gain.value=.35;
        this.master.connect(this.ctx.destination);
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{}
  }
  toggle(){this.on=!this.on;this.unlock();if(this.master)this.master.gain.value=this.on?.35:0;this.hit('ui')}
  tone(f,len,gain=.18,kind='sine',bend=1,delay=0){
    const c=this.ctx;if(!c||!this.on)return;
    const at=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();
    o.type=kind;o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(f*bend,at+len);
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(gain,at+.008);
    g.gain.exponentialRampToValueAtTime(.0001,at+len);
    o.connect(g);g.connect(this.master);o.start(at);o.stop(at+len+.01);
  }
  music(t,boss){
    const beat=Math.floor(t*(boss?4:3));
    if(beat===this.beat)return;this.beat=beat;
    const base=[146.83,110,130.81,98][Math.floor(beat/16)%4];
    if(!(beat%4))this.tone(104,.35,.35,'sine',.31);
    if(beat%4===2)this.tone(320,.075,.05,'triangle',.4);
    if(!(beat%8))this.tone(base/2,2.65,.28,'triangle');
    const note=[2,0,1.5,2.25,3,0,0,2.67,1.5,0,0,0,2.25,0,1,1.5][beat%16];
    if(note)this.tone(base*note,.83,.092,'triangle',.999);
  }
  hit(type){
    if(!this.on||!this.ctx)return;
    const now=this.ctx.currentTime;
    if(now-(this.last[type]??-1)<(type==='xp'?.18:.07))return;
    this.last[type]=now;
    switch(type){
      case 'cleave':this.tone(445,.12,.075,'triangle',.23);this.tone(125,.085,.09,'sine',.4);break;
      case 'critical':this.tone(1440,.11,.047,'square',.48);this.tone(215,.18,.22,'sine',.14);break;
      case 'heavy':this.tone(210,.32,.35,'triangle',.12);this.tone(775,.2,.064,'sawtooth',.13);break;
      case 'rumble':case 'windup':this.tone(46,.64,.19,'triangle',2.8);break;
      case 'blast':this.tone(129,.35,.25,'triangle',.15);this.tone(80,.32,.09,'sawtooth',.4);break;
      case 'midBoss':case 'midDown':this.tone(108,.85,.32,'triangle',.44);this.tone(330,.87,.16,'sine',.34,.18);break;
      case 'perfect':this.tone(520,.27,.095,'sine',2);this.tone(1318,.41,.09,'sine',1,.09);break;
      case 'greatSeal':this.tone(98,.4,.32,'triangle',.35);this.tone(784,.42,.14,'sine',1.5);break;
      case 'gather':this.tone(440,.24,.095,'sine',2);this.tone(1108,.33,.07,'sine',1,.14);break;
      case 'fever':
        this.tone(95,.42,.27,'triangle',.3);
        [294,440,587,880].forEach((n,i)=>this.tone(n,.35,.1,'triangle',1,.045*i));break;
      case 'feat':case 'record':case 'epic':
        [392,494,587,784,1175].forEach((n,i)=>this.tone(n,.56,.13,'sine',1,.07*i));break;
      case 'forge':this.tone(659,.25,.11);this.tone(988,.45,.12,'sine',1,.105);break;
      case 'ui':this.tone(600,.21,.13,'sine',.85);break;
      case 'sword':this.tone(680,.09,.04,'triangle',.24);break;
      case 'lightning':this.tone(600,.19,.085,'sawtooth',.09);break;
      case 'damage':this.tone(138,.32,.3,'triangle',.15);break;
      case 'seal':this.tone(180,.4,.37,'sine',.25);this.tone(880,.42,.07);break;
      case 'jump':this.tone(170,.13,.065,'triangle',2.85);break;
      case 'doubleJump':this.tone(470,.22,.085,'triangle',2.25);this.tone(940,.2,.05,'sine',1.9,.055);break;
      case 'vault':this.tone(790,.34,.095,'sine',1.92);break;
      case 'land':this.tone(101,.115,.15,'triangle',.36);break;
      case 'dash':this.tone(155,.22,.16,'triangle',4);break;
      case 'xp':this.tone(905,.13,.07,'sine',1.22);break;
      case 'ambush':case 'boss':case 'fury':this.tone(92,1,.17,'sawtooth',.55);break;
      case 'bell':this.tone(740,1.1,.095);this.tone(1102,.65,.06);break;
      case 'awaken':
        this.tone(155,1.25,.44,'triangle',.18);
        [220,330,440,659,880,1320].forEach((f,i)=>this.tone(f,.92,.15,'sine',1.04,.044*i));break;
      case 'charged':case 'unlock':case 'level':case 'heal':case 'won':case 'evolve':[440,659,880,988].forEach((n,i)=>this.tone(n,.51,.16,'sine',1,.08*i));break;
      case 'lost':[330,294,220,146.83].forEach((n,i)=>this.tone(n,1.1,.2,'triangle',1,i*.21));
    }
  }
}
