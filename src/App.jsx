import { useEffect, useState } from 'react'
import {
  Bell, Building2, ChevronDown, ClipboardCheck, Clock3, Download,
  FileText, LayoutDashboard, LogOut, Menu, Plus, Search, Send,
  Settings, Users, X, CheckCircle2, MapPin, Languages
} from 'lucide-react'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import QRCode from 'qrcode'
import jsPDF from 'jspdf'
import './App.css'

const DEMO_USERS = [
  { name: 'Public Citizen', email: 'public@demo.in', password: 'demo123', role: 'Public' },
  { name: 'Meena Kumar', email: 'staff@demo.in', password: 'demo123', role: 'Staff' },
  { name: 'S. Ramesh, IAS', email: 'collector@demo.in', password: 'demo123', role: 'Sub-Collector' },
  { name: 'Arun Prakash', email: 'official@demo.in', password: 'demo123', role: 'Official' },
]

const seedPetitions = [
  { id: 'PET-2026-00142', name: 'Public Citizen', village: 'Madurai', category: 'Roads', subject: 'Damaged road near school', description: 'The road connecting the village school to the main road is severely damaged.', status: 'Under Enquiry', assignedTo: 'Arun Prakash', department: 'Public Works', date: '2026-12-20', deadline: '2026-12-28', history: [{ status: 'Received', date: '2026-12-20 09:12', user: 'Citizen' }, { status: 'Registered', date: '2026-12-20 10:30', user: 'Meena Kumar' }, { status: 'Under Enquiry', date: '2026-12-22 11:15', user: 'Arun Prakash' }] },
  { id: 'PET-2026-00139', name: 'Public Citizen', village: 'Madurai', category: 'Water Supply', subject: 'Irregular drinking water', description: 'Drinking water supply is available only once in three days.', status: 'Allocated', assignedTo: 'Arun Prakash', department: 'Water Supply', date: '2026-12-18', deadline: '2026-12-30', history: [{ status: 'Received', date: '2026-12-18 08:20', user: 'Citizen' }, { status: 'Registered', date: '2026-12-18 09:40', user: 'Meena Kumar' }] },
  { id: 'PET-2026-00131', name: 'Public Citizen', village: 'Melur', category: 'Education', subject: 'School bus route', description: 'Request to include the nearby hamlet in the school bus route.', status: 'Disposed', assignedTo: 'K. Lakshmi', department: 'Education', date: '2026-12-10', deadline: '2026-12-24', history: [{ status: 'Received', date: '2026-12-10 10:00', user: 'Citizen' }, { status: 'Disposed', date: '2026-12-24 16:30', user: 'K. Lakshmi', note: 'Route extended from January.' }] },
]

const statusClass = (status) => status.toLowerCase().replaceAll(' ', '-')

function App() {
  const [user, setUser] = useState(null)
  const [petitions, setPetitions] = useState(() => JSON.parse(localStorage.getItem('petitions') || 'null') || seedPetitions)
  const [language, setLanguage] = useState('English')

  useEffect(() => localStorage.setItem('petitions', JSON.stringify(petitions)), [petitions])

  if (!user) return <Login onLogin={setUser} language={language} setLanguage={setLanguage} />
  return <Dashboard user={user} petitions={petitions} setPetitions={setPetitions} onLogout={() => setUser(null)} language={language} setLanguage={setLanguage} />
}

