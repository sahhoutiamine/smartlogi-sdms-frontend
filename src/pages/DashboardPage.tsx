import {Link} from 'react-router-dom'
import {useQuery} from '@tanstack/react-query'
import {ArrowRight,Package,PackageCheck,Truck,MapPin,RefreshCw} from 'lucide-react'
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid,Cell} from 'recharts'
import {collection,operation} from '../lib/api'
import type {RecordData} from '../lib/api'
import {getListParams,resources,statusText,statusTone} from '../lib/resources'
import {useContract,useCollection} from '../lib/hooks'
import {Button,Card,Empty,ErrorBox,Loading,PageHeader} from '../components/ui'
import RecordTable from '../components/RecordTable'
const palette:Record<string,string>={success:'#059669',purple:'#6366f1',warning:'#d97706',danger:'#dc2626',info:'#2563eb',default:'#94a3b8'}
export default function DashboardPage(){
  const contract=useContract()
  const parcelQuery=useQuery({queryKey:['dashboard-parcels'],enabled:!!contract.data,queryFn:async()=>{
    const rows:RecordData[]=[];let total:number|undefined;let complete=false
    const params=operation(contract.data!,'/colis','get')?.parameters||[]
    const sort=params.find(p=>p.name==='sort_by')
    const extra:Record<string,string>=sort?{sort_by:'date_creation',sort_order:'desc'}:{}
    // If the API uses different sort fields, fall back to its default ordering.
    for(let page=1;page<=10;page++){
      let result
      try{result=await collection('/colis',getListParams(contract.data!,resources.colis,page,100,extra),page,100)}
      catch(e){if(!Object.keys(extra).length)throw e;result=await collection('/colis',getListParams(contract.data!,resources.colis,page,100),page,100)}
      total=result.total??total
      const fresh=result.items.filter(row=>!rows.some(r=>r.id===row.id))
      rows.push(...fresh)
      if(total!==undefined&&rows.length>=total){complete=true;break}
      if(fresh.length<result.items.length)break
      if(result.items.length<100||(result.pages!==undefined&&page>=result.pages)){complete=true;break}
    }
    return {rows,total,complete}
  }})
  const zones=useCollection(resources.zones,contract.data,1,100)
  const rows=parcelQuery.data?.rows||[]
  const counts=rows.reduce<Record<string,{name:string;count:number;tone:string}>>((acc,row)=>{
    const raw=String(row.statut??'Unknown')
    acc[raw]??={name:statusText(raw),count:0,tone:statusTone(raw)}
    acc[raw].count++
    return acc
  },{})
  const bars=Object.values(counts).sort((a,b)=>b.count-a.count)
  const delivered=bars.filter(b=>b.tone==='success').reduce((n,b)=>n+b.count,0)
  const transit=bars.filter(b=>b.tone==='purple').reduce((n,b)=>n+b.count,0)
  const kpis=[
    {title:'Total parcels',value:parcelQuery.data?.total??(parcelQuery.data?.complete?rows.length:undefined),icon:Package,tone:'blue',note:'Registered shipments'},
    {title:'In transit',value:parcelQuery.data?transit:undefined,icon:Truck,tone:'purple',note:parcelQuery.data?.complete?'All shipments':'Loaded shipments'},
    {title:'Delivered',value:parcelQuery.data?delivered:undefined,icon:PackageCheck,tone:'green',note:parcelQuery.data?.complete?'All shipments':'Loaded shipments'},
    {title:'Delivery zones',value:zones.data?.total??(zones.data&&zones.data.items.length<100?zones.data.items.length:undefined),icon:MapPin,tone:'amber',note:'Registered zones'}
  ]
  return <div className="stack"><PageHeader title="Overview" description="Monitor your delivery operations and parcel activity." action={<Button variant="secondary" onClick={()=>{contract.refetch();parcelQuery.refetch();zones.refetch()}}><RefreshCw size={16}/> Refresh</Button>}/>
    {contract.isError?<ErrorBox error={contract.error} onRetry={()=>contract.refetch()}/>:contract.isPending?<Loading label="Connecting to SmartLogi…"/>:<>
      <div className="kpi-grid">{kpis.map(k=>{const Icon=k.icon;return <Card key={k.title} className="kpi"><div className="kpi-top"><span>{k.title}</span><div className={'kpi-icon '+k.tone}><Icon size={22}/></div></div><strong>{k.value===undefined?'—':k.value.toLocaleString('en')}</strong><small>{k.note}</small></Card>})}</div>
      {parcelQuery.isError&&<ErrorBox error={parcelQuery.error} onRetry={()=>parcelQuery.refetch()}/>}
      {zones.isError&&<ErrorBox error={zones.error} onRetry={()=>zones.refetch()}/>}
      {parcelQuery.data&&!parcelQuery.data.complete&&<p className="table-note">Status statistics cover {rows.length} loaded parcels. Total uses the API total when available.</p>}
      <div className="dashboard-grid">
        <Card><div className="section-top"><div><h2>Parcel status breakdown</h2><p className="muted small">Number of shipments by status</p></div></div>
          {parcelQuery.isPending?<Loading/>:bars.length?<div className="chart" role="img" aria-label={bars.map(b=>b.name+': '+b.count).join(', ')}><ResponsiveContainer width="100%" height={260}><BarChart data={bars} layout="vertical" margin={{left:5,right:22,top:10,bottom:0}}><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0"/><XAxis type="number" allowDecimals={false} tick={{fontSize:12}} axisLine={false} tickLine={false}/><YAxis dataKey="name" type="category" width={100} tick={{fontSize:11}} axisLine={false} tickLine={false}/><Tooltip cursor={{fill:'#f1f5f9'}}/><Bar dataKey="count" name="Parcels" radius={[0,5,5,0]} barSize={23}>{bars.map(b=><Cell key={b.name} fill={palette[b.tone]}/>)}</Bar></BarChart></ResponsiveContainer></div>:<Empty title="No parcel activity" description="Create your first parcel to see the breakdown."/>}
        </Card>
        <Card><h2>Delivery completion</h2><p className="muted small">Delivered share of loaded shipments</p>
          <div className="completion"><div className="ring" style={{background:`conic-gradient(#059669 ${rows.length?delivered/rows.length*100:0}%, #e8edf4 0)`}}><div><strong>{rows.length?Math.round(delivered/rows.length*100)+'%':'—'}</strong><span>Delivered</span></div></div></div>
          <div className="completion-footer"><span><b>{delivered}</b> delivered</span><span><b>{Math.max(0,rows.length-delivered)}</b> other</span></div>
        </Card>
      </div>
      <Card className="table-card"><div className="section-top padded"><div><h2>Recent parcel records</h2><p className="muted small">Latest loaded records from your backend</p></div><Link className="btn btn-secondary" to="/parcels">All parcels <ArrowRight size={16}/></Link></div>
        {parcelQuery.isPending?<Loading/>:<RecordTable rows={rows.slice().sort((a,b)=>String(b.date_creation??'').localeCompare(String(a.date_creation??''))).slice(0,5)} columns={['numero_suivi','statut','zone_id','date_creation']}/>}
      </Card>
    </>}
  </div>
}
