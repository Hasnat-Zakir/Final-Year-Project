// Single source of truth for permission strings. Roles hold subsets; '*' = everything.
const PERMISSIONS = Object.freeze([
  'settings:manage', 'user:read', 'user:write', 'role:manage',
  'content:manage', 'media:manage',
  'property:moderate', 'agency:moderate', 'package:moderate', 'review:moderate',
  'booking:read:any', 'payment:settings', 'payment:verify:any', 'report:read', 'tracking:view:any',
]);

const DEFAULT_ROLES = [
  { name: 'super_admin', label: 'Super Admin', permissions: ['*'], isSystem: true },
  { name: 'admin', label: 'Admin / Content Manager', isSystem: true,
    permissions: ['content:manage', 'media:manage', 'property:moderate', 'agency:moderate', 'package:moderate', 'review:moderate'] },
  { name: 'tourist', label: 'Tourist', permissions: [], isSystem: true },
  { name: 'agency', label: 'Travel Agency', permissions: [], isSystem: true },
  { name: 'hotel_owner', label: 'Hotel / Resort Owner', permissions: [], isSystem: true },
];

module.exports = { PERMISSIONS, DEFAULT_ROLES };