function Login({ onLogin, language, setLanguage }) {
  const [mode, setMode] = useState('login')
  const [role, setRole] = useState('Public')
  const [email, setEmail] = useState('public@demo.in')
  const [password, setPassword] = useState('demo123')
  const [error, setError] = useState('')

  const handleLogin = (event) => {
    event.preventDefault()
    const found = DEMO_USERS.find((u) => u.email === email && u.password === password && (role === 'Public' ? u.role === role : u.role === role))
    if (!found) { setError('Invalid credentials. Please use the demo account shown below.'); return }
    onLogin(found)
  }

  return (
    <main className="login-shell">
      <section className="login-brand">
        <div className="government-mark"><Building2 size={29} /></div>
        <div className="brand-copy">
          <span>GOVERNMENT OF TAMIL NADU</span>
          <h2>Makkal Sevai</h2>
          <p>Smart Petition Management & Tracking</p>
        </div>
        <div className="login-illustration">
          <div className="document-stack"><FileText size={74} /><div><CheckCircle2 size={20} /> Verified petitions</div></div>
        </div>
      </section>
      <section className="login-panel">
        <button className="language-button" onClick={() => setLanguage(language === 'English' ? 'Tamil' : 'English')}><Languages size={16} /> {language}</button>
        <div className="login-card">
          <p className="eyebrow">WELCOME BACK</p>
          <h1>{mode === 'login' ? 'Sign in to your account' : 'Create a public account'}</h1>
          {mode === 'login' ? (
            <form onSubmit={handleLogin}>
              <label>Login category
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option>Public</option><option>Staff</option><option>Sub-Collector</option><option>Official</option>
                </select>
              </label>
              <label>Username / Email
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
              </label>
              <label>Password
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              {error && <p className="form-error">{error}</p>}
              <div className="login-row"><label className="remember"><input type="checkbox" /> Remember me</label><button type="button" className="link-button">Forgot password?</button></div>
              <button className="primary-button" type="submit">Sign in <ChevronDown size={16} /></button>
            </form>
          ) : <Register onRegistered={onLogin} />}
          {mode === 'login' ? <p className="register-line">New public user? <button onClick={() => setMode('register')} className="link-button">Create account</button></p> : <p className="register-line"><button onClick={() => setMode('login')} className="link-button">Back to sign in</button></p>}
          <div className="demo-accounts">
            <b>Demo login:</b> public@demo.in / staff@demo.in / collector@demo.in / official@demo.in — password: demo123
          </div>
        </div>
      </section>
    </main>
  )
}

function Register({ onRegistered }) {
  const [form, setForm] = useState({ name: '', mobile: '', email: '', address: '', village: '', password: '' })
  const submit = (event) => {
    event.preventDefault()
    onRegistered({ name: form.name, email: form.email, role: 'Public' })
  }
  return (
    <form onSubmit={submit} className="register-form">
      {['name','mobile','email','address','village','password'].map((field) => (
        <label key={field}>{field === 'name' ? 'Full name' : field[0].toUpperCase() + field.slice(1)}
          <input type={field === 'password' ? 'password' : field === 'email' ? 'email' : 'text'} required value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
        </label>
      ))}
      <button className="primary-button" type="submit">Verify mobile & create account</button>
    </form>
  )
}

function Dashboard({ user, petitions, setPetitions, onLogout, language, setLanguage }) {
  const [active, setActive] = useState(user.role === 'Public' ? 'Overview' : 'Overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const menu = {
    Public: [['Overview','LayoutDashboard'],['Submit Petition','Plus'],['My Petitions','FileText'],['Track Petition','Search'],['Notifications','Bell'],['Help','Settings']],
    Staff: [['Overview','LayoutDashboard'],['Receive Petitions','Plus'],['Petition Registry','FileText'],['Pending Work','Clock3'],['Reports','ClipboardCheck']],
    'Sub-Collector': [['Overview','LayoutDashboard'],['Petition Review','FileText'],['Assign Officials','Users'],['Monitor','Clock3'],['Analytics','ClipboardCheck'],['Admin Controls','Settings']],
    Official: [['Overview','LayoutDashboard'],['Assigned Petitions','FileText'],['Enquiry Updates','ClipboardCheck'],['Completed Work','CheckCircle2'],['Reports','Settings']],
  }[user.role]

  return (
    <div className="app-shell">
      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand"><div className="mini-mark"><Building2 size={20} /></div><div><b>Makkal Sevai</b><span>{user.role} Portal</span></div></div>
        <nav>{menu.map(([label, icon]) => {
          const Icon = { LayoutDashboard, Plus, FileText, Search, Bell, Settings, Clock3, ClipboardCheck, Users, CheckCircle2 }[icon]
          return <button key={label} className={active === label ? 'active' : ''} onClick={() => { setActive(label); setSidebarOpen(false) }}><Icon size={18} /> {label}</button>
        })}</nav>
        <button className="logout" onClick={onLogout}><LogOut size={18} /> Sign out</button>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <button className="menu-button" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Sub-Collector Office</span><b>{active}</b></div>
          <div className="top-actions">
            <button onClick={() => setLanguage(language === 'English' ? 'Tamil' : 'English')}><Languages size={17} /> {language}</button>
            <button className="icon-button"><Bell size={18} /><i /></button>
            <div className="avatar">{user.name.split(' ').map(x => x[0]).slice(0,2).join('')}</div>
            <div className="user-copy"><b>{user.name}</b><span>{user.role}</span></div>
          </div>
        </header>
        <main className="content">
          {active === 'Submit Petition' ? <SubmitPetition setPetitions={setPetitions} goTo={() => setActive('My Petitions')} user={user} /> :
            active === 'Track Petition' ? <Tracking petitions={petitions} /> :
            active === 'My Petitions' || active === 'Receive Petitions' || active === 'Petition Registry' || active === 'Assigned Petitions' ? <PetitionTable petitions={petitions} role={user.role} setPetitions={setPetitions} /> :
            active === 'Analytics' || active === 'Reports' ? <Reports petitions={petitions} /> :
            active === 'Notifications' ? <Notifications /> :
            <Overview role={user.role} petitions={petitions} setActive={setActive} />}
        </main>
      </section>
    </div>
  )
}

