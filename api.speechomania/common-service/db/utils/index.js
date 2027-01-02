export const pgCode = (error) =>
  error?.meta?.driverAdapterError?.cause?.originalCode ??
  error?.cause?.originalCode ??
  (error?.code === 'P2034' ? '40001' : error?.code === 'P2025' ? 'P2025' : undefined)

export const isSerialClash = (error) => pgCode(error) === '40001'
