'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { businessConfig } from '@/lib/businessConfig';
import { getAvailableTimeSlots, minutesToTime, timeToMinutes } from '@/lib/timeSlots';
import { Calendar, Clock, User, Scissors, CheckCircle2, MapPin, Phone } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { es } from 'date-fns/locale';

const STORE_ID = process.env.NEXT_PUBLIC_STORE_ID || 'benja-barber';

interface Service {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
}

interface Staff {
  id: string;
  name: string;
  role: string;
}

interface UpcomingDay {
  dateStr: string;
  dayName: string;
  dayNumber: string;
  monthName: string;
  isClosed: boolean;
}

export default function BookingPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [upcomingDays, setUpcomingDays] = useState<UpcomingDay[]>([]);

  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  useEffect(() => {
    const today = new Date();
    setSelectedDate(format(today, 'yyyy-MM-dd'));

    const days = Array.from({ length: 14 }, (_, i) => {
      const date = addDays(today, i);
      return {
        dateStr: format(date, 'yyyy-MM-dd'),
        dayName: format(date, 'EEE', { locale: es }),
        dayNumber: format(date, 'dd'),
        monthName: format(date, 'MMM', { locale: es }),
        isClosed: businessConfig.schedule.closedDays.includes(date.getDay()),
      };
    });
    setUpcomingDays(days);

    async function loadInitialData() {
      const [servicesRes, staffRes] = await Promise.all([
        supabase
          .from('services')
          .select('*')
          .eq('store_id', STORE_ID)
          .eq('active', true)
          .order('price', { ascending: true }),
        supabase
          .from('staff')
          .select('*')
          .eq('store_id', STORE_ID)
          .eq('active', true),
      ]);

      if (servicesRes.error) console.warn('Aviso servicios:', servicesRes.error.message);
      if (staffRes.error) console.warn('Aviso staff:', staffRes.error.message);

      if (servicesRes.data) setServices(servicesRes.data);
      if (staffRes.data) setStaffList(staffRes.data);
      setLoading(false);
    }
    loadInitialData();
  }, []);

  useEffect(() => {
    async function fetchSlots() {
      if (!selectedService || !selectedStaff || !selectedDate) return;
      setLoadingSlots(true);
      setSelectedTime(null);

      const { data: appointments } = await supabase
        .from('appointments')
        .select('start_time, end_time')
        .eq('store_id', STORE_ID)
        .eq('staff_id', selectedStaff.id)
        .eq('appointment_date', selectedDate)
        .neq('status', 'cancelled');

      const slots = getAvailableTimeSlots(
        selectedDate,
        selectedService.duration_minutes,
        appointments || []
      );

      setAvailableSlots(slots);
      setLoadingSlots(false);
    }

    fetchSlots();
  }, [selectedService, selectedStaff, selectedDate]);

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !selectedStaff || !selectedDate || !selectedTime || !clientName || !clientPhone) return;

    setSubmitting(true);

    const startMinutes = timeToMinutes(selectedTime);
    const endTime = minutesToTime(startMinutes + selectedService.duration_minutes);

    const { error } = await supabase.from('appointments').insert({
      store_id: STORE_ID,
      service_id: selectedService.id,
      staff_id: selectedStaff.id,
      client_name: clientName.trim(),
      client_phone: clientPhone.trim(),
      appointment_date: selectedDate,
      start_time: selectedTime,
      end_time: endTime,
      status: 'confirmed',
    });

    setSubmitting(false);

    if (error) {
      alert('Hubo un error al reservar el turno. Probá de nuevo.');
    } else {
      setBookingConfirmed(true);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <div className="animate-pulse text-zinc-400">Cargando agenda...</div>
      </div>
    );
  }

  if (bookingConfirmed && selectedService && selectedStaff) {
    const whatsappMessage = encodeURIComponent(
      `Hola ${businessConfig.name}! Acabo de reservar un turno:\n• Servicio: ${selectedService.name}\n• Con: ${selectedStaff.name}\n• Día: ${selectedDate}\n• Hora: ${selectedTime} hs\n• Nombre: ${clientName}`
    );

    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold">¡Turno Confirmado!</h1>
          <p className="text-zinc-400 text-sm">
            Te esperamos en <span className="text-white font-medium">{businessConfig.name}</span>.
          </p>

          <div className="bg-zinc-950 rounded-xl p-4 text-left space-y-2 text-sm border border-zinc-800/80">
            <div className="flex justify-between">
              <span className="text-zinc-400">Servicio:</span>
              <span className="font-medium">{selectedService.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Profesional:</span>
              <span className="font-medium">{selectedStaff.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Fecha y Hora:</span>
              <span className="font-medium text-amber-400">{selectedDate} — {selectedTime} hs</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Valor:</span>
              <span className="font-medium">{businessConfig.currency}{selectedService.price.toLocaleString()}</span>
            </div>
          </div>

          <a
            href={`https://wa.me/${businessConfig.whatsapp}?text=${whatsappMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition"
          >
            Enviar comprobante por WhatsApp
          </a>

          <button
            onClick={() => {
              setBookingConfirmed(false);
              setSelectedService(null);
              setSelectedStaff(null);
              setSelectedTime(null);
            }}
            className="text-xs text-zinc-400 hover:text-white underline"
          >
            Sacar otro turno
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-20">
      <header className="border-b border-zinc-800/80 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: businessConfig.theme.primaryColor }}>
              {businessConfig.name}
            </h1>
            <p className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5" /> {businessConfig.address}
            </p>
          </div>
          <a
            href="/admin"
            className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
          >
            Panel Dueño
          </a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-8">
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            <Scissors className="w-4 h-4 text-amber-400" />
            <span>1. Elegí el servicio</span>
          </div>
          <div className="grid gap-3">
            {services.map((service) => {
              const isSelected = selectedService?.id === service.id;
              return (
                <button
                  key={service.id}
                  onClick={() => setSelectedService(service)}
                  className={`text-left p-4 rounded-xl border transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-zinc-900 border-amber-400 ring-1 ring-amber-400'
                      : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <h3 className="font-semibold text-base">{service.name}</h3>
                    {service.description && (
                      <p className="text-xs text-zinc-400 mt-0.5">{service.description}</p>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-500 mt-2">
                      <Clock className="w-3 h-3" /> {service.duration_minutes} min
                    </span>
                  </div>
                  <div className="text-right font-bold text-lg text-amber-400">
                    {businessConfig.currency}{service.price.toLocaleString()}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {selectedService && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              <User className="w-4 h-4 text-amber-400" />
              <span>2. Elegí con quién</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {staffList.map((member) => {
                const isSelected = selectedStaff?.id === member.id;
                return (
                  <button
                    key={member.id}
                    onClick={() => setSelectedStaff(member)}
                    className={`p-4 rounded-xl border text-left transition ${
                      isSelected
                        ? 'bg-zinc-900 border-amber-400 ring-1 ring-amber-400'
                        : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center font-bold text-amber-400 mb-2">
                      {member.name[0]}
                    </div>
                    <div className="font-semibold">{member.name}</div>
                    <div className="text-xs text-zinc-400">{member.role}</div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {selectedService && selectedStaff && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>3. Elegí día y horario</span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2">
              {upcomingDays.map((d) => {
                const isSelected = selectedDate === d.dateStr;
                return (
                  <button
                    key={d.dateStr}
                    disabled={d.isClosed}
                    onClick={() => setSelectedDate(d.dateStr)}
                    className={`min-w-[70px] py-3 px-2 rounded-xl border flex flex-col items-center transition ${
                      d.isClosed
                        ? 'opacity-30 cursor-not-allowed border-zinc-800 bg-zinc-900/20'
                        : isSelected
                        ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                        : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <span className="text-[11px] uppercase">{d.dayName}</span>
                    <span className="text-lg font-bold my-0.5">{d.dayNumber}</span>
                    <span className="text-[10px] uppercase opacity-80">{d.monthName}</span>
                  </button>
                );
              })}
            </div>

            {loadingSlots ? (
              <div className="text-sm text-zinc-400 py-4">Buscando horarios libres...</div>
            ) : availableSlots.length === 0 ? (
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 text-sm text-zinc-400 text-center">
                No hay horarios disponibles para este día. Probá otra fecha.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {availableSlots.map((slot) => {
                  const isSelected = selectedTime === slot;
                  return (
                    <button
                      key={slot}
                      onClick={() => setSelectedTime(slot)}
                      className={`py-2.5 px-3 rounded-lg border text-sm font-medium transition ${
                        isSelected
                          ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                          : 'bg-zinc-900 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {slot} hs
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {selectedTime && (
          <form onSubmit={handleConfirmBooking} className="space-y-4 bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
            <h3 className="font-semibold text-base">4. Completá tus datos para reservar</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Tu Nombre y Apellido</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Lucas Gómez"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-amber-400 focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Tu WhatsApp (sin 0 ni 15)</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    required
                    placeholder="Ej: 2473456789"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-amber-400 focus:outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm transition disabled:opacity-50"
            >
              {submitting ? 'Confirmando turno...' : `Confirmar Turno (${selectedTime} hs)`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}