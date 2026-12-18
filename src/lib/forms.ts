import {fieldSchema,isNullable,request,apiPath,json} from './api'
import type {Contract,Schema,RecordData} from './api'
import {label} from './resources'
export type Values = Record<string,string>
export function initialValues(contract:Contract, schema:Schema, initial?:RecordData):Values {
  return Object.fromEntries(Object.entries(schema.properties || {}).map(([key,raw])=>{
    const s=fieldSchema(contract, raw)
    const value=initial?.[key] ?? (initial ? undefined : s.default)
    return [key, value == null ? '' : typeof value === 'object' ? JSON.stringify(value,null,2) : String(value)]
  }))
}
export function serializeForm(contract:Contract,schema:Schema,values:Values,original:Values,patch=false):RecordData {
  const result:RecordData={}
  for(const [key,raw] of Object.entries(schema.properties || {})) {
    const s=fieldSchema(contract,raw)
    if(s.readOnly) continue
    const value=values[key] ?? ''
    if(patch && value === original[key]) continue
    if(value === '') {
      if(patch && isNullable(contract,raw)) {result[key]=null;continue}
      if(schema.required?.includes(key) || (patch && original[key] !== '')) throw new Error(label(key)+' is required or cannot be cleared.')
      continue
    }
    if(s.type === 'integer' || s.type === 'number') {
      const n=Number(value)
      if(!Number.isFinite(n) || (s.type==='integer' && !Number.isInteger(n))) throw new Error(label(key)+' must be a valid number.')
      result[key]=n
    } else if(s.type==='boolean') result[key]=value==='true'
    else if(s.type==='object' || s.type==='array') result[key]=JSON.parse(value)
    else if(s.enum) result[key]=s.enum.find(v=>String(v)===value) ?? value
    else result[key]=value
  }
  return result
}

export const sendForm=(path:string,method:string,data:RecordData)=>request(apiPath(path),json(method,data))
