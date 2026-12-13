import { useState } from 'react'
import { useDebounced } from '@/hooks/use-debounced.js'
import { usePageParams } from '@/hooks/use-page-params.js'
import { useResource } from '@/hooks/use-resource.js'
import { listFilters } from '@/utils/form.js'

export function useListQuery(path, filters = {}, { pageSize = 20, searchable = true } = {}) {
  const pager = usePageParams(pageSize)
  const [search, setSearchValue] = useState(() => (searchable ? (pager.params.get('q') ?? '') : ''))
  const q = useDebounced(search)
  const query = listFilters({ q, ...filters })
  const list = useResource(path, { ...query, page: pager.page, page_size: pager.pageSize })

  function setSearch(value) {
    setSearchValue(value)
    pager.setPage(1)
  }

  return { ...pager, search, setSearch, q, query, list }
}
