const express = require('express');
const db = require('../db');
const { getUserContribution, getLeaderboard } = require('../services/metrics');

const router = express.Router();

router.get('/', (req, res) => {
  const users = db
    .prepare('SELECT id, name, email, city, total_points, created_at FROM users ORDER BY id ASC')
    .all();
  res.json(users);
});

router.get('/leaderboard/top', (req, res) => {
  const limit = Number(req.query.limit || 10);
  res.json(getLeaderboard(limit));
});

router.get('/:id', (req, res) => {
  const user = db
    .prepare('SELECT id, name, email, city, total_points, created_at FROM users WHERE id = ?')
    .get(req.params.id);

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  return res.json(user);
});

router.post('/', (req, res) => {
  const { name, email, city = '' } = req.body;

  if (!name || !email) {
    return res.status(400).json({ message: 'name and email are required' });
  }

  try {
    const result = db
      .prepare('INSERT INTO users (name, email, city) VALUES (?, ?, ?)')
      .run(name, email, city);

    const created = db
      .prepare('SELECT id, name, email, city, total_points, created_at FROM users WHERE id = ?')
      .get(result.lastInsertRowid);

    return res.status(201).json(created);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ message: 'User with this email already exists' });
    }

    return res.status(500).json({ message: 'Failed to create user' });
  }
});

router.put('/:id', (req, res) => {
  const current = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!current) {
    return res.status(404).json({ message: 'User not found' });
  }

  const { name, email, city = '' } = req.body;

  if (!name || !email) {
    return res.status(400).json({ message: 'name and email are required' });
  }

  try {
    db.prepare('UPDATE users SET name = ?, email = ?, city = ? WHERE id = ?').run(
      name,
      email,
      city,
      req.params.id
    );

    const updated = db
      .prepare('SELECT id, name, email, city, total_points, created_at FROM users WHERE id = ?')
      .get(req.params.id);

    return res.json(updated);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ message: 'User with this email already exists' });
    }

    return res.status(500).json({ message: 'Failed to update user' });
  }
});

router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);

  if (result.changes === 0) {
    return res.status(404).json({ message: 'User not found' });
  }

  return res.status(204).send();
});

router.get('/:id/contribution', (req, res) => {
  const user = db.prepare('SELECT id, name, total_points FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const contribution = getUserContribution(req.params.id);

  return res.json({
    user,
    ...contribution,
  });
});

router.get('/:id/achievements', (req, res) => {
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const achievements = db
    .prepare(
      `
      SELECT a.id, a.key, a.title, a.description, a.condition_type, a.condition_value, a.reward_points, ua.awarded_at
      FROM user_achievements ua
      JOIN achievements a ON a.id = ua.achievement_id
      WHERE ua.user_id = ?
      ORDER BY ua.awarded_at DESC
      `
    )
    .all(req.params.id);

  return res.json(achievements);
});

module.exports = router;