export type IconCategory =
  | 'All'
  | 'Laundry'
  | 'Logistics'
  | 'Safety'
  | 'Hardware'
  | 'Office'
  | 'Handling';

export interface FlatIconDef {
  id: string;
  name: string;
  category: Exclude<IconCategory, 'All'>;
  keywords: string[];
  // All paths use a 24x24 viewBox and render as solid monochrome strokes (strokeWidth=2, round caps)
  // or filled shapes so thermal 203 DPI output remains crisp at small millimeter sizes.
  strokes: string[];
  fills?: string[];
  textLabel?: {
    text: string;
    x: number;
    y: number;
    fontSize: number;
  };
}

export const ICON_CATEGORIES: IconCategory[] = [
  'All',
  'Laundry',
  'Logistics',
  'Safety',
  'Hardware',
  'Office',
  'Handling',
];

export const FLAT_ICON_LIBRARY: FlatIconDef[] = [
  // LOGISTICS
  {
    id: 'box-package',
    name: 'Package Box',
    category: 'Logistics',
    keywords: ['parcel', 'shipping', 'carton', 'inventory'],
    strokes: [
      'M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z',
      'M4 7.5L12 12l8-4.5',
      'M12 12v9',
      'M8 5.25l8 4.5',
    ],
  },
  {
    id: 'warehouse-rack',
    name: 'Warehouse Shelf',
    category: 'Logistics',
    keywords: ['bin', 'storage', 'rack', 'stock'],
    strokes: [
      'M4 4v16',
      'M20 4v16',
      'M4 9h16',
      'M4 16h16',
      'M7 6h4v3H7z',
      'M13 12h5v4h-5z',
    ],
  },
  {
    id: 'truck-freight',
    name: 'Delivery Truck',
    category: 'Logistics',
    keywords: ['transport', 'freight', 'dispatch', 'cargo'],
    strokes: [
      'M2 6h12v10H2z',
      'M14 9h4l3 3v4h-7V9z',
      'M6 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
      'M18 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    ],
  },
  {
    id: 'barcode-tag',
    name: 'Barcode Scan',
    category: 'Logistics',
    keywords: ['sku', 'upc', 'inventory', 'scan'],
    strokes: [
      'M3 7V5a2 2 0 0 1 2-2h2',
      'M17 3h2a2 2 0 0 1 2 2v2',
      'M21 17v2a2 2 0 0 1-2 2h-2',
      'M7 21H5a2 2 0 0 1-2-2v-2',
      'M7 8v8',
      'M11 8v8',
      'M14 8v8',
      'M17 8v8',
    ],
  },
  {
    id: 'pallet-stack',
    name: 'Pallet Load',
    category: 'Logistics',
    keywords: ['skid', 'forklift', 'crate', 'bulk'],
    strokes: [
      'M6 4h12v9H6z',
      'M12 4v9',
      'M3 16h18',
      'M4 16v3',
      'M12 16v3',
      'M20 16v3',
      'M3 19h18',
    ],
  },
  {
    id: 'location-pin',
    name: 'Bin Location',
    category: 'Logistics',
    keywords: ['aisle', 'bay', 'zone', 'address'],
    strokes: [
      'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z',
      'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    ],
  },
  {
    id: 'price-tag',
    name: 'Asset Tag',
    category: 'Logistics',
    keywords: ['label', 'sku', 'price', 'serial'],
    strokes: [
      'M3 12V4h8l10 10-8 8L3 12z',
    ],
    fills: ['M7.5 8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'],
  },
  {
    id: 'clipboard-check',
    name: 'QC Inspected',
    category: 'Logistics',
    keywords: ['passed', 'audit', 'verify', 'checklist'],
    strokes: [
      'M9 4h6v3H9z',
      'M6 6H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-1',
      'M8.5 14l2.5 2.5 4.5-5',
    ],
  },

  // HANDLING
  {
    id: 'fragile-glass',
    name: 'Fragile',
    category: 'Handling',
    keywords: ['glass', 'break', 'delicate', 'handle'],
    strokes: [
      'M7 3h10l-1 6a4 4 0 0 1-8 0L7 3z',
      'M12 13v8',
      'M8 21h8',
      'M11 6l2 2-1.5 2',
    ],
  },
  {
    id: 'this-side-up',
    name: 'This Side Up',
    category: 'Handling',
    keywords: ['arrows', 'upright', 'orientation', 'top'],
    strokes: [
      'M7 15V5',
      'M4 8l3-3 3 3',
      'M17 15V5',
      'M14 8l3-3 3 3',
      'M4 19h16',
    ],
  },
  {
    id: 'keep-dry',
    name: 'Keep Dry',
    category: 'Handling',
    keywords: ['umbrella', 'waterproof', 'rain', 'moisture'],
    strokes: [
      'M3 12a9 9 0 0 1 18 0H3z',
      'M12 12v7a2 2 0 0 1-4 0',
      'M12 3v1',
    ],
  },
  {
    id: 'temp-limit',
    name: 'Temperature',
    category: 'Handling',
    keywords: ['cold', 'heat', 'thermometer', 'storage'],
    strokes: [
      'M14 14.76V5a2 2 0 0 0-4 0v9.76a4 4 0 1 0 4 0z',
      'M12 10v6',
    ],
    fills: ['M12 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'],
  },
  {
    id: 'do-not-stack',
    name: 'Do Not Stack',
    category: 'Handling',
    keywords: ['weight', 'crush', 'single'],
    strokes: [
      'M5 14h14v6H5z',
      'M7 5h10v5H7z',
      'M4 4l16 16',
    ],
  },
  {
    id: 'recycle-arrows',
    name: 'Recyclable',
    category: 'Handling',
    keywords: ['eco', 'green', 'dispose', 'plastic'],
    strokes: [
      'M7 19H4.8a1.8 1.8 0 0 1-1.5-2.7l2-3.5',
      'M9 5.5l2-3.5a1.8 1.8 0 0 1 3 0l2 3.5',
      'M19 12.8l2 3.5a1.8 1.8 0 0 1-1.5 2.7H14',
      'M14 17l-2 2 2 2',
      'M5.5 11l.5 2.5-2.5.5',
      'M15.5 7l2.5-.5-.5-2.5',
    ],
  },
  {
    id: 'sun-shield',
    name: 'Keep Out of Sun',
    category: 'Handling',
    keywords: ['uv', 'shade', 'heat', 'light'],
    strokes: [
      'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
      'M12 2v2',
      'M12 20v2',
      'M4.93 4.93l1.41 1.41',
      'M17.66 17.66l1.41 1.41',
      'M2 12h2',
      'M20 12h2',
      'M4 20L20 4',
    ],
  },
  {
    id: 'heavy-weight',
    name: 'Heavy Load',
    category: 'Handling',
    keywords: ['mass', 'kg', 'lift', 'team'],
    strokes: [
      'M6 8h12l2 12H4L6 8z',
      'M9 8a3 3 0 0 1 6 0',
      'M10 14h4',
    ],
  },

  // SAFETY
  {
    id: 'warning-triangle',
    name: 'Caution Alert',
    category: 'Safety',
    keywords: ['hazard', 'warning', 'danger', 'attention'],
    strokes: [
      'M12 3L2 20h20L12 3z',
      'M12 9v5',
    ],
    fills: ['M12 18a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z'],
  },
  {
    id: 'high-voltage',
    name: 'High Voltage',
    category: 'Safety',
    keywords: ['electric', 'shock', 'power', 'bolt'],
    strokes: [
      'M13 2L4 14h7l-1 8 10-12h-7l0-8z',
    ],
  },
  {
    id: 'fire-flame',
    name: 'Flammable',
    category: 'Safety',
    keywords: ['burn', 'combustible', 'heat', 'hazard'],
    strokes: [
      'M12 3c2 3.5 6 5.5 6 10a6 6 0 1 1-12 0c0-2.5 1.3-4.7 3-6.5.2 2 1.5 3 2.5 3 0-2.5.5-4.5.5-6.5z',
    ],
  },
  {
    id: 'biohazard-shield',
    name: 'Protective Shield',
    category: 'Safety',
    keywords: ['security', 'guard', 'ppe', 'safe'],
    strokes: [
      'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z',
      'M9.5 12l2 2 3.5-4',
    ],
  },
  {
    id: 'no-entry',
    name: 'Prohibited',
    category: 'Safety',
    keywords: ['stop', 'ban', 'restricted', 'do not'],
    strokes: [
      'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
      'M5.6 5.6l12.8 12.8',
    ],
  },
  {
    id: 'lock-secure',
    name: 'Locked Out',
    category: 'Safety',
    keywords: ['loto', 'security', 'padlock', 'restricted'],
    strokes: [
      'M5 11h14v10H5z',
      'M8 11V7a4 4 0 0 1 8 0v4',
      'M12 15v2',
    ],
  },
  {
    id: 'first-aid',
    name: 'Medical Kit',
    category: 'Safety',
    keywords: ['health', 'emergency', 'cross', 'clinic'],
    strokes: [
      'M4 7h16v13H4z',
      'M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
      'M12 10.5v6',
      'M9 13.5h6',
    ],
  },
  {
    id: 'ear-protection',
    name: 'Noise Hazard',
    category: 'Safety',
    keywords: ['sound', 'loud', 'ppe', 'volume'],
    strokes: [
      'M4 13v-2a8 8 0 0 1 16 0v2',
      'M4 13a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H3v-7h1z',
      'M20 13a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1v-7h-1z',
    ],
  },

  // HARDWARE
  {
    id: 'wifi-signal',
    name: 'Wi-Fi Network',
    category: 'Hardware',
    keywords: ['wireless', 'router', 'lan', 'ssid'],
    strokes: [
      'M3 9a13 13 0 0 1 18 0',
      'M6.5 12.5a8.5 8.5 0 0 1 11 0',
      'M10 16a4 4 0 0 1 4 0',
    ],
    fills: ['M12 20a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z'],
  },
  {
    id: 'ethernet-cable',
    name: 'Network Port',
    category: 'Hardware',
    keywords: ['lan', 'rj45', 'switch', 'patch'],
    strokes: [
      'M4 4h16v14h-4l-1.5 2h-5L8 18H4V4z',
      'M8 8v3',
      'M12 8v3',
      'M16 8v3',
    ],
  },
  {
    id: 'usb-plug',
    name: 'USB Interface',
    category: 'Hardware',
    keywords: ['cable', 'data', 'port', 'connector'],
    strokes: [
      'M12 3v15',
      'M12 3l-2.5 3h5L12 3z',
      'M12 14l-4-2.5V8',
      'M12 12l4-2.5V7',
    ],
    fills: ['M12 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  },
  {
    id: 'cpu-chip',
    name: 'Microchip',
    category: 'Hardware',
    keywords: ['electronics', 'pcb', 'processor', 'board'],
    strokes: [
      'M7 7h10v10H7z',
      'M10 10h4v4h-4z',
      'M9 4v3',
      'M15 4v3',
      'M9 17v3',
      'M15 17v3',
      'M4 9h3',
      'M4 15h3',
      'M17 9h3',
      'M17 15h3',
    ],
  },
  {
    id: 'battery-cell',
    name: 'Battery Pack',
    category: 'Hardware',
    keywords: ['lithium', 'charge', 'power', 'cell'],
    strokes: [
      'M3 7h16v10H3z',
      'M19 10h2v4h-2',
      'M7 10v4',
      'M11 10v4',
    ],
  },
  {
    id: 'server-rack',
    name: 'Server Unit',
    category: 'Hardware',
    keywords: ['rack', 'datacenter', 'nas', 'host'],
    strokes: [
      'M4 4h16v6H4z',
      'M4 14h16v6H4z',
      'M8 7h.01',
      'M8 17h.01',
      'M13 7h4',
      'M13 17h4',
    ],
  },
  {
    id: 'wrench-tool',
    name: 'Maintenance',
    category: 'Hardware',
    keywords: ['repair', 'service', 'calib', 'spanner'],
    strokes: [
      'M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.5-2.5 2.2-2.2z',
    ],
  },
  {
    id: 'power-switch',
    name: 'Power Control',
    category: 'Hardware',
    keywords: ['standby', 'on', 'off', 'breaker'],
    strokes: [
      'M12 3v9',
      'M7.5 6.5a7 7 0 1 0 9 0',
    ],
  },

  // OFFICE
  {
    id: 'folder-archive',
    name: 'File Folder',
    category: 'Office',
    keywords: ['binder', 'cabinet', 'records', 'docs'],
    strokes: [
      'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z',
    ],
  },
  {
    id: 'contact-card',
    name: 'Contact ID',
    category: 'Office',
    keywords: ['person', 'badge', 'vcard', 'staff'],
    strokes: [
      'M3 5h18v14H3z',
      'M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
      'M6 16c0-1.7 1.3-3 3-3s3 1.3 3 3',
      'M14 9h4',
      'M14 13h4',
    ],
  },
  {
    id: 'calendar-date',
    name: 'Date Stamp',
    category: 'Office',
    keywords: ['expiry', 'schedule', 'month', 'due'],
    strokes: [
      'M4 5h16v15H4z',
      'M4 9h16',
      'M8 3v4',
      'M16 3v4',
      'M8 13h3v3H8z',
    ],
  },
  {
    id: 'key-access',
    name: 'Key Tag',
    category: 'Office',
    keywords: ['door', 'room', 'access', 'locker'],
    strokes: [
      'M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
      'M12 11h9v3',
      'M17 11v3',
    ],
  },
  {
    id: 'phone-desk',
    name: 'Support Phone',
    category: 'Office',
    keywords: ['call', 'helpdesk', 'ext', 'contact'],
    strokes: [
      'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z',
    ],
  },
  {
    id: 'home-bin',
    name: 'Home Storage',
    category: 'Office',
    keywords: ['pantry', 'kitchen', 'closet', 'drawer'],
    strokes: [
      'M3 11l9-8 9 8',
      'M5 10v10h14V10',
      'M10 20v-6h4v6',
    ],
  },
  {
    id: 'clock-timer',
    name: 'Cycle Time',
    category: 'Office',
    keywords: ['hours', 'shift', 'duration', 'reminder'],
    strokes: [
      'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
      'M12 7v5l3 2',
    ],
  },
  {
    id: 'star-priority',
    name: 'Priority Mark',
    category: 'Office',
    keywords: ['vip', 'urgent', 'featured', 'grade'],
    strokes: [
      'M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 3z',
    ],
  },

  // LAUNDRY & GARMENT CARE (ISO 3758 inspired, tuned for 203 DPI thermal crispness)
  {
    id: 'wash-normal',
    name: 'Machine Wash',
    category: 'Laundry',
    keywords: ['laundry', 'wash', 'care', 'tub', 'clothing', 'garment'],
    strokes: [
      'M3 6l2 13h14l2-13',
      'M4.2 10.5q2.6 1.5 5.2 0t5.2 0 5.2 0',
    ],
  },
  {
    id: 'wash-30',
    name: 'Wash 30°C',
    category: 'Laundry',
    keywords: ['laundry', 'wash', 'cold', 'cool', '30', 'care'],
    strokes: [
      'M3 5l2 15h14l2-15',
      'M3.8 9.2q2.7 1.3 5.4 0t5.4 0 5.4 0',
    ],
    textLabel: { text: '30', x: 12, y: 15, fontSize: 7.5 },
  },
  {
    id: 'wash-40',
    name: 'Wash 40°C',
    category: 'Laundry',
    keywords: ['laundry', 'wash', 'warm', '40', 'care'],
    strokes: [
      'M3 5l2 15h14l2-15',
      'M3.8 9.2q2.7 1.3 5.4 0t5.4 0 5.4 0',
    ],
    textLabel: { text: '40', x: 12, y: 15, fontSize: 7.5 },
  },
  {
    id: 'wash-60',
    name: 'Wash 60°C',
    category: 'Laundry',
    keywords: ['laundry', 'wash', 'hot', '60', 'care'],
    strokes: [
      'M3 5l2 15h14l2-15',
      'M3.8 9.2q2.7 1.3 5.4 0t5.4 0 5.4 0',
    ],
    textLabel: { text: '60', x: 12, y: 15, fontSize: 7.5 },
  },
  {
    id: 'wash-delicate',
    name: 'Gentle Wash',
    category: 'Laundry',
    keywords: ['laundry', 'delicate', 'gentle', 'mild', 'care'],
    strokes: [
      'M3 5l2 11h14l2-11',
      'M4.2 9q2.6 1.4 5.2 0t5.2 0 5.2 0',
      'M5 20h14',
    ],
  },
  {
    id: 'hand-wash',
    name: 'Hand Wash',
    category: 'Laundry',
    keywords: ['laundry', 'hand', 'handwash', 'only', 'delicate', 'care'],
    strokes: [
      'M3 10.5l2 9.5h14l2-9.5',
      'M3.8 14Q6.5 15.3 9.2 14',
      'M15 14Q17.6 15.3 20.2 14',
      'M14.5 3.5l-2.8 5.2-2.2-.3c-1.3-.2-1.8 1.5-.6 2.3l1.6 1.2-.3 2.8c-.1 1.2 1.5 1.8 2.3.8l4.8-8.8',
    ],
  },
  {
    id: 'do-not-wash',
    name: 'Do Not Wash',
    category: 'Laundry',
    keywords: ['laundry', 'no wash', 'dont wash', 'spot clean', 'care'],
    strokes: [
      'M3 6l2 13h14l2-13',
      'M4.2 10.5q2.6 1.4 5.2 0t5.2 0 5.2 0',
      'M4 4l16 16',
      'M20 4L4 20',
    ],
  },
  {
    id: 'bleach-allowed',
    name: 'Bleach OK',
    category: 'Laundry',
    keywords: ['laundry', 'bleach', 'chlorine', 'triangle', 'care'],
    strokes: [
      'M12 4L3 19h18L12 4z',
    ],
  },
  {
    id: 'bleach-non-chlorine',
    name: 'Non-Chlorine',
    category: 'Laundry',
    keywords: ['laundry', 'bleach', 'color safe', 'oxygen', 'care'],
    strokes: [
      'M12 4L3 19h18L12 4z',
      'M7.5 19L14.2 7.8',
      'M12 19L16.5 11.5',
    ],
  },
  {
    id: 'do-not-bleach',
    name: 'No Bleach',
    category: 'Laundry',
    keywords: ['laundry', 'bleach', 'dont bleach', 'chlorine', 'care'],
    strokes: [
      'M12 4L3 19h18L12 4z',
      'M5 5l14 14',
      'M19 5L5 19',
    ],
  },
  {
    id: 'iron-low',
    name: 'Iron Low',
    category: 'Laundry',
    keywords: ['laundry', 'iron', 'cool', 'low heat', 'press', 'care'],
    strokes: [
      'M3 17c0-3.5 3.5-6 8.5-6H19l2 6H3z',
      'M8 7h8.5l2.5 4',
    ],
    fills: ['M12 15.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z'],
  },
  {
    id: 'iron-medium',
    name: 'Iron Medium',
    category: 'Laundry',
    keywords: ['laundry', 'iron', 'warm', 'medium heat', 'press', 'care'],
    strokes: [
      'M3 17c0-3.5 3.5-6 8.5-6H19l2 6H3z',
      'M8 7h8.5l2.5 4',
    ],
    fills: [
      'M9.5 15.2a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5z',
      'M14.5 15.2a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5z',
    ],
  },
  {
    id: 'iron-high',
    name: 'Iron High',
    category: 'Laundry',
    keywords: ['laundry', 'iron', 'hot', 'high heat', 'cotton', 'care'],
    strokes: [
      'M3 17c0-3.5 3.5-6 8.5-6H19l2 6H3z',
      'M8 7h8.5l2.5 4',
    ],
    fills: [
      'M8 15.1a1.15 1.15 0 1 0 0-2.3 1.15 1.15 0 0 0 0 2.3z',
      'M12 15.1a1.15 1.15 0 1 0 0-2.3 1.15 1.15 0 0 0 0 2.3z',
      'M16 15.1a1.15 1.15 0 1 0 0-2.3 1.15 1.15 0 0 0 0 2.3z',
    ],
  },
  {
    id: 'do-not-iron',
    name: 'Do Not Iron',
    category: 'Laundry',
    keywords: ['laundry', 'iron', 'dont iron', 'no iron', 'no press', 'care'],
    strokes: [
      'M3 17c0-3.5 3.5-6 8.5-6H19l2 6H3z',
      'M8 7h8.5l2.5 4',
      'M4 5l16 15',
      'M20 5L4 20',
    ],
  },
  {
    id: 'tumble-dry',
    name: 'Tumble Dry',
    category: 'Laundry',
    keywords: ['laundry', 'dryer', 'dry', 'machine dry', 'care'],
    strokes: [
      'M4 4h16v16H4z',
      'M12 17.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z',
    ],
  },
  {
    id: 'tumble-dry-low',
    name: 'Tumble Low',
    category: 'Laundry',
    keywords: ['laundry', 'dryer', 'low heat', 'gentle dry', 'care'],
    strokes: [
      'M4 4h16v16H4z',
      'M12 17.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z',
    ],
    fills: ['M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'],
  },
  {
    id: 'do-not-tumble-dry',
    name: 'No Tumble Dry',
    category: 'Laundry',
    keywords: ['laundry', 'dryer', 'dont tumble', 'air dry', 'care'],
    strokes: [
      'M4 4h16v16H4z',
      'M12 17.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z',
      'M3 3l18 18',
      'M21 3L3 21',
    ],
  },
  {
    id: 'line-dry',
    name: 'Line Dry',
    category: 'Laundry',
    keywords: ['laundry', 'hang dry', 'air dry', 'clothesline', 'care'],
    strokes: [
      'M4 4h16v16H4z',
      'M4 6Q12 12 20 6',
    ],
  },
  {
    id: 'dry-flat',
    name: 'Dry Flat',
    category: 'Laundry',
    keywords: ['laundry', 'flat', 'sweater', 'wool', 'air dry', 'care'],
    strokes: [
      'M4 4h16v16H4z',
      'M7.5 12h9',
    ],
  },
  {
    id: 'dry-in-shade',
    name: 'Dry in Shade',
    category: 'Laundry',
    keywords: ['laundry', 'shade', 'no sun', 'air dry', 'care'],
    strokes: [
      'M4 4h16v16H4z',
      'M4 11L11 4',
      'M4 16L16 4',
    ],
  },
  {
    id: 'dry-clean',
    name: 'Dry Clean',
    category: 'Laundry',
    keywords: ['laundry', 'dry clean', 'professional', 'solvent', 'care'],
    strokes: [
      'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
    ],
  },
  {
    id: 'do-not-dry-clean',
    name: 'No Dry Clean',
    category: 'Laundry',
    keywords: ['laundry', 'dry clean', 'dont dry clean', 'care'],
    strokes: [
      'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
      'M4 4l16 16',
      'M20 4L4 20',
    ],
  },
];

export function getIconById(id: string): FlatIconDef {
  return FLAT_ICON_LIBRARY.find((icon) => icon.id === id) ?? FLAT_ICON_LIBRARY[0];
}
