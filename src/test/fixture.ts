// Synthetic API fixture for automated tests only, never used in the running frontend.
import type {Contract,Schema,RecordData} from '../lib/api'
const string:Schema={type:'string'}
const integer:Schema={type:'integer'}
const states:Schema={type:'string',enum:['CREE','COLLECTE','STOCKE','EN_TRANSIT','LIVRE','ANNULE']}
const schema=(properties:Record<string,Schema>,required:string[]=[]):Schema=>({type:'object',properties,required})
const body=(s:Schema)=>({requestBody:{content:{'application/json':{schema:s}}}})
export const fixture:Contract={paths:{
  '/api/v1/colis':{get:{parameters:[{name:'page',in:'query',schema:integer},{name:'page_size',in:'query',schema:integer},{name:'search',in:'query',schema:string},{name:'statut',in:'query',schema:states},{name:'sort_by',in:'query',schema:{enum:['date_creation','statut']}},{name:'sort_order',in:'query',schema:{enum:['asc','desc']}}]},post:body(schema({description:string,poids:{type:'number'},zone_id:integer},['description','poids','zone_id']))},
  '/api/v1/colis/{colis_id}':{get:{},patch:body(schema({description:{anyOf:[string,{type:'null'}]}}))},
  '/api/v1/colis/{colis_id}/assign':{patch:body(schema({livreur_id:integer},['livreur_id']))},
  '/api/v1/colis/{colis_id}/status':{patch:body(schema({statut:states,preuve_livraison:{anyOf:[string,{type:'null'}]}},['statut']))},
  '/api/v1/colis/{colis_id}/history':{get:{}},
  '/api/v1/colis/tracking/{numero_suivi}':{get:{}},
  '/api/v1/colis/proofs':{post:{requestBody:{content:{'multipart/form-data':{schema:schema({file:{type:'string',format:'binary'}},['file'])}}}}},
  '/api/v1/zones':{get:{},post:body(schema({nom:string,ville:string},['nom','ville']))},
  '/api/v1/zones/{zone_id}':{patch:body(schema({nom:string})),delete:{}},
  '/api/v1/livreurs':{get:{}},
  '/api/v1/livreurs/zone/{zone_id}/available':{get:{}},
  '/api/v1/chatbot/chat':{post:body(schema({message:{type:'string',maxLength:500},history:{type:'array'}},['message']))},
  '/api/v1/chatbot/health':{get:{}}
}}
export const parcel:RecordData={id:1,numero_suivi:'SL-001',statut:'CREE',zone_id:2,poids:1.5,description:'Books',date_creation:'2026-12-18T10:00:00Z'}
export const zones:RecordData[]=[{id:2,nom:'Centre',ville:'Safi'}]
