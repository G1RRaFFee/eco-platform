const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const rows = db
    .prepare(
      'SELECT id, key, title, description, condition_type, condition_value, reward_points FROM achievements ORDER BY id ASC'
    )
    .all();

  res.json(rows);
});

module.exports = router;