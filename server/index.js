import express from 'express'
import cors from 'cors'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const app = express()
const port = process.env.PORT || 3001
const dataFile = path.resolve('server/data.json')

app.use(cors())
app.use(express.json({ limit: '10mb' }))

const seed = {
  users: [
    { id: 'u1', name: 'Public Citizen', email: 'public@demo.in', password: 'demo123', role: 'Public', mobile: '9876543210', village: 'Madurai' },
    { id: 'u2', name: 'Meena Kumar', email: 'staff@demo.in', password: 'demo123', role: 'Staff', department: 'Office Administration' },
    { id: 'u3', name: 'S. Ramesh, IAS', email: 'collector@demo.in', password: 'demo123', role: 'Sub-Collector', department: 'Sub-Collector Office' },
    { id: 'u4', name: 'Arun Prakash', email: 'official@demo.in', password: 'demo123', role: 'Official', department: 'Public Works' },
  ],
  petitions: [
    { id: 'PET-2026-00142', petitionerId: 'u1', name: 'Public Citizen', village: 'Madurai', category: 'Roads', subject: 'Damaged road near school', description: 'The road connecting the village school to the main road is severely damaged.', status: 'Under Enquiry', assignedTo: 'Arun Prakash', department: 'Public Works', date: '2026-12-20', deadline: '2026-12-28', history: [{ status: 'Received', date: '2026-12-20 09:12', user: 'Citizen' }, { status: 'Registered', date: '2026-12-20 10:30', user: 'Meena Kumar' }, { status: 'Under Enquiry', date: '2026-12-22 11:15', user: 'Arun Prakash' }] },
    { id: 'PET-2026-00139', petitionerId: 'u1', name: 'Public Citizen', village: 'Madurai', category: 'Water Supply', subject: 'Irregular drinking water', description: 'Drinking water supply is available only once in three days.', status: 'Allocated', assignedTo: 'Arun Prakash', department: 'Water Supply', date: '2026-12-18', deadline: '2026-12-30', history: [{ status: 'Received', date: '2026-12-18 08:20', user: 'Citizen' }, { status: 'Registered', date: '2026-12-18 09:40', user: 'Meena Kumar' }, { status: 'Allocated', date: '2026-12-19 14:05', user: 'S. Ramesh, IAS' }] },
    { id: 'PET-2026-00131', petitionerId: 'u1', name: 'Public Citizen', village: 'Melur', category: 'Education', subject: 'School bus route', description: 'Request to include the nearby hamlet in the school bus route.', status: 'Disposed', assignedTo: 'K. Lakshmi', department: 'Education', date: '2026-12-10', deadline: '2026-12-24', history: [{ status: 'Received', date: '2026-12-10 10:00', user: 'Citizen' }, { status: 'Registered', date: '2026-12-10 11:20', user: 'Meena Kumar' }, { status: 'Disposed', date: '2026-12-24 16:30', user: 'K. Lakshmi', note: 'Route extended from January.' }] },
  ],
  notifications: [
    { id: 'n1', userId: 'u1', text: 'PET-2026-00142 moved to Under Enquiry', date: '2026-12-22' },
    { id: 'n2', userId: 'u1', text: 'PET-2026-00131 has been disposed', date: '2026-12-24' },
  ],
  feedback: [],
}

function readDb() {
  if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, JSON.stringify(seed, null, 2))
  return JSON.parse(fs.readFileSync(dataFile, 'utf8'))
}
function writeDb(db) { fs.writeFileSync(dataFile, JSON.stringify(db, null, 2)) }

app.post('/api/login', (req, res) => {
  const { email, password } = req.body
  const db = readDb()
  const user = db.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase() && u.password === password)
  if (!user) return res.status(401).json({ message: 'Invalid username or password' })
  res.json({ token: crypto.randomUUID(), user: { ...user, password: undefined } })
})

app.post('/api/register', (req, res) => {
  const db = readDb()
  if (db.users.some((u) => u.email.toLowerCase() === String(req.body.email).toLowerCase())) {
    return res.status(409).json({ message: 'Email is already registered' })
  }
  const user = { id: crypto.randomUUID(), ...req.body, role: 'Public' }
  db.users.push(user)
  writeDb(db)
  res.status(201).json({ token: crypto.randomUUID(), user: { ...user, password: undefined } })
})

app.get('/api/petitions', (req, res) => res.json(readDb().petitions))
app.post('/api/petitions', (req, res) => {
  const db = readDb()
  const sequence = String(db.petitions.length + 143).padStart(5, '0')
  const now = new Date().toISOString().slice(0, 10)
  const petition = {
    id: `PET-2026-${sequence}`,
    ...req.body,
    date: now,
    status: 'Received',
    history: [{ status: 'Received', date: `${now} ${new Date().toLocaleTimeString('en-IN')}`, user: req.body.name || 'Citizen' }],
  }
  db.petitions.unshift(petition)
  writeDb(db)
  res.status(201).json(petition)
})

app.patch('/api/petitions/:id/status', (req, res) => {
  const db = readDb()
  const petition = db.petitions.find((p) => p.id === req.params.id)
  if (!petition) return res.status(404).json({ message: 'Petition not found' })
  petition.status = req.body.status
  if (req.body.assignedTo) petition.assignedTo = req.body.assignedTo
  if (req.body.department) petition.department = req.body.department
  petition.history.push({ status: req.body.status, date: new Date().toLocaleString('en-IN'), user: req.body.user || 'Office Staff', note: req.body.note })
  writeDb(db)
  res.json(petition)
})

app.get('/api/users', (req, res) => {
  const users = readDb().users.map((user) => {
    const publicUser = { ...user }
    delete publicUser.password
    return publicUser
  })
  res.json(users)
})

app.post('/api/feedback', (req, res) => {
  const db = readDb()
  db.feedback.push({ id: crypto.randomUUID(), date: new Date().toISOString(), ...req.body })
  writeDb(db)
  res.status(201).json({ success: true })
})
app.use(express.static(path.resolve('dist')))
app.use((req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' })
  res.sendFile(path.resolve('dist/index.html'))
})
app.listen(port, () => console.log(`Makkal Sevai API running at http://localhost:${port}`))
