import {useState} from 'react'
import type {FormEvent} from 'react'
import {useQuery} from '@tanstack/react-query'
import {Upload} from 'lucide-react'
import {apiPath, bodySchema, collection, fieldSchema, isNullable, request, withId} from '../lib/api'
import type {Contract, Schema, RecordData} from '../lib/api'
import {getListParams, label, resources, relationPaths, rowName, statusText} from '../lib/resources'
import {Button, ErrorBox} from './ui'

type Props = {contract:Contract; schema:Schema; initial?:RecordData; patch?:boolean; parcel?:RecordData; onSubmit:(data:RecordData)=>Promise<unknown>; onCancel:()=>void; proofUpload?:boolean}
import {initialValues,serializeForm} from '../lib/forms'
function RelationInput({contract,name,value,onChange,required,parcel}:{contract:Contract;name:string;value:string;onChange:(v:string)=>void;required:boolean;parcel?:RecordData}) {
  const path=relationPaths[name]
  const resource=Object.values(resources).find(r=>r.path===path)!
  const zoneId=parcel?.zone_id
  const availableTemplate=Object.keys(contract.paths).find(p=>/\/livreurs\/zone\/\{[^}]+\}\/available$/.test(p))
  const query=useQuery({queryKey:['relation',name,name==='livreur_id'?zoneId:null],queryFn:async()=>{
    if(name==='livreur_id' && zoneId && availableTemplate) {
      const data=await request(withId(availableTemplate,zoneId))
      if(Array.isArray(data)) return data as RecordData[]
    }
    const rows:RecordData[]=[]
    for(let page=1;page<=10;page++){
      const result=await collection(path,getListParams(contract,resource,page,100),page,100)
      const fresh=result.items.filter(row=>!rows.some(r=>r.id===row.id))
      rows.push(...fresh)
      if(fresh.length<result.items.length || result.items.length<100 || (result.pages!==undefined && page>=result.pages)) break
    }
    return rows
  }})
  const rows=query.data || []
  return <><select id={'form-'+name} value={value} onChange={e=>onChange(e.target.value)} required={required}>
    <option value="">{query.isPending?'Loading choices…':'Select '+label(name).toLowerCase()}</option>
    {value && !rows.some(r=>String(r.id)===value) && <option value={value}>#{value}</option>}
    {rows.map(r=><option key={String(r.id)} value={String(r.id)}>{rowName(r)} · #{String(r.id)}</option>)}
  </select>{query.isError && <div className="field-help">Could not load choices. <button type="button" className="text-button" onClick={()=>query.refetch()}>Retry</button></div>}
  {query.isError && <input aria-label={label(name)+' ID'} type="number" min="1" value={value} onChange={e=>onChange(e.target.value)} placeholder="Enter existing ID"/>}
  {rows.length>=1000 && <p className="field-help">First 1,000 records shown.</p>}</>
}
export function ProofUpload({contract,onUploaded}:{contract:Contract;onUploaded:(data:unknown)=>void}) {
  const [file,setFile]=useState<File>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState<unknown>()
  const [result,setResult]=useState('')
  const schema=bodySchema(contract,'/colis/proofs','post','multipart/form-data')
  const field=Object.entries(schema?.properties||{}).find(([,s])=>fieldSchema(contract,s).format==='binary')?.[0]
  async function upload() {
    if(!file||!field)return
    setBusy(true);setError(undefined);setResult('')
    try{
      const body=new FormData();body.append(field,file)
      const data=await request(apiPath('/colis/proofs'),{method:'POST',body},60000)
      setResult(typeof data==='string'?data:JSON.stringify(data))
      onUploaded(data)
    }catch(e){setError(e)}finally{setBusy(false)}
  }
  if(!field) return null
  return <div className="proof-box"><label className="field"><span>Upload proof of delivery</span><input type="file" accept="image/*,application/pdf" onChange={e=>setFile(e.target.files?.[0])}/></label>
    <Button variant="secondary" onClick={upload} disabled={!file||busy}><Upload size={16}/>{busy?'Uploading…':'Upload proof'}</Button>
    {error!==undefined && <ErrorBox error={error}/>}
    {result&&<p className="field-help break-words" role="status">Uploaded: {result}</p>}
  </div>
}
export default function SchemaForm({contract,schema,initial,patch=false,parcel,onSubmit,onCancel,proofUpload=false}:Props) {
  const [original]=useState(()=>initialValues(contract,schema,initial))
  const [values,setValues]=useState(original)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState<unknown>()
  const change=(key:string,value:string)=>setValues(cur=>({...cur,[key]:value}))
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError(undefined);setBusy(true)
    try {const body=serializeForm(contract,schema,values,original,patch);if(patch&&!Object.keys(body).length) throw new Error('Change at least one field before saving.');await onSubmit(body)}
    catch(e){setError(e)}finally{setBusy(false)}
  }
  const fields=Object.entries(schema.properties||{}).filter(([,s])=>!fieldSchema(contract,s).readOnly)
  const proofKey=fields.find(([k])=>/preuve|proof/i.test(k))?.[0]
  return <form onSubmit={submit} className="form-stack">
    {error!==undefined&&<ErrorBox error={error}/>}
    <div className="form-grid">
      {fields.map(([key,raw])=>{
        const s=fieldSchema(contract,raw);const required=!!schema.required?.includes(key);const value=values[key]||''
        const isNumber=s.type==='integer'||s.type==='number'
        const inputId='form-'+key
        return <div className="field" key={key}><label htmlFor={inputId}>{label(key)} {required&&<span className="required">*</span>}</label>
          {relationPaths[key] ? <RelationInput contract={contract} name={key} value={value} onChange={v=>change(key,v)} required={required} parcel={parcel}/>
           : s.enum ? <select id={inputId} value={value} onChange={e=>change(key,e.target.value)} required={required}><option value="">Select {label(key).toLowerCase()}</option>{s.enum.map(v=><option key={String(v)} value={String(v)}>{key==='statut'?statusText(v):String(v)}</option>)}</select>
           : s.type==='boolean' ? <select id={inputId} value={value} onChange={e=>change(key,e.target.value)} required={required}><option value="">Not set</option><option value="true">Yes</option><option value="false">No</option></select>
           : s.type==='object'||s.type==='array'||/description|adresse|commentaire|notes/.test(key) ? <textarea id={inputId} rows={3} value={value} onChange={e=>change(key,e.target.value)} required={required} maxLength={s.maxLength} minLength={s.minLength}/>
           : <input id={inputId} value={value} onChange={e=>change(key,e.target.value)} required={required} type={isNumber?'number':s.format==='email'?'email':s.format==='date'?'date':s.format==='date-time'?'datetime-local':'text'} step={s.type==='integer'?1:isNumber?'any':undefined} min={s.minimum} max={s.maximum} minLength={s.minLength} maxLength={s.maxLength}/>}
          {s.description&&<p className="field-help">{s.description}</p>}
          {isNullable(contract,raw)&&patch&&<p className="field-help">Clear to remove this optional value.</p>}
        </div>
      })}
    </div>
    {proofUpload&&proofKey&&<ProofUpload contract={contract} onUploaded={data=>{
      const row=typeof data==='object'&&data?data as RecordData:{}
      const proof=typeof data==='string'?data:row[proofKey]??row.url??row.path??row.file_path??row.file_url??row.proof_path??row.proof_url??row.preuve_url??row.chemin??row.chemin_fichier
      if(typeof proof==='string')change(proofKey,proof)
    }}/>}
    <div className="form-actions"><Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy?'Saving…':'Save changes'}</Button></div>
  </form>
}

