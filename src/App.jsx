import { useEffect, useState } from 'react'
import {
  Bell, Building2, CheckCircle2, ChevronDown, Clock3, Download, FileText,
  Languages, LayoutDashboard, LogOut, MapPin, Menu, Plus, Search, Send,
  Settings, Users, X,
} from 'lucide-react'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import QRCode from 'qrcode'
import jsPDF from 'jspdf'
import './App.css'

const api = async (url, { token = localStorage.getItem('token'), ...options } = {}) => {
  const response = await fetch(`/api${url}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || 'The request could not be completed')
  return result
}

const statusClass = (status) => status.toLowerCase().replaceAll(' ', '-')
const isPending = (petition) => petition.status !== 'Disposed'
const departments = [
  'Revenue',
  'Police',
  'Electricity (TNEB)',
  'Drinking Water (TWAD)',
  'Highways and Roads',
  'Health',
  'Education',
  'Agriculture',
  'Social Welfare',
  'Women and Child Development',
  'Rural Development and Panchayat',
  'Municipality and Town Panchayat',
  'Civil Supplies (Ration)',
  'Transport',
  'Forest',
  'Labour',
  'Adi Dravidar Welfare',
  'Backward Classes Welfare',
  'Differently Abled Welfare',
  'Housing',
  'Registration',
  'Survey and Land Records',
  'Other',
]

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(localStorage.getItem('token')))
  const [language, setLanguage] = useState('English')
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!localStorage.getItem('token')) return
    api('/me').then(({ user: currentUser }) => setUser(currentUser))
      .catch((error) => {
        localStorage.removeItem('token')
        setAuthError(error.message)
      })
      .finally(() => setAuthLoading(false))
  }, [])

  const onLogin = ({ token, user: loggedInUser }) => {
    localStorage.setItem('token', token)
    setUser(loggedInUser)
    setAuthError('')
  }

  const onLogout = async () => {
    try {
      await api('/logout')
    } finally {
      localStorage.removeItem('token')
      setUser(null)
    }
  }

  if (authLoading) return <div className="loading-state">Checking your session…</div>
  if (!user) return <Login onLogin={onLogin} language={language} setLanguage={setLanguage} initialError={authError} />
  return <Dashboard user={user} onLogout={onLogout} language={language} setLanguage={setLanguage} />
}

function Login({ onLogin, language, setLanguage, initialError }) {
  const [mode, setMode] = useState('login')
  const [error, setError] = useState(initialError || '')
  const [busy, setBusy] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')

  const handleLogin = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onLogin(await api('/login', { token: null, method: 'POST', body: JSON.stringify({ identifier, password }) }))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-shell">
      <section className="login-brand">
        <div className="government-mark"><Building2 size={29} /></div>
        <div className="brand-copy">
          <span>GOVERNMENT OF TAMIL NADU</span>
          <h2>Makkal Sevai</h2>
          <p>Smart Petition Management &amp; Tracking</p>
        </div>
        <div className="login-illustration">
          <div className="document-stack"><FileText size={74} /><div><CheckCircle2 size={20} /> Petition services</div></div>
        </div>
      </section>
      <section className="login-panel">
        <button className="language-button" onClick={() => setLanguage(language === 'English' ? 'Tamil' : 'English')}><Languages size={16} /> {language}</button>
        <div className="login-card">
          <p className="eyebrow">MAKKAL SEVAI PORTAL</p>
          {mode === 'login' ? (
            <>
              <h1>Sign in to your account</h1>
              <form onSubmit={handleLogin}>
                <label>Mobile number or email
                  <input required autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="Mobile number or name@example.com" />
                </label>
                <label>Password
                  <input required autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="login-row"><span /> <button type="button" className="link-button" onClick={() => { setMode('forgot'); setError('') }}>Forgot password?</button></div>
                <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : <>Sign in <ChevronDown size={16} /></>}</button>
              </form>
              <p className="register-line">New user? <button onClick={() => { setMode('register'); setError('') }} className="link-button">Create an account</button></p>
            </>
          ) : mode === 'register' ? (
            <>
              <h1>Create your account</h1>
              <Register onRegistered={onLogin} onError={setError} error={error} />
              <p className="register-line"><button onClick={() => { setMode('login'); setError('') }} className="link-button">Back to sign in</button></p>
            </>
          ) : (
            <>
              <h1>Reset your password</h1>
              <ForgotPassword onBack={() => { setMode('login'); setError('') }} />
            </>
          )}
        </div>
      </section>
    </main>
  )
}

function Register({ onRegistered, onError, error }) {
  const [form, setForm] = useState({
    name: '', mobile: '', email: '', address: '', village: '', password: '', confirmPassword: '', role: 'Public', department: '', otp: '',
  })
  const [demoOtp, setDemoOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (field, value) => setForm((previous) => ({ ...previous, [field]: value }))

  const requestOtp = async () => {
    onError('')
    setDemoOtp('')
    try {
      const result = await api('/otp', { token: null, method: 'POST', body: JSON.stringify({ mobile: form.mobile, purpose: 'register' }) })
      setDemoOtp(result.demoOtp)
      update('otp', '')
    } catch (requestError) {
      onError(requestError.message)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    onError('')
    if (form.password !== form.confirmPassword) {
      onError('Passwords do not match')
      return
    }
    if (!demoOtp) {
      onError('Get and enter the mobile OTP before creating your account')
      return
    }
    setBusy(true)
    try {
      onRegistered(await api('/register', { token: null, method: 'POST', body: JSON.stringify(form) }))
    } catch (requestError) {
      onError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="register-form">
      <div className="form-grid">
        <label>Full name<input required autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label>Mobile number<input required type="tel" autoComplete="tel" value={form.mobile} onChange={(event) => { update('mobile', event.target.value); setDemoOtp('') }} /></label>
        <label>Email<input required type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} /></label>
        <label>Village<input required value={form.village} onChange={(event) => update('village', event.target.value)} /></label>
        <label className="span-2">Address<textarea required value={form.address} onChange={(event) => update('address', event.target.value)} /></label>
        <label>Role
          <select value={form.role} onChange={(event) => update('role', event.target.value)}>
            <option>Public</option><option>Office Staff</option><option>Official</option><option>Sub-Collector</option>
          </select>
        </label>
        {form.role === 'Official' && <label>Department
          <select required value={form.department} onChange={(event) => update('department', event.target.value)}>
            <option value="">Select department</option>
            {departments.map((department) => <option key={department}>{department}</option>)}
          </select>
        </label>}
        <label>Password<input required minLength="8" type="password" autoComplete="new-password" value={form.password} onChange={(event) => update('password', event.target.value)} /></label>
        <label className="span-2">Confirm password<input required type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} /></label>
        <div className="otp-controls span-2">
          <button type="button" className="secondary-button" onClick={requestOtp}>Get OTP</button>
          <label>Mobile OTP<input required inputMode="numeric" maxLength="6" value={form.otp} onChange={(event) => update('otp', event.target.value)} /></label>
        </div>
      </div>
      {demoOtp && <p className="otp-demo" role="status">Demo OTP: <b>{demoOtp}</b> (valid for 5 minutes; requesting another OTP replaces it)</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Verify and create account'}</button>
    </form>
  )
}

function ForgotPassword({ onBack }) {
  const [mobile, setMobile] = useState('')
  const [otp, setOtp] = useState('')
  const [demoOtp, setDemoOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const requestOtp = async () => {
    setError('')
    setMessage('')
    setDemoOtp('')
    try {
      const result = await api('/otp', { token: null, method: 'POST', body: JSON.stringify({ mobile, purpose: 'reset' }) })
      setDemoOtp(result.demoOtp)
      setOtp('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const reset = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const result = await api('/password/reset', {
        token: null,
        method: 'POST',
        body: JSON.stringify({ mobile, otp, password, confirmPassword }),
      })
      setMessage(result.message)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return <form onSubmit={reset}>
    <label>Registered mobile number<input required type="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} /></label>
    <button type="button" className="secondary-button forgot-otp" onClick={requestOtp}>Get reset OTP</button>
    {demoOtp && <p className="otp-demo">Demo OTP: <b>{demoOtp}</b> (valid for 5 minutes)</p>}
    <label>OTP<input required inputMode="numeric" maxLength="6" value={otp} onChange={(event) => setOtp(event.target.value)} /></label>
    <label>New password<input required minLength="8" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    <label>Confirm new password<input required type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="success-message" role="status">{message}</p>}
    <button className="primary-button" type="submit">Reset password</button>
    <p className="register-line"><button type="button" onClick={onBack} className="link-button">Back to sign in</button></p>
  </form>
}

const menus = {
  Public: [['My Overview', 'LayoutDashboard'], ['Submit Petition', 'Plus'], ['My Petitions', 'FileText'], ['Track Petition', 'Search'], ['Notifications', 'Bell'], ['Help & Guidelines', 'Settings']],
  'Office Staff': [['Staff Work Overview', 'LayoutDashboard'], ['Receive Petitions', 'Plus'], ['Petition Registry', 'FileText'], ['Pending Work', 'Clock3'], ['Reports', 'Settings'], ['Notifications', 'Bell']],
  'Sub-Collector': [['Office Overview', 'LayoutDashboard'], ['Petition Review', 'FileText'], ['Assign Officials', 'Users'], ['Monitor', 'Clock3'], ['Analytics', 'Settings'], ['Admin Controls', 'Settings'], ['Notifications', 'Bell']],
  Official: [['Official Overview', 'LayoutDashboard'], ['Assigned Petitions', 'FileText'], ['Enquiry Updates', 'Clock3'], ['Completed Work', 'CheckCircle2'], ['Notifications', 'Bell']],
}
const menuIcons = { LayoutDashboard, Plus, FileText, Search, Bell, Clock3, Settings, Users, CheckCircle2 }

function Dashboard({ user, onLogout, language, setLanguage }) {
  const [active, setActive] = useState(() => new URLSearchParams(window.location.search).has('track') && user.role === 'Public' ? 'Track Petition' : menus[user.role][0][0])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [petitions, setPetitions] = useState([])
  const [notifications, setNotifications] = useState([])
  const [officials, setOfficials] = useState([])
  const [officeUsers, setOfficeUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = async () => {
    const [petitionRows, notificationRows] = await Promise.all([api('/petitions'), api('/notifications')])
    setPetitions(petitionRows)
    setNotifications(notificationRows)
  }

  useEffect(() => {
    let mounted = true
    const loadDashboard = async () => {
      try {
        const [, officialRows, officeUserRows] = await Promise.all([
          refresh(),
          user.role === 'Sub-Collector' ? api('/users/officials') : Promise.resolve([]),
          user.role === 'Sub-Collector' ? api('/users/staff-and-officials') : Promise.resolve([]),
        ])
        if (mounted) {
          setOfficials(officialRows)
          setOfficeUsers(officeUserRows)
        }
      } catch (requestError) {
        if (mounted) setError(requestError.message)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    loadDashboard()
    return () => { mounted = false }
  }, [user.role])

  const runAction = async (action) => {
    setError('')
    try {
      const result = await action()
      await refresh()
      return result
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }

  const doLogout = () => onLogout().catch((logoutError) => setError(logoutError.message))
  const roleMenu = menus[user.role]

  let page
  if (active === 'Submit Petition') {
    page = <SubmitPetition user={user} onSubmit={(body) => runAction(async () => api('/petitions', { method: 'POST', body: JSON.stringify(body) }))} goTo={() => setActive('My Petitions')} />
  } else if (active === 'Track Petition') {
    page = <Tracking petitions={petitions} />
  } else if (active === 'Notifications') {
    page = <Notifications notifications={notifications} />
  } else if (active === 'Assign Officials') {
    page = <>
      <OfficialDirectory officials={officials} loading={loading} />
      <PetitionTable key={active} petitions={petitions} role={user.role} view={active} officials={officials} runAction={runAction} />
    </>
  } else if (active === 'Admin Controls') {
    page = <AdminControls users={officeUsers} loading={loading} />
  } else if (['My Petitions', 'Receive Petitions', 'Petition Registry', 'Pending Work', 'Petition Review', 'Monitor', 'Assigned Petitions', 'Enquiry Updates', 'Completed Work'].includes(active)) {
    page = <PetitionTable key={active} petitions={petitions} role={user.role} view={active} officials={officials} runAction={runAction} />
  } else if (['Reports', 'Analytics'].includes(active)) {
    page = <Reports petitions={petitions} role={user.role} />
  } else if (active === 'Help & Guidelines') {
    page = <Help />
  } else {
    page = <Overview role={user.role} petitions={petitions} setActive={setActive} loading={loading} />
  }

  return (
    <div className="app-shell">
      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand"><div className="mini-mark"><Building2 size={20} /></div><div><b>Makkal Sevai</b><span>{user.role} Portal</span></div></div>
        <nav>{roleMenu.map(([label, icon]) => {
          const Icon = menuIcons[icon]
          return <button key={label} className={active === label ? 'active' : ''} onClick={() => { setActive(label); setSidebarOpen(false) }}><Icon size={18} /> {label}</button>
        })}</nav>
        <button className="logout" onClick={doLogout}><LogOut size={18} /> Sign out</button>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <button className="menu-button" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>{user.role} Portal</span><b>{active}</b></div>
          <div className="top-actions">
            <button onClick={() => setLanguage(language === 'English' ? 'Tamil' : 'English')}><Languages size={17} /> {language}</button>
            <button className="icon-button" onClick={() => setActive('Notifications')} aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div>
            <div className="user-copy"><b>{user.name}</b><span>{user.role}</span></div>
          </div>
        </header>
        <main className="content">
          {error && <p className="form-error page-error" role="alert">{error}</p>}
          {page}
        </main>
      </section>
    </div>
  )
}

function Overview({ role, petitions, setActive, loading }) {
  const counts = role === 'Public'
    ? [
      ['My Petitions', petitions.length, 'blue'],
      ['Pending', petitions.filter(isPending).length, 'amber'],
      ['Disposed', petitions.filter((petition) => petition.status === 'Disposed').length, 'green'],
    ]
    : role === 'Office Staff'
      ? [
        ['Newly received', petitions.filter((petition) => petition.status === 'Received').length, 'cyan'],
        ['Pending registration', petitions.filter((petition) => ['Received', 'Correction Required'].includes(petition.status)).length, 'amber'],
        ['Forwarded', petitions.filter((petition) => petition.forwardedToSubCollector).length, 'blue'],
        ['Needs staff action', petitions.filter((petition) => ['Received', 'Correction Required', 'Registered'].includes(petition.status) && !petition.forwardedToSubCollector).length, 'green'],
      ]
      : role === 'Official'
        ? [
          ['Assigned', petitions.length, 'blue'],
          ['Under enquiry', petitions.filter((petition) => petition.status === 'Under Enquiry').length, 'amber'],
          ['Action taken', petitions.filter((petition) => petition.status === 'Action Taken').length, 'cyan'],
          ['Overdue', petitions.filter((petition) => petition.deadline && petition.deadline < new Date().toISOString().slice(0, 10) && petition.status !== 'Disposed').length, 'green'],
        ]
        : [
          ['Total petitions', petitions.length, 'blue'],
          ['New', petitions.filter((petition) => petition.status === 'Registered' && petition.forwardedToSubCollector).length, 'cyan'],
          ['Pending', petitions.filter(isPending).length, 'amber'],
          ['Under enquiry', petitions.filter((petition) => petition.status === 'Under Enquiry').length, 'cyan'],
          ['Action taken', petitions.filter((petition) => petition.status === 'Action Taken').length, 'blue'],
          ['Disposed', petitions.filter((petition) => petition.status === 'Disposed').length, 'green'],
          ['Overdue', petitions.filter((petition) => petition.deadline && petition.deadline < new Date().toISOString().slice(0, 10) && petition.status !== 'Disposed').length, 'amber'],
        ]

  const title = role === 'Public' ? 'My Overview' : role === 'Office Staff' ? 'Staff Work Overview' : role === 'Official' ? 'Official Overview' : 'Office Overview'
  const recentPetitions = role === 'Office Staff'
    ? petitions.filter((petition) => ['Received', 'Correction Required', 'Registered'].includes(petition.status) && !petition.forwardedToSubCollector)
    : petitions
  const latest = recentPetitions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const viewAll = role === 'Public' ? 'My Petitions' : role === 'Office Staff' ? 'Receive Petitions' : role === 'Official' ? 'Assigned Petitions' : 'Petition Review'

  return <>
    <div className="page-heading"><div><p>{role.toUpperCase()} DASHBOARD</p><h1>{title}</h1></div>{role === 'Public' && <button className="primary-button" onClick={() => setActive('Submit Petition')}><Plus size={17} /> Submit petition</button>}</div>
    <div className="stats-grid">{counts.map(([label, value, color]) => <div className="stat-card" key={label}><div className={`stat-icon ${color}`}>{label.toLowerCase().includes('disposed') ? <CheckCircle2/> : label.toLowerCase().includes('pending') || label.toLowerCase().includes('overdue') ? <Clock3/> : <FileText/>}</div><div><span>{label}</span><strong>{loading ? '—' : String(value).padStart(2, '0')}</strong></div></div>)}</div>
    <div className="dashboard-grid">
      <section className="panel recent-panel"><div className="panel-heading"><div><h3>{role === 'Public' ? 'My recent petitions' : role === 'Office Staff' ? 'Recent petitions needing staff action' : role === 'Official' ? 'My recent assigned petitions' : 'All recent petitions'}</h3><p>{role === 'Public' ? 'Your submitted petitions only' : 'Latest activity available to your role'}</p></div><button onClick={() => setActive(viewAll)} className="link-button">View all</button></div>
        {latest.length ? <PetitionRows petitions={latest}/> : <div className="empty-state">{loading ? 'Loading petitions…' : 'No petitions to show yet.'}</div>}
      </section>
      {role === 'Public'
        ? <section className="panel help-panel"><div className="panel-heading"><h3>Quick help</h3></div><button onClick={() => setActive('Submit Petition')}><Plus/> Submit a new petition</button><button onClick={() => setActive('Track Petition')}><Search/> Track your petition</button><button onClick={() => setActive('Help & Guidelines')}><FileText/> View help and guidelines</button></section>
        : <section className="panel chart-panel"><div className="panel-heading"><div><h3>{role === 'Office Staff' ? 'Staff workload' : role === 'Official' ? 'My work status' : 'Office status distribution'}</h3><p>Petitions visible to your role</p></div></div><StatusChart petitions={petitions}/></section>}
    </div>
  </>
}

function PetitionRows({ petitions }) {
  return <div className="petition-rows">{petitions.map((petition) => <div className="petition-row" key={petition.id}><div className="petition-id"><b>{petition.id}</b><span>{petition.category}</span></div><div className="petition-subject"><b>{petition.subject}</b><span><MapPin size={13}/> {petition.village}</span></div><span className={`status ${statusClass(petition.status)}`}>{petition.status}</span></div>)}</div>
}

function StatusChart({ petitions }) {
  const statusNames = ['Received', 'Correction Required', 'Registered', 'Allocated', 'Under Enquiry', 'Action Taken', 'Disposed']
  const data = statusNames.map((name) => ({ name, value: petitions.filter((petition) => petition.status === name).length })).filter((item) => item.value)
  const colors = ['#94a3b8', '#ef9b5a', '#38bdf8', '#6366f1', '#f59e0b', '#14b8a6', '#22c55e']
  return <div className="chart-wrap"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={3}>{data.map((item, index) => <Cell key={item.name} fill={colors[index]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div>
}

function SubmitPetition({ user, onSubmit, goTo }) {
  const [form, setForm] = useState({ name: user.name, address: user.address || '', village: user.village || '', category: 'Roads', subject: '', description: '' })
  const [confirmation, setConfirmation] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (field, value) => setForm((previous) => ({ ...previous, [field]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      setConfirmation(await onSubmit(form))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const downloadReceipt = async (petition) => {
    const trackingUrl = `${window.location.origin}/?track=${encodeURIComponent(petition.id)}`
    const qr = await QRCode.toDataURL(trackingUrl)
    const pdf = new jsPDF()
    pdf.setFillColor(30, 91, 168); pdf.rect(0, 0, 210, 28, 'F')
    pdf.setTextColor(255); pdf.setFontSize(16); pdf.text('MAKKAL SEVAI - PETITION RECEIPT', 15, 18)
    pdf.setTextColor(30); pdf.setFontSize(11)
    pdf.text(`Petition ID: ${petition.id}`, 15, 45); pdf.text(`Petitioner: ${petition.name}`, 15, 55); pdf.text(`Category: ${petition.category}`, 15, 65); pdf.text(`Submission date: ${petition.date}`, 15, 75)
    pdf.addImage(qr, 'PNG', 145, 40, 48, 48); pdf.text('Scan to track your petition', 140, 95)
    pdf.save(`${petition.id}-receipt.pdf`)
  }

  if (confirmation) return <div className="success-state"><div className="success-icon"><CheckCircle2/></div><p className="eyebrow">SUBMISSION CONFIRMED</p><h1>Your petition has been received</h1><p>It will first be reviewed by Office Staff. Keep this ID to track progress.</p><div className="petition-reference">{confirmation.id}</div><div className="success-actions"><button className="primary-button" onClick={() => downloadReceipt(confirmation)}><Download size={17}/> Download receipt</button><button className="secondary-button" onClick={goTo}>View my petitions</button></div></div>
  return <><div className="page-heading"><div><p>PUBLIC SERVICES</p><h1>Submit a new petition</h1></div></div><div className="submit-layout"><section className="panel form-panel"><form onSubmit={submit}><div className="form-grid"><label>Petitioner name<input required value={form.name} onChange={(event) => update('name', event.target.value)}/></label><label>Village / Locality<input required value={form.village} onChange={(event) => update('village', event.target.value)}/></label><label>Address<textarea required value={form.address} onChange={(event) => update('address', event.target.value)}/></label><label>Category<select value={form.category} onChange={(event) => update('category', event.target.value)}><option>Roads</option><option>Water Supply</option><option>Education</option><option>Health</option><option>Revenue</option><option>Social Welfare</option></select></label><label className="span-2">Subject<input required value={form.subject} onChange={(event) => update('subject', event.target.value)}/></label><label className="span-2">Description<textarea required rows="5" value={form.description} onChange={(event) => update('description', event.target.value)}/></label></div>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy}><Send size={17}/> {busy ? 'Submitting…' : 'Submit petition'}</button></form></section><aside className="guideline-card"><h3>Submission guidelines</h3><p>Provide clear and accurate details.</p><ol><li>Check your village information</li><li>Choose the correct category</li><li>Keep the generated petition ID</li><li>Track status after staff registration</li></ol></aside></div></>
}

function Tracking({ petitions }) {
  const initialId = new URLSearchParams(window.location.search).get('track') || ''
  const [id, setId] = useState(initialId)
  const [searched, setSearched] = useState(Boolean(initialId))
  const found = searched ? petitions.find((petition) => petition.id.toLowerCase() === id.trim().toLowerCase()) || null : null
  const search = (event) => {
    event.preventDefault()
    setSearched(true)
  }
  return <><div className="page-heading"><div><p>PETITION TRACKING</p><h1>Track your petition</h1></div></div><form className="tracking-search" onSubmit={search}><Search/><input value={id} onChange={(event) => setId(event.target.value)} placeholder="Enter your petition ID"/><button className="primary-button">Track</button></form>{found ? <div className="tracking-result"><div className="panel"><div className="panel-heading"><div><h3>{found.id}</h3><p>{found.subject}</p></div><span className={`status ${statusClass(found.status)}`}>{found.status}</span></div><div className="detail-grid"><div><span>Petitioner</span><b>{found.name}</b></div><div><span>Department</span><b>{found.department || 'Not yet assigned'}</b></div><div><span>Submitted</span><b>{found.date}</b></div><div><span>Assigned official</span><b>{found.assignedTo || 'Not yet assigned'}</b></div><div className="span-2"><span>Latest action</span><b>{found.latestAction || 'No action recorded yet'}</b></div>{found.finalResponse && <div className="span-2"><span>Final response</span><b>{found.finalResponse}</b></div>}</div></div><section className="panel timeline-panel"><h3>Petition timeline</h3>{found.history.map((item, index) => <div className="timeline-item" key={`${item.date}-${index}`}><div className={index === found.history.length - 1 ? 'dot active' : 'dot'}><CheckCircle2/></div><div><b>{item.status}</b><span>{new Date(item.date).toLocaleString()} · {item.user}</span>{item.note && <p>{item.note}</p>}</div></div>)}</section></div> : searched && <div className="empty-state"><Search/><h3>{id ? 'Petition not found in your account' : 'Enter your petition ID'}</h3><p>For privacy, this page shows only petitions submitted by your account.</p></div>}</>
}

function PetitionTable({ petitions, role, view, officials, runAction }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All')
  const [selected, setSelected] = useState(null)
  const [note, setNote] = useState('')
  const [officialId, setOfficialId] = useState('')
  const [department, setDepartment] = useState('')
  const [instructions, setInstructions] = useState('')
  const [deadline, setDeadline] = useState('')
  const [feedbackRating, setFeedbackRating] = useState(5)
  const [feedbackText, setFeedbackText] = useState('')
  const [correction, setCorrection] = useState({ address: '', village: '', subject: '', description: '' })

  const viewPetitions = petitions.filter((petition) => {
    if (view === 'Receive Petitions') return petition.status === 'Received' || petition.status === 'Correction Required'
    if (view === 'Petition Registry') return petition.status === 'Registered'
    if (view === 'Pending Work') return ['Received', 'Correction Required', 'Registered'].includes(petition.status) && !petition.forwardedToSubCollector
    if (view === 'Petition Review') return petition.status === 'Registered' && petition.forwardedToSubCollector
    if (view === 'Assign Officials') return ['Registered', 'Allocated'].includes(petition.status) && petition.forwardedToSubCollector
    if (view === 'Enquiry Updates') return ['Allocated', 'Under Enquiry', 'Action Taken'].includes(petition.status)
    if (view === 'Completed Work') return petition.status === 'Disposed'
    return true
  })
  const filtered = viewPetitions.filter((petition) =>
    (!query || `${petition.id} ${petition.name} ${petition.village} ${petition.subject}`.toLowerCase().includes(query.toLowerCase())) &&
    (status === 'All' || petition.status === status),
  )
  const assignmentDepartment = department || selected?.department || ''
  const departmentOfficials = officials.filter((official) => official.department === assignmentDepartment)
  const act = async (operation) => {
    if (!selected) return
    try {
      await runAction(operation)
      setSelected(null)
      setNote('')
    } catch {
      // The dashboard displays the API error and keeps the modal open for correction.
    }
  }
  const exportRows = () => {
    const rows = [['Petition ID', 'Subject', 'Petitioner', 'Village', 'Status', 'Deadline'], ...filtered.map((petition) => [petition.id, petition.subject, petition.name, petition.village, petition.status, petition.deadline])]
    const csv = rows.map((row) => row.map((value) => `"${String(value || '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    link.download = 'petitions.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return <><div className="page-heading"><div><p>PETITION MANAGEMENT</p><h1>{role === 'Public' ? 'My petitions' : role === 'Office Staff' ? 'Receive and register petitions' : role === 'Official' ? 'My assigned petitions' : 'Forwarded petitions'}</h1></div><button className="secondary-button" onClick={exportRows}><Download size={17}/> Export CSV</button></div><section className="panel table-panel"><div className="table-tools"><div className="search-box"><Search/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, name, subject or village"/></div><select value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option>{['Received', 'Correction Required', 'Registered', 'Allocated', 'Under Enquiry', 'Action Taken', 'Disposed'].map((value) => <option key={value}>{value}</option>)}</select></div><div className="data-table"><div className="table-head"><span>ID / Subject</span><span>Petitioner</span><span>Village</span><span>Status</span><span>Deadline</span><span /></div>{filtered.map((petition) => <div className="table-row" key={petition.id}><div><b>{petition.id}</b><span>{petition.subject}</span></div><b>{petition.name}</b><span>{petition.village}</span><span className={`status ${statusClass(petition.status)}`}>{petition.status}</span><span>{petition.deadline || '—'}</span><button className="row-button" onClick={() => { setSelected(petition); setNote(''); setOfficialId(petition.assignedToId || ''); setDepartment(petition.department || ''); setInstructions(petition.instructions || ''); setDeadline(petition.deadline || ''); setCorrection({ address: petition.address || '', village: petition.village || '', subject: petition.subject || '', description: petition.description || '' }) }}>Open</button></div>)}{!filtered.length && <div className="empty-state">No petitions match this view.</div>}</div></section>{selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><div className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><X/></button><p className="eyebrow">{selected.id} · {selected.status}</p><h2>{selected.subject}</h2><p>{selected.description}</p><div className="detail-grid"><div><span>Petitioner</span><b>{selected.name}</b></div><div><span>Village</span><b>{selected.village}</b></div><div><span>Category</span><b>{selected.category}</b></div><div><span>Department</span><b>{selected.department || 'Not assigned'}</b></div><div><span>Assigned official</span><b>{selected.assignedTo || 'Not assigned'}</b></div><div><span>Deadline</span><b>{selected.deadline || 'Not set'}</b></div></div>
    {role === 'Office Staff' && selected.status === 'Received' && <div className="workflow-actions"><label>Verification remark (required to return)<textarea value={note} onChange={(event) => setNote(event.target.value)} /></label><button className="secondary-button" onClick={() => act(() => api(`/petitions/${selected.id}/register`, { method: 'POST', body: JSON.stringify({ action: 'return', note }) }))}>Return for correction</button><button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/register`, { method: 'POST', body: JSON.stringify({ note }) }))}>Verify and register</button></div>}
    {role === 'Office Staff' && selected.status === 'Correction Required' && <div className="workflow-actions"><label>Registration remark<textarea value={note} onChange={(event) => setNote(event.target.value)} /></label><button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/register`, { method: 'POST', body: JSON.stringify({ note }) }))}>Register corrected petition</button></div>}
    {role === 'Office Staff' && selected.status === 'Registered' && !selected.forwardedToSubCollector && <div className="workflow-actions"><p>Verified and ready for Sub-Collector review.</p><button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/forward`, { method: 'POST', body: JSON.stringify({}) }))}>Forward to Sub-Collector</button></div>}
    {role === 'Sub-Collector' && selected.forwardedToSubCollector && <div className="workflow-actions"><label>Department<select required value={assignmentDepartment} onChange={(event) => { setDepartment(event.target.value); if (officials.find((official) => official.id === officialId)?.department !== event.target.value) setOfficialId('') }}><option value="">Select department</option>{departments.map((item) => <option key={item}>{item}</option>)}</select></label><label>Assign official<select required disabled={!departmentOfficials.length} value={officialId} onChange={(event) => setOfficialId(event.target.value)}><option value="">Select an official</option>{departmentOfficials.map((official) => <option key={official.id} value={official.id}>{official.name} · {official.mobile}</option>)}</select></label>{assignmentDepartment && !departmentOfficials.length && <p className="empty-inline" role="status">No official registered in this department yet</p>}<label>Instructions<textarea value={instructions || selected.instructions || ''} onChange={(event) => setInstructions(event.target.value)} /></label><label>Deadline<input required type="date" value={deadline || selected.deadline || ''} onChange={(event) => setDeadline(event.target.value)} /></label><button className="primary-button" disabled={!officialId || !assignmentDepartment || !deadline} onClick={() => act(() => api(`/petitions/${selected.id}/allocate`, { method: 'POST', body: JSON.stringify({ officialId, department: assignmentDepartment, instructions, deadline }) }))}>{selected.status === 'Allocated' ? 'Reassign official' : 'Assign to official'}</button></div>}
    {role === 'Official' && ['Allocated', 'Under Enquiry', 'Action Taken'].includes(selected.status) && <div className="workflow-actions"><label>Enquiry / action remark<textarea required value={note} onChange={(event) => setNote(event.target.value)} /></label>{selected.status === 'Allocated' && <button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Under Enquiry', note }) }))}>Start enquiry</button>}{selected.status === 'Under Enquiry' && <button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Action Taken', note }) }))}>Record action taken</button>}{selected.status === 'Action Taken' && <button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Disposed', note }) }))}>Dispose with final response</button>}</div>}
    {role === 'Public' && selected.status === 'Correction Required' && <div className="workflow-actions"><h3>Update the requested details</h3>{['address', 'village', 'subject', 'description'].map((field) => <label key={field}>{field[0].toUpperCase() + field.slice(1)}{field === 'description' || field === 'address' ? <textarea required value={correction[field]} onChange={(event) => setCorrection((previous) => ({ ...previous, [field]: event.target.value }))} /> : <input required value={correction[field]} onChange={(event) => setCorrection((previous) => ({ ...previous, [field]: event.target.value }))} />}</label>)}<button className="primary-button" onClick={() => act(() => api(`/petitions/${selected.id}/correction`, { method: 'PATCH', body: JSON.stringify(correction) }))}>Submit corrections</button></div>}
    {role === 'Public' && selected.status === 'Disposed' && <div className="workflow-actions"><label>Feedback rating<select value={feedbackRating} onChange={(event) => setFeedbackRating(Number(event.target.value))}><option value="5">5 - Very satisfied</option><option value="4">4 - Satisfied</option><option value="3">3 - Neutral</option><option value="2">2 - Unsatisfied</option><option value="1">1 - Very unsatisfied</option></select></label><label>Comments<textarea value={feedbackText} onChange={(event) => setFeedbackText(event.target.value)} /></label><button className="primary-button" onClick={() => act(() => api('/feedback', { method: 'POST', body: JSON.stringify({ petitionId: selected.id, rating: feedbackRating, comments: feedbackText }) }))}>Submit feedback</button></div>}
    <section className="timeline-mini"><h3>Status history</h3>{(selected.history || []).map((entry, index) => <p key={`${entry.date}-${index}`}><b>{entry.status}</b> · {new Date(entry.date).toLocaleString()} · {entry.user}{entry.note ? ` — ${entry.note}` : ''}</p>)}</section>
    </div></div>}</>
}

function OfficialDirectory({ officials, loading }) {
  const [departmentFilter, setDepartmentFilter] = useState('')
  const filteredOfficials = officials.filter((official) => !departmentFilter || official.department === departmentFilter)
  return <section className="panel directory-panel">
    <div className="panel-heading"><div><h3>Registered Officials</h3><p>Find an official by department before assigning a petition.</p></div><label className="directory-filter">Department<select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="">All departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</select></label></div>
    {filteredOfficials.length ? <div className="directory-table"><div className="directory-row directory-head"><b>Name</b><b>Department</b><b>Mobile number</b></div>{filteredOfficials.map((official) => <div className="directory-row" key={official.id}><span>{official.name}</span><span>{official.department || '—'}</span><span>{official.mobile}</span></div>)}</div>
      : <div className="empty-state">{loading ? 'Loading officials…' : departmentFilter ? 'No official registered in this department yet' : 'No Officials registered yet'}</div>}
  </section>
}

function AdminControls({ users, loading }) {
  return <><div className="page-heading"><div><p>OFFICE ADMINISTRATION</p><h1>Admin Controls</h1></div></div><section className="panel directory-panel"><div className="panel-heading"><div><h3>Registered Staff and Officials</h3><p>Office accounts currently registered in the system.</p></div></div>{users.length ? <div className="directory-table"><div className="directory-row directory-head admin-directory-row"><b>Name</b><b>Role</b><b>Department</b><b>Mobile number</b></div>{users.map((officeUser) => <div className="directory-row admin-directory-row" key={officeUser.id}><span>{officeUser.name}</span><span>{officeUser.role}</span><span>{officeUser.department || '—'}</span><span>{officeUser.mobile}</span></div>)}</div> : <div className="empty-state">{loading ? 'Loading office accounts…' : 'No Staff or Officials are registered yet.'}</div>}</section></>
}

function Reports({ petitions, role }) {
  const data = [...new Set(petitions.map((petition) => petition.category))].map((name) => ({
    name,
    value: petitions.filter((petition) => petition.category === name).length,
  }))
  const exportReport = () => {
    const header = ['Petition ID', 'Category', 'Village', 'Department', 'Official', 'Status', 'Submission date', 'Deadline']
    const rows = petitions.map((petition) => [petition.id, petition.category, petition.village, petition.department, petition.assignedTo, petition.status, petition.date, petition.deadline])
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value || '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    link.download = 'makkal-sevai-report.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }
  return <><div className="page-heading"><div><p>REPORTS &amp; ANALYTICS</p><h1>{role === 'Sub-Collector' ? 'Office analytics' : 'Petition reports'}</h1></div><button className="secondary-button" onClick={exportReport}><Download size={17}/> Export CSV</button></div><div className="dashboard-grid"><section className="panel chart-panel wide"><div className="panel-heading"><div><h3>Category-wise petitions</h3><p>Based on petitions available to your role</p></div></div><div className="report-chart"><ResponsiveContainer width="100%" height={300}><BarChart data={data}><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="value" fill="#1e5ba8" radius={[6, 6, 0, 0]}/></BarChart></ResponsiveContainer></div></section><section className="panel"><div className="panel-heading"><h3>Status summary</h3></div><div className="report-summary"><div><span>Total</span><b>{petitions.length}</b></div><div><span>Disposed</span><b>{petitions.filter((petition) => petition.status === 'Disposed').length}</b></div><div><span>Overdue</span><b>{petitions.filter((petition) => petition.deadline && petition.deadline < new Date().toISOString().slice(0, 10) && petition.status !== 'Disposed').length}</b></div></div></section></div></>
}

function Notifications({ notifications }) {
  return <><div className="page-heading"><div><p>PETITION UPDATES</p><h1>Notifications</h1></div></div><section className="panel notification-list">{notifications.length ? notifications.map((notification) => <div key={notification.id}><div className="notification-icon"><Bell/></div><div><b>{notification.text}</b><p>{notification.petitionId}</p></div><span>{new Date(notification.date).toLocaleDateString()}</span></div>) : <div className="empty-state">No notifications yet.</div>}</section></>
}

function Help() {
  return <><div className="page-heading"><div><p>PUBLIC SERVICES</p><h1>Help &amp; guidelines</h1></div></div><section className="panel help-copy"><h3>Submitting and tracking a petition</h3><ol><li>Enter accurate name, address, village, category, subject, and details.</li><li>Office Staff verify and register your petition before it goes to the Sub-Collector.</li><li>After assignment, follow the timeline for enquiry updates and the final response.</li><li>Use your petition ID to find the status. Your account displays only your petitions.</li></ol><p lang="ta">மனு எண்ணைப் பயன்படுத்தி உங்கள் மனுவின் நிலையை அறியலாம். உங்கள் கணக்கில் நீங்கள் சமர்ப்பித்த மனுக்கள் மட்டுமே காட்டப்படும்.</p></section></>
}

export default App
