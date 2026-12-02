import OwnerCrud from '../../components/cms/OwnerCrud'
import { VEHICLE_TYPES } from '../../constants/agency'

const GUIDE_FIELDS = [
  { name: 'name', type: 'text', label: 'Name', required: true },
  { name: 'phone', type: 'text', label: 'Phone' },
  { name: 'languages', type: 'tags', label: 'Languages (comma separated)' },
  { name: 'experienceYears', type: 'number', label: 'Years of experience' },
  { name: 'bio', type: 'textarea', label: 'Short bio' },
  { name: 'active', type: 'checkbox', label: 'Available for trips', default: true },
]
const VEHICLE_FIELDS = [
  { name: 'type', type: 'select', label: 'Vehicle type', options: VEHICLE_TYPES, required: true },
  { name: 'plate', type: 'text', label: 'Number plate', required: true },
  { name: 'capacity', type: 'number', label: 'Passenger capacity', default: 4, required: true },
  { name: 'driverName', type: 'text', label: 'Driver name' },
  { name: 'driverPhone', type: 'text', label: 'Driver phone' },
  { name: 'active', type: 'checkbox', label: 'Available for trips', default: true },
]

export const Guides = () => (
  <OwnerCrud title="Guides" singular="guide" endpoint="/agency/me/guides" fields={GUIDE_FIELDS}
    describe={(g) => ({ title: g.name, detail: [g.languages?.join(', '), g.experienceYears ? `${g.experienceYears} yrs` : '', g.phone].filter(Boolean).join(' · ') })} />
)
export const Vehicles = () => (
  <OwnerCrud title="Vehicles" singular="vehicle" endpoint="/agency/me/vehicles" fields={VEHICLE_FIELDS}
    describe={(v) => ({ title: `${v.plate} · ${v.type}`, detail: [`seats ${v.capacity}`, v.driverName, v.driverPhone].filter(Boolean).join(' · ') })} />
)
