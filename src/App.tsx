import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Activity, CheckCircle2, Droplets, LogOut, Plus, Sparkles, Trash2 } from 'lucide-react'
import { supabase } from './lib/supabase'

interface Routine {
  id: string
  title: string
  is_completed: boolean
  created_at: string
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [authMessage, setAuthMessage] = useState('')

  const [routines, setRoutines] = useState<Routine[]>([])
  const [newTitle, setNewTitle] = useState('')
  const [waterMl, setWaterMl] = useState(0)

  const todayIso = new Date().toLocaleDateString('en-CA')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) {
      fetchRoutines()
      fetchTodayWater()
    } else {
      setRoutines([])
      setWaterMl(0)
    }
  }, [session])

  async function fetchRoutines() {
    const { data, error } = await supabase
      .from('routines')
      .select('*')
      .order('created_at', { ascending: true })

    if (!error && data) {
      setRoutines(data)
    }
  }

  async function fetchTodayWater() {
    if (!session) return
    const { data, error } = await supabase
      .from('daily_logs')
      .select('water_ml')
      .eq('user_id', session.user.id)
      .eq('log_date', todayIso)
      .maybeSingle()

    if (!error) {
      setWaterMl(data?.water_ml ?? 0)
    }
  }

  async function addWater(amountMl: number) {
    if (!session) return
    const nextWater = waterMl + amountMl

    const { error } = await supabase.from('daily_logs').upsert(
      {
        user_id: session.user.id,
        log_date: todayIso,
        water_ml: nextWater,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,log_date' }
    )

    if (!error) {
      setWaterMl(nextWater)
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault()
    setAuthMessage('')

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password })
      setAuthMessage(error ? error.message : 'Account created! Check your email or try logging in.')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setAuthMessage(error.message)
    }
  }

  async function handleAddRoutine(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim() || !session) return

    const { data, error } = await supabase
      .from('routines')
      .insert([{ title: newTitle.trim(), user_id: session.user.id }])
      .select()
      .single()

    if (!error && data) {
      setRoutines((prev) => [...prev, data])
      setNewTitle('')
    }
  }

  async function toggleRoutine(routine: Routine) {
    const { error } = await supabase
      .from('routines')
      .update({ is_completed: !routine.is_completed })
      .eq('id', routine.id)

    if (!error) {
      setRoutines((prev) =>
        prev.map((item) =>
          item.id === routine.id ? { ...item, is_completed: !item.is_completed } : item
        )
      )
    }
  }

  async function deleteRoutine(id: string) {
    const { error } = await supabase.from('routines').delete().eq('id', id)
    if (!error) {
      setRoutines((prev) => prev.filter((item) => item.id !== id))
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        Loading LifeTrack AI...
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-5">
        <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
                LifeTrack AI
              </p>
              <h1 className="text-xl font-bold">
                {isSignUp ? 'Create Account' : 'Welcome Back'}
              </h1>
            </div>
          </div>

          <form onSubmit={handleAuth} className="space-y-3">
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-400"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-400"
            />
            {authMessage && <p className="text-xs text-emerald-400">{authMessage}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 text-sm transition"
            >
              {isSignUp ? 'Sign Up' : 'Log In'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setAuthMessage('')
            }}
            className="w-full text-xs text-slate-400 hover:text-slate-200 transition"
          >
            {isSignUp ? 'Already have an account? Log in' : "Don't have an account? Sign up"}
          </button>
        </div>
      </div>
    )
  }

  const completedCount = routines.filter((r) => r.is_completed).length

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <header className="px-5 pt-8 pb-4 flex items-center justify-between max-w-2xl mx-auto">
        <div>
          <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
            LifeTrack AI
          </p>
          <h1 className="text-2xl font-bold mt-1">Your Routine</h1>
        </div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="h-10 w-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-100 transition"
          title="Log out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      <main className="px-5 space-y-5 max-w-2xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex items-center gap-3">
            <Activity className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-lg font-bold">
                {completedCount} / {routines.length}
              </p>
              <p className="text-xs text-slate-400">Completed today</p>
            </div>
          </section>

          <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Droplets className="h-5 w-5 text-sky-400" />
              <div>
                <p className="text-lg font-bold">{(waterMl / 1000).toFixed(2)} L</p>
                <p className="text-xs text-slate-400">Water today</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => addWater(250)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-medium"
              >
                +250 ml
              </button>
              <button
                type="button"
                onClick={() => addWater(500)}
                className="rounded-xl bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 px-3 py-2 text-xs font-medium"
              >
                +500 ml
              </button>
            </div>
          </section>
        </div>

        <form onSubmit={handleAddRoutine} className="flex gap-2">
          <input
            type="text"
            placeholder="Add a daily habit (e.g. Drink 500ml water)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="flex-1 rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-3 text-sm outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 flex items-center gap-1 text-sm transition"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <h2 className="font-semibold text-sm mb-3">Today&apos;s Checklist</h2>
          {routines.length === 0 ? (
            <p className="text-sm text-slate-400">No routines yet. Add your first habit above!</p>
          ) : (
            <ul className="space-y-3">
              {routines.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                  <button
                    onClick={() => toggleRoutine(item)}
                    className="flex items-center gap-3 text-left flex-1"
                  >
                    <CheckCircle2
                      className={`h-5 w-5 shrink-0 ${
                        item.is_completed ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                    <span className={item.is_completed ? 'line-through text-slate-500' : ''}>
                      {item.title}
                    </span>
                  </button>
                  <button
                    onClick={() => deleteRoutine(item.id)}
                    className="text-slate-500 hover:text-rose-400 transition"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}