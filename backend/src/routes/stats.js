const express = require('express');
const { getOverviewStats } = require('../services/metrics');

const router = express.Router();

router.get('/overview', (req, res) => {
  res.json(getOverviewStats());
});

module.exports = router;