import { DataState } from '@/components/shared/data-state.jsx'
import { ListFooter } from '@/components/shared/list-footer.jsx'
import { Panel } from '@/components/shared/panel.jsx'

export function ListPanel({ listQuery, noun, toolbar, className, children }) {
  const { list, page, setPage, pageSize, setPageSize } = listQuery
  return (
    <Panel
      className={className}
      bodyClassName="p-0"
      toolbar={toolbar}
      footer={
        <ListFooter
          data={list.data}
          page={page}
          onPage={setPage}
          pageSize={pageSize}
          onPageSize={setPageSize}
          noun={noun}
        />
      }
    >
      <DataState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
        {children}
      </DataState>
    </Panel>
  )
}
