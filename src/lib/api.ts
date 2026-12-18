// All browser requests use the same-origin Vite proxy; no credentials are bundled.
const API_PREFIX = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
export const apiPath = (path: string) => API_PREFIX + path

export type RecordData = Record<string, unknown>
export type Schema = {
  $ref?: string; type?: string | string[]; title?: string; description?: string;
  properties?: Record<string, Schema>; required?: string[]; anyOf?: Schema[]; oneOf?: Schema[];
  allOf?: Schema[]; enum?: unknown[]; items?: Schema; default?: unknown; format?: string;
  minLength?: number; maxLength?: number; minimum?: number; maximum?: number;
  exclusiveMinimum?: number; exclusiveMaximum?: number; pattern?: string; readOnly?: boolean
}
export type Parameter = { name: string; in: string; required?: boolean; schema?: Schema; description?: string }
export type Operation = { parameters?: Parameter[]; requestBody?: { content?: Record<string, {schema?: Schema}> } }
export type Contract = { paths: Record<string, Record<string, Operation>>; components?: {schemas?: Record<string, Schema>} }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.name = 'ApiError'; this.status = status }
}

export function errorMessage(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return value.message
  if (Array.isArray(value)) return value.map(v => {
    if (v && typeof v === 'object') {
      const row = v as RecordData
      return [Array.isArray(row.loc) ? row.loc.filter(x => x !== 'body' && x !== 'query').join('.') : '', row.msg || row.message].filter(Boolean).join(': ')
    }
    return String(v)
  }).join('; ')
  if (value && typeof value === 'object') {
    const row = value as RecordData
    return errorMessage(row.detail ?? row.message ?? row.error ?? JSON.stringify(value))
  }
  return 'Unexpected server response.'
}

export async function request<T = unknown>(path: string, options: RequestInit = {}, timeout = 20000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const headers = new Headers(options.headers)
    if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
    const response = await fetch(path, { ...options, headers, signal: controller.signal })
    const raw = await response.text()
    let data: unknown = raw
    try { data = raw ? JSON.parse(raw) : undefined } catch { /* plain-text error */ }
    if (!response.ok) throw new ApiError(response.status, errorMessage(data) || response.statusText)
    return data as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('Request timed out. Check whether the backend is ready.')
    if (error instanceof TypeError) throw new Error('Cannot connect to SmartLogi. Check the backend and Docker network.')
    throw error
  } finally { clearTimeout(timer) }
}
export const json = (method: string, data: unknown): RequestInit => ({method, body: JSON.stringify(data)})

export function resolveSchema(contract: Contract, input: Schema = {}, depth = 0): Schema {
  if (depth > 12) return input
  if (input.$ref) {
    const key = input.$ref.split('/').pop() || ''
    const target = contract.components?.schemas?.[key]
    if (target) return {...resolveSchema(contract, target, depth + 1), ...Object.fromEntries(Object.entries(input).filter(([k]) => k !== '$ref'))}
  }
  if (input.allOf?.length) {
    const merged = input.allOf.reduce<Schema>((acc, s) => {
      const resolved = resolveSchema(contract, s, depth + 1)
      return {...acc, ...resolved, properties: {...acc.properties, ...resolved.properties}, required: [...new Set([...(acc.required || []), ...(resolved.required || [])])]}
    }, {})
    return {...merged, ...input, properties: {...merged.properties, ...input.properties}, required: [...new Set([...(merged.required || []), ...(input.required || [])])]}
  }
  return input
}

export function isNullable(contract: Contract, input: Schema): boolean {
  const s = resolveSchema(contract, input)
  return s.type === 'null' || (Array.isArray(s.type) && s.type.includes('null')) ||
    [...(s.anyOf || []), ...(s.oneOf || [])].some(v => resolveSchema(contract, v).type === 'null')
}

export function fieldSchema(contract: Contract, input: Schema): Schema {
  const s = resolveSchema(contract, input)
  const variants = s.anyOf || s.oneOf
  const nonNull = variants?.filter(v => resolveSchema(contract, v).type !== 'null')
  if (nonNull?.length === 1) return {...s, ...fieldSchema(contract, nonNull[0]), default: s.default}
  if (Array.isArray(s.type)) return {...s, type: s.type.find(t => t !== 'null')}
  return s
}
export function operation(contract: Contract, path: string, method: string): Operation | undefined {
  return contract.paths[apiPath(path)]?.[method.toLowerCase()]
}
export function bodySchema(contract: Contract, path: string, method: string, content = 'application/json'): Schema | undefined {
  const value = operation(contract, path, method)?.requestBody?.content?.[content]?.schema
  return value ? fieldSchema(contract, value) : undefined
}
export function templatePath(contract: Contract, base: string, suffix = ''): string | undefined {
  return Object.keys(contract.paths).map(path => path.startsWith(API_PREFIX) ? path.slice(API_PREFIX.length) : '').find(path => {
    const prefix = base + '/'
    return path.startsWith(prefix) && /^\{[^/]+\}$/.test(path.slice(prefix.length, suffix ? -suffix.length : undefined)) && (!suffix || path.endsWith(suffix))
  })
}
export const withId = (template: string, id: unknown) => template.replace(/\{[^}]+\}/g, encodeURIComponent(String(id)))
export type Page = {items: RecordData[]; total?: number; page: number; pageSize: number; pages?: number; flat: boolean}
export function normalizePage(value: unknown, page = 1, pageSize = 10): Page {
  if (Array.isArray(value)) return {items: value as RecordData[], page, pageSize, flat: true}
  const data = value as RecordData | null
  if (!data || typeof data !== 'object') throw new Error('Unexpected collection response.')
  const items = data.items ?? data.results ?? data.data ?? data.records
  if (!Array.isArray(items)) throw new Error('The API did not return a recognizable list.')
  const meta = (data.pagination ?? data.meta ?? {}) as RecordData
  const num = (...values: unknown[]) => values.find(v => typeof v === 'number') as number | undefined
  const size = num(data.page_size, data.limit, meta.page_size) ?? pageSize
  const total = num(data.total, data.total_count, meta.total)
  return {items: items as RecordData[], page: num(data.page, meta.page) ?? page, pageSize: size, total, pages: num(data.total_pages, data.pages, meta.total_pages) ?? (total === undefined ? undefined : Math.ceil(total / size)), flat: false}
}
export async function collection(path: string, params: Record<string, string>, page = 1, size = 10) {
  const query = new URLSearchParams(Object.entries(params).filter(([,v]) => v !== ''))
  const url = () => apiPath(path) + (query.size ? '?' + query : '')
  let result: unknown
  try { result = await request(url()) }
  catch(error) {
    // Older recipient router exposes a plain list but advertises pagination;
    // if the endpoint is repaired and rejects extra legacy params, retry without them.
    if (!(error instanceof ApiError) || error.status !== 422 || path !== '/destinataires' || !query.has('page') || !query.has('skip')) throw error
    query.delete('skip'); query.delete('limit')
    result = await request(url())
  }
  return normalizePage(result, page, size)
}
export const messageOf = (error: unknown) => errorMessage(error)
