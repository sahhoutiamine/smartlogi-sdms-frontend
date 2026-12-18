import {render,screen,waitFor,within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest'
import App from './App'
import {fixture,parcel,zones} from './test/fixture'
import {bodySchema,normalizePage,templatePath,fieldSchema} from './lib/api'
import {serializeForm} from './lib/forms'

function response(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})}
const fetchMock=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const url=new URL(String(input),'http://localhost')
  const path=url.pathname
  if(path==='/openapi.json')return response(fixture)
  if(path==='/health'||path==='/api/v1/chatbot/health')return response({status:'ok'})
  if(path==='/api/v1/zones')return response({items:zones,total:1,page:1,page_size:100})
  if(path==='/api/v1/colis/proofs')return response({url:'/uploads/proof.pdf'})
  if(path==='/api/v1/livreurs/zone/2/available')return response([{id:4,nom:'Courier A'}])
  if(init?.method==='PATCH'||init?.method==='POST'&&path==='/api/v1/colis')return response(parcel)
  if(path==='/api/v1/colis')return response({items:[parcel],total:1,page:1,page_size:10})
  if(path==='/api/v1/colis/1/history')return response([{id:1,nouveau_statut:'CREE',date_creation:'2026-12-18T10:00:00Z'}])
  if(path==='/api/v1/colis/1'||path==='/api/v1/colis/tracking/SL-001')return response(parcel)
  if(path==='/api/v1/chatbot/chat')return response({reply:'Use your tracking number.',model:'support-llm'})
  return response({detail:'Not found'},404)
})
beforeEach(()=>{sessionStorage.clear();fetchMock.mockClear();vi.stubGlobal('fetch',fetchMock)})
afterEach(()=>vi.unstubAllGlobals())
function open(path:string){window.history.replaceState({},'',path);return render(<App/>)}
describe('API helpers',()=>{
  it('resolves request schemas, nullable fields and parameterized paths',()=>{
    expect(templatePath(fixture,'/colis','/status')).toBe('/colis/{colis_id}/status')
    const schema=bodySchema(fixture,'/colis/{colis_id}/status','patch')!
    expect(fieldSchema(fixture,schema.properties!.preuve_livraison).type).toBe('string')
    expect(serializeForm(fixture,schema,{statut:'LIVRE',preuve_livraison:'/uploads/a.pdf'},{},false)).toEqual({statut:'LIVRE',preuve_livraison:'/uploads/a.pdf'})
  })
  it('handles both paginated and legacy list responses',()=>{
    expect(normalizePage([parcel]).flat).toBe(true)
    expect(normalizePage({items:[parcel],total:25,page_size:10}).pages).toBe(3)
  })
  it('converts numeric inputs without changing untouched PATCH fields',()=>{
    const schema=bodySchema(fixture,'/colis','post')!
    expect(serializeForm(fixture,schema,{description:'Books',poids:'1.5',zone_id:'2'},{},false)).toEqual({description:'Books',poids:1.5,zone_id:2})
    expect(serializeForm(fixture,{properties:{description:{anyOf:[{type:'string'},{type:'null'}]},poids:{type:'number'}}},{description:'',poids:'1'},{description:'old',poids:'1'},true)).toEqual({description:null})
  })
})
describe('SmartLogi workflows',()=>{
  it('displays real-looking fixture rows and sends a parcel creation request',async()=>{
    const user=userEvent.setup();open('/parcels')
    await screen.findByText('SL-001')
    await user.click(screen.getByRole('button',{name:'New parcel'}))
    const dialog=screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Description/),'New package')
    await user.type(within(dialog).getByLabelText(/Weight/),'2')
    await within(dialog).findByRole('option',{name:/Centre/})
    await user.selectOptions(within(dialog).getByLabelText(/Zone/),'2')
    await user.click(within(dialog).getByRole('button',{name:'Save changes'}))
    await screen.findByText('Changes saved successfully.')
    expect(fetchMock.mock.calls.some(([path,init])=>String(path)==='/api/v1/colis'&&init?.method==='POST'&&JSON.parse(String(init.body)).poids===2)).toBe(true)
  })
  it('assigns a courier using the zone-specific available-couriers endpoint',async()=>{
    const user=userEvent.setup();open('/parcels')
    await screen.findByText('SL-001')
    await user.click(screen.getByRole('button',{name:'View details'}))
    await user.click(await screen.findByRole('button',{name:'Assign courier'}))
    const dialog=screen.getByRole('dialog')
    await within(dialog).findByRole('option',{name:/Courier A/})
    await user.selectOptions(within(dialog).getByLabelText(/Courier/),'4')
    await user.click(within(dialog).getByRole('button',{name:'Save changes'}))
    await screen.findByText('Changes saved successfully.')
    expect(fetchMock.mock.calls.some(([path,init])=>String(path)==='/api/v1/colis/1/assign'&&JSON.parse(String(init?.body)).livreur_id===4)).toBe(true)
  })
  it('uploads proof and submits the status update',async()=>{
    const user=userEvent.setup();open('/parcels')
    await screen.findByText('SL-001')
    await user.click(screen.getByRole('button',{name:'View details'}))
    await user.click(await screen.findByRole('button',{name:'Change status'}))
    const dialog=screen.getByRole('dialog')
    await user.selectOptions(within(dialog).getByLabelText(/Status/),'LIVRE')
    await user.upload(within(dialog).getByLabelText('Upload proof of delivery'),new File(['pdf'],'proof.pdf',{type:'application/pdf'}))
    await user.click(within(dialog).getByRole('button',{name:'Upload proof'}))
    await waitFor(()=>expect(within(dialog).getByLabelText('Proof of delivery')).toHaveValue('/uploads/proof.pdf'))
    await user.click(within(dialog).getByRole('button',{name:'Save changes'}))
    await screen.findByText('Changes saved successfully.')
    expect(fetchMock.mock.calls.some(([path,init])=>String(path)==='/api/v1/colis/1/status'&&JSON.parse(String(init?.body)).statut==='LIVRE')).toBe(true)
  })
  it('looks up a parcel and loads its delivery history',async()=>{
    const user=userEvent.setup();open('/tracking')
    await user.type(screen.getByLabelText('Tracking number'),'SL-001')
    await user.click(screen.getByRole('button',{name:'Track parcel'}))
    await screen.findByRole('heading',{name:'SL-001'})
    await screen.findByText('Delivery history')
    await waitFor(()=>expect(fetchMock.mock.calls.some(([path])=>String(path)==='/api/v1/colis/1/history')).toBe(true))
  })
  it('sends chat messages with recent conversation history',async()=>{
    const user=userEvent.setup();open('/chatbot')
    await user.type(screen.getByLabelText('Your message'),'How can I track my parcel?')
    await user.click(screen.getByRole('button',{name:'Send message'}))
    await screen.findByText('Use your tracking number.')
    await user.type(screen.getByLabelText('Your message'),'Where can I find it?')
    await user.click(screen.getByRole('button',{name:'Send message'}))
    await waitFor(()=>expect(fetchMock.mock.calls.filter(([path])=>String(path)==='/api/v1/chatbot/chat')).toHaveLength(2))
    const calls=fetchMock.mock.calls.filter(([path])=>String(path)==='/api/v1/chatbot/chat')
    expect(JSON.parse(String(calls[1][1]?.body)).history).toHaveLength(2)
  })
})
