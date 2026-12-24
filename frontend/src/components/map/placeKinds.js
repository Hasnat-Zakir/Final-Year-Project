import { GiMountains, GiWaterDrop, GiCastle, GiMountainRoad, GiPineTree, GiWaterfall, GiMountaintop, GiFlowers, GiVillage, GiGreekTemple, GiBinoculars, GiCampingTent } from 'react-icons/gi'
import { FiMapPin } from 'react-icons/fi'
import { FaHotel, FaUmbrellaBeach, FaBed, FaCampground, FaHiking, FaLeaf, FaBinoculars, FaWater, FaSnowflake, FaUtensils, FaShoppingBasket, FaMosque, FaHospital, FaGasPump, FaMoneyBillWave, FaBus, FaStar, FaMapMarkerAlt } from 'react-icons/fa'

// Admin-managed map place types: label + icon (kept in step with backend models/MapPlace.js KINDS).
export const PLACE_KIND_META = {
  hotel: ['Hotels', FaHotel], resort: ['Resorts', FaUmbrellaBeach], guesthouse: ['Guesthouses', FaBed], campsite: ['Campsites', FaCampground],
  hiking: ['Hiking & trekking', FaHiking], natural_area: ['Natural areas', FaLeaf], viewpoint: ['Viewpoints', FaBinoculars], lake: ['Lakes', FaWater],
  glacier: ['Glaciers', FaSnowflake], restaurant: ['Food & cafes', FaUtensils], market: ['Markets', FaShoppingBasket], mosque: ['Religious sites', FaMosque],
  hospital: ['Hospitals', FaHospital], fuel: ['Fuel', FaGasPump], atm: ['ATM / bank', FaMoneyBillWave], transport: ['Transport', FaBus],
  attraction: ['Attractions', FaStar], other: ['Other', FaMapMarkerAlt],
}
export const kindOf = (k) => (PLACE_KIND_META[k] ? k : 'other')

// Destination types (backend models/Destination.js CATEGORIES): label + icon.
export const DEST_TYPE_META = {
  valley: ['Valleys', GiMountains], lake: ['Lakes', GiWaterDrop], fort: ['Forts & palaces', GiCastle], pass: ['Passes', GiMountainRoad],
  national_park: ['National parks', GiPineTree], waterfall: ['Waterfalls', GiWaterfall], peak: ['Peaks', GiMountaintop], meadow: ['Meadows', GiFlowers],
  village: ['Villages & towns', GiVillage], museum: ['Museums', GiGreekTemple], viewpoint: ['Viewpoints', GiBinoculars], resort: ['Resorts', GiCampingTent], other: ['Other places', FiMapPin],
}
export const destTypeOf = (c) => (DEST_TYPE_META[c] ? c : 'other')
export const STAY_ICON_COMPONENT = GiCampingTent

// Which region a coordinate falls in, using the region outlines (ray casting over each polygon ring).
function inRing(x, y, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
export function regionAt(geo, lat, lng) {
  for (const f of geo?.features || []) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    if (polys.some((p) => inRing(lng, lat, p[0]) && !p.slice(1).some((h) => inRing(lng, lat, h)))) return f.properties.name
  }
  return null
}
