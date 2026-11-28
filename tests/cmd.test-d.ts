import { describe, it, expectTypeOf } from 'vitest'
import { Cmd } from '../src/cmd.js'
import type { Dispatch } from '../src/types.js'

type Msg = { kind: 'A' } | { kind: 'B'; n: number }
type Other = { kind: 'Other'; s: string }

declare const a: Cmd<Msg>
declare const b: Cmd<Msg>
declare const other: Cmd<Other>
declare const numbers: Cmd<number>

describe('Cmd.none', () => {
  it('is the None variant', () => {
    expectTypeOf(Cmd.none).toEqualTypeOf<{ readonly kind: 'None' }>()
  })

  it('fits a Cmd of any message type', () => {
    expectTypeOf(Cmd.none).toExtend<Cmd<Msg>>()
    expectTypeOf(Cmd.none).toExtend<Cmd<Other>>()
    expectTypeOf(Cmd.none).toExtend<Cmd<number>>()
  })
})

describe('Cmd.batch', () => {
  it('infers Cmd<Msg> from Cmd<Msg> arguments', () => {
    expectTypeOf(Cmd.batch(a, b)).toEqualTypeOf<Cmd<Msg>>()
  })

  it('accepts Cmd.none alongside Cmd<Msg>', () => {
    expectTypeOf(Cmd.batch(a, Cmd.none)).toEqualTypeOf<Cmd<Msg>>()
  })

  it('rejects commands of different message types', () => {
    // @ts-expect-error Msg is not inferred as a union: Cmd<Other> is not a Cmd<Msg>
    Cmd.batch(a, other)
  })

  it('accepts mixed commands when the union is given explicitly', () => {
    expectTypeOf(Cmd.batch<Msg | Other>(a, other)).toEqualTypeOf<
      Cmd<Msg | Other>
    >()
  })
})

describe('Cmd.map', () => {
  it('relabels Cmd<number> to Cmd<Msg>', () => {
    const f = (n: number): Msg => ({ kind: 'B', n })
    expectTypeOf(Cmd.map(f, numbers)).toEqualTypeOf<Cmd<Msg>>()
  })

  it('rejects a mapper whose input does not match the command', () => {
    const g = (s: string): Msg => ({ kind: 'B', n: s.length })
    // @ts-expect-error g takes a string; the command produces numbers
    Cmd.map(g, numbers)
  })
})

describe('Cmd.effect', () => {
  it('hands run a Dispatch<Msg> and returns Cmd<Msg>', () => {
    const cmd = Cmd.effect<Msg>((dispatch) => {
      expectTypeOf(dispatch).toEqualTypeOf<Dispatch<Msg>>()
      dispatch({ kind: 'A' })
    })
    expectTypeOf(cmd).toEqualTypeOf<Cmd<Msg>>()
  })

  it('rejects dispatching a message outside Msg', () => {
    Cmd.effect<Msg>((dispatch) => {
      // @ts-expect-error 'Other' is not a Msg
      dispatch({ kind: 'Other', s: 'x' })
    })
  })

  it('infers Msg from an annotated dispatch', () => {
    expectTypeOf(
      Cmd.effect((dispatch: Dispatch<Msg>) => dispatch({ kind: 'A' }))
    ).toEqualTypeOf<Cmd<Msg>>()
  })
})