function Overview({ role, petitions, setActive }) {
  const counts = [
    ['Total Petitions', petitions.length, 'blue'],
    ['New / Received', petitions.filter(p => p.status === 'Received').length, 'cyan'],
    ['Pending', petitions.filter(p => !['Disposed','Action Taken'].includes(p.status)).length, 'amber'],
    ['Disposed', petitions.filter(p => p.status === 'Disposed').length, 'green'],
  ]
  return (
    <>
      <div className="page-heading"><div><p>MONDAY, 25 DECEMBER 2026</p><h1>{role === 'Public' ? 'Welcome back' : 'Office Overview'}</h1></div>{role === 'Public' && <button className="primary-button" onClick={() => setActive('Submit Petition')}><Plus size={17} /> Submit petition</button>}</div>
      <div className="stats-grid">{counts.map(([label,value,color]) => <div className="stat-card" key={label}><div className={`stat-icon ${color}`}>{label.includes('Disposed') ? <CheckCircle2/> : label.includes('Pending') ? <Clock3/> : <FileText/>}</div><div><span>{label}</span><strong>{String(value).padStart(2,'0')}</strong></div></div>)}</div>
      <div className="dashboard-grid">
        <section className="panel recent-panel"><div className="panel-heading"><div><h3>Recent petitions</h3><p>Latest activity in the office</p></div><button onClick={() => setActive(role === 'Public' ? 'My Petitions' : 'Petition Registry')} className="link-button">View all</button></div>
          <PetitionRows petitions={petitions.slice(0,5)} />
        </section>
        {role !== 'Public' && <section className="panel chart-panel"><div className="panel-heading"><div><h3>Status distribution</h3><p>Current petition status</p></div></div><StatusChart petitions={petitions}/></section>}
        {role === 'Public' && <section className="panel help-panel"><div className="panel-heading"><h3>Quick help</h3></div><button onClick={() => setActive('Submit Petition')}><Plus/> Submit a new petition</button><button onClick={() => setActive('Track Petition')}><Search/> Track petition status</button><button><FileText/> Download guidelines</button></section>}
      </div>
    </>
  )
}

function PetitionRows({ petitions }) {
  return <div className="petition-rows">{petitions.map(p => <div className="petition-row" key={p.id}><div className="petition-id"><b>{p.id}</b><span>{p.category}</span></div><div className="petition-subject"><b>{p.subject}</b><span><MapPin size={13}/> {p.village}</span></div><span className={`status ${statusClass(p.status)}`}>{p.status}</span></div>)}</div>
}

