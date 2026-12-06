import { expect, it } from 'vitest'
import { externalizeRapierWasm } from './rapierWasmAsset'

const binary = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0])
const initializer = (bytes: Buffer) => `async function init(){await wasmInit({module_or_path:base64.toByteArray(${JSON.stringify(bytes.toString('base64'))}).buffer})}`

it('emits a valid standalone WASM binary and retains the async initializer', async () => {
  const result = externalizeRapierWasm(initializer(binary), '/play/')
  expect(result.bytes).toEqual(binary)
  expect(result.fileName).toBe('assets/rapier3d-93a44bbb96c7.wasm')
  expect(result.code).toBe('async function init(){await wasmInit({module_or_path:fetch("/play/assets/rapier3d-93a44bbb96c7.wasm")})}')
  expect(await WebAssembly.compile(new Uint8Array(result.bytes))).toBeInstanceOf(WebAssembly.Module)
})

it('rejects missing or multiple initializers and binaries over the existing cache limit', () => {
  expect(() => externalizeRapierWasm('', '/')).toThrow('exactly one')
  expect(() => externalizeRapierWasm(initializer(binary).repeat(2), '/')).toThrow('exactly one')
  const large = Buffer.alloc(3 * 1024 * 1024 + 1)
  binary.copy(large)
  expect(() => externalizeRapierWasm(initializer(large), '/')).toThrow('3 MiB')
})
