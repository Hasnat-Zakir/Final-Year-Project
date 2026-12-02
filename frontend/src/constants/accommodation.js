const nice = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

export const PROPERTY_TYPES = ['hotel', 'resort', 'guest_house', 'cottage', 'campsite'].map((v) => ({ value: v, label: nice(v) }))
export const ROOM_TYPES = ['single', 'double', 'twin', 'family', 'suite', 'dorm', 'tent', 'cottage'].map((v) => ({ value: v, label: nice(v) }))
export const FACILITIES = ['wifi', 'parking', 'heating', 'hot_water', 'restaurant', 'generator', 'room_service', 'laundry', 'garden',
  'mountain_view', 'lake_view', 'airport_transfer', 'tour_desk', 'prayer_area', 'family_rooms', 'camping_gear'].map((v) => ({ value: v, label: nice(v) }))
export const money = (n) => `PKR ${Number(n).toLocaleString('en-PK')}`
export const niceLabel = nice
export const fmtDate = (d) => new Date(d).toISOString().slice(0, 10)

export const STATUS_STYLE = {
  requested: 'bg-amber-100 text-amber-800', accepted: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800', cancelled: 'bg-gray-200 text-gray-700',
  pending: 'bg-amber-100 text-amber-800', approved: 'bg-green-100 text-green-800',
}