function StatusChart({ petitions }) {
  const data = ['Received','Registered','Allocated','Under Enquiry','Action Taken','Disposed'].map(name => ({ name, value: petitions.filter(p => p.status === name).length })).filter(x => x.value)
  const colors = ['#94a3b8','#38bdf8','#6366f1','#f59e0b','#14b8a6','#22c55e']
  return <div className="chart-wrap"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={3}>{data.map((_,i)=><Cell key={i} fill={colors[i]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div>
}

function SubmitPetition({ setPetitions, goTo, user }) {
  const [method, setMethod] = useState('Type petition')
  const [form, setForm] = useState({ name: user.name, address: '', village: '', category: 'Roads', subject: '', description: '' })
  const [confirmation, setConfirmation] = useState(null)
  const submit = (event) => {
    event.preventDefault()
    const sequence = String(Math.floor(Math.random()*800)+200).padStart(5,'0')
    const petition = { ...form, id: `PET-2026-${sequence}`, date: new Date().toISOString().slice(0,10), status: 'Received', deadline: '2027-01-10', assignedTo: 'Pending allocation', department: 'Pending', history: [{ status:'Received', date:new Date().toLocaleString('en-IN'), user:user.name }] }
    setPetitions(prev => [petition,...prev])
    setConfirmation(petition)
  }
  const downloadReceipt = async (petition) => {
    const qr = await QRCode.toDataURL(`http://localhost:5173/track/${petition.id}`)
    const pdf = new jsPDF()
    pdf.setFillColor(30,91,168); pdf.rect(0,0,210,28,'F')
    pdf.setTextColor(255); pdf.setFontSize(16); pdf.text('MAKKAL SEVAI - PETITION RECEIPT',15,18)
    pdf.setTextColor(30); pdf.setFontSize(11)
    pdf.text(`Petition ID: ${petition.id}`,15,45); pdf.text(`Petitioner: ${petition.name}`,15,55); pdf.text(`Category: ${petition.category}`,15,65); pdf.text(`Submission date: ${petition.date}`,15,75)
    pdf.addImage(qr,'PNG',145,40,48,48); pdf.text('Scan to track your petition',140,95)
    pdf.save(`${petition.id}-receipt.pdf`)
  }
  if (confirmation) return <div className="success-state"><div className="success-icon"><CheckCircle2/></div><p className="eyebrow">SUBMISSION CONFIRMED</p><h1>Your petition has been received</h1><p>Keep this petition ID to check progress.</p><div className="petition-reference">{confirmation.id}</div><div className="success-actions"><button className="primary-button" onClick={() => downloadReceipt(confirmation)}><Download size={17}/> Download receipt</button><button className="secondary-button" onClick={goTo}>View my petitions</button></div></div>
  return <><div className="page-heading"><div><p>PUBLIC SERVICES</p><h1>Submit a new petition</h1></div></div><div className="submit-layout"><section className="panel form-panel"><div className="method-tabs">{['Type petition','Upload letter','Take photo','Supporting documents'].map(m=><button type="button" key={m} className={method===m?'active':''} onClick={()=>setMethod(m)}>{m}</button>)}</div><form onSubmit={submit}><div className="form-grid"><label>Petitioner name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Village / Locality<input required value={form.village} onChange={e=>setForm({...form,village:e.target.value})}/></label><label>Address<textarea required value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>Roads</option><option>Water Supply</option><option>Education</option><option>Health</option><option>Revenue</option><option>Social Welfare</option></select></label><label className="span-2">Subject<input required value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})}/></label><label className="span-2">Description<textarea required rows="5" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>{method !== 'Type petition' && <label className="span-2 upload-box"><input type="file" accept={method==='Take photo'?'.jpg,.jpeg,.png':'.pdf,.doc,.docx,.jpg,.jpeg,.png'}/><UploadIcon/> <b>Choose file</b><span>PDF, DOC, JPG or PNG</span></label>}</div><button className="primary-button" type="submit"><Send size={17}/> Submit petition</button></form></section><aside className="guideline-card"><h3>Submission guidelines</h3><p>Provide clear and accurate details.</p><ol><li>Check your village information</li><li>Choose the correct category</li><li>Attach readable evidence</li><li>Keep the generated petition ID</li></ol></aside></div></>
}

function UploadIcon() { return <FileText size={28}/> }

function Tracking({ petitions }) {
  const [id,setId] = useState('')
  const [found,setFound] = useState(null)
  const search = (event) => { event.preventDefault(); setFound(petitions.find(p=>p.id.toLowerCase()===id.trim().toLowerCase()) || null) }
  return <><div className="page-heading"><div><p>PETITION TRACKING</p><h1>Track your petition</h1></div></div><form className="tracking-search" onSubmit={search}><Search/><input value={id} onChange={e=>setId(e.target.value)} placeholder="Enter petition ID, for example PET-2026-00142"/><button className="primary-button">Track</button></form>{found ? <div className="tracking-result"><div className="panel"><div className="panel-heading"><div><h3>{found.id}</h3><p>{found.subject}</p></div><span className={`status ${statusClass(found.status)}`}>{found.status}</span></div><div className="detail-grid"><div><span>Petitioner</span><b>{found.name}</b></div><div><span>Department</span><b>{found.department}</b></div><div><span>Submitted</span><b>{found.date}</b></div><div><span>Assigned official</span><b>{found.assignedTo}</b></div></div></div><section className="panel timeline-panel"><h3>Petition timeline</h3>{found.history.map((h,i)=><div className="timeline-item" key={i}><div className={i===found.history.length-1?'dot active':'dot'}><CheckCircle2/></div><div><b>{h.status}</b><span>{h.date} · {h.user}</span>{h.note && <p>{h.note}</p>}</div></div>)}</section></div> : id && <div className="empty-state"><Search/><h3>No petition found</h3><p>Check the petition ID and try again.</p></div>}</>
}

