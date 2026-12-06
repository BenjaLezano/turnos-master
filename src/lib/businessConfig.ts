export const businessConfig = {
  name: 'Kiara Manicure',
  address: 'Av. 9 de Julio, Buenos Aires',
  whatsapp: '5492473560723',
  currency: '$',
  adminPassword: 'administrador123',
  theme: {
    primaryColor: '#eab308',
  },
  schedule: {
    closedDays: [0], // 0 = Domingo cerrado (1 = Lunes, etc.)
    slotIntervalMinutes: 30, // Intervalo entre turnos (cada 30 min)
    shifts: [
      { open: '10:00', close: '13:00' }, // Turno mañana
      { open: '15:00', close: '20:00' }, // Turno tarde
    ],
  },
};