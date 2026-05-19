import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Countries & cities
  const countriesData = [
    {
      code: 'TR',
      name_ar: 'تركيا',
      cities: [{ name_ar: 'إسطنبول' }],
    },
    {
      code: 'AE',
      name_ar: 'الإمارات العربية المتحدة',
      cities: [{ name_ar: 'دبي' }, { name_ar: 'أبوظبي' }],
    },
    {
      code: 'SA',
      name_ar: 'المملكة العربية السعودية',
      cities: [
        { name_ar: 'الرياض' },
        { name_ar: 'جدة' },
        { name_ar: 'الدمام' },
      ],
    },
    {
      code: 'EG',
      name_ar: 'مصر',
      cities: [
        { name_ar: 'القاهرة' },
        { name_ar: 'الإسكندرية' },
        { name_ar: 'شرم الشيخ' },
      ],
    },
    {
      code: 'MA',
      name_ar: 'المغرب',
      cities: [{ name_ar: 'الدار البيضاء' }],
    },
    {
      code: 'BH',
      name_ar: 'البحرين',
      cities: [{ name_ar: 'المنامة' }],
    },
    {
      code: 'OM',
      name_ar: 'عُمان',
      cities: [{ name_ar: 'مسقط' }],
    },
    {
      code: 'JO',
      name_ar: 'الأردن',
      cities: [{ name_ar: 'عمّان' }],
    },
    {
      code: 'ES',
      name_ar: 'إسبانيا',
      cities: [{ name_ar: 'مدريد' }, { name_ar: 'برشلونة' }],
    },
    {
      code: 'NL',
      name_ar: 'هولندا',
      cities: [{ name_ar: 'أمستردام' }],
    },
    {
      code: 'GB',
      name_ar: 'المملكة المتحدة',
      cities: [{ name_ar: 'لندن' }],
    },
    {
      code: 'DE',
      name_ar: 'ألمانيا',
      cities: [{ name_ar: 'فرانكفورت' }],
    },
  ];

  const countries = {};
  const cities = {};

  for (const country of countriesData) {
    const createdCountry = await prisma.locationCountry.create({
      data: {
        code: country.code,
        name_ar: country.name_ar,
        cities: {
          create: country.cities.map((c) => ({
            name_ar: c.name_ar,
            is_active: true,
          })),
        },
      },
      include: { cities: true },
    });
    countries[country.code] = createdCountry;
    createdCountry.cities.forEach((city) => {
      cities[city.name_ar] = city;
    });
  }

  // Training categories
  const categoryNames = [
    'الإدارة والقيادة',
    'الموارد البشرية',
    'المالية والمحاسبة',
    'تقنية المعلومات والأمن السيبراني',
    'السلامة والصحة المهنية',
    'إدارة الجودة والتميز المؤسسي',
    'المكتبات وإدارة المعرفة',
    'الطيران والخدمات الأرضية',
    'المبيعات وخدمة العملاء',
    'التسويق الرقمي',
    'المشتريات وسلاسل الإمداد',
    'القانون والعقود',
    'التطوير المهني والمهارات الشخصية',
  ];

  const categories = [];
  for (let i = 0; i < categoryNames.length; i++) {
    const slug = `cat-${i + 1}`;
    const cat = await prisma.trainingCategory.create({
      data: {
        slug,
        name_ar: categoryNames[i],
        description_ar:
          'برامج تدريبية متخصصة مصممة لتطوير المهارات العملية والتطبيقية في هذا المجال.',
      },
    });
    categories.push(cat);
  }

  // Trainers
  const trainerAvatars = [
    'https://images.pexels.com/photos/1181686/pexels-photo-1181686.jpeg',
    'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg',
    'https://images.pexels.com/photos/1181579/pexels-photo-1181579.jpeg',
    'https://images.pexels.com/photos/1181519/pexels-photo-1181519.jpeg',
    'https://images.pexels.com/photos/1181355/pexels-photo-1181355.jpeg',
    'https://images.pexels.com/photos/1181469/pexels-photo-1181469.jpeg',
  ];

  const trainers = [];
  for (let i = 0; i < trainerAvatars.length; i++) {
    const t = await prisma.trainer.create({
      data: {
        name_ar: `المدرب ${i + 1}`,
        title_ar: 'خبير تدريب معتمد',
        bio_ar:
          'خبرة واسعة في تصميم وتقديم البرامج التدريبية للشركات والأفراد في عدة دول.',
        avatar_url: trainerAvatars[i],
      },
    });
    trainers.push(t);
  }

  // Courses
  const deliveryModeOptions = ['online', 'in_person', 'in_company'];
  const courses = [];

  let courseIndex = 1;
  for (const category of categories) {
    const perCategory = 3 + (category.id % 4); // between 3 and 6
    for (let i = 0; i < perCategory; i++) {
      const dur = 3 + ((courseIndex + i) % 4); // 3-6 days
      const slug = `course-${courseIndex}`;
      const course = await prisma.course.create({
        data: {
          category_id: category.id,
          slug,
          title_ar: `${category.name_ar} - برنامج ${courseIndex}`,
          short_desc_ar:
            'دورة تفاعلية تركز على التطبيقات العملية وأفضل الممارسات.',
          long_desc_ar:
            'يتناول هذا البرنامج التدريبي أحدث المفاهيم والأدوات العملية في هذا المجال، مع أمثلة واقعية وتمارين تطبيقية تساعد المشاركين على نقل المعرفة إلى بيئة العمل.',
          duration_days: dur,
          delivery_modes: deliveryModeOptions.join(','),
        },
      });
      courses.push(course);
      courseIndex++;
    }
  }

  // Course-Trainer assignments
  for (const course of courses) {
    const assigned = new Set();
    const trainersPerCourse = 1 + (course.id % 3);
    for (let i = 0; i < trainersPerCourse; i++) {
      const trainer = trainers[(course.id + i) % trainers.length];
      if (assigned.has(trainer.id)) continue;
      await prisma.courseTrainer.create({
        data: {
          course_id: course.id,
          trainer_id: trainer.id,
        },
      });
      assigned.add(trainer.id);
    }
  }

  // Sessions: generate 100+ across cities and months
  const now = new Date();
  const currentYear = now.getFullYear();
  const sessions = [];

  const allCities = Object.values(cities);

  let sessionCounter = 0;
  for (const course of courses) {
    const sessionsPerCourse = 2 + (course.id % 3); // 2-4 sessions
    for (let i = 0; i < sessionsPerCourse; i++) {
      const city = allCities[(course.id + i * 3) % allCities.length];
      const monthOffset = (sessionCounter % 6) + 1; // next 6 months
      const startMonth = ((now.getMonth() + monthOffset) % 12) + 1;
      const year =
        now.getMonth() + monthOffset >= 12 ? currentYear + 1 : currentYear;
      const startDate = new Date(year, startMonth - 1, 5 + (sessionCounter % 20));
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + course.duration_days - 1);

      const mode =
        deliveryModeOptions[(course.id + i + sessionCounter) % deliveryModeOptions.length];

      const session = await prisma.courseSession.create({
        data: {
          course_id: course.id,
          city_id: city.id,
          start_date: startDate,
          end_date: endDate,
          year,
          month: startMonth,
          delivery_mode: mode,
          is_published: true,
          seats_limit: 12 + (sessionCounter % 10),
        },
      });

      sessions.push(session);
      sessionCounter++;
    }
  }

  console.log(`Created ${sessions.length} sessions`);

  // Fake registrations
  const fakeNames = [
    'محمد العتيبي',
    'أحمد القحطاني',
    'سارة الأنصاري',
    'نورة الشمري',
    'خالد الدوسري',
    'عبدالله المطيري',
    'منى الزهراني',
    'يوسف الحربي',
    'فاطمة السبيعي',
    'رائد العمري',
    'إيمان العبدالله',
    'أبو بكر حسن',
  ];

  for (let i = 0; i < 15; i++) {
    const session = sessions[i % sessions.length];
    await prisma.courseRegistration.create({
      data: {
        session_id: session.id,
        full_name: fakeNames[i % fakeNames.length],
        job_title: 'موظف تطوير أعمال',
        phone: '+9665' + String(10000000 + i),
        email: `user${i + 1}@example.com`,
        country_ar: 'المملكة العربية السعودية',
        company_name: 'شركة تجريبية للتدريب',
        notes: i % 3 === 0 ? 'يرجى إرسال جدول الدورات المفصل.' : null,
        agree_terms: true,
      },
    });
  }

  // Fake corporate requests
  for (let i = 0; i < 8; i++) {
    await prisma.corporateRequest.create({
      data: {
        company_name: `شركة تدريب ${i + 1}`,
        contact_name: fakeNames[(i * 2) % fakeNames.length],
        job_title: 'مدير الموارد البشرية',
        email: `corp${i + 1}@example.com`,
        phone: '+9715' + String(20000000 + i),
        country_ar: i % 2 === 0 ? 'الإمارات العربية المتحدة' : 'المملكة العربية السعودية',
        city_ar: i % 2 === 0 ? 'دبي' : 'الرياض',
        preferred_delivery_mode:
          i % 3 === 0 ? 'in_company' : i % 3 === 1 ? 'online' : 'in_person',
        topic_ar: 'برنامج تطوير القيادات المتوسطة',
        message_ar:
          'نبحث عن برنامج تدريبي مخصص لفريق الإدارة المتوسطة لدينا لمدة ٣ أيام مع تركيز على الجوانب التطبيقية.',
      },
    });
  }

  // Admin user
  const passwordHash = await bcrypt.hash('Admin123!', 10);
  await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      name: 'Platform Admin',
      email: 'admin@example.com',
      password_hash: passwordHash,
      role: 'admin',
      is_active: true,
    },
  });

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


