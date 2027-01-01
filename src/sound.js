// All sound is generated here with Web Audio, so there are no recordings to load.
export const voice=name=>/^locomotive-[abc]$/.test(name)?'steam':name.startsWith('diesel')?'diesel':name.startsWith('tram')?'tram':'electric'
const pitch=n=>440*2**((n-69)/12)
const musicKey='pine-valley-music'
const beat=60/76, softly=.45
// A slow four-chord loop with a sparse melody on top.
const chords=[[43,59,62,66],[40,59,62,67],[48,60,64,67],[50,57,62,66]]
const scale=[67,69,71,74,76,79,81,83]

export class Sound {
  constructor(){
    this.on=true
    this.music=true
    try{this.music=localStorage.getItem(musicKey)!=='off'}catch{}
    this.speed=0
    this.level=0
    this.idle=0
  }
  // Browsers only allow sound after a click, tap or key press.
  wake(ctx){
    if(this.ctx){
      if(this.ctx.state==='suspended'&&!globalThis.document?.hidden)this.ctx.resume()
      return
    }
    if(!ctx&&!globalThis.AudioContext)return
    ctx??=new AudioContext()
    this.ctx=ctx
    this.master=this.bus(this.on?.9:0,null)
    const limiter=ctx.createDynamicsCompressor()
    this.master.connect(limiter).connect(ctx.destination)
    this.effects=this.bus(1)
    this.tune=this.bus(this.music?softly:0)
    this.train=this.bus(0)
    const echo=ctx.createDelay(1),repeat=ctx.createGain()
    echo.delayTime.value=beat*.75
    repeat.gain.value=.28
    this.echo=echo
    echo.connect(repeat).connect(echo)
    echo.connect(this.tune)
    this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.motors={
      diesel:this.motor([['sawtooth',74],['sawtooth',111.500],['square',37]],440,.11,11),
      tram:this.motor([['triangle',150],['triangle',226]],1100,.09,0)
    }
    this.wind=this.filtered('bandpass',520,.5,0)
    this.shower=this.filtered('highpass',1400,.3,0,this.effects)
    this.bar=ctx.currentTime+.15
    this.chord=0
    this.seed=11
  }
  bus(level,to=this.master){
    const g=this.ctx.createGain()
    g.gain.value=level
    if(to)g.connect(to)
    return g
  }
  filtered(type,frequency,q,level,to=this.train){
    const source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),gain=this.bus(level,to)
    source.buffer=this.noise
    source.loop=true
    filter.type=type
    filter.frequency.value=frequency
    filter.Q.value=q
    source.connect(filter).connect(gain)
    source.start()
    return {gain,filter}
  }
  motor(parts,cutoff,loud,throb){
    const {ctx}=this,filter=ctx.createBiquadFilter(),gain=this.bus(0,this.train)
    filter.type='lowpass'
    filter.frequency.value=cutoff
    const pulse=this.bus(1,gain)
    filter.connect(pulse)
    let beatOsc=null
    if(throb){
      const depth=this.bus(.4,null)
      beatOsc=ctx.createOscillator()
      beatOsc.frequency.value=throb
      beatOsc.connect(depth).connect(pulse.gain)
      beatOsc.start()
    }
    const notes=parts.map(([type,hz])=>{
      const osc=ctx.createOscillator(),part=this.bus(1/parts.length,filter)
      osc.type=type
      osc.frequency.value=hz
      osc.connect(part)
      osc.start()
      return [osc,hz]
    })
    return {gain,notes,loud,throb,beatOsc}
  }
  toggle(){
    this.on=!this.on
    if(this.ctx)this.master.gain.setTargetAtTime(this.on?.9:0,this.ctx.currentTime,.05)
    return this.on
  }
  toggleMusic(){
    this.music=!this.music
    try{localStorage.setItem(musicKey,this.music?'on':'off')}catch{}
    if(this.ctx)this.tune.gain.setTargetAtTime(this.music?softly:0,this.ctx.currentTime,.3)
    return this.music
  }
  tone(hz,length=.09,finish=hz){
    if(this.ctx)this.note('sine',hz,this.ctx.currentTime,length,.09,this.effects,{attack:.01,finish})
  }
  note(type,hz,start,length,loud,to,{attack=.02,finish=hz,hold=0}={}){
    const osc=this.ctx.createOscillator(),gain=this.bus(0,to)
    osc.type=type
    osc.frequency.setValueAtTime(hz,start)
    if(finish!==hz)osc.frequency.exponentialRampToValueAtTime(finish,start+length)
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.exponentialRampToValueAtTime(loud,start+attack)
    if(hold)gain.gain.setValueAtTime(loud,start+attack+hold)
    gain.gain.exponentialRampToValueAtTime(.0001,start+length)
    osc.connect(gain)
    osc.start(start)
    osc.stop(start+length+.02)
    return osc
  }
  burst(start,length,frequency,loud,to,q=1){
    const source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),gain=this.bus(0,to)
    source.buffer=this.noise
    filter.type='bandpass'
    filter.frequency.value=frequency
    filter.Q.value=q
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.exponentialRampToValueAtTime(loud,start+.012)
    gain.gain.exponentialRampToValueAtTime(.0001,start+length)
    source.connect(filter).connect(gain)
    source.start(start,Math.random()*1.5,length+.05)
  }
  // A guard's pea whistle: a high note with a fast flutter.
  whistle(){
    if(!this.ctx)return
    const now=this.ctx.currentTime+.01
    for(const [at,length] of [[0,.16],[.22,.5]])for(let t=0;t<length;t+=.035)
      this.note('sine',t/.035%2<1?2850:2550,now+at+t,.045,.075,this.effects,{attack:.006})
  }
  // The block bell that says a train is on its way.
  bell(rate=1){
    if(!this.ctx)return
    const now=this.ctx.currentTime+.01
    for(const at of [0,.26])for(const [hz,loud] of [[1320,.07],[3550,.025]])this.note('sine',hz*rate,now+at,.55,loud,this.effects,{attack:.003})
  }
  quack(){
    if(!this.ctx)return
    const now=this.ctx.currentTime+.01
    for(const at of [0,.2,.5])this.note('sawtooth',430,now+at,.13,.035,this.effects,{attack:.012,finish:290})
  }
  chime(){
    if(!this.ctx)return
    const now=this.ctx.currentTime+.01
    ;[659,523,784].forEach((hz,i)=>this.note('triangle',hz,now+i*.24,.7,.08,this.effects,{attack:.01}))
  }
  // Reads an announcement with a voice installed on this computer, if there is one.
  say(text){
    const speech=globalThis.speechSynthesis
    if(!speech||!this.on)return
    const local=speech.getVoices().filter(v=>v.localService&&v.lang.startsWith('en'))
    const voice=local.find(v=>v.lang==='en-GB')??local[0]
    if(!voice)return
    speech.cancel()
    const line=new SpeechSynthesisUtterance(text)
    Object.assign(line,{voice,lang:voice.lang,rate:.95,volume:.75})
    clearTimeout(this.speaking)
    this.speaking=setTimeout(()=>{if(this.on)speech.speak(line)},750)
  }
  hush(){
    clearTimeout(this.speaking)
    globalThis.speechSynthesis?.cancel()
  }
  horn(kind,loud=1){
    if(!this.ctx)return
    const now=this.ctx.currentTime+.02,to=this.bus(loud*1.6,this.effects)
    if(kind==='tram'){
      for(const at of [0,.24])for(const [hz,v] of [[1180,.13],[2490,.05],[3530,.025]])this.note('sine',hz,now+at,.7,v,to,{attack:.004})
      return
    }
    const blasts=kind==='steam'?[[0,.38],[.5,1.15]]:kind==='diesel'?[[0,.55],[.7,1.1]]:[[0,.42],[.42,.75]]
    blasts.forEach(([at,length],i)=>{
      const start=now+at,shape={attack:.05,hold:length*.6}
      if(kind==='steam'){
        for(const hz of [523,659,784,988])this.note('triangle',hz*.94,start,length,.055,to,{...shape,finish:hz})
        this.burst(start,length,2100,.05,to,.7)
      }else if(kind==='diesel'){
        const filter=this.ctx.createBiquadFilter()
        filter.type='lowpass'
        filter.frequency.value=1500
        filter.connect(to)
        for(const hz of [277,349,415,554])this.note('sawtooth',hz,start,length,.05,filter,shape)
      }else for(const hz of i?[392,494]:[494,622])this.note('triangle',hz,start,length,.1,to,shape)
    })
  }
  // Called every frame with the train to listen to, or null when none is running.
  update(dt,focus){
    const {ctx}=this
    if(!ctx||ctx.state!=='running')return
    this.play()
    this.shower.gain.gain.setTargetAtTime((this.rain??0)*.035,ctx.currentTime,.6)
    const now=ctx.currentTime,kind=focus?.kind
    if(kind)this.kind=kind
    const wanted=focus?.moving?1:0
    // Pull away and slow down gradually.
    this.speed+=(wanted-this.speed)*(1-Math.exp(-dt*(wanted?1.6:3)))
    this.train.gain.setTargetAtTime(focus?.level??0,now,.12)
    for(const [name,motor] of Object.entries(this.motors)){
      const live=focus&&kind===name
      motor.gain.gain.setTargetAtTime(live?motor.loud*(.4+.6*this.speed):0,now,.1)
      for(const [osc,hz] of motor.notes)osc.frequency.setTargetAtTime(hz*(name==='diesel'?1+.4*this.speed:.55+.9*this.speed),now,.12)
      motor.beatOsc?.frequency.setTargetAtTime(motor.throb*(1+.9*this.speed),now,.12)
    }
    // Electric trains have no motor hum, only rushing air and wheels.
    const breath=kind==='steam'?.035:0,rush=kind==='electric'?.16:.05
    this.wind.gain.gain.setTargetAtTime(focus?breath+rush*this.speed:0,now,.15)
    if(!focus){this.idle=0;return}
    const pace=this.speed*(focus.rate??1)
    if(kind==='steam'&&this.speed>.06){
      if(!(this.chuff>now-.5))this.chuff=now
      while(this.chuff<now+.12){
        this.count=((this.count??0)+1)%4
        this.burst(Math.max(now,this.chuff),.15,this.count?430:330,this.count?.8:1.25,this.train,.8)
        this.chuff+=1/(1.4+4.6*pace)
      }
    }
    if(this.speed>.25){
      if(!(this.joint>now-.8))this.joint=now+.1
      while(this.joint<now+.12){
        const start=Math.max(now,this.joint)
        this.burst(start,.05,1500,.13,this.train,2)
        this.burst(start+.11,.06,950,.16,this.train,2)
        this.joint+=.82/Math.max(.3,pace)
      }
    }
    // Sound the horn when pulling away after a stop.
    if(!focus.moving)this.idle+=dt
    else{
      if((this.idle>.8||focus.fresh)&&!(this.honked>now-4)){
        this.horn(kind,.35+.5*focus.level)
        this.honked=now
      }
      this.idle=0
    }
  }
  random(n){return (this.seed=this.seed*16807%2147483647)%n}
  // Keep about one bar of music scheduled ahead.
  play(){
    const now=this.ctx.currentTime
    if(this.bar<now-1)this.bar=now+.1
    while(this.bar<now+1.2){
      const chord=chords[this.chord%4],length=beat*4,start=this.bar
      chord.forEach((n,i)=>{
        this.note(i?'triangle':'sine',pitch(n),start,length*1.25,i?.022:.06,this.tune,{attack:.9,hold:length*.4})
      })
      for(let i=0;i<8;i++){
        if(this.random(100)>(i%2?28:52))continue
        const step=scale[this.random(scale.length)],near=chord.some(n=>n%12===step%12)
        if(!near&&!(i%2))continue
        const at=start+i*beat/2,to=this.bus(1,this.tune)
        to.connect(this.echo)
        this.note('sine',pitch(step),at,1.3,.05,to,{attack:.008})
        this.note('sine',pitch(step+12),at,.5,.012,to,{attack:.005})
      }
      this.chord++
      this.bar+=length
    }
  }
}
