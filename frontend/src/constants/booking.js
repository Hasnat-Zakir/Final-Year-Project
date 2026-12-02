export const METHOD_LABEL = { easypaisa: 'Easypaisa', jazzcash: 'JazzCash', bank_transfer: 'Bank transfer' }
export const BOOKING_STYLE = {
  requested: 'bg-amber-100 text-amber-800', accepted: 'bg-blue-100 text-blue-800', confirmed: 'bg-green-100 text-green-800',
  completed: 'bg-green-200 text-green-900', rejected: 'bg-red-100 text-red-800', cancelled: 'bg-gray-200 text-gray-700',
}
export const PAY_STYLE = {
  unpaid: 'bg-gray-200 text-gray-700', pending_verification: 'bg-amber-100 text-amber-800', verified: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800', refunded: 'bg-purple-100 text-purple-800',
}
export const label = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
