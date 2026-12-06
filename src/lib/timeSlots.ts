import { businessConfig } from './businessConfig';

export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

interface ExistingAppointment {
  start_time: string;
  end_time: string;
}

export function getAvailableTimeSlots(
  dateStr: string,
  serviceDuration: number,
  existingAppointments: ExistingAppointment[]
): string[] {
  const [year, month, day] = dateStr.split('-').map(Number);
  const selectedDate = new Date(year, month - 1, day);
  const dayOfWeek = selectedDate.getDay();

  // Si el día de la semana está en closedDays, no devuelve horarios
  if (businessConfig.schedule.closedDays.includes(dayOfWeek)) {
    return [];
  }

  const now = new Date();
  const isToday =
    now.getFullYear() === year &&
    now.getMonth() === month - 1 &&
    now.getDate() === day;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const busyIntervals = existingAppointments.map((app) => ({
    start: timeToMinutes(app.start_time),
    end: timeToMinutes(app.end_time),
  }));

  const slots: string[] = [];
  const interval = businessConfig.schedule.slotIntervalMinutes || 30;

  // Recorre cada franja horaria (mañana y tarde) por separado
  for (const shift of businessConfig.schedule.shifts) {
    const openMinutes = timeToMinutes(shift.open);
    const closeMinutes = timeToMinutes(shift.close);

    for (
      let start = openMinutes;
      start + serviceDuration <= closeMinutes;
      start += interval
    ) {
      // Si es hoy, ocultar horarios que ya pasaron
      if (isToday && start <= currentMinutes) {
        continue;
      }

      const end = start + serviceDuration;

      // Verificar si se pisa con algún turno ya reservado
      const isOverlapping = busyIntervals.some(
        (busy) => start < busy.end && end > busy.start
      );

      if (!isOverlapping) {
        slots.push(minutesToTime(start));
      }
    }
  }

  return slots;
}