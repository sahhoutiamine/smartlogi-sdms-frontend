import { useEffect, useRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { AlertCircle, LoaderCircle, PackageOpen, X } from 'lucide-react'
import { messageOf } from '../../lib/api'
import {statusText,statusTone} from '../../lib/resources'
export function Button({children, variant='primary', className='', type='button', ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?:'primary'|'secondary'|'danger'|'ghost'}) {
  return <button type={type} className={`btn btn-${variant} ${className}`} {...props}>{children}</button>
}
export function Card({children,className=''}:{children:ReactNode;className?:string}) {return <section className={`panel ${className}`}>{children}</section>}
export function Badge({children,tone='default'}:{children:ReactNode;tone?:string}) {return <span className={`badge badge-${tone}`}><span className="badge-dot"/>{children}</span>}
export function Status({value}:{value:unknown}) {return <Badge tone={statusTone(value)}>{statusText(value)}</Badge>}
export function Loading({label='Loading…'}:{label?:string}) {return <div className="state" role="status"><LoaderCircle className="spin" size={22}/><span>{label}</span></div>}
export function ErrorBox({error,onRetry}:{error:unknown;onRetry?:()=>void}) {return <div className="error-box" role="alert"><AlertCircle size={19}/><div><strong>Something went wrong</strong><p>{messageOf(error)}</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Retry</Button>}</div></div>}
export function Empty({title='No records found',description='There is nothing to display yet.', action}:{title?:string;description?:string;action?:ReactNode}) {return <div className="state"><div className="state-icon"><PackageOpen size={24}/></div><strong>{title}</strong><p>{description}</p>{action}</div>}
export function PageHeader({title,description,action}:{title:string;description:string;action?:ReactNode}) {return <div className="page-header"><div><h1>{title}</h1><p>{description}</p></div>{action && <div className="page-actions">{action}</div>}</div>}
export function Modal({title,children,onClose,busy=false}:{title:string;children:ReactNode;onClose:()=>void;busy?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=ref.current; el?.showModal(); return ()=>el?.close()},[])
  return <dialog ref={ref} className="modal" onCancel={e=>{e.preventDefault();if(!busy)onClose()}} aria-labelledby="modal-title">
    <div className="modal-head"><h2 id="modal-title">{title}</h2><Button variant="ghost" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={20}/></Button></div>
    <div className="modal-body">{children}</div>
  </dialog>
}
