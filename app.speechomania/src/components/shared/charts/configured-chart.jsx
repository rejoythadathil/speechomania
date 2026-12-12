import { useState } from 'react'
import { DataState } from '@/components/shared/data-state.jsx'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { PersonPicker } from '@/components/shared/person-picker.jsx'
import { SelectField } from '@/components/shared/select-field.jsx'
import { useResource } from '@/hooks/use-resource.js'
import { ChartPanel } from './chart-panel.jsx'
import { ColumnChart } from './column-chart.jsx'

const ALL_MENTORS = { id: 'all', label: 'All mentors', detail: 'Every child' }

const colour = (name) => `var(--viz-${name ?? 'blue'})`

function FilterControl({ name, filter, value, onChange }) {
  if (filter.type === 'person')
    return (
      <div className="w-56">
        <PersonPicker
          size="sm"
          role={filter.role}
          placeholder={`${filter.label}: all`}
          value={value ?? ALL_MENTORS.id}
          initialLabel={ALL_MENTORS.label}
          extraOption={ALL_MENTORS}
          onChange={(key) => onChange(name, key === ALL_MENTORS.id ? null : key)}
        />
      </div>
    )
  return (
    <SelectField
      size="sm"
      className="w-36"
      placeholder={filter.label}
      options={filter.options.map((option) => ({ id: String(option.value), label: option.label }))}
      value={String(value)}
      onChange={(key) => onChange(name, key)}
    />
  )
}

function ConfiguredChart({ chart, className }) {
  const [filters, setFilters] = useState(() =>
    Object.fromEntries(
      Object.entries(chart.filters).map(([name, filter]) => [name, filter.default])
    )
  )
  const query = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== null && value !== undefined)
  )
  const result = useResource(`/dashboard/charts/${chart.key}`, query)
  const data = result.data
  const empty = data && data.rows.every((row) => data.series.every((item) => !row.values[item.key]))
  const change = (name, value) => setFilters((current) => ({ ...current, [name]: value }))
  return (
    <ChartPanel
      className={className}
      title={data?.title ?? chart.title}
      description={data?.description ?? chart.description}
      controls={Object.entries(chart.filters).map(([name, filter]) => (
        <FilterControl
          key={name}
          name={name}
          filter={filter}
          value={filters[name]}
          onChange={change}
        />
      ))}
      headline={
        data?.headline ? (
          <>
            <span className="text-title-2-semibold text-text-primary">{data.headline.value}</span>
            <span className="text-body-2-regular text-text-tertiary">{data.headline.text}</span>
          </>
        ) : null
      }
      table={data?.table ?? { columns: [], rows: [] }}
    >
      <DataState loading={result.loading && !data} error={result.error} onRetry={result.reload}>
        {empty ? (
          <EmptyState
            title="Nothing to show yet"
            description="No child matches these filters in this period."
          />
        ) : data ? (
          <ColumnChart
            data={data.rows}
            series={data.series.map((item) => ({ ...item, color: colour(item.color) }))}
            unit={data.unit}
            height={data.height}
            ariaLabel={`${data.title}. ${data.headline ? `${data.headline.value} ${data.headline.text}` : ''}`}
          />
        ) : null}
      </DataState>
    </ChartPanel>
  )
}

export function ConfiguredCharts({ className }) {
  const list = useResource('/dashboard/charts')
  return (
    <DataState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
      {(list.data?.items ?? []).map((chart) => (
        <ConfiguredChart key={chart.key} chart={chart} className={className} />
      ))}
    </DataState>
  )
}
