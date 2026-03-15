const express = require('express');
const db = require('../db');

const router = express.Router();

function hydratePoint(point) {
  const wasteTypes = db
    .prepare(
      `
      SELECT wt.id, wt.name, wt.description, wt.points_per_kg, wt.co2_reduction_per_kg
      FROM point_waste_types pwt
      JOIN waste_types wt ON wt.id = pwt.waste_type_id
      WHERE pwt.point_id = ?
      ORDER BY wt.id ASC
      `
    )
    .all(point.id);

  return {
    ...point,
    wasteTypes,
  };
}

router.get('/', (req, res) => {
  const { city, wasteTypeId, q } = req.query;

  let query = `
    SELECT DISTINCT cp.id, cp.name, cp.address, cp.city, cp.latitude, cp.longitude, cp.opening_hours, cp.contact_phone, cp.created_at
    FROM collection_points cp
    LEFT JOIN point_waste_types pwt ON pwt.point_id = cp.id
    WHERE 1 = 1
  `;
  const params = [];

  if (city) {
    query += ' AND LOWER(cp.city) = LOWER(?)';
    params.push(city);
  }

  if (wasteTypeId) {
    query += ' AND pwt.waste_type_id = ?';
    params.push(Number(wasteTypeId));
  }

  if (q) {
    query += ' AND (LOWER(cp.name) LIKE LOWER(?) OR LOWER(cp.address) LIKE LOWER(?))';
    params.push(`%${q}%`, `%${q}%`);
  }

  query += ' ORDER BY cp.id ASC';

  const rows = db.prepare(query).all(...params).map(hydratePoint);
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const point = db
    .prepare(
      'SELECT id, name, address, city, latitude, longitude, opening_hours, contact_phone, created_at FROM collection_points WHERE id = ?'
    )
    .get(req.params.id);

  if (!point) {
    return res.status(404).json({ message: 'Collection point not found' });
  }

  return res.json(hydratePoint(point));
});

router.post('/', (req, res) => {
  const {
    name,
    address,
    city,
    latitude = null,
    longitude = null,
    openingHours = '',
    contactPhone = '',
    wasteTypeIds = [],
  } = req.body;

  if (!name || !address || !city) {
    return res.status(400).json({ message: 'name, address, city are required' });
  }

  const insertPoint = db.prepare(
    `
    INSERT INTO collection_points (name, address, city, latitude, longitude, opening_hours, contact_phone)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `
  );

  const insertWasteType = db.prepare(
    `
    INSERT INTO point_waste_types (point_id, waste_type_id)
    VALUES (?, ?)
    `
  );

  const transaction = db.transaction(() => {
    const result = insertPoint.run(
      name,
      address,
      city,
      latitude,
      longitude,
      openingHours,
      contactPhone
    );

    const pointId = Number(result.lastInsertRowid);

    wasteTypeIds.forEach((wasteTypeId) => {
      insertWasteType.run(pointId, Number(wasteTypeId));
    });

    return pointId;
  });

  try {
    const pointId = transaction();
    const created = db
      .prepare(
        'SELECT id, name, address, city, latitude, longitude, opening_hours, contact_phone, created_at FROM collection_points WHERE id = ?'
      )
      .get(pointId);

    return res.status(201).json(hydratePoint(created));
  } catch (error) {
    return res.status(400).json({ message: 'Failed to create collection point. Check wasteTypeIds' });
  }
});

router.put('/:id', (req, res) => {
  const pointId = Number(req.params.id);
  const current = db.prepare('SELECT id FROM collection_points WHERE id = ?').get(pointId);

  if (!current) {
    return res.status(404).json({ message: 'Collection point not found' });
  }

  const {
    name,
    address,
    city,
    latitude = null,
    longitude = null,
    openingHours = '',
    contactPhone = '',
    wasteTypeIds = [],
  } = req.body;

  if (!name || !address || !city) {
    return res.status(400).json({ message: 'name, address, city are required' });
  }

  const transaction = db.transaction(() => {
    db.prepare(
      `
      UPDATE collection_points
      SET name = ?, address = ?, city = ?, latitude = ?, longitude = ?, opening_hours = ?, contact_phone = ?
      WHERE id = ?
      `
    ).run(name, address, city, latitude, longitude, openingHours, contactPhone, pointId);

    db.prepare('DELETE FROM point_waste_types WHERE point_id = ?').run(pointId);

    const insertWasteType = db.prepare('INSERT INTO point_waste_types (point_id, waste_type_id) VALUES (?, ?)');
    wasteTypeIds.forEach((wasteTypeId) => {
      insertWasteType.run(pointId, Number(wasteTypeId));
    });
  });

  try {
    transaction();
    const updated = db
      .prepare(
        'SELECT id, name, address, city, latitude, longitude, opening_hours, contact_phone, created_at FROM collection_points WHERE id = ?'
      )
      .get(pointId);

    return res.json(hydratePoint(updated));
  } catch (error) {
    return res.status(400).json({ message: 'Failed to update collection point. Check wasteTypeIds' });
  }
});

router.delete('/:id', (req, res) => {
  const pointId = Number(req.params.id);

  const inUse = db
    .prepare('SELECT COUNT(*) AS count FROM disposal_reports WHERE collection_point_id = ?')
    .get(pointId).count;

  if (inUse > 0) {
    return res.status(400).json({ message: 'Cannot delete point used in reports' });
  }

  const result = db.prepare('DELETE FROM collection_points WHERE id = ?').run(pointId);

  if (result.changes === 0) {
    return res.status(404).json({ message: 'Collection point not found' });
  }

  return res.status(204).send();
});

module.exports = router;