import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, adminOnly } from '../security/authMiddleware.js';

const prisma = new PrismaClient();
export const adminRouter = express.Router();

// POST /api/admin/login
adminRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      {
        sub: user.id,
        role: user.role,
        email: user.email,
      },
      process.env.JWT_SECRET || 'dev-secret',
      { expiresIn: '8h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Protected routes from here
adminRouter.use(authMiddleware, adminOnly);

// Simple dashboard stats
adminRouter.get('/dashboard/summary', async (req, res, next) => {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const [
      categories,
      courses,
      sessions,
      registrationsLast30,
      corporateLast30,
      latestRegistrations,
      latestCorporate,
    ] = await Promise.all([
      prisma.trainingCategory.count(),
      prisma.course.count(),
      prisma.courseSession.count({ where: { is_published: true } }),
      prisma.courseRegistration.count({ where: { created_at: { gte: since } } }),
      prisma.corporateRequest.count({ where: { created_at: { gte: since } } }),
      prisma.courseRegistration.findMany({
        orderBy: { created_at: 'desc' },
        take: 5,
        include: {
          session: {
            include: {
              course: true,
              city: { include: { country: true } },
            },
          },
        },
      }),
      prisma.corporateRequest.findMany({
        orderBy: { created_at: 'desc' },
        take: 5,
      }),
    ]);

    res.json({
      stats: {
        categories,
        courses,
        publishedSessions: sessions,
        registrationsLast30,
        corporateLast30,
      },
      latestRegistrations,
      latestCorporate,
    });
  } catch (err) {
    next(err);
  }
});

// Generic CRUD helpers
const crudRouter = (modelName, options = {}) => {
  const router = express.Router();
  const { include, where } = options;

  router.get('/', async (req, res, next) => {
    try {
      const items = await prisma[modelName].findMany({ include, where });
      res.json(items);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const item = await prisma[modelName].findUnique({ where: { id }, include });
      if (!item) return res.status(404).json({ message: 'Not found' });
      res.json(item);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const item = await prisma[modelName].create({ data: req.body });
      res.status(201).json(item);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const item = await prisma[modelName].update({
        where: { id },
        data: req.body,
      });
      res.json(item);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      await prisma[modelName].delete({ where: { id } });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
};

adminRouter.use('/categories', crudRouter('trainingCategory'));
adminRouter.use('/countries', crudRouter('locationCountry'));
adminRouter.use('/cities', crudRouter('locationCity'));
adminRouter.use('/courses', crudRouter('course'));
adminRouter.use('/sessions', crudRouter('courseSession'));
adminRouter.use('/trainers', crudRouter('trainer'));

// Registrations listing
adminRouter.get('/registrations', async (req, res, next) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);
    const take = Number(pageSize);

    const [items, total] = await Promise.all([
      prisma.courseRegistration.findMany({
        orderBy: { created_at: 'desc' },
        skip,
        take,
        include: {
          session: {
            include: {
              course: true,
              city: { include: { country: true } },
            },
          },
        },
      }),
      prisma.courseRegistration.count(),
    ]);

    res.json({
      items,
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Corporate requests listing
adminRouter.get('/corporate-requests', async (req, res, next) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);
    const take = Number(pageSize);

    const [items, total] = await Promise.all([
      prisma.corporateRequest.findMany({
        orderBy: { created_at: 'desc' },
        skip,
        take,
      }),
      prisma.corporateRequest.count(),
    ]);

    res.json({
      items,
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
      },
    });
  } catch (err) {
    next(err);
  }
});


