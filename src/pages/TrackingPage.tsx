import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {Search, MapPin} from 'lucide-react'
import {apiPath,request} from '../lib/api'
import type {RecordData} from '../lib/api'
import {useContract} from '../lib/hooks'
import {Button,Card,Empty,ErrorBox,Loading,PageHeader,Status} from '../components/ui'
import {ParcelHistory,RecordDetails} from '../components/ParcelDetails'
export default function TrackingPage(){
  const [input,setInput]=useState('')
  const [tracking,setTracking]=useState('')
  const contract=useContract()
  const query=useQuery({queryKey:['tracking',tracking],enabled:!!tracking,queryFn:()=>request<RecordData>(apiPath('/colis/tracking/'+encodeURIComponent(tracking))),retry:false})
  const row=query.data
  return <div className="stack"><PageHeader title="Parcel tracking" description="Find a parcel by its unique tracking number and review its delivery journey."/>
    <Card className="tracking-search"><div className="tracking-icon"><MapPin size={26}/></div><div><h2>Find a shipment</h2><p className="muted small">Enter the tracking number provided at parcel creation.</p></div><form onSubmit={e=>{e.preventDefault();const next=input.trim();if(next===tracking)query.refetch();else setTracking(next)}}><label className="sr-only" htmlFor="tracking">Tracking number</label><input id="tracking" value={input} onChange={e=>setInput(e.target.value)} placeholder="Tracking number" required/><Button type="submit" disabled={!input.trim()||query.isFetching}><Search size={17}/> Track parcel</Button></form></Card>
    {!tracking?<Card><Empty title="Ready to track" description="Enter a tracking number to display real parcel information."/></Card>:query.isFetching?<Loading label="Finding your parcel…"/>:query.isError?<ErrorBox error={query.error} onRetry={()=>query.refetch()}/>:row&&<><Card><div className="section-top"><h2>{String(row.numero_suivi??tracking)}</h2><Status value={row.statut}/></div><RecordDetails row={row}/></Card>{contract.data&&<ParcelHistory contract={contract.data} id={row.id}/>}</>}
    {contract.isError&&tracking&&<ErrorBox error={contract.error} onRetry={()=>contract.refetch()}/>}
  </div>
}
