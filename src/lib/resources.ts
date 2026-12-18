import type { RecordData, Contract } from './api'
import { operation } from './api'

export type Resource = {key: string; title: string; singular: string; path: string; columns: string[]; description: string }
export const resources: Record<string, Resource> = {
  colis: {key:'colis', title:'Parcels', singular:'parcel', path:'/colis', columns:['numero_suivi','statut','zone_id','livreur_id','poids','date_creation'], description:'Create, assign and manage your parcel deliveries.'},
  clients: {key:'clients', title:'Senders', singular:'sender', path:'/clients-expediteurs', columns:['nom','prenom','nom_complet','email','telephone','adresse','ville'], description:'Manage customers who send parcels.'},
  destinataires: {key:'destinataires', title:'Recipients', singular:'recipient', path:'/destinataires', columns:['nom','prenom','nom_complet','telephone','email','adresse','ville'], description:'Manage recipients and delivery addresses.'},
  livreurs: {key:'livreurs', title:'Couriers', singular:'courier', path:'/livreurs', columns:['nom','prenom','nom_complet','telephone','zone_id','disponible','actif'], description:'Manage delivery staff and their assigned zones.'},
  zones: {key:'zones', title:'Zones', singular:'zone', path:'/zones', columns:['nom','ville','code_postal','description','active','actif'], description:'Organize delivery coverage across Morocco.'},
}
const labels: Record<string,string> = {
  id:'ID', numero_suivi:'Tracking number', statut:'Status', client_expediteur_id:'Sender', destinataire_id:'Recipient',
  livreur_id:'Courier', zone_id:'Zone', date_creation:'Created', date_modification:'Updated', date_livraison:'Delivered at',
  date_changement:'Changed at', date_evenement:'Event date', ancien_statut:'Previous status', nouveau_statut:'New status',
  poids:'Weight', poids_kg:'Weight (kg)', adresse:'Address', nom:'Name', prenom:'First name', nom_complet:'Full name',
  telephone:'Phone', ville:'City', code_postal:'Postal code', disponible:'Available', actif:'Active', active:'Active',
  preuve_livraison:'Proof of delivery', commentaire:'Notes', description:'Description', page_size:'Rows per page',
  sort_by:'Sort by', sort_order:'Sort direction', search:'Search', prix:'Price'
}
export function label(key: string) { return labels[key] || key.replace(/_/g,' ').replace(/^./,c => c.toUpperCase()) }
export function display(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date.toLocaleString('en-GB', {dateStyle:'medium', timeStyle:'short'})
  }
  return String(value)
}
export function statusTone(value: unknown): string {
  const s = String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  if (/annul|cancel|echec|failed|retour/.test(s)) return 'danger'
  if (/^(livre|livree|delivered|termine|terminee)$/.test(s)) return 'success'
  if (/transit|achemin|en_livraison|out_for_delivery|cours/.test(s)) return 'purple'
  if (/stock|entrepot|attente/.test(s)) return 'warning'
  if (/collect|ramass|pris_en_charge/.test(s)) return 'info'
  return 'default'
}
export function statusText(value: unknown) {
  const clean = String(value ?? 'Unknown').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[- ]/g,'_')
  const names: Record<string,string> = {cree:'Created', creation:'Created', created:'Created', collecte:'Collected', collected:'Collected', stocke:'Stored', stored:'Stored', en_stock:'Stored', en_transit:'In transit', in_transit:'In transit', livre:'Delivered', delivered:'Delivered', annule:'Cancelled', cancelled:'Cancelled', en_livraison:'Out for delivery'}
  return names[clean] || label(String(value ?? 'Unknown'))
}
export function rowName(row: RecordData) {
  return String(row.numero_suivi ?? row.nom_complet ?? ([row.prenom,row.nom].filter(Boolean).join(' ') || row.email || row.ville || ('#' + row.id)))
}
export function getListParams(contract: Contract, resource: Resource, page: number, size: number, extra: Record<string,string> = {}) {
  const names = new Set(operation(contract, resource.path, 'get')?.parameters?.filter(p => p.in === 'query').map(p => p.name) || [])
  const query = {...extra}
  if (names.has('page')) query.page = String(page)
  if (names.has('page_size')) query.page_size = String(size)
  if (names.has('skip') || !names.has('page') || resource.key === 'destinataires') query.skip = String((page-1)*size)
  if (names.has('limit') || !names.has('page_size') || resource.key === 'destinataires') query.limit = String(size)
  return query
}
export const relationPaths: Record<string,string> = {client_expediteur_id:'/clients-expediteurs', destinataire_id:'/destinataires', livreur_id:'/livreurs', zone_id:'/zones'}
