import {useState} from 'react'
import {useQueryClient,useQuery} from '@tanstack/react-query'
import {ArrowDownUp, ChevronLeft,ChevronRight,Filter,Plus,Search,RefreshCw,UserRoundCheck,Truck,Upload,Eye} from 'lucide-react'
import {apiPath,bodySchema,fieldSchema,operation,request,templatePath,withId} from '../lib/api'
import type {Contract,RecordData,Schema} from '../lib/api'
import {display,label,rowName,statusText} from '../lib/resources'
import type {Resource} from '../lib/resources'
import {useCollection,useContract} from '../lib/hooks'
import {Button,Card,Empty,ErrorBox,Loading,Modal,PageHeader} from '../components/ui'
import RecordTable from '../components/RecordTable'
import SchemaForm,{ProofUpload} from '../components/SchemaForm'
import {sendForm} from '../lib/forms'
import {RecordDetails,ParcelHistory} from '../components/ParcelDetails'

type Action={kind:'create'|'edit'|'view'|'delete'|'assign'|'status'|'proof';row?:RecordData}
type Filters=Record<string,string>
function FilterInput({name,schema,value,onChange}:{name:string;schema:Schema;value:string;onChange:(v:string)=>void}) {
  const choices=schema.enum||(schema.type==='boolean'?[true,false]:undefined)
  return <label className="field"><span>{label(name)}</span>{choices?<select value={value} onChange={e=>onChange(e.target.value)}><option value="">Any</option>{choices.map(v=><option key={String(v)} value={String(v)}>{name==='statut'?statusText(v):String(v)}</option>)}</select>:<input value={value} onChange={e=>onChange(e.target.value)} type={schema.type==='integer'||schema.type==='number'?'number':schema.format==='date'?'date':'text'} placeholder={label(name)}/>}</label>
}
function DetailView({contract,resource,row,onAction}:{contract:Contract;resource:Resource;row:RecordData;onAction:(a:Action)=>void}) {
  const template=templatePath(contract,resource.path)
  const query=useQuery({queryKey:['detail',resource.key,row.id],enabled:!!template&&!!operation(contract,template,'get'),queryFn:()=>request<RecordData>(apiPath(withId(template!,row.id)))})
  const record=query.data||row
  return <div className="stack">
    {query.isError&&<ErrorBox error={query.error} onRetry={()=>query.refetch()}/>}
    <RecordDetails row={record}/>
    {resource.key==='colis'&&<>
      <div className="detail-actions">
        {templatePath(contract,resource.path,'/assign')&&<Button variant="secondary" onClick={()=>onAction({kind:'assign',row:record})}><UserRoundCheck size={17}/> Assign courier</Button>}
        {templatePath(contract,resource.path,'/status')&&<Button onClick={()=>onAction({kind:'status',row:record})}><Truck size={17}/> Change status</Button>}
        {operation(contract,'/colis/proofs','post')&&<Button variant="secondary" onClick={()=>onAction({kind:'proof',row:record})}><Upload size={17}/> Upload proof</Button>}
      </div>
      <ParcelHistory contract={contract} id={row.id}/>
    </>}
  </div>
}
export default function ResourcePage({resource}:{resource:Resource}) {
  const contract=useContract()
  const [page,setPage]=useState(1)
  const [size,setSize]=useState(10)
  const [draft,setDraft]=useState<Filters>({})
  const [filters,setFilters]=useState<Filters>({})
  const [expanded,setExpanded]=useState(false)
  const [action,setAction]=useState<Action>()
  const [notice,setNotice]=useState('')
  const [mutationError,setMutationError]=useState<unknown>()
  const [busy,setBusy]=useState(false)
  const cache=useQueryClient()
  const params=operation(contract.data||{paths:{}},resource.path,'get')?.parameters?.filter(p=>p.in==='query')||[]
  const searchName=params.find(p=>['search','q','query','keyword'].includes(p.name))?.name
  const [localSearch,setLocalSearch]=useState('')
  const query=useCollection(resource,contract.data,page,size,filters)
  const spec=contract.data
  const detail=spec?templatePath(spec,resource.path):undefined
  const canCreate=!!spec&&!!operation(spec,resource.path,'post')
  const canEdit=!!spec&&!!detail&&!!operation(spec,detail,'patch')
  const canDelete=!!spec&&!!detail&&!!operation(spec,detail,'delete')
  const rows=(query.data?.items||[]).filter(row=>{
    const term=(localSearch || (query.data?.flat&&resource.key==='destinataires'&&searchName?filters[searchName]:'') || '').trim().toLowerCase()
    if(!term)return true
    return Object.values(row).some(v=>display(v).toLowerCase().includes(term))
  })
  const known=Object.keys(query.data?.items[0]||{})
  const columns=resource.columns.filter(c=>known.includes(c))
  if(!columns.length)columns.push(...known.filter(k=>k!=='id').slice(0,6))
  if(!columns.length)columns.push('id')
  const extraParams=params.filter(p=>!['page','page_size','skip','limit',searchName].includes(p.name))
  function open(a:Action) {setMutationError(undefined);setAction(a);setNotice('')}
  async function saved(path:string,method:string,data:RecordData) {
    setBusy(true)
    try {
      await sendForm(path,method,data)
      await cache.invalidateQueries({predicate:q=>q.queryKey[0]!=='contract'})
      setAction(undefined);setNotice('Changes saved successfully.')
    } finally { setBusy(false) }
  }
  async function remove() {
    if(!detail||!action?.row)return
    setBusy(true);setMutationError(undefined)
    try{
      await request(apiPath(withId(detail,action.row.id)),{method:'DELETE'})
      setAction(undefined);setNotice('Record deleted.')
      await cache.invalidateQueries({predicate:q=>q.queryKey[0]!=='contract'})
      if(rows.length===1&&page>1)setPage(page-1)
    }catch(e){setMutationError(e)}finally{setBusy(false)}
  }
  const formPath=action?.kind==='create'?resource.path:action?.kind==='assign'&&spec?templatePath(spec,resource.path,'/assign'):action?.kind==='status'&&spec?templatePath(spec,resource.path,'/status'):detail
  const method=action?.kind==='create'?'post':'patch'
  const formSchema=spec&&formPath?bodySchema(spec,formPath,method):undefined
  const total=query.data?.total
  const hasNext=query.data?.pages!==undefined?page<query.data.pages:(query.data?.items.length||0)>=size
  return <div className="stack">
    <PageHeader title={resource.title} description={resource.description} action={canCreate&&<Button onClick={()=>open({kind:'create'})}><Plus size={18}/> New {resource.singular}</Button>}/>
    {notice&&<div className="notice" role="status">{notice}<button className="text-button" onClick={()=>setNotice('')}>Dismiss</button></div>}
    {contract.isPending?<Loading label="Connecting to backend…"/>:contract.isError?<ErrorBox error={contract.error} onRetry={()=>contract.refetch()}/>:<>
      <Card className="table-card">
        <form className="toolbar" onSubmit={e=>{e.preventDefault();setFilters(draft);setPage(1)}}>
          <div className="search-box"><Search size={18}/><input aria-label={searchName?'Search records':'Filter loaded rows'} placeholder={searchName?`Search ${resource.title.toLowerCase()}…`:'Filter loaded rows…'} value={searchName?draft[searchName]||'':localSearch} onChange={e=>searchName?setDraft({...draft,[searchName]:e.target.value}):setLocalSearch(e.target.value)}/></div>
          {searchName&&<Button type="submit" variant="secondary">Search</Button>}
          {extraParams.length>0&&<Button variant="secondary" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><Filter size={16}/> Filters <ArrowDownUp size={14}/></Button>}
          <Button variant="ghost" aria-label="Refresh records" onClick={()=>query.refetch()}><RefreshCw size={17}/></Button>
          {expanded&&<div className="filter-panel">
            <div className="form-grid">{extraParams.map(p=><FilterInput key={p.name} name={p.name} schema={fieldSchema(spec!,p.schema||{})} value={draft[p.name]||''} onChange={value=>setDraft(cur=>({...cur,[p.name]:value}))}/>)}</div>
            <div className="form-actions"><Button variant="secondary" onClick={()=>{setDraft({});setFilters({});setLocalSearch('');setPage(1)}}>Clear filters</Button><Button type="submit">Apply filters</Button></div>
          </div>}
        </form>
        {query.isPending?<Loading/>:query.isError?<ErrorBox error={query.error} onRetry={()=>query.refetch()}/>:<>
          {query.data.flat&&resource.key==='destinataires'&&<p className="table-note">The recipients endpoint returns a plain list. Search and sorting may be limited by the backend; use the loaded-row filter if needed.</p>}
          {rows.length?<RecordTable rows={rows} columns={columns} onView={row=>open({kind:'view',row})} onEdit={canEdit?row=>open({kind:'edit',row}):undefined} onDelete={canDelete?row=>open({kind:'delete',row}):undefined}/>:<Empty title={localSearch?'No matching loaded rows':'No records found'} description={canCreate?'Create a record or adjust your filters.':'Try changing the filters.'} action={canCreate?<Button variant="secondary" onClick={()=>open({kind:'create'})}><Plus size={16}/> New {resource.singular}</Button>:undefined}/>}
          <div className="pagination"><div className="muted small">{total!==undefined?`${total} records`:`${query.data.items.length} records loaded`} · Page {page}{query.data.pages!==undefined?` of ${Math.max(1,query.data.pages)}`:''}</div>
            <div className="pagination-controls"><label className="small">Rows <select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}><option>10</option><option>25</option><option>50</option></select></label><Button variant="secondary" aria-label="Previous page" disabled={page===1} onClick={()=>setPage(page-1)}><ChevronLeft size={17}/></Button><Button variant="secondary" aria-label="Next page" disabled={!hasNext} onClick={()=>setPage(page+1)}><ChevronRight size={17}/></Button></div>
          </div>
        </>}
      </Card>
    </>}
    {action&&spec&&<Modal key={action.kind+String(action.row?.id)} title={action.kind==='view'?rowName(action.row!):action.kind==='delete'?`Delete ${resource.singular}`:action.kind==='assign'?'Assign courier':action.kind==='status'?'Update parcel status':action.kind==='proof'?'Proof of delivery':`${action.kind==='create'?'New':'Edit'} ${resource.singular}`} onClose={()=>setAction(undefined)} busy={busy}>
      {action.kind==='view'?<DetailView contract={spec} resource={resource} row={action.row!} onAction={open}/>:action.kind==='delete'?<div className="stack"><p>Delete <strong>{rowName(action.row!)}</strong>? This action cannot be undone.</p>{mutationError!==undefined&&<ErrorBox error={mutationError}/>}<div className="form-actions"><Button variant="secondary" disabled={busy} onClick={()=>setAction(undefined)}>Cancel</Button><Button variant="danger" disabled={busy} onClick={remove}>{busy?'Deleting…':'Delete record'}</Button></div></div>:action.kind==='proof'?<div className="stack"><p className="muted">Upload a proof, then use its returned reference in the status form. Uploading alone does not mark a parcel as delivered.</p><ProofUpload contract={spec} onUploaded={()=>setNotice('Proof uploaded. Apply it in the status form.')}/><Button variant="secondary" onClick={()=>open({kind:'view',row:action.row})}><Eye size={16}/> Back to details</Button></div>:formPath&&formSchema?<SchemaForm contract={spec} schema={formSchema} initial={action.kind==='edit'?action.row:undefined} patch={action.kind==='edit'} parcel={action.row} proofUpload={action.kind==='status'} onCancel={()=>setAction(undefined)} onSubmit={data=>saved(action.kind==='create'?formPath:withId(formPath,action.row?.id),method.toUpperCase(),data)}/>:<ErrorBox error="The backend does not advertise a request schema for this operation."/>}
    </Modal>}
  </div>
}
