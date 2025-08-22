const express = require('express');
const bodyParser = require('body-parser');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');

const app = express();
const port = 3001;
const JWT_SECRET = 'secretkey';

app.use(bodyParser.json());

let courses = []; 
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

app.post('/api/courses', verifyToken, [
  body('title').notEmpty().withMessage('Title is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('instructor').notEmpty().withMessage('Instructor is required'),
  body('category').notEmpty().withMessage('Category is required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const course = { id: nextId++, ...req.body, seatsAvailable: 100 }; 
  courses.push(course);
  res.status(201).json({ message: 'Course created', course });
});

app.get('/api/courses/:id', (req, res) => {
  const course = courses.find(c => c.id == req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found' });
  res.json(course);
});

app.get('/api/courses', (req, res) => {
  let filtered = courses;
  if (req.query.category) filtered = filtered.filter(c => c.category === req.query.category);
  if (req.query.difficulty) filtered = filtered.filter(c => c.difficulty === req.query.difficulty);
  res.json(filtered);
});

app.get('/api/courses/:id/availability', (req, res) => {
  const course = courses.find(c => c.id == req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found' });
  res.json({ available: course.seatsAvailable > 0, price: course.price });
});

app.patch('/api/courses/:id/seats', (req, res) => {
  const course = courses.find(c => c.id == req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found' });
  if (course.seatsAvailable <= 0) return res.status(400).json({ message: 'No seats available' });
  course.seatsAvailable--;
  res.json({ message: 'Seat reserved' });
});

app.listen(port, () => console.log(`Course Service running on port ${port}`));