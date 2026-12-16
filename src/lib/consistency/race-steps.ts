// The race, step by step. A copy is [check 1, check 2, status] as a command sees it: 0 is down, 1 is up.
// `null` means the command holds no copy. `stored` is what the database holds after the step.
export type Pegs = [number, number, number]
export interface Command { docked: boolean; copy: Pegs | null }
export interface Step { title: string; text: string; a: Command; b: Command; stored: Pegs }

// The rule both commands apply, on the copy they hold: the file is completed once both of its checks have passed.
const decide = (copy: Pegs, check: 0 | 1): Pegs => {
	const next: Pegs = [...copy]
	next[check] = 1
	next[2] = next[0] && next[1] ? 1 : 0
	return next
}
// A save writes only the field the command changed.
const save = (stored: Pegs, before: Pegs, after: Pegs): Pegs => stored.map((value, i) => (before[i] === after[i] ? value : after[i])) as Pegs

const empty: Pegs = [0, 0, 0]
const loadedA = empty, loadedB = empty
const decidedA = decide(loadedA, 0), decidedB = decide(loadedB, 1)
const afterA = save(empty, loadedA, decidedA), afterB = save(afterA, loadedB, decidedB)

export const steps: Step[] = [
	{
		title: 'The stored file',
		text: 'The file is stored with both checks pending and a status of "checking". The two results are about to arrive, almost at the same time.',
		a: { docked: false, copy: null }, b: { docked: false, copy: null }, stored: empty,
	},
	{
		title: 'Both commands load',
		text: 'Each command loads its own copy of the file. The two copies say the same thing: no check has passed yet.',
		a: { docked: true, copy: loadedA }, b: { docked: true, copy: loadedB }, stored: empty,
	},
	{
		title: 'Both commands decide',
		text: 'Each one records its own result on its copy. On that copy the other check is still pending, so the rule keeps the status in "checking".',
		a: { docked: false, copy: decidedA }, b: { docked: false, copy: decidedB }, stored: empty,
	},
	{
		title: 'The command on the left saves',
		text: 'It writes the only field it changed, its own check. The copy the other command holds is now out of date, and nothing tells it.',
		a: { docked: true, copy: decidedA }, b: { docked: false, copy: decidedB }, stored: afterA,
	},
	{
		title: 'The command on the right saves',
		text: 'It also writes the only field it changed, from its old copy. The two writes touch different fields, so nothing fails and nothing is overwritten.',
		a: { docked: false, copy: null }, b: { docked: true, copy: decidedB }, stored: afterB,
	},
	{
		title: 'Stuck',
		text: 'Both checks passed and the file still says "checking". No command wrote this state, no rule allows it, and there is nothing left to run.',
		a: { docked: false, copy: null }, b: { docked: false, copy: null }, stored: afterB,
	},
]

const same = (one: Pegs, other: Pegs) => one.every((value, i) => value === other[i])
// A copy is fresh while the stored file is still what the command loaded, or what it has just saved itself.
export const freshOf = (step: Step, who: 'a' | 'b') => {
	const copy = step[who].copy
	if (!copy) return null
	return same(step.stored, empty) || (step[who].docked && same(save(empty, empty, copy), step.stored))
}
export const readoutOf = (stored: Pegs) => `check 1 ${stored[0] ? 'passed' : 'pending'} · check 2 ${stored[1] ? 'passed' : 'pending'} · ${stored[2] ? 'completed' : 'checking'}`
