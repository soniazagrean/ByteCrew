const { PrismaClient } = require('@prisma/client');
const { createHash } = require('node:crypto');
const { hash } = require('bcryptjs');

const prisma = new PrismaClient();

function id(key) {
    const value = createHash('sha256')
        .update(`bytecrew-demo-v1:${key}`)
        .digest('hex');

    return [
        value.slice(0, 8),
        value.slice(8, 12),
        `4${value.slice(13, 16)}`,
        `8${value.slice(17, 20)}`,
        value.slice(20, 32),
    ].join('-');
}

function validateEnvironment() {
    if (process.env.SEED_DEMO !== '1') {
        throw new Error('Set SEED_DEMO=1 explicitly before running the seed.');
    }

    if (process.env.NODE_ENV === 'production') {
        throw new Error('Demo seeding is disabled in production.');
    }

    const url = new URL(process.env.DATABASE_URL || '');

    if (
        !['localhost', '127.0.0.1'].includes(url.hostname) ||
        url.pathname !== '/studentapp_demo'
    ) {
        throw new Error('Seed is restricted to the local studentapp_demo database.');
    }

    for (const name of ['DEMO_STUDENT_PASSWORD', 'DEMO_ADMIN_PASSWORD']) {
        const password = process.env[name];

        if (!password || password.length < 12 ||
            Buffer.byteLength(password, 'utf8') > 72) {
            throw new Error(`${name} must contain 12 to 72 bytes.`);
        }
    }

    if (process.env.DEMO_STUDENT_PASSWORD === process.env.DEMO_ADMIN_PASSWORD) {
        throw new Error('Use different student and administrator passwords.');
    }
}

