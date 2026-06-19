const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-this-in-production';

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function getToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return null;
}

function getUserFromRequest(req) {
  const token = getToken(req);
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

function requireAuth(req, res, roles = []) {
  const user = getUserFromRequest(req);
  if (!user) {
    res.status(401).json({ ok: false, message: 'Sesi login tidak valid. Silakan login ulang.' });
    return null;
  }
  if (roles.length && !roles.includes(user.role)) {
    res.status(403).json({ ok: false, message: 'Akses ditolak untuk role ini.' });
    return null;
  }
  return user;
}

async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

module.exports = {
  signToken,
  getUserFromRequest,
  requireAuth,
  hashPassword,
  comparePassword
};
