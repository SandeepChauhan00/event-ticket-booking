const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { createUserRepository } = require('./repositories/userRepository');
const { createAuthService } = require('./services/authService');
const { createAuthController } = require('./controllers/authController');
const { createAuthRoutes } = require('./routes/authRoutes');
const { errorHandler, httpError } = require('./middleware/errorHandler');
const { createEventRepository } = require('./repositories/eventRepository');
const { createEventService } = require('./services/eventService');
const { createEventController } = require('./controllers/eventController');
const { createEventRoutes } = require('./routes/eventRoutes');
const { createBookingRepository } = require('./repositories/bookingRepository');
const { createBookingService } = require('./services/bookingService');
const { createBookingController } = require('./controllers/bookingController');
const { createBookingRoutes } = require('./routes/bookingRoutes');

function createApp(db) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json());
  const authController = createAuthController(createAuthService(createUserRepository(db)));
  app.use('/api/auth', createAuthRoutes(authController));
  app.use('/api/events', createEventRoutes(createEventController(createEventService(createEventRepository(db)))));
  app.use('/api', createBookingRoutes(createBookingController(createBookingService(createBookingRepository(db)))));
  app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));
  app.use((req,res,next)=>next(httpError(404,'NOT_FOUND','Route not found.')));
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
