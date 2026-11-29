[![CI](https://github.com/B-Jones-RFD/tea-set/actions/workflows/main.yml/badge.svg?branch=main)](https://github.com/B-Jones-RFD/tea-set/actions/workflows/main.yml)
[![npm version](https://img.shields.io/npm/v/%40b-jones-rfd%2Ftea-set?style=flat-square)](https://www.npmjs.com/package/@b-jones-rfd/tea-set)
[![npm unpacked size](https://img.shields.io/npm/unpacked-size/%40b-jones-rfd%2Ftea-set?style=flat-square)](https://www.npmjs.com/package/@b-jones-rfd/tea-set)
[![node](https://img.shields.io/node/v/%40b-jones-rfd%2Ftea-set?style=flat-square)](https://nodejs.org)
[![code style: prettier](https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square)](https://github.com/prettier/prettier)

# tea-set

**The Elm Architecture** in TypeScript: `Cmd`, `Sub`, `Task`, `Maybe`, `Result`, `RemoteData`, parent/child composition, and a small runtime (`element`) that drives the `init` / `update` / `subscriptions` / `view` loop. It is framework-agnostic (`view` is a callback you supply, so render with whatever you like), commands are data (a `Cmd` describes work and nothing runs until the runtime performs it, so `update` stays pure and testable), and the names are Elm's: if you know `Cmd.batch`, `Task.attempt`, `Maybe.withDefault` and `Sub.map`, you already know the API. For functional helpers built as classes (Either, IO, State), see [@b-jones-rfd/func-help](https://www.npmjs.com/package/@b-jones-rfd/func-help); tea-set keeps to plain data and Elm's program model.

## Requirements

- **Node.js 22.12 or later.** The package is ESM only; from 22.12, CommonJS projects can `require()` it too.
- **Browsers with Baseline Widely available features** (supported in Chrome, Edge, Firefox and Safari for at least 30 months).
- **TypeScript (optional):** any release from the last two years.
- Nothing else. There are no runtime dependencies.

## Installation

```sh
npm i @b-jones-rfd/tea-set
# or
pnpm add @b-jones-rfd/tea-set
# or
yarn add @b-jones-rfd/tea-set
```

## Quick start

```ts
import { Cmd, Sub, element, assertNever } from '@b-jones-rfd/tea-set'
import type { Program } from '@b-jones-rfd/tea-set'

type Model = { count: number; ticking: boolean }
type Msg =
  { kind: 'Incremented' } | { kind: 'TickingToggled' } | { kind: 'Ticked' }

const everyMs = <Msg>(ms: number, toMsg: () => Msg): Sub<Msg> =>
  Sub.fromSource('time/every', { ms }, ({ ms }, dispatch) => {
    const id = setInterval(() => dispatch(toMsg()), ms)
    return () => clearInterval(id)
  })

const program: Program<void, Model, Msg> = {
  init: () => [{ count: 0, ticking: false }, Cmd.none],

  update: (msg, model) => {
    switch (msg.kind) {
      case 'Incremented':
      case 'Ticked':
        return [{ ...model, count: model.count + 1 }, Cmd.none]
      case 'TickingToggled':
        return [{ ...model, ticking: !model.ticking }, Cmd.none]
      default:
        return assertNever(msg) // add a variant to Msg and this stops compiling
    }
  },

  // Declared, never started by hand: the runtime starts, restarts and stops sources
  // as the value returned here changes after each update.
  subscriptions: (model) =>
    model.ticking ? everyMs(1000, () => ({ kind: 'Ticked' })) : Sub.none,

  view: (model, dispatch) => {
    document.body.textContent = `count: ${model.count}`
    document.body.onclick = () => dispatch({ kind: 'Incremented' })
  },
}

const app = element({ program })
app.dispatch({ kind: 'TickingToggled' }) // an "incoming port": outside code can send a Msg
// later: app.stop() — tears down subscriptions and aborts in-flight tasks
```

More examples are in [`examples/`](https://github.com/B-Jones-RFD/tea-set/tree/main/examples): a counter, a search-box child, and a parent app composing it. Run them under Node with `pnpm run examples`. They are type-checked with the tests but not published.

## Usage

A program is four functions (`Program`). `init(flags)` and `update(msg, model)` both return `[Model, Cmd<Msg>]`, Elm's `(Model, Cmd Msg)`; `subscriptions(model)` returns the `Sub<Msg>` the program wants right now; `view(model, dispatch)` renders. A `Cmd` and a `Sub` are plain data that the runtime interprets: building one runs nothing. A `Task` is cancellable asynchronous work, turned into a `Cmd` with `Task.perform` or `Task.attempt`. `Maybe`, `Result` and `RemoteData` carry absence and failure as values instead of `null` and exceptions.

Every namespace is also a type of the same name (`const m: Maybe<number> = Maybe.map(…)`), and every function takes the data structure as its last argument, as in Elm. `map` obeys the functor laws (identity and composition) and `andThen` the monad laws (left identity, right identity, associativity), so refactoring a chain of them does not change its result.

### Maybe

An optional value: `Just` a value or `Nothing`. Bring nullable values in with `Maybe.fromNullable`, work on them with `map`, `map2` and `andThen`, and get a plain value back with `withDefault` or `toNullable`.

```ts
import { Maybe } from '@b-jones-rfd/tea-set'

const port = Maybe.withDefault(
  3000,
  Maybe.map(Number, Maybe.fromNullable(process.env.PORT))
)
```

### Result

The outcome of something that can fail: `Ok` with a value or `Err` with an error. `andThen` chains steps that may fail, and the first `Err` short-circuits. `toMaybe` and `fromMaybe` convert to and from `Maybe`. `assertNever` lives here too: put it in the `default` branch of a `switch` over a tagged union, and adding an unhandled variant becomes a type error.

```ts
import { Result, Ok, Err } from '@b-jones-rfd/tea-set'

const parse = (s: string): Result<string, number> => {
  const n = Number(s)
  return Number.isNaN(n) ? Err(`not a number: ${s}`) : Ok(n)
}
const half = (n: number): Result<string, number> =>
  n % 2 === 0 ? Ok(n / 2) : Err('odd')

Result.andThen(half, parse('4')) // Ok(2)
Result.withDefault(0, Result.andThen(half, parse('x'))) // 0
```

### RemoteData

The lifecycle of fetched data: `NotAsked`, `Loading`, `Failure` with an error, or `Success` with the data. Keeping all four states in one value means a view cannot forget one of them. `RemoteData.fromResult` turns the `Result` that `Task.attempt` delivers into `Success` or `Failure`.

```ts
import { RemoteData, Loading } from '@b-jones-rfd/tea-set'

type Model = { users: RemoteData<HttpError, User[]> }
// on request:  { ...model, users: Loading }
// on response: { ...model, users: RemoteData.fromResult(msg.result) }
RemoteData.withDefault([], model.users) // the users, or [] while not loaded
```

### Task

Wrap Promise-returning work in a `Task`; turn it into a `Cmd` with `Task.attempt` (may fail, delivers a `Result`) or `Task.perform` (cannot fail). Combine tasks with `map`, `mapError`, `andThen`, `map2` and `sequence`.

```ts
import { Cmd, Task, RemoteData, Loading } from '@b-jones-rfd/tea-set'
import type { Result } from '@b-jones-rfd/tea-set'

type User = { id: string; name: string }
type HttpError = { kind: 'Network'; reason: string }

const searchUsers = (query: string): Task<HttpError, User[]> =>
  Task.fromPromise(
    async (signal) => {
      const res = await fetch(`/api/users?q=${encodeURIComponent(query)}`, { signal })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return (await res.json()) as User[]
    },
    (e) => ({ kind: 'Network', reason: e instanceof Error ? e.message : String(e) })
  )

// in update:
case 'QueryChanged':
  return [
    { ...model, results: Loading },
    Task.attempt((result: Result<HttpError, User[]>): Msg => ({ kind: 'Received', result }), searchUsers(msg.query)),
  ]
case 'Received':
  return [{ ...model, results: RemoteData.fromResult(msg.result) }, Cmd.none]
```

The runtime passes its `AbortSignal` to every task. `stop()` aborts it: in-flight work is cancelled and any result arriving afterwards is discarded — no `Msg` is dispatched. Thrown errors and rejections inside the work you give `Task.fromPromise` become `Err` via its `onError` mapper. A task never rejects for a failure it models; if caller code inside it throws (a mapper passed to `map`, `mapError`, `andThen` or `map2`, or the `onError` mapper itself), the task rejects and the runtime reports it (see [Runtime](#runtime)).

### Cmd

A command: data describing work for the runtime to perform after an `update`. `Cmd.none` does nothing, `Cmd.batch` combines commands (performed in order), and `Cmd.map` relabels the messages a command produces, as a parent does with a child's commands. `Cmd.effect((dispatch) => …)` is the escape hatch for effects that don't fit a task; it runs synchronously with the program's `dispatch`.

```ts
import { Cmd, Task } from '@b-jones-rfd/tea-set'

const focus = (id: string): Cmd<never> =>
  Cmd.effect(() => document.getElementById(id)?.focus())

// in update:
case 'Submitted':
  return [model, Cmd.batch(focus('title'), Task.attempt(toMsg, upload(model)))]
```

### Sub

A subscription: a value describing an event source the program wants to listen to (a timer, a WebSocket, keyboard events). `Sub.fromSource(key, params, start)` describes one source; `start` receives the params and the program's `dispatch` and returns a `Teardown`. Combine sources with `Sub.batch`, return `Sub.none` for no subscriptions, and use `Sub.map` to relabel a child's subscriptions.

```ts
import { Sub } from '@b-jones-rfd/tea-set'

const onKeyDown = <Msg>(toMsg: (key: string) => Msg): Sub<Msg> =>
  Sub.fromSource('keyboard/keydown', null, (_, dispatch) => {
    const handler = (e: KeyboardEvent) => dispatch(toMsg(e.key))
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

// subscriptions: (model) => (model.open ? onKeyDown((key) => ({ kind: 'KeyPressed', key })) : Sub.none)
```

### Composition

A child's `Msg` is split with `ChildMsg<Internal, External>`: `Internal` messages it handles itself, `External` events it raises for its parent. The child never learns the parent's `Msg` type.

```ts
// search-box.ts (child)
import { Cmd, Internal, raise } from '@b-jones-rfd/tea-set'
import type { ChildMsg } from '@b-jones-rfd/tea-set'

export type InternalMsg =
  { kind: 'QueryChanged'; query: string } | { kind: 'Chose'; user: User }
export type ExternalMsg = { kind: 'UserChosen'; user: User }
export type Msg = ChildMsg<InternalMsg, ExternalMsg>

export const update = (msg: Msg, model: Model): [Model, Cmd<Msg>] => {
  if (msg.kind === 'External') return [model, Cmd.none] // addressed to the parent
  switch (msg.msg.kind) {
    case 'Chose':
      return [
        { ...model, open: false },
        raise({ kind: 'UserChosen', user: msg.msg.user }),
      ]
    // …
  }
}
```

```ts
// app.ts (parent)
import {
  Cmd,
  Sub,
  Internal,
  translate,
  updateChild,
} from '@b-jones-rfd/tea-set'
import type { Translator } from '@b-jones-rfd/tea-set'
import * as SearchBox from './search-box'

type Msg =
  | { kind: 'SearchMsg'; msg: SearchBox.Msg }
  | { kind: 'UrlChanged'; path: string }

const searchTranslator: Translator<
  SearchBox.InternalMsg,
  SearchBox.ExternalMsg,
  Msg
> = {
  onInternal: (msg) => ({ kind: 'SearchMsg', msg: Internal(msg) }),
  onExternal: (event) => ({
    kind: 'UrlChanged',
    path: `/users/${event.user.id}`,
  }),
}
const toParent = translate(searchTranslator)

const search = updateChild({
  get: (model: Model) => model.search,
  set: (model, search) => ({ ...model, search }),
  translator: searchTranslator,
  update: SearchBox.update,
})

// update:            case 'SearchMsg': return search(msg.msg, model)
// subscriptions:     Sub.map('search', toParent, SearchBox.subscriptions(model.search))
// view (Html.map):   SearchBox.view(model.search, (msg) => dispatch(toParent(msg)))
```

`Sub.map` namespaces subscription keys (`search::keyboard/keydown`), so two instances of the same child never collapse into one subscription. `delegate(f, [model, cmd])` is the lower-level piece `updateChild` is built on.

### Runtime

`element({ program, flags?, onError? })` starts a program — the equivalent of Elm's `Browser.element` — and returns `{ dispatch, stop }`.

- After each `update`: `view` is rendered, subscriptions are reconciled, then the returned `Cmd` is performed.
- Messages dispatched while `update` runs (from `view`, an effect, or a subscription) are queued and processed in order, never recursively.
- Subscriptions are reconciled by `key`: new keys start, missing keys are torn down, and a key whose `params` changed (structural equality on primitives, arrays, plain objects and `Date`s) is restarted. Put anything else — class instances, `Map`s — into the key string instead.
- **Errors.** If `update`, `view`, `subscriptions`, a source's `start` or teardown, a `Cmd.effect`, a `perform`ed task or an `attempt`ed task fails, the runtime calls `onError(error, { step, msg })` if you supplied one, otherwise rethrows. The `step` is an `ErrorStep`: `'update'`, `'view'`, `'subscriptions'`, `'sub-start'`, `'sub-teardown'`, `'effect'`, `'perform'` or `'attempt'`. The model is left as it was before the failing step and the program keeps running.
  - A `perform`ed task fails if it produces an `Err` anyway, rejects because caller code inside it threw, or its `toMsg` throws. An `attempt`ed task fails only if caller code inside it threw or its `toMsg` throws; a task that fails normally arrives as an `Err` message.
  - Without `onError`, synchronous failures throw out of `dispatch` (or out of `element` during start-up) and asynchronous ones (`'perform'`, `'attempt'`) surface as unhandled rejections. Messages queued behind a failing one are processed on the next `dispatch`.
  - If `onError` itself throws, that error leaves `dispatch` (or `element`) for a synchronous step, and is an unhandled rejection for an asynchronous one.
  - A throwing `init` always propagates from `element`: there is no model to continue with.
- `stop()` aborts the program's `AbortSignal`, tears down every subscription, and ignores later `dispatch` calls. It is safe to call more than once. Every subscription is torn down even if one teardown throws; each error goes to `onError` with step `'sub-teardown'`, or, without `onError`, the first one is rethrown after all teardowns have run.

### Testing

Because a `Cmd` is data, `update` can be tested without running anything:

```ts
import { flattenCmd, runCmd } from '@b-jones-rfd/tea-set'

const [model, cmd] = update(
  { kind: 'QueryChanged', query: 'ada' },
  initialModel
)
flattenCmd(cmd) // → [{ kind: 'Attempt', task, toMsg }] — inspect without performing
await runCmd(cmd) // → the Msgs it dispatches, once every task has settled
```

`runCmd` rejects with a `CmdError { step, cause }` if an effect, task or `toMsg` fails. `flattenSubs(sub)` lists a subscription's `Source` leaves without starting any of them.

## API

Full generated reference:
**[b-jones-rfd.github.io/tea-set](https://b-jones-rfd.github.io/tea-set/)**.

### Maybe

| Export               | Kind            | Summary                                                                |
| -------------------- | --------------- | ---------------------------------------------------------------------- |
| `Maybe`              | type, namespace | An optional value, `Just` a value or `Nothing`, and functions over it. |
| `Just`               | function        | Wrap a present value.                                                  |
| `Nothing`            | constant        | The absent value. Assignable to any `Maybe<A>`.                        |
| `Maybe.map`          | function        | Apply `f` to the value inside a `Just`; `Nothing` passes through.      |
| `Maybe.map2`         | function        | Combine two `Maybe`s with `f`; `Nothing` if either is `Nothing`.       |
| `Maybe.andThen`      | function        | Chain a computation that may itself produce `Nothing`.                 |
| `Maybe.withDefault`  | function        | Unwrap a `Just`, or return `fallback` for `Nothing`.                   |
| `Maybe.isJust`       | function        | Type guard: narrows to the `Just` variant.                             |
| `Maybe.isNothing`    | function        | Type guard: narrows to the `Nothing` variant.                          |
| `Maybe.fromNullable` | function        | `null` and `undefined` become `Nothing`; anything else is `Just`.      |
| `Maybe.toNullable`   | function        | `Just a` becomes `a`; `Nothing` becomes `null`.                        |

### Result

| Export               | Kind            | Summary                                                                       |
| -------------------- | --------------- | ----------------------------------------------------------------------------- |
| `Result`             | type, namespace | The outcome of something that can fail, `Ok` or `Err`, and functions over it. |
| `Ok`                 | function        | Wrap a successful value. Assignable to any `Result<E, A>`.                    |
| `Err`                | function        | Wrap an error. Assignable to any `Result<E, A>`.                              |
| `Result.map`         | function        | Apply `f` to the value inside an `Ok`; an `Err` passes through.               |
| `Result.mapError`    | function        | Apply `f` to the error inside an `Err`; an `Ok` passes through.               |
| `Result.andThen`     | function        | Chain a computation that may itself fail. The first `Err` short-circuits.     |
| `Result.withDefault` | function        | Unwrap an `Ok`, or return `fallback` for an `Err`.                            |
| `Result.toMaybe`     | function        | Drop the error: `Ok a` becomes `Just a`; `Err` becomes `Nothing`.             |
| `Result.fromMaybe`   | function        | Supply an error for the absent case: `Nothing` becomes `Err error`.           |
| `Result.isOk`        | function        | Type guard: narrows to the `Ok` variant.                                      |
| `Result.isErr`       | function        | Type guard: narrows to the `Err` variant.                                     |
| `assertNever`        | function        | Exhaustiveness check for the `default` branch of a `switch`.                  |

### RemoteData

| Export                   | Kind            | Summary                                                                                              |
| ------------------------ | --------------- | ---------------------------------------------------------------------------------------------------- |
| `RemoteData`             | type, namespace | The lifecycle of fetched data, `NotAsked`, `Loading`, `Failure` or `Success`, and functions over it. |
| `NotAsked`               | constant        | No request has been made yet.                                                                        |
| `Loading`                | constant        | A request is in flight.                                                                              |
| `Failure`                | function        | The request failed with `error`.                                                                     |
| `Success`                | function        | The request succeeded with `value`.                                                                  |
| `RemoteData.map`         | function        | Apply `f` to the value inside a `Success`; every other state passes through.                         |
| `RemoteData.mapError`    | function        | Apply `f` to the error inside a `Failure`; every other state passes through.                         |
| `RemoteData.withDefault` | function        | Unwrap a `Success`, or return `fallback` for any other state.                                        |
| `RemoteData.fromResult`  | function        | The `Result` delivered by `Task.attempt` becomes `Success` or `Failure`.                             |
| `RemoteData.toMaybe`     | function        | `Success a` becomes `Just a`; every other state becomes `Nothing`.                                   |
| `RemoteData.isSuccess`   | function        | Type guard: narrows to the `Success` variant.                                                        |
| `RemoteData.isLoading`   | function        | Type guard: narrows to the `Loading` variant.                                                        |

### Task

| Export             | Kind            | Summary                                                                                                                    |
| ------------------ | --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Task`             | type, namespace | A description of asynchronous work that may fail with `E` or succeed with `A`, and functions to build, combine and run it. |
| `Task.succeed`     | function        | A task that immediately succeeds with `value`.                                                                             |
| `Task.fail`        | function        | A task that immediately fails with `error`.                                                                                |
| `Task.fromPromise` | function        | Wrap Promise-returning work, mapping a rejection or throw to `E`.                                                          |
| `Task.map`         | function        | Transform the success value of a task.                                                                                     |
| `Task.mapError`    | function        | Transform the error of a task.                                                                                             |
| `Task.andThen`     | function        | Run a task, then the task produced from its value. An `Err` short-circuits.                                                |
| `Task.map2`        | function        | Run two tasks in order and combine their values with `f`.                                                                  |
| `Task.sequence`    | function        | Run tasks one after another, collecting their values; the first `Err` wins.                                                |
| `Task.perform`     | function        | Turn a task that cannot fail into a command delivering its value as a `Msg`.                                               |
| `Task.attempt`     | function        | Turn a task that may fail into a command delivering its `Result` as a `Msg`.                                               |

### Cmd

| Export       | Kind            | Summary                                                                                  |
| ------------ | --------------- | ---------------------------------------------------------------------------------------- |
| `Cmd`        | type, namespace | A command: tagged data describing work for the runtime to perform, and its constructors. |
| `CmdLeaf`    | type            | The variants of `Cmd` that do work: `Perform`, `Attempt` and `Effect`.                   |
| `Cmd.none`   | constant        | The command that does nothing.                                                           |
| `Cmd.batch`  | function        | Combine several commands into one; the runtime performs them in order.                   |
| `Cmd.map`    | function        | Relabel the messages a command will produce.                                             |
| `Cmd.effect` | function        | Escape hatch: an arbitrary side effect, run with the program's `dispatch`.               |

### Sub

| Export           | Kind            | Summary                                                                                  |
| ---------------- | --------------- | ---------------------------------------------------------------------------------------- |
| `Sub`            | type, namespace | A subscription: a value describing an event source to listen to, and its constructors.   |
| `SubSource`      | type            | A single event source: the leaf variant of `Sub`.                                        |
| `Teardown`       | type            | What a source's `start` returns: a function that stops the source.                       |
| `Sub.none`       | constant        | No subscriptions.                                                                        |
| `Sub.batch`      | function        | Combine several subscriptions into one.                                                  |
| `Sub.fromSource` | function        | Describe an event source by `key`, `params` and `start`.                                 |
| `Sub.map`        | function        | Relabel a child's subscriptions into the parent's message space, namespacing their keys. |

### Composition

| Export               | Kind     | Summary                                                                                |
| -------------------- | -------- | -------------------------------------------------------------------------------------- |
| `ChildMsg`           | type     | A child module's message: `Internal` messages it handles, `External` events it raises. |
| `Translator`         | type     | How a parent maps a child's messages onto its own `Msg` type.                          |
| `UpdateChildOptions` | type     | Everything `updateChild` needs to run a child's `update` inside a parent's.            |
| `Internal`           | function | Wrap a message the child handles itself.                                               |
| `External`           | function | Wrap an event the child raises for its parent.                                         |
| `raise`              | function | A command that raises an `External` event for the parent.                              |
| `translate`          | function | Turn a `Translator` into a `ChildMsg → ParentMsg` function.                            |
| `delegate`           | function | Relabel a child's `[Model, Cmd<ChildMsg>]` into the parent's message space.            |
| `updateChild`        | function | Build a parent-shaped update step for one child.                                       |

### Runtime

| Export           | Kind     | Summary                                                                     |
| ---------------- | -------- | --------------------------------------------------------------------------- |
| `element`        | function | Start a program; returns `{ dispatch, stop }`.                              |
| `Program`        | type     | The four functions that make up an Elm-architecture program.                |
| `ElementOptions` | type     | Arguments to `element`: the program, its `flags` and an optional `onError`. |
| `Running`        | type     | A started program, as returned by `element`.                                |
| `Dispatch`       | type     | Sends a message into a running program.                                     |
| `ErrorContext`   | type     | What the runtime knows about where an error happened.                       |
| `ErrorStep`      | type     | Which stage of the loop raised an error, as reported to `onError`.          |

### Testing

| Export          | Kind     | Summary                                                                                 |
| --------------- | -------- | --------------------------------------------------------------------------------------- |
| `flattenCmd`    | function | Flatten a `Cmd` tree to its working leaves, in order, without performing anything.      |
| `runCmd`        | function | Perform a `Cmd` with the real interpreter and resolve with every message it dispatched. |
| `RunCmdOptions` | type     | Options for `runCmd`.                                                                   |
| `CmdError`      | class    | The error `runCmd` rejects with when an effect, task or `toMsg` failed.                 |
| `flattenSubs`   | function | Flatten a `Sub` tree to its `Source` leaves, in order.                                  |

## Contributing

This is a personal project maintained for my own work and is not accepting
contributions. Bug reports via
[issues](https://github.com/B-Jones-RFD/tea-set/issues) are welcome;
security problems go through [private reporting](SECURITY.md).

If you want to build it locally:

```sh
pnpm install
pnpm dev        # vitest in watch mode
pnpm run ci     # lint, test (including type tests), build, package checks
pnpm run docs   # generate the API reference into docs/
```

The tests also run in Chromium and WebKit. Install those browsers once with
`pnpm exec playwright install chromium webkit`, then run
`pnpm run test:browser`.

## Versioning

[SemVer](https://semver.org/). A change to an exported type is treated as an API change. See the [CHANGELOG](CHANGELOG.md) for release notes and breaking changes.

## License

[MIT](LICENSE). Versions before 2.1.0 were released under Apache-2.0.
