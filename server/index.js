import express from 'express'
import cors from 'cors'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const app = express()
const port = process.env.PORT || 3001
const dataFile = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data.json')
const roles = ['Public', 'Office Staff', 'Official', 'Sub-Collector']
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
const otpLifetime = 5 * 60 * 1000
const otpChallenges = new Map()
const sessions = new Map()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use((req, res, next) => {
  if (!req.body) req.body = {}
  next()
})

const emptyDb = () => ({ users: [], petitions: [], notifications: [], feedback: [] })

function readDb() {
  if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, JSON.stringify(emptyDb(), null, 2))
  const db = JSON.parse(fs.readFileSync(dataFile, 'utf8'))
  for (const collection of ['users', 'petitions', 'notifications', 'feedback']) {
    if (!Array.isArray(db[collection])) db[collection] = []
  }
  return db
}

function writeDb(db) {
  const temporaryFile = `${dataFile}.tmp`
  fs.writeFileSync(temporaryFile, JSON.stringify(db, null, 2))
  fs.renameSync(temporaryFile, dataFile)
}

function normalizeMobile(mobile) {
  return String(mobile || '').replace(/[^\d+]/g, '')
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  return `scrypt$${salt}$${crypto.scryptSync(password, salt, 64).toString('hex')}`
}

function verifyPassword(password, storedHash) {
  if (!String(storedHash).startsWith('scrypt$')) return false
  const [, salt, savedHash] = storedHash.split('$')
  const actual = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(savedHash, 'hex')
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

function safeUser(user) {
  const publicUser = { ...user }
  delete publicUser.passwordHash
  return publicUser
}

function getUser(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '')
  const userId = sessions.get(token)
  if (!userId) return res.status(401).json({ message: 'Please sign in to continue' })
  const user = readDb().users.find((item) => item.id === userId)
  if (!user) {
    sessions.delete(token)
    return res.status(401).json({ message: 'Session is no longer valid' })
  }
  req.user = user
  req.token = token
  next()
}

function allowRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ message: 'You are not authorized to perform this action' })
    next()
  }
}

function canViewPetition(user, petition) {
  if (user.role === 'Public') return petition.petitionerId === user.id
  if (user.role === 'Office Staff') return petition.forwardedToSubCollector === true || ['Received', 'Registered', 'Correction Required'].includes(petition.status)
  if (user.role === 'Sub-Collector') return petition.forwardedToSubCollector === true
  return user.role === 'Official' && petition.assignedToId === user.id
}

function addHistory(db, petition, status, user, note = '') {
  const now = new Date().toISOString()
  petition.status = status
  petition.history = petition.history || []
  petition.history.push({ status, date: now, user: user.name, note })
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId: petition.petitionerId,
    petitionId: petition.id,
    text: `${petition.id} status changed to ${status}${note ? `: ${note}` : ''}`,
    date: now,
  })
  if (petition.forwardedToSubCollector) {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      userId: 'Sub-Collector',
      petitionId: petition.id,
      text: `${petition.id} status changed to ${status}`,
      date: now,
    })
  }
  if (petition.assignedToId) {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      userId: petition.assignedToId,
      petitionId: petition.id,
      text: `${petition.id} status changed to ${status}`,
      date: now,
    })
  }
  if (status === 'Disposed') {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      userId: petition.petitionerId,
      petitionId: petition.id,
      text: `The final response for ${petition.id} is available`,
      date: now,
    })
  }
  writeDb(db)
}

function findPetition(req, res) {
  const db = readDb()
  const petition = db.petitions.find((item) => item.id === req.params.id)
  if (!petition) {
    res.status(404).json({ message: 'Petition not found' })
    return null
  }
  if (!canViewPetition(req.user, petition)) {
    res.status(403).json({ message: 'You are not authorized to access this petition' })
    return null
  }
  return { db, petition }
}

function validateOtp(mobile, purpose, code) {
  const challenge = otpChallenges.get(`${purpose}:${normalizeMobile(mobile)}`)
  if (!challenge || challenge.expiresAt <= Date.now()) {
    otpChallenges.delete(`${purpose}:${normalizeMobile(mobile)}`)
    return 'OTP is missing or expired. Please request a new one.'
  }
  if (challenge.code !== String(code || '').trim()) return 'Incorrect OTP'
  otpChallenges.delete(`${purpose}:${normalizeMobile(mobile)}`)
  return ''
}

