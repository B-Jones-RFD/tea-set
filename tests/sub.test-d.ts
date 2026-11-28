import { describe, it, expectTypeOf } from 'vitest'
import { Sub, flattenSubs } from '../src/sub.js'
import type { Dispatch, SubSource } from '../src/types.js'

type Msg = { kind: 'Tick' } | { kind: 'Got'; n: number }

declare const sub: Sub<Msg>
declare const numberSub: Sub<number>
declare const toMsg: (n: number) => Msg

describe('Sub.none', () => {
  it('extends Sub<Msg> for any Msg', () => {
    expectTypeOf(Sub.none).toExtend<Sub<Msg>>()
    expectTypeOf(Sub.none).toExtend<Sub<number>>()
  })
})

describe('Sub.batch', () => {
  it('keeps Msg', () => {
    expectTypeOf(Sub.batch(sub, sub)).toEqualTypeOf<Sub<Msg>>()
    expectTypeOf(Sub.batch(sub, Sub.none)).toEqualTypeOf<Sub<Msg>>()
  })
})

describe('Sub.fromSource', () => {
  it('passes Params to start and returns Sub<Msg>', () => {
    const result = Sub.fromSource<Msg, { ms: number }>(
      'k',
      { ms: 1 },
      (params, dispatch) => {
        expectTypeOf(params).toEqualTypeOf<{ ms: number }>()
        expectTypeOf(dispatch).toEqualTypeOf<Dispatch<Msg>>()
        return () => {}
      }
    )
    expectTypeOf(result).toEqualTypeOf<Sub<Msg>>()
  })

  it('requires start to return a teardown', () => {
    // @ts-expect-error start must return a Teardown
    Sub.fromSource<Msg, { ms: number }>('k', { ms: 1 }, () => {})
  })

  it('takes Msg before Params', () => {
    // @ts-expect-error the first type parameter is Msg, so { ms: 1 } is not a valid Params here
    Sub.fromSource<{ ms: number }, Msg>('k', { ms: 1 }, () => () => {})
  })
})

describe('Sub.map', () => {
  it('relabels Sub<A> into Sub<B>', () => {
    expectTypeOf(Sub.map('ns', toMsg, numberSub)).toEqualTypeOf<Sub<Msg>>()
  })

  it('rejects a mapper whose input does not match the sub', () => {
    // @ts-expect-error toMsg takes a number, sub is Sub<Msg>
    Sub.map('ns', toMsg, sub)
  })
})

describe('flattenSubs', () => {
  it('returns the SubSource leaves', () => {
    expectTypeOf(flattenSubs(sub)).toEqualTypeOf<SubSource<Msg>[]>()
  })
})
