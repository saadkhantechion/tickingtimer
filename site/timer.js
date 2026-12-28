const get = selector => document.querySelector(selector)
const display = get('.display')
const start = get('#start')
const presets = get('.presets')
const sound = get('#sound')
let duration = 300, remaining = duration, state = 'ready', deadline, interval
let context, effects, source, enabled = true

// Render the whole ending once so ticks stay on the audio clock even in a background tab.
function makeEffects(ctx) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, 13 * rate, rate)
  const samples = buffer.getChannelData(0)
  const tau = 2 * Math.PI
  for (let t = 0; t < 9.95; t += 1 - .89 * t / 10) {
    const position = Math.round(t * rate)
    for (let i = 0; i < rate * .055; i++) {
      const s = i / rate
      samples[position+i] = (.14 + .026*t) * Math.exp(-105*s) *
        (Math.sin(tau*1150*s) + .45*Math.sin(tau*2350*s) + .35*(Math.random()*2-1))
    }
  }
  let rumble = 0
  for (let i = 10 * rate; i < samples.length; i++) {
    const s = i / rate - 10
    const noise = Math.random()*2-1
    rumble += (noise - rumble) * (.035 + .4*Math.exp(-10*s))
    const boom = Math.sin(tau*(42*s + 8*(1-Math.exp(-14*s))))
    samples[i] = .8 * Math.tanh(2.8*rumble + noise*Math.exp(-18*s) + boom*Math.exp(-6*s)) *
      Math.exp(-2.1*s) * Math.min(1, (3-s)*10)
  }
  return buffer
}

function silence() {
  source?.stop()
  source = null
}

function schedule() {
  silence()
  if (!enabled || state !== 'running' || !window.AudioContext) return
  context ??= new AudioContext()
  context.resume().catch(() => {})
  effects ??= makeEffects(context)
  source = context.createBufferSource()
  source.buffer = effects
  source.connect(context.destination)
  const delay = (deadline - Date.now()) / 1000 - 10
  source.start(context.currentTime + Math.max(0, delay), Math.max(0, -delay))
}

function toggleSound(value) {
  enabled = value
  sound.setAttribute('aria-pressed', enabled)
  get('#sound span').textContent = enabled ? 'Sound on' : 'Sound off'
  get('#waves').setAttribute('d', enabled ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6m0-6-6 6')
  schedule()
}
sound.onclick = () => toggleSound(!enabled)

const units = ['Hours', 'Minutes', 'Seconds']
const factors = [3600,60,1]
const part = (seconds, i) => Math.floor(seconds / factors[i]) % (i ? 60 : 100)
const fields = units.map((name,i) => {
  if (i) display.insertAdjacentHTML('beforeend','<div class="dot"></div>')
  const unit = document.createElement('div')
  unit.className = 'unit'
  display.append(unit)
  function arrow(direction) {
    const button = document.createElement('button')
    button.setAttribute('aria-label', (direction > 0 ? 'Increase ' : 'Decrease ') + name)
    button.innerHTML = '<svg viewBox="0 0 24 24"><path stroke-width="3" d="' +
      (direction > 0 ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7') + '"/></svg>'
    button.onclick = () => change((part(duration,i) + direction + limit) % limit)
    unit.append(button)
  }
  const limit = i ? 60 : 100
  const field = document.createElement('input')
  field.inputMode = 'numeric'
  field.maxLength = 2
  field.setAttribute('aria-label', name)
  function change(value) {
    setDuration(duration + (Math.min(limit-1,value) - part(duration,i))*factors[i])
  }
  field.onfocus = () => field.select()
  field.onclick = () => field.select()
  field.oninput = () => {
    field.value = field.value.replace(/\D/g,'')
    const typed = field.value
    change(Number(typed))
    if (typed.length < 2) field.value = typed
  }
  field.onblur = () => render()
  field.onkeydown = event => {
    if (event.key === 'Enter') start.click()
  }
  arrow(1)
  unit.insertAdjacentHTML('beforeend','<span>'+name.toUpperCase()+'</span>')
  unit.append(field)
  arrow(-1)
  return field
})

for (const seconds of [10,30,60,300,600]) {
  const button = document.createElement('button')
  button.textContent = seconds < 60 ? seconds+' sec' : seconds/60+' min'
  button.value = seconds
  button.onclick = () => setDuration(seconds)
  presets.append(button)
}

function render() {
  const running = state === 'running'
  const locked = running || state === 'paused'
  const done = state === 'done'
  document.body.className = done ? 'done' : running && remaining <= 10 ? 'urgent' : ''
  fields.forEach((field,i) => {
    field.value = String(part(Math.ceil(remaining),i)).padStart(2,'0')
    field.readOnly = locked || done
  })
  display.querySelectorAll('button').forEach(button => button.disabled = locked || done)
  for (const button of presets.children) {
    button.disabled = locked
    button.setAttribute('aria-pressed', Number(button.value) === duration)
  }
  get('#status').textContent = done ? "Time’s up!" : state === 'paused' ? 'Paused' : ''
  get('#start span').textContent = {ready:'Start',running:'Pause',paused:'Resume',done:'Restart'}[state]
  get('#symbol').setAttribute('d', running ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M6 4l13 8-13 8z')
  start.disabled = !duration
}

function setDuration(seconds) {
  clearInterval(interval)
  silence()
  state = 'ready'
  duration = remaining = seconds
  render()
}
function update() {
  const previous = Math.ceil(remaining)
  remaining = Math.max(0, (deadline - Date.now()) / 1000)
  if (!remaining) {
    state = 'done'
    clearInterval(interval)
  }
  if (previous !== Math.ceil(remaining)) render()
}
start.onclick = () => {
  if (state === 'running') {
    update()
    if (!remaining) return
    state = 'paused'
    clearInterval(interval)
    silence()
  } else {
    if (state === 'done') remaining = duration
    deadline = Date.now() + remaining * 1000
    state = 'running'
    interval = setInterval(update, 40)
    schedule()
  }
  render()
}
get('#reset').onclick = () => setDuration(duration)
toggleSound(true)
render()
