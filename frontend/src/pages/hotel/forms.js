import { FACILITIES, PROPERTY_TYPES, ROOM_TYPES } from '../../constants/accommodation'

export const PROPERTY_FIELDS = [
  { name: 'name', type: 'text', label: 'Property name', required: true },
  { name: 'type', type: 'select', label: 'Type', options: PROPERTY_TYPES, required: true },
  { name: 'region', type: 'refselect', label: 'Region', from: '/regions', required: true },
  { name: 'summary', type: 'text', label: 'Short summary' },
  { name: 'description', type: 'html', label: 'Description (HTML)' },
  { name: 'images', type: 'images', label: 'Photos (first is the cover)' },
  { name: 'address', type: 'text', label: 'Address' },
  { name: 'coords', type: 'coords', label: 'Map location', required: true },
  { name: 'contact.phone', type: 'text', label: 'Phone' },
  { name: 'contact.whatsapp', type: 'text', label: 'WhatsApp' },
  { name: 'contact.email', type: 'text', label: 'Email' },
  { name: 'contact.website', type: 'text', label: 'Website (https://…)' },
  { name: 'facilities', type: 'multiselect', label: 'Facilities', options: FACILITIES },
]

export const ROOM_FIELDS = [
  { name: 'name', type: 'text', label: 'Room name', required: true },
  { name: 'type', type: 'select', label: 'Room type', options: ROOM_TYPES, required: true },
  { name: 'description', type: 'textarea', label: 'Description' },
  { name: 'images', type: 'images', label: 'Photos' },
  { name: 'capacity', type: 'number', label: 'Guests per room', default: 2, required: true },
  { name: 'pricePerNight', type: 'number', label: 'Price per night (PKR)', default: 0, required: true },
  { name: 'totalUnits', type: 'number', label: 'Number of rooms of this type', default: 1, required: true },
  { name: 'amenities', type: 'tags', label: 'Amenities (comma separated)' },
  { name: 'active', type: 'checkbox', label: 'Available for booking', default: true },
]