app.post('/api/otp', (req, res) => {
  const mobile = normalizeMobile(req.body.mobile)
  const purpose = req.body.purpose
  if (!/^\+?\d{10,15}$/.test(mobile) || !['register', 'reset'].includes(purpose)) {
    return res.status(400).json({ message: 'Enter a valid mobile number' })
  }
  const db = readDb()
  const existingUser = db.users.find((user) => normalizeMobile(user.mobile) === mobile)
  if (purpose === 'register' && existingUser) return res.status(409).json({ message: 'Mobile number is already registered' })
  if (purpose === 'reset' && !existingUser) return res.status(404).json({ message: 'No account is registered with this mobile number' })
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0')
  otpChallenges.set(`${purpose}:${mobile}`, { code, expiresAt: Date.now() + otpLifetime })
  res.json({ message: 'Demo OTP generated. It expires in 5 minutes.', demoOtp: code, expiresInSeconds: otpLifetime / 1000 })
})

app.post('/api/register', (req, res) => {
  const { name, mobile: rawMobile, email, address, village, password, confirmPassword, role, department, otp } = req.body
  const mobile = normalizeMobile(rawMobile)
  if (!name?.trim() || !/^\+?\d{10,15}$/.test(mobile) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')) ||
      !address?.trim() || !village?.trim() || !roles.includes(role) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ message: 'Complete all fields with a valid email, mobile number, role, and password of at least 8 characters' })
  }
  if (role === 'Official' && !departments.includes(department)) {
    return res.status(400).json({ message: 'Select a department to register as an Official' })
  }
  if (password !== confirmPassword) return res.status(400).json({ message: 'Passwords do not match' })
  const db = readDb()
  if (db.users.some((user) => user.email.toLowerCase() === email.trim().toLowerCase() || normalizeMobile(user.mobile) === mobile)) {
    return res.status(409).json({ message: 'Email or mobile number is already registered' })
  }
  const otpError = validateOtp(mobile, 'register', otp)
  if (otpError) return res.status(400).json({ message: otpError })
  const user = {
    id: crypto.randomUUID(),
    name: name.trim(),
    mobile,
    email: email.trim().toLowerCase(),
    address: address.trim(),
    village: village.trim(),
    role,
    ...(role === 'Official' ? { department } : {}),
    passwordHash: hashPassword(password),
  }
  db.users.push(user)
  writeDb(db)
  const token = crypto.randomUUID()
  sessions.set(token, user.id)
  res.status(201).json({ token, user: safeUser(user) })
})

app.post('/api/login', (req, res) => {
  const identifier = String(req.body.identifier || '').trim()
  const password = req.body.password
  if (!identifier || typeof password !== 'string') return res.status(400).json({ message: 'Enter your mobile number or email and password' })
  const db = readDb()
  const normalizedIdentifier = normalizeMobile(identifier)
  const user = db.users.find((item) =>
    item.email.toLowerCase() === identifier.toLowerCase() ||
    normalizeMobile(item.mobile) === normalizedIdentifier,
  )
  if (!user || !verifyPassword(password, user.passwordHash)) return res.status(401).json({ message: 'Invalid mobile/email or password' })
  const token = crypto.randomUUID()
  sessions.set(token, user.id)
  res.json({ token, user: safeUser(user) })
})

app.post('/api/password/reset', (req, res) => {
  const mobile = normalizeMobile(req.body.mobile)
  const { password, confirmPassword, otp } = req.body
  if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' })
  if (password !== confirmPassword) return res.status(400).json({ message: 'Passwords do not match' })
  const otpError = validateOtp(mobile, 'reset', otp)
  if (otpError) return res.status(400).json({ message: otpError })
  const db = readDb()
  const user = db.users.find((item) => normalizeMobile(item.mobile) === mobile)
  if (!user) return res.status(404).json({ message: 'No account is registered with this mobile number' })
  user.passwordHash = hashPassword(password)
  writeDb(db)
  res.json({ message: 'Password reset successfully. Please sign in.' })
})

app.get('/api/me', getUser, (req, res) => res.json({ user: safeUser(req.user) }))
app.post('/api/logout', getUser, (req, res) => {
  sessions.delete(req.token)
  res.json({ success: true })
})

