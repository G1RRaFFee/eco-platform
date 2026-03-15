const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT id, name, description, points_per_kg, co2_reduction_per_kg, created_at FROM waste_types ORDER BY id ASC')
    .all();
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const row = db
    .prepare('SELECT id, name, description, points_per_kg, co2_reduction_per_kg, created_at FROM waste_types WHERE id = ?')
    .get(req.params.id);

  if (!row) {
    return res.status(404).json({ message: 'Waste type not found' });
  }

  return res.json(row);
});

router.post('/', (req, res) => {
  const { name, description = '', pointsPerKg = 1, co2ReductionPerKg = 1 } = req.body;

  if (!name) {
    return res.status(400).json({ message: 'name is required' });
  }

  try {
    const result = db
      .prepare(
        `
        INSERT INTO waste_types (name, description, points_per_kg, co2_reduction_per_kg)
        VALUES (?, ?, ?, ?)
        `
      )
      .run(name, description, pointsPerKg, co2ReductionPerKg);

    const created = db
      .prepare('SELECT id, name, description, points_per_kg, co2_reduction_per_kg, created_at FROM waste_types WHERE id = ?')
      .get(result.lastInsertRowid);

    return res.status(201).json(created);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ message: 'Waste type with this name already exists' });
    }

    return res.status(500).json({ message: 'Failed to create waste type' });
  }
});

router.put('/:id', (req, res) => {
  const current = db.prepare('SELECT id FROM waste_types WHERE id = ?').get(req.params.id);
  if (!current) {
    return res.status(404).json({ message: 'Waste type not found' });
  }

  const { name, description = '', pointsPerKg = 1, co2ReductionPerKg = 1 } = req.body;

  if (!name) {
    return res.status(400).json({ message: 'name is required' });
  }

  try {
    db.prepare(
      `
      UPDATE waste_types
      SET name = ?, description = ?, points_per_kg = ?, co2_reduction_per_kg = ?
      WHERE id = ?
      `
    ).run(name, description, pointsPerKg, co2ReductionPerKg, req.params.id);

    const updated = db
      .prepare('SELECT id, name, description, points_per_kg, co2_reduction_per_kg, created_at FROM waste_types WHERE id = ?')
      .get(req.params.id);

    return res.json(updated);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ message: 'Waste type with this name already exists' });
    }

    return res.status(500).json({ message: 'Failed to update waste type' });
  }
});

router.delete('/:id', (req, res) => {
  const inUse = db
    .prepare('SELECT COUNT(*) AS count FROM disposal_reports WHERE waste_type_id = ?')
    .get(req.params.id).count;

  if (inUse > 0) {
    return res.status(400).json({ message: 'Cannot delete waste type used in reports' });
  }

  const result = db.prepare('DELETE FROM waste_types WHERE id = ?').run(req.params.id);

  if (result.changes === 0) {
    return res.status(404).json({ message: 'Waste type not found' });
  }

  return res.status(204).send();
});

module.exports = router;