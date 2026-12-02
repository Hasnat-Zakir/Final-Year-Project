export const AGENCY_SERVICES = ['tours', 'trekking', 'transport', 'accommodation', 'guides', 'permits', 'camping', 'expeditions', 'photography_tours']
  .map((v) => ({ value: v, label: v.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) }))
export const VEHICLE_TYPES = ['car', 'jeep', 'van', 'coaster', 'bus'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))
