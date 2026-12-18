import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {useQuery} from '@tanstack/react-query'
import {Bot,MessageCircle,Send,Trash2,UserRound,LoaderCircle,ArrowUpRight} from 'lucide-react'
import {apiPath,json,request,bodySchema,fieldSchema} from '../lib/api'
import {useContract} from '../lib/hooks'
import {Badge,Button,Card,ErrorBox,PageHeader} from '../components/ui'
type Message={role:'user'|'assistant';content:string}
type ChatResponse={reply:string;model:string}
const CHAT_KEY='smartlogi-chat-v1'
function readHistory():Message[]{
  try{
    const saved:unknown=JSON.parse(sessionStorage.getItem(CHAT_KEY)||'[]')
    return Array.isArray(saved)?saved.filter((m):m is Message=>m&&(m.role==='user'||m.role==='assistant')&&typeof m.content==='string').slice(-50):[]
  }catch{return []}
}
export default function ChatPage(){
  const [messages,setMessages]=useState<Message[]>(readHistory)
  const [input,setInput]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState<unknown>()
  const [model,setModel]=useState('')
  const scroller=useRef<HTMLDivElement>(null)
  const contract=useContract()
  const health=useQuery({queryKey:['chat-health'],queryFn:()=>request(apiPath('/chatbot/health'),{},15000),retry:false,refetchInterval:60000})
  const schema=contract.data?bodySchema(contract.data,'/chatbot/chat','post'):undefined
  const messageLimit=contract.data?fieldSchema(contract.data,schema?.properties?.message||{}).maxLength??500:500
  useEffect(()=>{const el=scroller.current;if(el)el.scrollTop=el.scrollHeight},[messages,busy])
  useEffect(()=>{if(!busy){try{sessionStorage.setItem(CHAT_KEY,JSON.stringify(messages.slice(-50)))}catch{/* unavailable storage */}}},[messages,busy])
  async function send(text:string){
    const message=text.trim()
    if(!message||busy)return
    setError(undefined);setBusy(true);setInput('')
    const userMessage:Message={role:'user',content:message}
    setMessages(cur=>[...cur,userMessage])
    // Keep context short for the CPU model's 1024-token context window.
    const history:Message[]=[]
    let nonspace=0
    for(let i=messages.length-1;i>=0&&history.length<4;i--){
      nonspace+=messages[i].content.length
      if(nonspace+message.length>1400)break
      history.unshift(messages[i])
    }
    if(history[0]?.role==='assistant')history.shift()
    try {
      const result=await request<ChatResponse>(apiPath('/chatbot/chat'),json('POST',{message,history}),240000)
      if(typeof result?.reply!=='string'||!result.reply.trim())throw new Error('The model returned an empty reply.')
      setModel(result.model);setMessages(cur=>[...cur,{role:'assistant',content:result.reply}])
    }catch(e){setError(e);setMessages(cur=>cur.slice(0,-1));setInput(message)}
    finally{setBusy(false)}
  }
  return <div className="stack"><PageHeader title="AI customer support" description="Ask our fine-tuned support model about delivery procedures." action={<Button variant="secondary" disabled={busy||!messages.length} onClick={()=>{setMessages([]);setError(undefined);setModel('')}}><Trash2 size={16}/> Clear chat</Button>}/>
    <Card className="chat-card"><div className="chat-head"><div className="bot-avatar"><Bot size={24}/></div><div><h2>SmartLogi Assistant</h2><p className="muted small">{model||'Customer-support model'}</p></div><div className="chat-health"><Badge tone={health.isError?'danger':health.isPending?'default':'success'}>{health.isError?'Health check failed':health.isPending?'Checking…':'API reachable'}</Badge><Button variant="ghost" onClick={()=>health.refetch()}>Check</Button></div></div>
      <div className="chat-scroll" ref={scroller} role="log" aria-live="polite">
        {!messages.length&&<div className="chat-welcome"><div className="bot-avatar large"><MessageCircle size={30}/></div><h2>How can I help you?</h2><p className="muted">Ask about tracking, delivery or support.</p><div className="chat-prompts">{['How can I track my parcel?','What if my parcel is delayed?','How do I change a delivery address?'].map(t=><button key={t} onClick={()=>send(t)} disabled={busy}>{t}<ArrowUpRight size={15}/></button>)}</div></div>}
        {messages.map((m,i)=><div key={i} className={'message '+m.role}><div className="message-avatar">{m.role==='assistant'?<Bot size={18}/>:<UserRound size={18}/>}</div><div><span className="message-name">{m.role==='assistant'?'SmartLogi Assistant':'You'}</span><div className="bubble">{m.content}</div></div></div>)}
        {busy&&<div className="message assistant"><div className="message-avatar"><Bot size={18}/></div><div className="bubble pending"><LoaderCircle size={17} className="spin"/> Generating response… CPU inference may take a moment.</div></div>}
      </div>
      {error!==undefined&&<div className="chat-error"><ErrorBox error={error}/></div>}
      <form className="chat-form" onSubmit={e=>{e.preventDefault();send(input)}}><label className="sr-only" htmlFor="chat-message">Your message</label><textarea id="chat-message" value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(input)}}} placeholder="Write your message…" maxLength={messageLimit} rows={2}/><Button type="submit" disabled={!input.trim()||busy} aria-label="Send message"><Send size={19}/></Button></form>
      <div className="chat-foot">AI responses may be inaccurate. For live shipment status, use <Link to="/tracking">parcel tracking</Link>. Chat history stays in this browser tab; clear it at any time.</div>
    </Card>
  </div>
}
