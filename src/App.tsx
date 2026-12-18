import {BrowserRouter,Routes,Route,Link} from 'react-router-dom'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import Layout from './components/Layout'
import {lazy,Suspense,useState} from 'react'
const DashboardPage=lazy(()=>import('./pages/DashboardPage'))
import ResourcePage from './features/ResourcePage'
import TrackingPage from './pages/TrackingPage'
import ChatPage from './pages/ChatPage'
import {resources} from './lib/resources'
import {Empty,Loading} from './components/ui'
export default function App(){
  const [queryClient]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false,staleTime:15000}}}))
  return <QueryClientProvider client={queryClient}><BrowserRouter><Suspense fallback={<Loading/>}><Routes><Route element={<Layout/>}>
    <Route index element={<DashboardPage/>}/>
    <Route path="parcels" element={<ResourcePage key="colis" resource={resources.colis}/>}/>
    <Route path="senders" element={<ResourcePage key="clients" resource={resources.clients}/>}/>
    <Route path="recipients" element={<ResourcePage key="destinataires" resource={resources.destinataires}/>}/>
    <Route path="couriers" element={<ResourcePage key="livreurs" resource={resources.livreurs}/>}/>
    <Route path="zones" element={<ResourcePage key="zones" resource={resources.zones}/>}/>
    <Route path="tracking" element={<TrackingPage/>}/>
    <Route path="chatbot" element={<ChatPage/>}/>
    <Route path="*" element={<Empty title="Page not found" description="Choose a page in the navigation." action={<Link className="btn btn-primary" to="/">Back to overview</Link>}/>}/>
  </Route></Routes></Suspense></BrowserRouter></QueryClientProvider>
}
