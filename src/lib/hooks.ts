import { useQuery } from '@tanstack/react-query'
import { request, collection } from './api'
import type { Contract } from './api'
import { getListParams } from './resources'
import type { Resource } from './resources'
export const useContract = () => useQuery({
  queryKey:['contract'], queryFn: async () => {
    const spec = await request<Contract>('/openapi.json')
    if (!spec || !spec.paths) throw new Error('FastAPI OpenAPI specification is unavailable.')
    return spec
  }, staleTime: 300000, retry: 1
})
export function useCollection(resource: Resource, contract: Contract | undefined, page = 1, size = 10, extras: Record<string,string> = {}) {
  return useQuery({queryKey:['collection',resource.key,page,size,extras], enabled:!!contract,
    queryFn: () => collection(resource.path,getListParams(contract!, resource, page,size,extras),page,size)})
}
