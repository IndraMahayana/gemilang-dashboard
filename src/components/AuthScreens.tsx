import { useState, type FormEvent } from 'react'
import { AlertTriangle, ArrowUpRight, Boxes, Package, ShieldCheck, Users } from 'lucide-react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import BrandLogo from './BrandLogo'

export function ConfigurationScreen() {
  return (
    <div className="configuration-page">
      <div className="auth-card config-card">
        <BrandLogo className="auth-brand" />
        <p className="eyebrow">SETUP DIPERLUKAN</p>
        <h1>Hubungkan Supabase</h1>
        <p className="auth-copy">Aplikasi membutuhkan URL proyek dan publishable/anon key Supabase. Kredensial rahasia tidak boleh diletakkan di frontend.</p>
        <ol className="setup-list">
          <li>Salin <code>.env.example</code> menjadi <code>.env.local</code>.</li>
          <li>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code>.</li>
          <li>Jalankan migrasi <code>supabase/migrations/202612170001_initial_schema.sql</code>.</li>
          <li>Restart server development.</li>
        </ol>
        <div className="security-note"><ShieldCheck size={17} /> Service role key jangan pernah digunakan di browser.</div>
      </div>
    </div>
  )
}

export function LoginScreen() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setLoading(true)
    setError('')
    const { data, error: loginError } = await supabase.functions.invoke<{
      access_token: string
      refresh_token: string
      error?: string
    }>('login-with-username', {
      body: { username: username.trim(), password },
    })
    if (loginError) {
      setError(
        loginError instanceof FunctionsHttpError && loginError.context.status === 404
          ? 'Fungsi login username belum ditemukan di proyek Supabase. Deploy fungsi tersebut dan pastikan URL proyek sudah benar.'
          : `Gagal menghubungi layanan login (${loginError.name}). Periksa koneksi dan deployment Edge Function.`,
      )
      setLoading(false)
      return
    }
    if (!data) {
      setError('Layanan login tidak tersedia. Coba lagi nanti.')
      setLoading(false)
      return
    }
    if (data.error) {
      setError(data.error)
      setLoading(false)
      return
    }
    if (typeof data.access_token !== 'string' || typeof data.refresh_token !== 'string') {
      setError('Layanan login memberikan respons yang tidak valid. Coba lagi nanti.')
      setLoading(false)
      return
    }

    const { error: sessionError } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    })
    if (sessionError) {
      setError(sessionError.message)
    }
    setLoading(false)
  }

  return (
    <div className="auth-page">
      <div className="auth-aside">
        <div className="auth-aside-content">
          <BrandLogo className="auth-side-brand" />
          <div className="auth-illustration">
            <div className="illustration-orb orb-one" /><div className="illustration-orb orb-two" />
            <div className="illustration-panel">
              <div className="illustration-top"><span /><span /><span /></div>
              <div className="illustration-chart">
                <div className="chart-label"><strong>Performa penjualan</strong><span>+18.6%</span></div>
                <div className="mini-bars">{[32, 54, 41, 69, 48, 82, 64, 93, 76, 100, 72, 86].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>
              </div>
              <div className="illustration-footer"><div><Package size={17} /><span>Barang terkelola</span></div><b>1.248</b></div>
            </div>
          </div>
          <h2>Kelola inventaris dengan lebih cerdas.</h2>
          <p>Kontrol barang, pantau transaksi, dan lihat performa bisnis dari satu tempat.</p>
          <div className="auth-dots"><i /><i /><i /></div>
        </div>
        <span className="auth-copyright">© 2026 Gemilang Inventory Suite</span>
      </div>
      <div className="auth-main">
        <div className="auth-form-wrap">
          <BrandLogo className="mobile-auth-brand" />
          <div className="auth-heading">
            <div className="auth-heading-icon"><Users size={20} /></div>
            <p className="eyebrow">SELAMAT DATANG KEMBALI</p>
            <h1>Masuk ke akun Anda</h1>
            <p>Kelola bisnis Anda dengan mudah dan aman.</p>
          </div>
          <form onSubmit={submit} className="auth-form">
            <label className="field-label">Username
              <div className="input-with-icon"><Users size={17} /><input type="text" autoComplete="username" autoCapitalize="none" placeholder="Masukkan username" value={username} onChange={(event) => setUsername(event.target.value)} required /></div>
            </label>
            <label className="field-label">Kata sandi
              <div className="input-with-icon"><ShieldCheck size={17} /><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Masukkan kata sandi" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Sembunyikan' : 'Lihat'}</button></div>
            </label>
            {error && <div className="form-error"><AlertTriangle size={16} />{error}</div>}
            <button className="button button-primary auth-submit" disabled={loading}>{loading ? <span className="button-spinner" /> : null}{loading ? 'Memeriksa...' : 'Masuk ke dashboard'}<ArrowUpRight size={17} /></button>
          </form>
          <p className="auth-footnote"><ShieldCheck size={15} /> Akses akun dikelola oleh administrator Anda.</p>
        </div>
      </div>
    </div>
  )
}

export function LoadingScreen({ label }: { label: string }) {
  return <div className="loading-screen"><div className="loading-logo"><Boxes size={23} /></div><span className="loading-spinner" /><p>{label}</p></div>
}
