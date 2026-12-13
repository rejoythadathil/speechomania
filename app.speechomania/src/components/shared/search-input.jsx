import { RiSearchLine } from '@remixicon/react'
import { Input } from '@/components/base/input/input'

export function SearchInput({ label, placeholder = 'Search', value, onChange }) {
  return (
    <Input
      size="small"
      className="max-w-64"
      aria-label={label}
      placeholder={placeholder}
      leadingIcon={RiSearchLine}
      value={value}
      onChange={onChange}
    />
  )
}
