const express = require('express');
const parser = require('body-parser');
const { body, validationres } = require('express-validator');
const axios = require('axios');
const jwt = require('jsonwebtoken');

const app = express();
const port = 3003;
const JWT_SECRET = 'secretkey';

app.use(parser.json());

let enrollments = []; 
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

async function retryRequest(url, method = 'get', data = null, retries = 3, backoff = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      if (method === 'get') return await axios.get(url);
      if (method === 'patch') return await axios.patch(url, data);
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(resolve => setTimeout(resolve, backoff * (2 ** i)));
    }
  }
}

function simulatePayment(price) {
  const success = Math.random() > 0.2;
  return { success, transactionId: success ? `TX${Date.now()}` : null };
}

app.post('/api/enrollments', verifyToken, [
  body('studentId').isInt().withMessage('Valid studentId required'),
  body('courseId').isInt().withMessage('Valid courseId required'),
], async (req, res) => {
  const errors = validationres(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { studentId, courseId } = req.body;
  if (req.user.id != studentId) return res.status(403).json({ message: 'Unauthorized for this student' });

  try {
    await retryRequest(`http://localhost:3002/api/students/${studentId}/validate`);

    const availRes = await retryRequest(`http://localhost:3001/api/courses/${courseId}/availability`);
    if (!availRes.data.available) return res.status(400).json({ message: 'Course is full' });
    const price = availRes.data.price;

    const payment = simulatePayment(price);
    if (!payment.success) return res.status(402).json({ message: 'Payment failed' });

    await retryRequest(`http://localhost:3001/api/courses/${courseId}/seats`, 'patch');

    const enrollment = {
      id: nextId++,
      studentId,
      courseId,
      status: 'active',
      enrollmentDate: new Date().toISOString(),
      transactionId: payment.transactionId
    };
    enrollments.push(enrollment);
    res.status(201).json({ message: 'Enrollment successful', enrollment });
  } catch (err) {
    res.status(500).json({ message: 'Service error', details: err.message });
  }
});

app.get('/api/enrollments/:id', (req, res) => {
  const enrollment = enrollments.find(e => e.id == req.params.id);
  if (!enrollment) return res.status(404).json({ message: 'Enrollment not found' });
  res.json({ status: enrollment.status });
});

app.get('/api/enrollments/student/:studentId', verifyToken, (req, res) => {
  if (req.user.id != req.params.studentId) return res.status(403).json({ message: 'Unauthorized' });
  const history = enrollments.filter(e => e.studentId == req.params.studentId);
  res.json(history);
});

app.listen(port, () => console.log(`Enrollment Service running on port ${port}`));