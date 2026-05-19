import express from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
export const apiRouter = express.Router();

// GET /api/home/summary
apiRouter.get('/home/summary', async (req, res, next) => {
  try {
    const [categoriesCount, coursesCount, sessionsCount, locationsCount] =
      await Promise.all([
        prisma.trainingCategory.count(),
        prisma.course.count(),
        prisma.courseSession.count({ where: { is_published: true } }),
        prisma.locationCity.count({ where: { is_active: true } }),
      ]);

    const featuredCategories = await prisma.trainingCategory.findMany({
      take: 6,
      orderBy: { id: 'asc' },
    });

    const popularCities = await prisma.locationCity.findMany({
      where: { is_active: true },
      include: { country: true },
      take: 8,
    });

    const trainers = await prisma.trainer.findMany({ take: 8 });

    res.json({
      stats: {
        categoriesCount,
        coursesCount,
        sessionsCount,
        locationsCount,
      },
      featuredCategories,
      popularCities,
      trainers,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/categories
apiRouter.get('/categories', async (req, res, next) => {
  try {
    const categories = await prisma.trainingCategory.findMany({
      orderBy: { name_ar: 'asc' },
      include: {
        _count: {
          select: {
            courses: {
              where: { sessions: { some: { is_published: true } } },
            },
          },
        },
      },
    });

    const mapped = categories.map((c) => ({
      ...c,
      activeSessionsCount: c._count.courses,
    }));

    res.json(mapped);
  } catch (err) {
    next(err);
  }
});

// GET /api/categories/:slug/courses
apiRouter.get('/categories/:slug/courses', async (req, res, next) => {
  try {
    const { slug } = req.params;
    const {
      mode,
      countryCode,
      cityId,
      month,
      year,
      minDuration,
      maxDuration,
    } = req.query;

    const category = await prisma.trainingCategory.findUnique({
      where: { slug },
    });
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const sessionsWhere = {
      is_published: true,
      ...(mode && { delivery_mode: mode }),
      ...(month && { month: Number(month) }),
      ...(year && { year: Number(year) }),
      ...(cityId && { city_id: Number(cityId) }),
      ...(countryCode && {
        city: { country: { code: countryCode } },
      }),
    };

    const courses = await prisma.course.findMany({
      where: {
        category_id: category.id,
        ...(minDuration && { duration_days: { gte: Number(minDuration) } }),
        ...(maxDuration && { duration_days: { lte: Number(maxDuration) } }),
      },
      include: {
        category: true,
        sessions: {
          where: sessionsWhere,
          include: { city: { include: { country: true } } },
          orderBy: { start_date: 'asc' },
        },
      },
    });

    res.json({ category, courses });
  } catch (err) {
    next(err);
  }
});

// GET /api/courses/:slug
apiRouter.get('/courses/:slug', async (req, res, next) => {
  try {
    const { slug } = req.params;
    const course = await prisma.course.findUnique({
      where: { slug },
      include: {
        category: true,
        trainers: { include: { trainer: true } },
        sessions: {
          where: { is_published: true },
          include: { city: { include: { country: true } } },
          orderBy: { start_date: 'asc' },
        },
      },
    });
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const mappedCourse = {
      ...course,
      trainers: course.trainers.map((ct) => ct.trainer),
    };

    res.json(mappedCourse);
  } catch (err) {
    next(err);
  }
});

// GET /api/locations/countries
apiRouter.get('/locations/countries', async (req, res, next) => {
  try {
    const countries = await prisma.locationCountry.findMany({
      orderBy: { name_ar: 'asc' },
      include: {
        cities: {
          where: { is_active: true },
          orderBy: { name_ar: 'asc' },
        },
      },
    });
    res.json(countries);
  } catch (err) {
    next(err);
  }
});

// GET /api/locations/cities
apiRouter.get('/locations/cities', async (req, res, next) => {
  try {
    const { countryCode } = req.query;
    const cities = await prisma.locationCity.findMany({
      where: {
        is_active: true,
        ...(countryCode && { country: { code: countryCode } }),
      },
      include: { country: true },
      orderBy: { name_ar: 'asc' },
    });
    res.json(cities);
  } catch (err) {
    next(err);
  }
});

// GET /api/sessions/search
apiRouter.get('/sessions/search', async (req, res, next) => {
  try {
    const {
      categorySlug,
      countryCode,
      cityId,
      month,
      year,
      mode,
      page = 1,
      pageSize = 20,
    } = req.query;

    const skip = (Number(page) - 1) * Number(pageSize);
    const take = Number(pageSize);

    const where = {
      is_published: true,
      ...(mode && { delivery_mode: mode }),
      ...(month && { month: Number(month) }),
      ...(year && { year: Number(year) }),
      ...(cityId && { city_id: Number(cityId) }),
      ...(countryCode && { city: { country: { code: countryCode } } }),
      ...(categorySlug && {
        course: { category: { slug: categorySlug } },
      }),
    };

    const [items, total] = await Promise.all([
      prisma.courseSession.findMany({
        where,
        include: {
          course: true,
          city: { include: { country: true } },
        },
        orderBy: { start_date: 'asc' },
        skip,
        take,
      }),
      prisma.courseSession.count({ where }),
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

// POST /api/registrations
apiRouter.post('/registrations', async (req, res, next) => {
  try {
    const {
      session_id,
      full_name,
      job_title,
      phone,
      email,
      country_ar,
      company_name,
      notes,
      agree_terms,
    } = req.body;

    if (!session_id || !full_name || !phone || !email || !agree_terms) {
      return res
        .status(400)
        .json({ message: 'Missing required registration fields' });
    }

    const registration = await prisma.courseRegistration.create({
      data: {
        session_id,
        full_name,
        job_title,
        phone,
        email,
        country_ar,
        company_name,
        notes,
        agree_terms,
      },
    });

    res.status(201).json(registration);
  } catch (err) {
    next(err);
  }
});

// POST /api/corporate-requests
apiRouter.post('/corporate-requests', async (req, res, next) => {
  try {
    const {
      company_name,
      contact_name,
      job_title,
      email,
      phone,
      country_ar,
      city_ar,
      preferred_delivery_mode,
      topic_ar,
      message_ar,
    } = req.body;

    if (!company_name || !contact_name || !email || !phone || !topic_ar) {
      return res
        .status(400)
        .json({ message: 'Missing required corporate request fields' });
    }

    const request = await prisma.corporateRequest.create({
      data: {
        company_name,
        contact_name,
        job_title,
        email,
        phone,
        country_ar,
        city_ar,
        preferred_delivery_mode,
        topic_ar,
        message_ar,
      },
    });

    res.status(201).json(request);
  } catch (err) {
    next(err);
  }
});


