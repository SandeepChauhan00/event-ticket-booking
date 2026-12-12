import { useEffect, useState } from 'react';
import { api, formatPrice } from './api.js';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState({ name: '', venue: '', category: '', min_price: '', max_price: '', from: '', to: '' });
  const [bookingId, setBookingId] = useState(null);
  const [lastBooked, setLastBooked] = useState({});
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [view, setView] = useState('events');
  const [bookings, setBookings] = useState([]);
  const [ticketCounts, setTicketCounts] = useState({});
  const [notice, setNotice] = useState('');
  const [eventForm, setEventForm] = useState({ code:'', name:'', venue:'', category:'concert', start_time:'', ticket_price:'', seats_available:'' });
  const [editingId, setEditingId] = useState(null);
  const [editingOriginal, setEditingOriginal] = useState(null);

  const load = async (f = filters) => {
    const params = { ...f };
    if (params.min_price !== '') params.min_price = Math.round(Number(params.min_price) * 100);
    if (params.max_price !== '') params.max_price = Math.round(Number(params.max_price) * 100);
    if (params.from) params.from = new Date(params.from + 'T00:00:00').toISOString();
    if (params.to) params.to = new Date(params.to + 'T23:59:59.999').toISOString();
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== ''));
    const data = await api(q.toString() ? `/api/events/search?${q}` : '/api/events');
    setEvents(data.events);
  };
  useEffect(() => { if (user) load().catch((e) => setError(e.message)); }, [user]);

  const submitAuth = async (e) => {
    e.preventDefault(); setError('');
    try {
      if (mode === 'register') await api('/api/auth/register', { method: 'POST', body: JSON.stringify(form) });
      const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password }) });
      localStorage.setItem('token', data.token); localStorage.setItem('user', JSON.stringify(data.user)); setUser(data.user);
    } catch (err) { setError(err.message); }
  };
  const loadBookings = async () => { const d = await api('/api/bookings/me'); setBookings(d.bookings); };
  const book = async (event) => {
    if (bookingId || Date.now() - (lastBooked[event.id] || 0) < 1500) return; setBookingId(event.id); setLastBooked({...lastBooked,[event.id]:Date.now()});
    setError(''); setNotice('');
    try {
      const tickets = Number(ticketCounts[event.id] || 1);
      const d = await api(`/api/events/${event.id}/book`, { method:'POST', body: JSON.stringify({ tickets }) });
      setNotice(`Booked ${tickets} ticket(s) for ${event.name}. Total ${formatPrice(d.booking.total_price)}.`);
      await load();
    } catch(e){ setError(e.message); } finally { setBookingId(null); }
  };
  const cancel = async (id) => {
    setError(''); setNotice('');
    try { await api(`/api/bookings/${id}/cancel`, { method:'POST' }); setNotice('Booking cancelled. Seats returned.'); await loadBookings(); await load(); }
    catch(e){ setError(e.message); }
  };
  const saveEvent = async (e) => {
    e.preventDefault(); setError(''); setNotice('');
    const body = { ...eventForm, start_time: editingOriginal && eventForm.start_time === editingOriginal.local ? editingOriginal.iso : new Date(eventForm.start_time).toISOString(),
      ticket_price: Math.round(Number(eventForm.ticket_price) * 100), seats_available: Number(eventForm.seats_available) };
    try {
      if (editingId) await api(`/api/events/${editingId}`, { method:'PUT', body: JSON.stringify(body) });
      else await api('/api/events', { method:'POST', body: JSON.stringify(body) });
      setNotice(editingId ? 'Event updated.' : 'Event created.');
      setEventForm({ code:'', name:'', venue:'', category:'concert', start_time:'', ticket_price:'', seats_available:'' }); setEditingId(null);
      await load();
    } catch(err){ setError(err.message); }
  };
  const deleteEvent = async (id) => {
    setError(''); setNotice('');
    try { await api(`/api/events/${id}`, { method:'DELETE' }); setNotice('Event deleted.'); await load(); }
    catch(e){ setError(e.message); }
  };
  const addSeats = async (event) => {
    const seats = Number(window.prompt(`Add how many seats to ${event.name}?`, '10'));
    if (!seats) return;
    setError(''); setNotice('');
    try { await api(`/api/events/${event.id}/add-seats`, { method:'POST', body: JSON.stringify({ seats }) }); setNotice('Seats added.'); await load(); }
    catch(e){ setError(e.message); }
  };
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setEvents([]); setBookings([]); setView('events'); setForm({name:'',email:'',password:''}); setFilters({name:'',venue:'',category:'',min_price:'',max_price:'',from:'',to:''}); setTicketCounts({}); setError(''); setNotice(''); setEditingId(null); };

  if (!user) return (
    <main className="min-h-screen bg-slate-950 text-white grid place-items-center p-6">
      <form onSubmit={submitAuth} className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        <h1 className="text-3xl font-bold">Event Ticket Booking</h1>
        <p className="text-slate-400 mt-2">{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</p>
        {error && <p className="mt-4 bg-red-500/10 text-red-300 border border-red-500/30 rounded-lg p-3">{error}</p>}
        {mode === 'register' && <input required placeholder="Full name" className="mt-5 w-full rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} />}
        <input required type="email" placeholder="Email" className="mt-4 w-full rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})} />
        <input required type="password" placeholder="Password" className="mt-4 w-full rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={form.password} onChange={(e)=>setForm({...form,password:e.target.value})} />
        <button className="mt-6 w-full bg-amber-400 text-slate-950 font-bold rounded-lg p-3 hover:bg-amber-300 transition">{mode === 'login' ? 'Login' : 'Register'}</button>
        <button type="button" onClick={()=>setMode(mode==='login'?'register':'login')} className="mt-4 text-amber-300 hover:underline">
          {mode === 'login' ? 'New here? Register' : 'Already registered? Login'}
        </button>
      </form>
    </main>
  );

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="max-w-6xl mx-auto flex flex-wrap gap-3 items-center justify-between p-6">
        <div><h1 className="text-3xl font-bold">Upcoming Events</h1><p className="text-slate-400">Hello, {user.name} ({user.role})</p></div>
        <div className="flex gap-2">
          <button onClick={()=>setView('events')} className={`rounded-lg px-4 py-2 border transition ${view==='events'?'border-amber-400 text-amber-300':'border-slate-700 hover:border-amber-400'}`}>Events</button>
          <button onClick={()=>{setView('bookings'); loadBookings().catch((e)=>setError(e.message));}} className={`rounded-lg px-4 py-2 border transition ${view==='bookings'?'border-amber-400 text-amber-300':'border-slate-700 hover:border-amber-400'}`}>My Bookings</button>
          {user.role==='admin' && <button onClick={()=>setView('admin')} className={`rounded-lg px-4 py-2 border transition ${view==='admin'?'border-amber-400 text-amber-300':'border-slate-700 hover:border-amber-400'}`}>Admin</button>}
        </div>
        <button onClick={logout} className="border border-slate-700 rounded-lg px-4 py-2 hover:border-amber-400 hover:text-amber-300 transition">Logout</button>
      </header>
      <section className="max-w-6xl mx-auto px-6">
        <form onSubmit={(e)=>{e.preventDefault(); load().catch((err)=>setError(err.message));}} className="grid md:grid-cols-4 gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
          {['name','venue','category'].map((f)=><input key={f} placeholder={f[0].toUpperCase()+f.slice(1)} className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={filters[f]} onChange={(e)=>setFilters({...filters,[f]:e.target.value})} />)}
          <input type="number" min="0" step="0.01" placeholder="Min price (₹)" className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={filters.min_price} onChange={(e)=>setFilters({...filters,min_price:e.target.value})} />
          <div className="flex gap-2"><input type="number" min="0" step="0.01" placeholder="Max price (₹)" className="w-full rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={filters.max_price} onChange={(e)=>setFilters({...filters,max_price:e.target.value})} />
          <button className="bg-amber-400 text-slate-950 font-bold rounded-lg px-4 hover:bg-amber-300 transition">Search</button></div>
          <label className="text-slate-400 text-sm">From date<input type="date" className="mt-1 w-full rounded-lg bg-slate-800 p-3 text-white outline-none focus:ring-2 ring-amber-400" value={filters.from} onChange={(e)=>setFilters({...filters,from:e.target.value})} /></label>
          <label className="text-slate-400 text-sm">To date<input type="date" className="mt-1 w-full rounded-lg bg-slate-800 p-3 text-white outline-none focus:ring-2 ring-amber-400" value={filters.to} onChange={(e)=>setFilters({...filters,to:e.target.value})} /></label>
        </form>
        {error && <p className="mt-4 text-red-300">{error}</p>}
        {notice && <p className="mt-4 text-emerald-300">{notice}</p>}
        {view !== 'bookings' && <div className="grid md:grid-cols-3 gap-5 py-8">
          {events.map((event)=>(
            <article key={event.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:-translate-y-1 hover:border-amber-400/60 transition shadow-xl">
              <p className="text-amber-300 text-sm font-semibold uppercase tracking-wide">{event.category}</p>
              <h2 className="text-2xl font-bold mt-2">{event.name}</h2>
              <p className="text-slate-400 mt-2">{event.venue}</p>
              <p className="text-slate-400">{new Date(event.start_time).toLocaleString()}</p>
              <div className="flex justify-between mt-5"><span className="font-bold">{formatPrice(event.ticket_price)}</span><span className="text-slate-300">{event.seats_available} seats left</span></div>
              <div className="flex gap-2 mt-4">
                <input type="number" min="1" value={ticketCounts[event.id] || 1} onChange={(e)=>setTicketCounts({...ticketCounts,[event.id]:e.target.value})}
                  className="w-20 rounded-lg bg-slate-800 p-2 outline-none focus:ring-2 ring-amber-400" aria-label="Tickets" />
                <button disabled={bookingId===event.id || event.seats_available===0 || new Date(event.start_time) <= new Date()} onClick={()=>book(event)}
                  className="flex-1 bg-amber-400 text-slate-950 font-bold rounded-lg p-2 hover:bg-amber-300 transition disabled:opacity-40 disabled:cursor-not-allowed">
                  {event.seats_available===0 ? 'Sold Out' : 'Book'}
                </button>
              </div>
              {user.role==='admin' && view==='admin' && (
                <div className="flex gap-2 mt-3">
                  <button onClick={()=>{setEditingId(event.id); setEditingOriginal({ iso: event.start_time, local: new Date(new Date(event.start_time).getTime() - new Date(event.start_time).getTimezoneOffset()*60000).toISOString().slice(0,16) }); setEventForm({code:event.code,name:event.name,venue:event.venue,category:event.category,start_time:new Date(new Date(event.start_time).getTime() - new Date(event.start_time).getTimezoneOffset()*60000).toISOString().slice(0,16),ticket_price:event.ticket_price/100,seats_available:event.seats_available});}} className="flex-1 border border-slate-700 rounded-lg p-2 hover:border-amber-400 transition">Edit</button>
                  <button onClick={()=>addSeats(event)} className="flex-1 border border-slate-700 rounded-lg p-2 hover:border-amber-400 transition">Add Seats</button>
                  <button onClick={()=>deleteEvent(event.id)} className="flex-1 border border-red-500/50 text-red-300 rounded-lg p-2 hover:bg-red-500/10 transition">Delete</button>
                </div>
              )}
            </article>
          ))}
          {events.length===0 && <p className="text-slate-400">No upcoming events match your search.</p>}
        </div>}
        {view==='bookings' && (
          <div className="py-8 space-y-4">
            {bookings.map((b)=>(
              <article key={b.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 hover:border-amber-400/60 transition">
                <div><h2 className="text-xl font-bold">{b.event_name}</h2>
                <p className="text-slate-400">{b.venue} · {new Date(b.start_time).toLocaleString()}</p>
                <p className="text-slate-300">{b.tickets} ticket(s) · {formatPrice(b.total_price)} · <span className={b.status==='confirmed'?'text-emerald-300':'text-red-300'}>{b.status}</span></p></div>
                {b.status==='confirmed' && new Date(b.start_time) > new Date() &&
                  <button onClick={()=>cancel(b.id)} className="border border-red-500/50 text-red-300 rounded-lg px-4 py-2 hover:bg-red-500/10 transition">Cancel Booking</button>}
              </article>
            ))}
            {bookings.length===0 && <p className="text-slate-400">You have no bookings yet.</p>}
          </div>
        )}
        {view==='admin' && user.role==='admin' && (
          <form onSubmit={saveEvent} className="grid md:grid-cols-4 gap-3 bg-slate-900 border border-amber-400/30 rounded-2xl p-5 mb-8">
            <h2 className="md:col-span-4 text-xl font-bold">{editingId ? 'Update Event' : 'Add Event'}</h2>
            {['code','name','venue'].map((f)=><input key={f} required placeholder={f[0].toUpperCase()+f.slice(1)} className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={eventForm[f]} onChange={(e)=>setEventForm({...eventForm,[f]:e.target.value})} />)}
            <select className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={eventForm.category} onChange={(e)=>setEventForm({...eventForm,category:e.target.value})}>
              {['concert','conference','sports','theatre'].map((c)=><option key={c} value={c}>{c}</option>)}
            </select>
            <input required type="datetime-local" className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={eventForm.start_time} onChange={(e)=>setEventForm({...eventForm,start_time:e.target.value})} />
            <input required type="number" min="0" step="0.01" placeholder="Price (₹)" className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={eventForm.ticket_price} onChange={(e)=>setEventForm({...eventForm,ticket_price:e.target.value})} />
            {!editingId && <input required type="number" min="0" placeholder="Seats" className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={eventForm.seats_available} onChange={(e)=>setEventForm({...eventForm,seats_available:e.target.value})} />}
            {editingId && <p className="text-slate-400 text-sm self-center">Seats change only via Add Seats, booking, or cancellation.</p>}
            <button className="bg-amber-400 text-slate-950 font-bold rounded-lg p-3 hover:bg-amber-300 transition">{editingId ? 'Update' : 'Create'} Event</button>
          </form>
        )}
      </section>
    </main>
  );
}
