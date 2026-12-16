// Moves the record bench. The art is built by scripts/consistency/race.mjs; this only slides the two carriages
// along the rails and the pegs in and out of their collars, following the steps in race-steps.ts.
import { steps, freshOf, readoutOf, type Pegs } from './race-steps'

interface Spec { ux: [number, number]; uz: [number, number]; home: number; dock: number; full: number; low: number }
const NAMES = ['c1', 'c2', 'st'] as const
const TOUR = 2600, HOLD = 5200

function mount(figure: HTMLElement) {
	if (figure.dataset.mounted) return
	figure.dataset.mounted = 'true'
	const svg = figure.querySelector<SVGSVGElement>('svg.iso-svg')!
	const spec: Spec = JSON.parse(svg.dataset.spec!)
	const still = window.matchMedia('(prefers-reduced-motion: reduce)')
	const readout = figure.querySelector<HTMLElement>('[data-readout]')!
	const title = figure.querySelector<HTMLElement>('[data-step-title]')!
	const text = figure.querySelector<HTMLElement>('[data-step-text]')!
	const count = figure.querySelector<HTMLElement>('[data-step-count]')!
	const play = figure.querySelector<HTMLButtonElement>('[data-play]')!
	const dots = [...figure.querySelectorAll<HTMLElement>('[data-dot]')]

	const carriages = (['a', 'b'] as const).map(name => ({
		name, side: name === 'a' ? -1 : 1, x: spec.home, target: spec.home,
		element: svg.querySelector<SVGGElement>(`[data-carriage="${name}"]`)!,
		pip: svg.querySelector<SVGCircleElement>(`[data-pip="${name}"]`)!,
	}))
	// Every peg has a height: under the collar when the command holds no copy, low when down, full when up.
	const heightOf = (value: number | null) => (value === null ? 0 : value ? spec.full : spec.low)
	const pegs = (['m', 'a', 'b'] as const).flatMap(owner => NAMES.map((name, i) => {
		const group = svg.querySelector<SVGGElement>(`[data-peg="${owner}-${name}"]`)!
		return { owner, i, group, move: group.querySelector<SVGGElement>('.peg-move')!, h: owner === 'm' ? spec.low : 0, target: owner === 'm' ? spec.low : 0 }
	}))

	let step = 0, applied = -1, frame = 0, last = 0, visible = false, touring = !still.matches, wait = 0

	const pegsOf = (owner: 'm' | 'a' | 'b'): Pegs | null => (owner === 'm' ? steps[step].stored : steps[step][owner].copy)
	// What the pegs and lamps show changes once the carriages have arrived: a copy is taken at the dock, not on the way.
	const apply = () => {
		applied = step
		for (const peg of pegs) {
			const values = pegsOf(peg.owner)
			peg.target = heightOf(values ? values[peg.i] : null)
			peg.group.dataset.up = values && values[peg.i] ? 'true' : 'false'
			peg.group.dataset.empty = values ? 'false' : 'true'
		}
		for (const carriage of carriages) {
			const fresh = freshOf(steps[step], carriage.name)
			carriage.pip.dataset.state = fresh === null ? 'off' : fresh ? 'fresh' : 'stale'
		}
		readout.textContent = readoutOf(steps[step].stored)
		svg.dataset.stuck = step === steps.length - 1 ? 'true' : 'false'
	}
	const describe = () => {
		title.textContent = steps[step].title
		text.textContent = steps[step].text
		count.textContent = `${step + 1} / ${steps.length}`
		dots.forEach((dot, i) => (dot.dataset.active = i === step ? 'true' : 'false'))
		play.dataset.playing = touring ? 'true' : 'false'
		play.setAttribute('aria-label', touring ? 'Pause' : 'Play')
		figure.setAttribute('aria-valuenow', String(step + 1))
		figure.setAttribute('aria-valuetext', `Step ${step + 1} of ${steps.length}: ${steps[step].title}. Stored file: ${readoutOf(steps[step].stored)}.`)
	}
	const draw = () => {
		for (const carriage of carriages) {
			const x = carriage.side * carriage.x
			carriage.element.setAttribute('transform', `translate(${(spec.ux[0] * x).toFixed(2)} ${(spec.ux[1] * x).toFixed(2)})`)
		}
		for (const peg of pegs) {
			const down = peg.h - spec.full
			peg.move.setAttribute('transform', `translate(${(spec.uz[0] * down).toFixed(2)} ${(spec.uz[1] * down).toFixed(2)})`)
		}
	}
	const go = (to: number) => {
		step = (to + steps.length) % steps.length
		wait = 0
		for (const carriage of carriages) carriage.target = steps[step][carriage.name].docked ? spec.dock : spec.home
		describe()
		run()
	}
	const tick = (now: number) => {
		const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
		last = now
		const calm = still.matches
		let moving = false
		for (const carriage of carriages) {
			carriage.x = calm ? carriage.target : carriage.x + (carriage.target - carriage.x) * (1 - Math.exp(-dt / 0.2))
			if (Math.abs(carriage.target - carriage.x) < 0.05) carriage.x = carriage.target
			else moving = true
		}
		const arrived = carriages.every(carriage => Math.abs(carriage.target - carriage.x) < 1.5)
		if (arrived && applied !== step) apply()
		for (const peg of pegs) {
			peg.h = calm ? peg.target : peg.h + (peg.target - peg.h) * (1 - Math.exp(-dt / 0.11))
			if (Math.abs(peg.target - peg.h) < 0.02) peg.h = peg.target
			else moving = true
		}
		draw()
		if (touring && !moving && applied === step) {
			wait += dt * 1000
			if (wait >= (step === steps.length - 1 ? HOLD : TOUR)) go(step + 1)
		}
		frame = visible && (moving || touring || applied !== step) ? requestAnimationFrame(tick) : 0
	}
	const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick) } }
	const take = (to: number) => { touring = false; go(to) }

	figure.querySelector('[data-prev]')!.addEventListener('click', () => take(step - 1))
	figure.querySelector('[data-next]')!.addEventListener('click', () => take(step + 1))
	play.addEventListener('click', () => { touring = !touring; if (touring && step === steps.length - 1) go(0); else { describe(); run() } })
	dots.forEach((dot, i) => dot.addEventListener('click', () => take(i)))
	figure.addEventListener('keydown', event => {
		if ((event.target as HTMLElement).closest('button') && (event.key === ' ' || event.key === 'Enter')) return
		const to = event.key === 'ArrowRight' ? step + 1 : event.key === 'ArrowLeft' ? step - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? steps.length - 1 : null
		if (to === null) return
		event.preventDefault()
		take(Math.max(0, Math.min(steps.length - 1, to)))
	})
	new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) run() }, { rootMargin: '120px 0px' }).observe(figure)
	apply()
	describe()
	draw()
}

export const mountRace = () => document.querySelectorAll<HTMLElement>('[data-race]').forEach(mount)
