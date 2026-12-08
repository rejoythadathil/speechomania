export const pgCode = (error) =>
  error?.meta?.driverAdapterError?.cause?.originalCode ??
  (error?.code === 'P2034' ? '40001' : undefined)

export const isSerialClash = (error) => pgCode(error) === '40001'
