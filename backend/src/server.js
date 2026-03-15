const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('./db');

const wasteTypesRouter = require('./routes/wasteTypes');
const collectionPointsRouter = require('./routes/collectionPoints');
const usersRouter = require('./routes/users');
const reportsRouter = require('./routes/reports');
const achievementsRouter = require('./routes/achievements');
const statsRouter = require('./routes/stats');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/waste-types', wasteTypesRouter);
app.use('/api/collection-points', collectionPointsRouter);
app.use('/api/users', usersRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/achievements', achievementsRouter);
app.use('/api/stats', statsRouter);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: 'Internal server error' });
});

app.listen(port, () => {
  console.log(`Backend server is running on port ${port}`);
});