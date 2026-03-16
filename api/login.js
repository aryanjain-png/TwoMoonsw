// api/login.js
import { createHash } from 'crypto';

// Simple in-memory store (replace with a real database in production)
const users = new Map();

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { action, email, password, name, emoji, rashi, dob } = req.body;

  try {
    if (action === 'register') {
      // Check if user exists
      if (users.has(email)) {
        return res.status(400).json({ error: 'User already exists' });
      }

      // Hash password (in production, use bcrypt)
      const hashedPassword = createHash('sha256').update(password).digest('hex');
      
      // Generate couple code
      const coupleCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      
      const user = {
        name,
        email,
        emoji: emoji || '🌸',
        rashi,
        dob,
        coupleCode,
        createdAt: new Date().toISOString(),
        password: hashedPassword // In production, don't store plain hash like this
      };

      users.set(email, user);
      
      // Don't send password back
      const { password: _, ...userWithoutPassword } = user;
      
      return res.status(201).json({ 
        success: true, 
        user: userWithoutPassword 
      });

    } else if (action === 'login') {
      const user = users.get(email);
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const hashedPassword = createHash('sha256').update(password).digest('hex');
      
      if (user.password !== hashedPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Don't send password back
      const { password: _, ...userWithoutPassword } = user;
      
      return res.status(200).json({ 
        success: true, 
        user: userWithoutPassword 
      });

    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Server error' });
  }
}