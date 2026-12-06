'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { businessConfig } from '@/lib/businessConfig';
import {
  Calendar,
  Clock,
  Lock,
  MessageCircle,
  Trash2,
  Plus,
  Scissors,
  ArrowLeft,
  DollarSign,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { format, addDays, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

const STORE_ID = process.env.NEXT_PUBLIC_STORE_ID || 'benja-barber';

interface AppointmentRow {
  id: string;
  client_name: string;
  client_phone: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  status: string;
  services: { name: string; price: number } | null;
  staff: { name: string } | null;
}

interface Service {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  active: boolean;
}

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState(false);

  const [activeTab, setActiveTab] = useState<'appointments' | 'services'>('appointments');
  const [selectedDate, setSelectedDate] = useState('');
  const [weekOffset, setWeekOffset] = useState(0);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(false);

  // Estados para agregar nuevo servicio
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDuration, setNewDuration] = useState(30);
  const [newPrice, setNewPrice] = useState('');
  const [savingService, setSavingService] = useState(false);

  useEffect(() => {
    setSelectedDate(format(new Date(), 'yyyy-MM-dd'));
    const savedAuth = sessionStorage.getItem(`admin_auth_${STORE_ID}`);
    if (savedAuth === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !selectedDate) return;
    loadAppointments();
    loadServices();
  }, [isAuthenticated, selectedDate]);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (passwordInput === businessConfig.adminPassword) {
      setIsAuthenticated(true);
      setAuthError(false);
      sessionStorage.setItem(`admin_auth_${STORE_ID}`, 'true');
    } else {
      setAuthError(true);
    }
  }

  function handleLogout() {
    setIsAuthenticated(false);
    sessionStorage.removeItem(`admin_auth_${STORE_ID}`);
  }

  function handleGoToday() {
    setWeekOffset(0);
    setSelectedDate(format(new Date(), 'yyyy-MM-dd'));
  }

  // Genera 7 días visibles según el desplazamiento de semana
  const visibleDays = selectedDate
    ? Array.from({ length: 7 }, (_, i) => {
        const base = addDays(new Date(), weekOffset * 7 + i);
        return {
          dateStr: format(base, 'yyyy-MM-dd'),
          dayName: format(base, 'EEE', { locale: es }),
          dayNum: format(base, 'dd'),
          monthName: format(base, 'MMM', { locale: es }),
        };
      })
    : [];

  async function loadAppointments() {
    setLoading(true);
    const { data, error } = await supabase
      .from('appointments')
      .select(`
        id,
        client_name,
        client_phone,
        appointment_date,
        start_time,
        end_time,
        status,
        services ( name, price ),
        staff ( name )
      `)
      .eq('store_id', STORE_ID)
      .eq('appointment_date', selectedDate)
      .neq('status', 'cancelled')
      .order('start_time', { ascending: true });

    if (error) console.warn('Error cargando agenda:', error.message);
    if (data) setAppointments(data as unknown as AppointmentRow[]);
    setLoading(false);
  }

  async function loadServices() {
    const { data } = await supabase
      .from('services')
      .select('*')
      .eq('store_id', STORE_ID)
      .eq('active', true)
      .order('price', { ascending: true });
    if (data) setServices(data);
  }

  async function handleCancelAppointment(id: string, clientName: string) {
    const ok = confirm(`¿Cancelar el turno de ${clientName}? El horario volverá a quedar libre en la web.`);
    if (!ok) return;

    const { error } = await supabase
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .eq('store_id', STORE_ID);

    if (!error) {
      loadAppointments();
    }
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!newName || !newPrice) return;
    setSavingService(true);

    const { error } = await supabase.from('services').insert({
      store_id: STORE_ID,
      name: newName.trim(),
      description: newDesc.trim(),
      duration_minutes: Number(newDuration),
      price: Number(newPrice),
      active: true,
    });

    setSavingService(false);
    if (!error) {
      setNewName('');
      setNewDesc('');
      setNewDuration(30);
      setNewPrice('');
      loadServices();
    }
  }

  async function handleUpdatePrice(id: string, currentPrice: number) {
    const input = prompt('Ingresá el nuevo precio (solo números):', String(currentPrice));
    if (!input || isNaN(Number(input))) return;

    const { error } = await supabase
      .from('services')
      .update({ price: Number(input) })
      .eq('id', id)
      .eq('store_id', STORE_ID);

    if (!error) {
      loadServices();
    }
  }

  async function handleDeleteService(id: string, name: string) {
    const ok = confirm(`¿Ocultar "${name}" de la lista de servicios?`);
    if (!ok) return;

    const { error } = await supabase
      .from('services')
      .update({ active: false })
      .eq('id', id)
      .eq('store_id', STORE_ID);

    if (!error) {
      loadServices();
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="max-w-sm w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div className="w-12 h-12 rounded-full bg-amber-400/10 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="text-center">
            <h1 className="text-xl font-bold">{businessConfig.name}</h1>
            <p className="text-xs text-zinc-400 mt-1">Panel de Administración</p>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Clave de acceso</label>
            <input
              type="password"
              required
              placeholder="••••"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-amber-400 focus:outline-none text-center text-lg tracking-widest"
            />
            {authError && (
              <p className="text-xs text-red-400 mt-1.5 text-center">Clave incorrecta. Probá de nuevo.</p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm transition"
          >
            Ingresar al Panel
          </button>

          <a
            href="/"
            className="block text-center text-xs text-zinc-400 hover:text-white pt-1"
          >
            ← Volver a la página de turnos
          </a>
        </form>
      </div>
    );
  }

  const dailyTotal = appointments.reduce((acc, app) => acc + (app.services?.price || 0), 0);
  const formattedDayLabel = selectedDate
    ? format(parseISO(selectedDate), "EEEE d 'de' MMMM", { locale: es })
    : '';

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-20">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
              title="Ver web pública"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
            <div>
              <h1 className="font-bold text-base text-amber-400">{businessConfig.name}</h1>
              <p className="text-xs text-zinc-400">Gestión de Turnos y Precios</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        </div>

        <div className="max-w-3xl mx-auto px-4 flex gap-2 pb-3">
          <button
            onClick={() => setActiveTab('appointments')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'appointments'
                ? 'bg-amber-400 text-zinc-950'
                : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            Agenda de Turnos
          </button>
          <button
            onClick={() => setActiveTab('services')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'services'
                ? 'bg-amber-400 text-zinc-950'
                : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            Servicios y Precios
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6">
        {activeTab === 'appointments' ? (
          <div className="space-y-6">
            {/* Selector visual de días clickeables */}
            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold capitalize flex items-center gap-2 text-zinc-200">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  {formattedDayLabel}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setWeekOffset((w) => w - 1)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                    title="Semana anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleGoToday}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-400 font-semibold transition"
                  >
                    Hoy
                  </button>
                  <button
                    onClick={() => setWeekOffset((w) => w + 1)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                    title="Semana siguiente"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {visibleDays.map((d) => {
                  const isSelected = selectedDate === d.dateStr;
                  return (
                    <button
                      key={d.dateStr}
                      onClick={() => setSelectedDate(d.dateStr)}
                      className={`py-2.5 px-1 rounded-xl border flex flex-col items-center transition ${
                        isSelected
                          ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                          : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-600 text-zinc-300'
                      }`}
                    >
                      <span className="text-[10px] uppercase">{d.dayName}</span>
                      <span className="text-base font-bold my-0.5">{d.dayNum}</span>
                      <span className="text-[10px] uppercase opacity-75">{d.monthName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resumen de caja del día */}
            <div className="bg-zinc-900 border border-zinc-800 px-4 py-3.5 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400">Resumen del día seleccionado</p>
                <p className="text-lg font-bold text-emerald-400 mt-0.5">
                  {appointments.length} {appointments.length === 1 ? 'turno' : 'turnos'} —{' '}
                  {businessConfig.currency}
                  {dailyTotal.toLocaleString()}
                </p>
              </div>
              <DollarSign className="w-6 h-6 text-emerald-400/50" />
            </div>

            {/* Lista de Turnos */}
            {loading ? (
              <div className="text-sm text-zinc-400 py-8 text-center">Cargando turnos...</div>
            ) : appointments.length === 0 ? (
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                No hay turnos reservados para este día.
              </div>
            ) : (
              <div className="space-y-3">
                {appointments.map((app) => {
                  const cleanPhone = app.client_phone.replace(/\D/g, '');
                  const waPhone = cleanPhone.startsWith('54') ? cleanPhone : `549${cleanPhone}`;
                  const reminderText = encodeURIComponent(
                    `Hola ${app.client_name}! Te recordamos tu turno en ${businessConfig.name} el ${app.appointment_date} a las ${app.start_time.slice(0, 5)} hs (${app.services?.name}).`
                  );

                  return (
                    <div
                      key={app.id}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-amber-400/15 text-amber-400 font-bold text-sm">
                            {app.start_time.slice(0, 5)} hs
                          </span>
                          <span className="font-semibold text-base">{app.client_name}</span>
                        </div>
                        <p className="text-xs text-zinc-400">
                          {app.services?.name} • Con{' '}
                          <span className="text-zinc-200 font-medium">{app.staff?.name}</span> •{' '}
                          <span className="text-emerald-400 font-medium">
                            {businessConfig.currency}
                            {app.services?.price.toLocaleString()}
                          </span>
                        </p>
                        <p className="text-xs text-zinc-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Hasta {app.end_time.slice(0, 5)} hs • Tel:{' '}
                          {app.client_phone}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={`https://wa.me/${waPhone}?text=${reminderText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                        >
                          <MessageCircle className="w-4 h-4" /> Recordar
                        </a>
                        <button
                          onClick={() => handleCancelAppointment(app.id, app.client_name)}
                          className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                          title="Cancelar turno"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <form
              onSubmit={handleAddService}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-400">
                <Plus className="w-4 h-4" />
                <span>Agregar Nuevo Servicio</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nombre (ej: Corte + Cejas)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Descripción corta (opcional)"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:border-amber-400 focus:outline-none"
                />
                <select
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:border-amber-400 focus:outline-none"
                >
                  <option value={30}>Duración: 30 minutos</option>
                  <option value={60}>Duración: 60 minutos</option>
                  <option value={90}>Duración: 90 minutos</option>
                </select>
                <input
                  type="number"
                  required
                  placeholder="Precio en $ (ej: 12000)"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:border-amber-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingService}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs transition"
              >
                {savingService ? 'Guardando...' : 'Guardar Servicio'}
              </button>
            </form>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Scissors className="w-4 h-4 text-amber-400" />
                <span>Servicios Activos</span>
              </div>

              {services.map((srv) => (
                <div
                  key={srv.id}
                  className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="font-semibold text-sm">{srv.name}</h3>
                    <p className="text-xs text-zinc-400">
                      {srv.duration_minutes} min •{' '}
                      <span className="text-amber-400 font-bold">
                        {businessConfig.currency}
                        {srv.price.toLocaleString()}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleUpdatePrice(srv.id, srv.price)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium transition"
                    >
                      Cambiar Precio
                    </button>
                    <button
                      onClick={() => handleDeleteService(srv.id, srv.name)}
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                      title="Eliminar servicio"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}