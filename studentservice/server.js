const express = require('express');
const bodyParser = require('body-parser');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');

const app = express();
const port = 3002;
const JWT_SECRET = 'secretkey';

app.use(bodyParser.json());

let students = []; 
let nextId = 1;

const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = decoded;
    next();
  });
};

app.post('/api/students/register', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  if (students.find(s => s.email === req.body.email)) {
    return res.status(400).json({ message: 'Email already registered' });
  }

  const student = { id: nextId++, ...req.body, preferences: req.body.preferences || [] };
  students.push(student);
  const token = jwt.sign({ id: student.id, email: student.email }, JWT_SECRET, { expiresIn: '1h' });
  res.status(201).json({ message: 'Student registered', studentId: student.id, token });
});

app.post('/api/students/login', [
  body('email').isEmail(),
  body('password').notEmpty(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const student = students.find(s => s.email === req.body.email && s.password === req.body.password);
  if (!student) return res.status(401).json({ message: 'Invalid credentials' });

  const token = jwt.sign({ id: student.id, email: student.email }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ message: 'Login successful', studentId: student.id, token });
});

app.get('/api/students/:id', verifyToken, (req, res) => {
  const student = students.find(s => s.id == req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found' });
  if (req.user.id !== student.id) return res.status(403).json({ message: 'Unauthorized' });
  res.json(student);
});

app.patch('/api/students/:id', verifyToken, [
  body('bio').optional().isString(),
  body('preferences').optional().isArray(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const student = students.find(s => s.id == req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found' });
  if (req.user.id !== student.id) return res.status(403).json({ message: 'Unauthorized' });

  Object.assign(student, req.body);
  res.json({ message: 'Profile updated', student });
});

app.get('/api/students/:id/validate', (req, res) => {
  const student = students.find(s => s.id == req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found' });
  res.json({ valid: true });
});

app.listen(port, () => console.log(`Student Service running on port ${port}`));