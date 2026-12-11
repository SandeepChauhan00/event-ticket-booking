import { useEffect, useState } from 'react';
import { api, formatPrice } from './api.js';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState({ name: '', venue: '', category: '', min_price: '', max_price: '' });
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');

  const load = async (f = filters) => {
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== ''));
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
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setEvents([]); };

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
      <header className="max-w-6xl mx-auto flex items-center justify-between p-6">
        <div><h1 className="text-3xl font-bold">Upcoming Events</h1><p className="text-slate-400">Hello, {user.name} ({user.role})</p></div>
        <button onClick={logout} className="border border-slate-700 rounded-lg px-4 py-2 hover:border-amber-400 hover:text-amber-300 transition">Logout</button>
      </header>
      <section className="max-w-6xl mx-auto px-6">
        <form onSubmit={(e)=>{e.preventDefault(); load().catch((err)=>setError(err.message));}} className="grid md:grid-cols-5 gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
          {['name','venue','category'].map((f)=><input key={f} placeholder={f[0].toUpperCase()+f.slice(1)} className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={filters[f]} onChange={(e)=>setFilters({...filters,[f]:e.target.value})} />)}
          <input type="number" min="0" placeholder="Min price (paise)" className="rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={filters.min_price} onChange={(e)=>setFilters({...filters,min_price:e.target.value})} />
          <div className="flex gap-2"><input type="number" min="0" placeholder="Max price (paise)" className="w-full rounded-lg bg-slate-800 p-3 outline-none focus:ring-2 ring-amber-400" value={filters.max_price} onChange={(e)=>setFilters({...filters,max_price:e.target.value})} />
          <button className="bg-amber-400 text-slate-950 font-bold rounded-lg px-4 hover:bg-amber-300 transition">Search</button></div>
        </form>
        {error && <p className="mt-4 text-red-300">{error}</p>}
        <div className="grid md:grid-cols-3 gap-5 py-8">
          {events.map((event)=>(
            <article key={event.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:-translate-y-1 hover:border-amber-400/60 transition shadow-xl">
              <p className="text-amber-300 text-sm font-semibold uppercase tracking-wide">{event.category}</p>
              <h2 className="text-2xl font-bold mt-2">{event.name}</h2>
              <p className="text-slate-400 mt-2">{event.venue}</p>
              <p className="text-slate-400">{new Date(event.start_time).toLocaleString()}</p>
              <div className="flex justify-between mt-5"><span className="font-bold">{formatPrice(event.ticket_price)}</span><span className="text-slate-300">{event.seats_available} seats left</span></div>
            </article>
          ))}
          {events.length===0 && <p className="text-slate-400">No upcoming events match your search.</p>}
        </div>
      </section>
    </main>
  );
}
