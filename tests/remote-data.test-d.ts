import { describe, it, expectTypeOf } from 'vitest'
import {
  NotAsked,
  Loading,
  Failure,
  Success,
  RemoteData,
} from '../src/remote-data.js'
import type {
  Maybe,
  RemoteData as RemoteDataType,
  Result,
} from '../src/types.js'

declare const data: RemoteDataType<string, number>
declare const result: Result<string, number>

describe('constructors', () => {
  it('NotAsked and Loading are RemoteData<never, never> and fit any RemoteData<E, A>', () => {
    expectTypeOf(NotAsked).toEqualTypeOf<RemoteDataType<never, never>>()
    expectTypeOf(Loading).toEqualTypeOf<RemoteDataType<never, never>>()
    expectTypeOf(NotAsked).toExtend<RemoteDataType<string, number>>()
    expectTypeOf(Loading).toExtend<RemoteDataType<string, number>>()
  })

  it('Failure(e) is RemoteData<E, never> and fits any RemoteData<E, A>', () => {
    expectTypeOf(Failure('e')).toEqualTypeOf<RemoteDataType<string, never>>()
    expectTypeOf(Failure('e')).toExtend<RemoteDataType<string, number>>()
    expectTypeOf(Failure('e')).not.toExtend<RemoteDataType<number, number>>()
  })

  it('Success(a) is RemoteData<never, A> and fits any RemoteData<E, A>', () => {
    expectTypeOf(Success(1)).toEqualTypeOf<RemoteDataType<never, number>>()
    expectTypeOf(Success(1)).toExtend<RemoteDataType<string, number>>()
    expectTypeOf(Success(1)).not.toExtend<RemoteDataType<string, string>>()
  })
})

describe('RemoteData.map', () => {
  it('maps A and keeps E', () => {
    expectTypeOf(RemoteData.map((n: number) => String(n), data)).toEqualTypeOf<
      RemoteDataType<string, string>
    >()
    expectTypeOf(RemoteData.map((n: number) => n > 0, data)).toEqualTypeOf<
      RemoteDataType<string, boolean>
    >()
  })

  it('rejects a function over the wrong value type', () => {
    // @ts-expect-error the value is a number, not a string
    RemoteData.map((s: string) => s.length, data)
  })
})

describe('RemoteData.mapError', () => {
  it('maps E and keeps A', () => {
    expectTypeOf(
      RemoteData.mapError((e: string) => e.length, data)
    ).toEqualTypeOf<RemoteDataType<number, number>>()
  })

  it('rejects a function over the wrong error type', () => {
    // @ts-expect-error the error is a string, not a number
    RemoteData.mapError((e: number) => e + 1, data)
  })
})

describe('RemoteData.withDefault', () => {
  it('returns A', () => {
    expectTypeOf(RemoteData.withDefault(0, data)).toEqualTypeOf<number>()
  })

  it('rejects a fallback of another type', () => {
    // @ts-expect-error the fallback must be a number
    RemoteData.withDefault('none', data)
  })
})

describe('RemoteData.fromResult', () => {
  it('maps Result<E, A> to RemoteData<E, A>', () => {
    expectTypeOf(RemoteData.fromResult(result)).toEqualTypeOf<
      RemoteDataType<string, number>
    >()
  })
})

describe('RemoteData.toMaybe', () => {
  it('gives Maybe<A>', () => {
    expectTypeOf(RemoteData.toMaybe(data)).toEqualTypeOf<Maybe<number>>()
  })
})

describe('RemoteData.isSuccess / isLoading', () => {
  it('isSuccess narrows to the variant with value', () => {
    if (RemoteData.isSuccess(data)) {
      expectTypeOf(data).toEqualTypeOf<{
        readonly kind: 'Success'
        readonly value: number
      }>()
      expectTypeOf(data.value).toEqualTypeOf<number>()
    }
  })

  it('isLoading narrows to the Loading variant', () => {
    if (RemoteData.isLoading(data)) {
      expectTypeOf(data).toEqualTypeOf<{ readonly kind: 'Loading' }>()
    }
  })
})