app.get('/api/petitions', getUser, (req, res) => {
  const petitions = readDb().petitions.filter((petition) => canViewPetition(req.user, petition))
  res.json(petitions)
})

app.post('/api/petitions', getUser, allowRoles('Public'), (req, res) => {
  const { name, address, village, category, subject, description } = req.body
  if (![name, address, village, category, subject, description].every((value) => typeof value === 'string' && value.trim())) {
    return res.status(400).json({ message: 'Complete all petition details before submitting' })
  }
  const db = readDb()
  const year = new Date().getFullYear()
  const maxSequence = db.petitions.reduce((max, petition) => {
    const match = new RegExp(`^PET-${year}-(\\d+)$`).exec(petition.id)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  const now = new Date().toISOString()
  const petition = {
    id: `PET-${year}-${String(maxSequence + 1).padStart(5, '0')}`,
    petitionerId: req.user.id,
    name: name.trim(),
    address: address.trim(),
    village: village.trim(),
    category: category.trim(),
    subject: subject.trim(),
    description: description.trim(),
    status: 'Received',
    forwardedToSubCollector: false,
    assignedTo: '',
    assignedToId: '',
    department: '',
    date: now.slice(0, 10),
    deadline: '',
    history: [{ status: 'Received', date: now, user: req.user.name, note: 'Submitted by petitioner' }],
  }
  db.petitions.unshift(petition)
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId: 'Office Staff',
    petitionId: petition.id,
    text: `New petition ${petition.id} is awaiting verification`,
    date: now,
  })
  writeDb(db)
  res.status(201).json(petition)
})

app.patch('/api/petitions/:id/correction', getUser, allowRoles('Public'), (req, res) => {
  const db = readDb()
  const petition = db.petitions.find((item) => item.id === req.params.id)
  if (!petition) return res.status(404).json({ message: 'Petition not found' })
  if (petition.petitionerId !== req.user.id) return res.status(403).json({ message: 'You are not authorized to access this petition' })
  if (petition.status !== 'Correction Required') return res.status(409).json({ message: 'This petition is not awaiting correction' })
  const { address, village, subject, description } = req.body
  if (![address, village, subject, description].every((value) => typeof value === 'string' && value.trim())) {
    return res.status(400).json({ message: 'Complete the address, village, subject, and description' })
  }
  petition.address = address.trim()
  petition.village = village.trim()
  petition.subject = subject.trim()
  petition.description = description.trim()
  addHistory(db, petition, 'Received', req.user, 'Petitioner submitted the requested corrections')
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId: 'Office Staff',
    petitionId: petition.id,
    text: `${petition.id} has been corrected and is awaiting verification`,
    date: new Date().toISOString(),
  })
  writeDb(db)
  res.json(petition)
})

app.post('/api/petitions/:id/register', getUser, allowRoles('Office Staff'), (req, res) => {
  const result = findPetition(req, res)
  if (!result) return
  const { db, petition } = result
  if (!['Received', 'Correction Required'].includes(petition.status) || petition.forwardedToSubCollector) {
    return res.status(409).json({ message: 'This petition is not awaiting staff registration' })
  }
  const note = String(req.body.note || '').trim()
  if (req.body.action === 'return') {
    if (!note) return res.status(400).json({ message: 'Add a remark explaining the required correction' })
    addHistory(db, petition, 'Correction Required', req.user, note)
    return res.json(petition)
  }
  addHistory(db, petition, 'Registered', req.user, note || 'Petition details verified and registered')
  res.json(petition)
})

app.post('/api/petitions/:id/forward', getUser, allowRoles('Office Staff'), (req, res) => {
  const result = findPetition(req, res)
  if (!result) return
  const { db, petition } = result
  if (petition.status !== 'Registered' || petition.forwardedToSubCollector) {
    return res.status(409).json({ message: 'Register this petition before forwarding it' })
  }
  petition.forwardedToSubCollector = true
  const now = new Date().toISOString()
  petition.history.push({ status: 'Registered', date: now, user: req.user.name, note: 'Forwarded to Sub-Collector' })
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId: petition.petitionerId,
    petitionId: petition.id,
    text: `${petition.id} has been forwarded to the Sub-Collector`,
    date: now,
  }, {
    id: crypto.randomUUID(),
    userId: 'Sub-Collector',
    petitionId: petition.id,
    text: `${petition.id} is ready for Sub-Collector review`,
    date: now,
  })
  writeDb(db)
  res.json(petition)
})

