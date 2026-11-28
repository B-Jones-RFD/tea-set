// tsconfig.json loads no Node types and lib ES2022 has no DOM, so the
// compiler rejects Node APIs in src/ (Utility profile, runtime neutrality).
// These are the web globals tea-set uses, which Node and every Baseline
// browser provide. Declared narrowly, with only the members src/ uses,
// rather than adding DOM to lib. tests/ and examples/ get the full types
// from @types/node and exclude this file, so the declarations don't clash.

interface AbortSignal {
  readonly aborted: boolean
  readonly reason: unknown
}

interface AbortController {
  readonly signal: AbortSignal
  abort(reason?: unknown): void
}
declare var AbortController: {
  prototype: AbortController
  new (): AbortController
}

interface DOMException extends Error {
  readonly name: string
}
declare var DOMException: {
  prototype: DOMException
  new (message?: string, name?: string): DOMException
}
