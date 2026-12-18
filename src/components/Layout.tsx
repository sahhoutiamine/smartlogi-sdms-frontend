import {useState} from 'react'
import {NavLink,Outlet,useLocation} from 'react-router-dom'
import {Box, LayoutDashboard, Package, Users, UserRound, Truck, MapPin, Search, MessageCircle, Menu, X, ChevronRight, CircleHelp} from 'lucide-react'
import {useQuery} from '@tanstack/react-query'
import {request} from '../lib/api'
import {Badge,Button} from './ui'
const groups=[
  {label:'Workspace',links:[{to:'/',label:'Overview',icon:LayoutDashboard},{to:'/parcels',label:'Parcels',icon:Package},{to:'/tracking',label:'Tracking',icon:Search}]},
  {label:'Management',links:[{to:'/senders',label:'Senders',icon:Users},{to:'/recipients',label:'Recipients',icon:UserRound},{to:'/couriers',label:'Couriers',icon:Truck},{to:'/zones',label:'Delivery zones',icon:MapPin}]},
  {label:'Support',links:[{to:'/chatbot',label:'AI assistant',icon:MessageCircle}]}
]
export default function Layout(){
  const [open,setOpen]=useState(false)
  const location=useLocation()
  const current=groups.flatMap(g=>g.links).find(x=>x.to===location.pathname)?.label||'Workspace'
  const health=useQuery({queryKey:['health'],queryFn:()=>request('/health'),retry:false,refetchInterval:30000})
  return <div className="app-shell">
    {open&&<button className="mobile-overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
    <aside className={'sidebar '+(open?'sidebar-open':'')} aria-label="Main navigation">
      <div className="brand"><div className="brand-mark"><Box size={25} strokeWidth={2.2}/></div><div><strong>SmartLogi<span>.</span></strong><small>Delivery management</small></div><button className="mobile-close" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={22}/></button></div>
      <nav>{groups.map(g=><div key={g.label} className="nav-group"><p>{g.label}</p>{g.links.map(link=><NavLink end={link.to==='/'} key={link.to} to={link.to} onClick={()=>setOpen(false)} className={({isActive})=>'nav-link '+(isActive?'active':'')}><link.icon size={19}/><span>{link.label}</span></NavLink>)}</div>)}</nav>
      <div className="sidebar-footer"><a href="/docs" target="_blank" rel="noreferrer" className="nav-link"><CircleHelp size={19}/> API documentation <ChevronRight size={15}/></a><span className="sidebar-version">SmartLogi SDMS</span></div>
    </aside>
    <div className="app-main"><header className="topbar"><div className="breadcrumb"><Button variant="ghost" className="mobile-toggle" aria-label="Open navigation" onClick={()=>setOpen(true)}><Menu size={22}/></Button><span>Workspace</span><ChevronRight size={15}/><strong>{current}</strong></div><div className="topbar-right"><Badge tone={health.isError?'danger':health.isPending?'default':'success'}>{health.isError?'API unavailable':health.isPending?'Connecting':'API reachable'}</Badge><div className="workspace-avatar" aria-label="SmartLogi workspace">SL</div></div></header><main className="content"><Outlet/></main></div>
  </div>
}
