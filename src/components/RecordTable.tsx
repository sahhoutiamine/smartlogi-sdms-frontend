import {Eye, Pencil, Trash2} from 'lucide-react'
import {Button,Status,Badge,Empty} from './ui'
import type {RecordData} from '../lib/api'
import {display,label} from '../lib/resources'
export function Cell({field,value}:{field:string;value:unknown}) {
  if(/statut|^status$/.test(field) && value!=null) return <Status value={value}/>
  if(typeof value==='boolean')return <Badge tone={value?'success':'default'}>{value?'Yes':'No'}</Badge>
  return <span className={field==='numero_suivi'?'tracking-code':undefined}>{display(value)}</span>
}
export default function RecordTable({rows,columns,onView,onEdit,onDelete}:{rows:RecordData[];columns:string[];onView?:(row:RecordData)=>void;onEdit?:(row:RecordData)=>void;onDelete?:(row:RecordData)=>void}) {
  if(!rows.length)return <Empty/>
  const hasActions=onView||onEdit||onDelete
  return <div className="table-scroll"><table><thead><tr>{columns.map(col=><th key={col}>{label(col)}</th>)}{hasActions&&<th className="align-right">Actions</th>}</tr></thead><tbody>
    {rows.map((row,i)=><tr key={String(row.id??row.numero_suivi??i)}>{columns.map(col=><td key={col}><Cell field={col} value={row[col]}/></td>)}
      {hasActions&&<td><div className="row-actions">
        {onView&&<Button className="icon-button" variant="ghost" aria-label="View details" title="View details" onClick={()=>onView(row)}><Eye size={17}/></Button>}
        {onEdit&&<Button className="icon-button" variant="ghost" aria-label="Edit record" title="Edit record" onClick={()=>onEdit(row)}><Pencil size={16}/></Button>}
        {onDelete&&<Button className="icon-button danger-text" variant="ghost" aria-label="Delete record" title="Delete record" onClick={()=>onDelete(row)}><Trash2 size={16}/></Button>}
      </div></td>}
    </tr>)}
  </tbody></table></div>
}