async function main() {
    validateEnvironment();

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;

    const relativeDate = (days) =>
        new Date(now.getTime() + days * 86_400_000);

    const monthDate = (daysAgo) =>
        new Date(Date.UTC(
            year,
            month - 1,
            Math.max(1, now.getUTCDate() - daysAgo),
        ));

    const studentHash = await hash(process.env.DEMO_STUDENT_PASSWORD, 12);
    const adminHash = await hash(process.env.DEMO_ADMIN_PASSWORD, 12);

    const studentA = id('student-a');
    const studentB = id('student-b');
    const admin = id('admin');

    const users = [
        {
            id: studentA,
            email: 'bytecrew.demo.student1@stud.ubbcluj.ro',
            passwordHash: studentHash,
            role: 'student',
            faculty: 'FMI',
            studyYear: 3,
            specialization: 'Informatica',
            emailVerifiedAt: now,
        },
        {
            id: studentB,
            email: 'bytecrew.demo.student2@stud.ubbcluj.ro',
            passwordHash: studentHash,
            role: 'student',
            faculty: 'FMI',
            studyYear: 2,
            specialization: 'Informatica',
            emailVerifiedAt: now,
        },
        {
            id: admin,
            email: 'bytecrew.demo.admin@stud.ubbcluj.ro',
            passwordHash: adminHash,
            role: 'admin',
            emailVerifiedAt: now,
        },
    ];

    const created = {};

    await prisma.$transaction(async (tx) => {
        async function add(name, model, rows) {
            const result = await model.createMany({
                data: rows,
                skipDuplicates: true,
            });

            created[name] = result.count;
        }

        for (const user of users) {
            const existing = await tx.user.findFirst({
                where: {
                    OR: [
                        { id: user.id },
                        { email: user.email },
                    ],
                },
            });

            if (existing && (
                existing.id !== user.id ||
                existing.email !== user.email ||
                existing.role !== user.role
            )) {
                throw new Error('Demo user conflicts with an existing account.');
            }
        }

        await add('users', tx.user, users);

        await add('settings', tx.userSettings, [
            { userId: studentA, language: 'ro', theme: 'light' },
            { userId: studentB, language: 'en', theme: 'dark' },
        ]);

        await add('notificationPreferences', tx.notificationPreference, [
            { id: id('preference-a'), userId: studentA },
            { id: id('preference-b'), userId: studentB },
        ]);

        const expenses = [
            [studentA, 25.50, 'Food', 'Lunch at campus', 0],
            [studentA, 80, 'Transport', 'Monthly bus pass', 1],
            [studentA, 120, 'Education', 'Course books', 2],
            [studentA, 42, 'Food', 'Groceries', 3],
            [studentA, 65, 'Entertainment', 'Cinema', 4],
            [studentA, 19.90, 'Food', 'Coffee and breakfast', 5],
            [studentA, 150, 'Other', 'Phone subscription', 6],
            [studentA, 45, 'Education', 'Laboratory supplies', 7],
            [studentB, 32, 'Food', 'Lunch', 0],
            [studentB, 90, 'Transport', 'Travel pass', 1],
            [studentB, 50, 'Education', 'Study materials', 2],
            [studentB, 27, 'Entertainment', 'Museum', 3],
        ].map(([userId, amount, category, note, days], index) => ({
            id: id(`expense-${index}`),
            userId,
            amount,
            category,
            note,
            date: monthDate(days),
        }));

        await add('expenses', tx.expense, expenses);

        await add('monthlyBudgets', tx.monthlyBudget, [
            {
                id: id(`budget-a-${year}-${month}`),
                userId: studentA,
                year,
                month,
                limitAmount: 1200,
            },
            {
                id: id(`budget-b-${year}-${month}`),
                userId: studentB,
                year,
                month,
                limitAmount: 900,
            },
        ]);

        await add('gpaSemesters', tx.gpaSemester, [
            {
                id: id('gpa-a-1'),
                userId: studentA,
                studyYear: 3,
                semester: 1,
                entries: [
                    { course: 'Databases', grade: 9, ects: 5 },
                    { course: 'Software Engineering', grade: 10, ects: 6 },
                    { course: 'Computer Networks', grade: 8, ects: 4 },
                ],
                gpa: 137 / 15,
                totalCredits: 15,
                earnedCredits: 15,
            },
            {
                id: id('gpa-b-1'),
                userId: studentB,
                studyYear: 2,
                semester: 1,
                entries: [
                    { course: 'Algorithms', grade: 10, ects: 6 },
                    { course: 'Web Programming', grade: 8, ects: 6 },
                ],
                gpa: 9,
                totalCredits: 12,
                earnedCredits: 12,
            },
        ]);

        const announcementTitles = [
            'Scholarship application period',
            'Exam preparation resources',
            'Student internship opportunities',
            'Academic calendar reminder',
            'Programming workshop registration',
        ];

        const announcements = announcementTitles.map((title, index) => ({
            id: id(`announcement-${index}`),
            title: `[DEMO] ${title}`,
            description: 'Fictional announcement for the ByteCrew demonstration.',
            url: `https://www.cs.ubbcluj.ro/anunturi/anunturi-studenti/#bytecrew-demo-${index}`,
            faculty: 'FMI',
            source: 'ByteCrew demo',
            publishedAt: relativeDate(-index),
            contentHash: createHash('sha256').update(title).digest('hex'),
        }));

        await add('announcements', tx.announcement, announcements);

        await add('announcementBookmarks', tx.announcementBookmark, [
            { userId: studentA, announcementId: announcements[0].id },
            { userId: studentA, announcementId: announcements[2].id },
            { userId: studentB, announcementId: announcements[4].id },
        ]);

        const discountData = [
            ['Student lunch discount', 'Demo Campus Cafe', 'FOOD', 15],
            ['Computer accessories offer', 'Demo Tech Store', 'TECH', 10],
            ['Bookshop student offer', 'Demo Bookshop', 'BOOKS', 20],
            ['Cinema student ticket', 'Demo Cinema', 'ENTERTAINMENT', 25],
            ['Gym membership offer', 'Demo Fitness Center', 'FITNESS', 15],
        ];

        await add('discounts', tx.discount,
            discountData.map(([title, partner, category, percentage], index) => ({
                id: id(`discount-${index}`),
                title: `[DEMO] ${title}`,
                partner,
                category,
                percentage,
                promoCode: `DEMO${percentage}`,
                location: 'Cluj-Napoca',
                expiresAt: relativeDate(60),
            })),
        );

        const eventData = [
            ['ByteCrew Hackathon', 'HACKATHON', 3],
            ['Backend Development Workshop', 'WORKSHOP', 5],
            ['Student Networking Evening', 'SOCIAL_GATHERING', 7],
            ['AI and Technology Conference', 'CONFERENCE', 10],
            ['Academic Career Fair', 'EVENT', 14],
            ['Database Design Workshop', 'WORKSHOP', 21],
            ['Student Project Showcase', 'EVENT', 28],
            ['Game Development Meetup', 'SOCIAL_GATHERING', 30],
        ];

        const events = eventData.map(([title, type, days], index) => ({
            id: id(`event-${index}`),
            title: `[DEMO] ${title}`,
            description: 'Fictional event created for the ByteCrew demonstration.',
            type,
            organizer: 'ByteCrew Demo Team',
            location: 'Cluj-Napoca',
            startsAt: relativeDate(days),
            endsAt: new Date(relativeDate(days).getTime() + 7200000),
            status: index < 6 ? 'APPROVED' : 'PENDING',
            submittedById: index < 6 ? studentA : studentB,
            reviewedById: index < 6 ? admin : null,
            reviewedAt: index < 6 ? now : null,
        }));

        await add('events', tx.event, events);

        await add('eventRsvps', tx.eventRsvp, [
            { eventId: events[0].id, userId: studentA, status: 'GOING' },
            { eventId: events[0].id, userId: studentB, status: 'GOING' },
            { eventId: events[1].id, userId: studentA, status: 'INTERESTED' },
            { eventId: events[2].id, userId: studentB, status: 'INTERESTED' },
        ]);

        const conversationId = id('conversation-a');

        await add('chatConversations', tx.chatConversation, [
            {
                id: conversationId,
                userId: studentA,
                title: 'Database exam preparation',
                faculty: 'FMI',
                specialization: 'Informatica',
                studyYear: 3,
                course: 'Databases',
            },
        ]);

        await add('chatMessages', tx.chatMessage, [
            {
                id: id('message-1'),
                conversationId,
                role: 'user',
                content: 'What is database normalization?',
                createdAt: relativeDate(-1),
            },
            {
                id: id('message-2'),
                conversationId,
                role: 'assistant',
                content: 'Normalization organizes relational data to reduce redundancy and improve consistency.',
                createdAt: new Date(relativeDate(-1).getTime() + 1000),
            },
        ]);

        await add('notifications', tx.notification, [
            {
                id: id('notification-1'),
                userId: studentA,
                type: 'NEW_EVENT',
                title: 'New campus event',
                body: 'A new demo hackathon is available.',
                entityType: 'event',
                entityId: events[0].id,
            },
            {
                id: id('notification-2'),
                userId: studentA,
                type: 'NEW_DISCOUNT',
                title: 'New student discount',
                body: 'A demonstration student offer is available.',
                entityType: 'discount',
                entityId: id('discount-0'),
            },
            {
                id: id('notification-3'),
                userId: studentA,
                type: 'SYSTEM',
                title: 'Welcome to ByteCrew',
                body: 'Your demonstration account is ready.',
                isRead: true,
                readAt: now,
            },
            {
                id: id('notification-4'),
                userId: studentB,
                type: 'NEW_ANNOUNCEMENT',
                title: 'New announcement available',
                body: 'Check the demonstration announcements feed.',
                entityType: 'announcement',
                entityId: announcements[0].id,
            },
        ]);
    }, {
        timeout: 30_000,
    });

    console.log('Demo seed completed successfully.');
    console.table(created);

    console.log('Demo accounts:');

    for (const user of users) {
        console.log(`${user.role}: ${user.email}`);
    }

    console.log('Passwords are supplied through environment variables.');
    console.log('Existing demo records were preserved.');
}

main()
    .catch((error) => {
        console.error('Demo seed failed:', error.message);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
