import {useQuery} from '@tanstack/react-query'
import {Clock, MapPin} from 'lucide-react'
import type {RecordData,Contract} from '../lib/api'
import {apiPath,request,normalizePage,templatePath,withId} from '../lib/api'
import {display,label} from '../lib/resources'
import {Card,ErrorBox,Loading,Empty} from './ui'
import {Cell} from './RecordTable'

export function RecordDetails({row}:{row:RecordData}) {
  return <dl className="detail-grid">{Object.entries(row).map(([key,value])=><div key={key}><dt>{label(key)}</dt><dd><Cell field={key} value={value}/></dd></div>)}</dl>
}
export function Timeline({entries}:{entries:RecordData[]}) {
  if(!entries.length)return <Empty title="No delivery events" description="History appears when the backend records events."/>
  return <ol className="timeline">{entries.map((entry,i)=>{
    const status=entry.nouveau_statut??entry.statut??entry.status
    const date=entry.date_changement??entry.date_creation??entry.date_evenement??entry.date_statut??entry.date_update??entry.created_at??entry.date??entry.timestamp
    const remaining=Object.entries(entry).filter(([key])=>!['id','colis_id','nouveau_statut','statut','status','date_changement','date_creation','date_evenement','date_statut','date_update','created_at','date','timestamp'].includes(key))
    return <li key={String(entry.id??i)}><span className="timeline-icon"><Clock size={15}/></span><div className="timeline-item"><div className="timeline-top"><Cell field="statut" value={status}/><span className="muted small">{display(date)}</span></div>
      {remaining.filter(([,value])=>value!==null&&value!=='').map(([key,value])=><p key={key} className="small"><strong>{label(key)}:</strong> {display(value)}</p>)}
    </div></li>
  })}</ol>
}
export function ParcelHistory({contract,id}:{contract:Contract;id:unknown}) {
  const path=templatePath(contract,'/colis','/history')
  const fallback=Object.keys(contract.paths).find(p=>/\/historique-livraison\/colis\/\{[^}]+\}$/.test(p))
  const query=useQuery({queryKey:['history',id],enabled:!!id&&!!(path||fallback),queryFn:async()=>{
    const url=path?apiPath(withId(path,id)):withId(fallback!,id)
    return normalizePage(await request(url)).items
  }})
  return <Card className="history-card"><h2 className="section-heading"><MapPin size={19}/> Delivery history</h2>
    {!path&&!fallback?<Empty title="History unavailable" description="No history endpoint in the backend contract."/>:query.isPending?<Loading/>:query.isError?<ErrorBox error={query.error} onRetry={()=>query.refetch()}/>:<Timeline entries={query.data||[]}/>}
  </Card>
}