app.post('/api/petitions/:id/allocate', getUser, allowRoles('Sub-Collector'), (req, res) => {
  const result = findPetition(req, res)
  if (!result) return
  const { db, petition } = result
  const official = db.users.find((user) => user.id === req.body.officialId && user.role === 'Official')
  const { department, instructions, deadline } = req.body
  if (!petition.forwardedToSubCollector || !['Registered', 'Allocated'].includes(petition.status)) {
    return res.status(409).json({ message: 'Only staff-forwarded petitions can be allocated' })
  }
  if (!official || official.department !== department || !departments.includes(department) || !String(deadline || '').match(/^\d{4}-\d{2}-\d{2}$/)) {
    return res.status(400).json({ message: 'Select an official registered in the selected department and a valid deadline' })
  }
  petition.assignedTo = official.name
  petition.assignedToId = official.id
  petition.department = department.trim()
  petition.deadline = deadline
  petition.instructions = String(instructions || '').trim()
  addHistory(db, petition, 'Allocated', req.user, petition.instructions || `Assigned to ${official.name}`)
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId: official.id,
    petitionId: petition.id,
    text: `${petition.id} has been assigned to you`,
    date: new Date().toISOString(),
  }, {
    id: crypto.randomUUID(),
    userId: 'Sub-Collector',
    petitionId: petition.id,
    text: `${petition.id} was allocated to ${official.name}`,
    date: new Date().toISOString(),
  })
  writeDb(db)
  res.json(petition)
})

app.patch('/api/petitions/:id/status', getUser, allowRoles('Official'), (req, res) => {
  const result = findPetition(req, res)
  if (!result) return
  const { db, petition } = result
  const status = req.body.status
  const transitions = {
    Allocated: ['Under Enquiry'],
    'Under Enquiry': ['Under Enquiry', 'Action Taken'],
    'Action Taken': ['Action Taken', 'Disposed'],
  }
  if (!transitions[petition.status]?.includes(status)) {
    return res.status(409).json({ message: `Cannot change status from ${petition.status} to ${status}` })
  }
  const note = String(req.body.note || '').trim()
  if (!note) return res.status(400).json({ message: 'Add an enquiry update or action remark' })
  petition.latestAction = note
  if (status === 'Disposed') petition.finalResponse = note
  addHistory(db, petition, status, req.user, note)
  res.json(petition)
})

app.get('/api/users/officials', getUser, allowRoles('Sub-Collector'), (req, res) => {
  const officials = readDb().users
    .filter((user) => user.role === 'Official')
    .map(({ id, name, department, mobile }) => ({ id, name, department: department || '', mobile }))
  res.json(officials)
})

app.get('/api/users/staff-and-officials', getUser, allowRoles('Sub-Collector'), (req, res) => {
  const users = readDb().users
    .filter((user) => ['Office Staff', 'Official'].includes(user.role))
    .map(({ id, name, role, department, mobile }) => ({ id, name, role, department: department || '', mobile }))
  res.json(users)
})

app.get('/api/notifications', getUser, (req, res) => {
  const notifications = readDb().notifications.filter((notification) =>
    notification.userId === req.user.id || notification.userId === req.user.role,
  )
  res.json(notifications)
})

app.post('/api/feedback', getUser, allowRoles('Public'), (req, res) => {
  const db = readDb()
  const petition = db.petitions.find((item) => item.id === req.body.petitionId && item.petitionerId === req.user.id)
  const rating = Number(req.body.rating)
  if (!petition || petition.status !== 'Disposed') return res.status(403).json({ message: 'Feedback is available only for your disposed petitions' })
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be between 1 and 5' })
  db.feedback.push({
    id: crypto.randomUUID(),
    petitionId: petition.id,
    userId: req.user.id,
    rating,
    comments: String(req.body.comments || '').trim(),
    date: new Date().toISOString(),
  })
  writeDb(db)
  res.status(201).json({ success: true })
})

app.use(express.static(path.resolve('dist')))
app.use((req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ message: 'Not found' })
  res.sendFile(path.resolve('dist/index.html'))
})

app.listen(port, () => console.log(`Makkal Sevai API running at http://localhost:${port}`))