function PetitionTable({ petitions, role, setPetitions }) {
  const [query,setQuery] = useState('')
  const [status,setStatus] = useState('All')
  const [selected,setSelected] = useState(null)
  const filtered = petitions.filter(p => (!query || `${p.id} ${p.name} ${p.village}`.toLowerCase().includes(query.toLowerCase())) && (status==='All'||p.status===status))
  const updateStatus = (petition,statusValue,note='') => {
    setPetitions(prev=>prev.map(p=>p.id===petition.id?{...p,status:statusValue,history:[...p.history,{status:statusValue,date:new Date().toLocaleString('en-IN'),user:role,note}]}:p))
  }
  return <><div className="page-heading"><div><p>PETITION MANAGEMENT</p><h1>{role==='Official'?'Assigned petitions':'Petition registry'}</h1></div><button className="secondary-button"><Download size={17}/> Export</button></div><section className="panel table-panel"><div className="table-tools"><div className="search-box"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search ID, name or village"/></div><select value={status} onChange={e=>setStatus(e.target.value)}><option>All</option><option>Received</option><option>Registered</option><option>Allocated</option><option>Under Enquiry</option><option>Disposed</option></select></div><div className="data-table"><div className="table-head"><span>ID / Subject</span><span>Petitioner</span><span>Village</span><span>Status</span><span>Deadline</span><span /></div>{filtered.map(p=><div className="table-row" key={p.id}><div><b>{p.id}</b><span>{p.subject}</span></div><b>{p.name}</b><span>{p.village}</span><span className={`status ${statusClass(p.status)}`}>{p.status}</span><span>{p.deadline}</span><button className="row-button" onClick={()=>setSelected(p)}>Open</button></div>)}</div></section>{selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setSelected(null)}><X/></button><p className="eyebrow">{selected.id}</p><h2>{selected.subject}</h2><p>{selected.description}</p><div className="detail-grid"><div><span>Category</span><b>{selected.category}</b></div><div><span>Department</span><b>{selected.department}</b></div><div><span>Assigned to</span><b>{selected.assignedTo}</b></div><div><span>Current status</span><b>{selected.status}</b></div></div>{role==='Sub-Collector'&&<button className="primary-button" onClick={()=>updateStatus(selected,'Allocated','Assigned for action')}>Approve & allocate</button>}{role==='Official'&&<div className="action-buttons"><button className="secondary-button" onClick={()=>updateStatus(selected,'Under Enquiry','Enquiry started')}>Under enquiry</button><button className="secondary-button" onClick={()=>updateStatus(selected,'Action Taken','Action has been recorded')}>Action taken</button><button className="primary-button" onClick={()=>updateStatus(selected,'Disposed','Final action report submitted')}>Dispose petition</button></div>}</div></div>}</>
}

function Reports({ petitions }) {
  const data = [
    { name:'Roads', value: petitions.filter(p=>p.category==='Roads').length },
    { name:'Water', value: petitions.filter(p=>p.category==='Water Supply').length },
    { name:'Education', value: petitions.filter(p=>p.category==='Education').length },
  ]
  return <><div className="page-heading"><div><p>REPORTS & ANALYTICS</p><h1>Petition reports</h1></div><button className="secondary-button"><Download size={17}/> Export report</button></div><div className="dashboard-grid"><section className="panel chart-panel wide"><div className="panel-heading"><div><h3>Category-wise petitions</h3><p>Current reporting period</p></div></div><ResponsiveContainer width="100%" height={300}><BarChart data={data}><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#1e5ba8" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section><section className="panel"><div className="panel-heading"><h3>Monthly summary</h3></div><div className="report-summary"><div><span>Received</span><b>{petitions.length}</b></div><div><span>Disposed</span><b>{petitions.filter(p=>p.status==='Disposed').length}</b></div><div><span>Overdue</span><b>{petitions.filter(p=>p.deadline<'2026-12-25').length}</b></div></div></section></div></>
}

function Notifications() {
  const items = [
    ['PET-2026-00142 status changed','The petition moved to Under Enquiry','2026-12-22'],
    ['PET-2026-00131 disposed','The final response is now available','2026-12-24'],
  ]
  return <><div className="page-heading"><div><p>PETITION UPDATES</p><h1>Notifications</h1></div></div><section className="panel notification-list">{items.map(([title,body,date])=><div key={title}><div className="notification-icon"><Bell/></div><div><b>{title}</b><p>{body}</p></div><span>{date}</span></div>)}</section></>
}

export default App
