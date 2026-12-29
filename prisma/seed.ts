import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is required to run db:seed');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Idempotent default settings (never overwrite edited settings)
  const defaultSettings: Array<{ key: string; value: object }> = [
    {
      key: 'site',
      value: {
        siteName: 'CITC Foundation',
        tagline: '[Placeholder: Empowering communities through education and opportunity]',
        email: 'contact@citcfoundation.com',
        phone: '[Placeholder: +91-00000-00000]',
        address: '[Placeholder: Registered office address]',
        socialLinks: [],
      },
    },
    {
      key: 'theme',
      value: {
        ink: '#14213D',
        leaf: '#1F6F4A',
        marigold: '#F2A900',
        mist: '#EEF4F1',
        white: '#FFFFFF',
      },
    },
    {
      key: 'header',
      value: {
        announcementEnabled: false,
        announcementText: '',
        stickyNavbar: false,
        primaryCtaLabel: 'Donate',
        primaryCtaPath: '/donate',
        secondaryCtaLabel: 'Volunteer',
        secondaryCtaPath: '/get-involved',
      },
    },
    {
      key: 'footer',
      value: {
        aboutText: '[Placeholder: Short description of CITC Foundation and its mission.]',
        copyrightLine: '© CITC Foundation. All rights reserved.',
        legalLinks: [
          { label: 'Privacy Policy', path: '/privacy' },
          { label: 'Terms of Use', path: '/terms' },
        ],
      },
    },
    {
      key: 'seo',
      value: {
        defaultTitle: 'CITC Foundation',
        defaultDescription: '[Placeholder: CITC Foundation NGO website]',
        analyticsId: '',
      },
    },
    {
      key: 'donate',
      value: {
        bankName: '[Placeholder: Bank Name]',
        accountName: 'CITC Foundation',
        accountNumber: '[Placeholder: Account Number]',
        ifscCode: '[Placeholder: IFSC Code]',
        upiId: '[Placeholder: citcfoundation@upi]',
        qrMediaId: null,
        taxNote: '[Placeholder: Tax exemption details to be added after verification.]',
      },
    },
    {
      key: 'maintenance',
      value: {
        enabled: false,
        message: 'We are currently updating our website. Please check back shortly.',
      },
    },
  ];

  for (const setting of defaultSettings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: {},
      create: { key: setting.key, value: setting.value },
    });
  }

  // Idempotent menus
  await prisma.menu.upsert({
    where: { key: 'header' },
    update: {},
    create: { key: 'header', name: 'Header Menu' },
  });
  await prisma.menu.upsert({
    where: { key: 'footer' },
    update: {},
    create: { key: 'footer', name: 'Footer Menu' },
  });

  // Idempotent default forms
  await prisma.form.upsert({
    where: { key: 'contact' },
    update: {},
    create: {
      key: 'contact',
      title: 'Contact Us',
      description: 'Send us a message and our team will respond shortly.',
      fields: [
        { name: 'name', label: 'Full Name', type: 'text', required: true },
        { name: 'email', label: 'Email Address', type: 'email', required: true },
        { name: 'phone', label: 'Phone Number', type: 'tel', required: false },
        { name: 'message', label: 'Message', type: 'textarea', required: true },
      ],
    },
  });

  await prisma.form.upsert({
    where: { key: 'volunteer' },
    update: {},
    create: {
      key: 'volunteer',
      title: 'Volunteer With Us',
      description: 'Share your skills and time with CITC Foundation.',
      fields: [
        { name: 'name', label: 'Full Name', type: 'text', required: true },
        { name: 'email', label: 'Email Address', type: 'email', required: true },
        { name: 'phone', label: 'Phone Number', type: 'tel', required: true },
        { name: 'interest', label: 'Area of Interest', type: 'text', required: true },
        { name: 'notes', label: 'How would you like to help?', type: 'textarea', required: false },
      ],
    },
  });

  // Idempotent default pages (never overwrite edited pages)
  const defaultPages = [
    {
      title: 'Home',
      slug: 'home',
      isHome: true,
      draftBlocks: [
        {
          id: 'home-hero',
          type: 'hero',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'spacious', alignment: 'left' },
          data: {
            heading: 'CITC Foundation',
            subheading:
              '[Placeholder: Empowering communities through education, skill development, and grassroots support.]',
            mediaId: null,
            primaryCta: { label: 'Support Our Work', url: '/donate' },
            secondaryCta: { label: 'Volunteer', url: '/get-involved' },
          },
        },
        {
          id: 'home-mission',
          type: 'rich_text',
          version: 1,
          hidden: false,
          settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
          data: {
            content:
              '<h2>Our Mission</h2><p>[Placeholder: Replace with official CITC Foundation mission statement and community focus.]</p>',
            maxWidth: 'narrow',
          },
        },
        {
          id: 'home-programs',
          type: 'programs_list',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Our Programs', limit: 6, showSummary: true },
        },
        {
          id: 'home-impact',
          type: 'impact_numbers',
          version: 1,
          hidden: false,
          settings: { background: 'ink', spacing: 'normal', alignment: 'left' },
          data: {
            heading: 'Community Reach',
            items: [
              { value: '[Placeholder]', label: 'Learners supported', note: 'Verified figure to be added' },
              { value: '[Placeholder]', label: 'Community workshops', note: 'Verified figure to be added' },
              { value: '[Placeholder]', label: 'Active volunteers', note: 'Verified figure to be added' },
            ],
          },
        },
        {
          id: 'home-cta',
          type: 'call_to_action',
          version: 1,
          hidden: false,
          settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
          data: {
            heading: 'Partner With Us',
            body: '[Placeholder: Join us as a volunteer, partner, or supporter.]',
            primaryCta: { label: 'Get Involved', url: '/get-involved' },
            secondaryCta: { label: 'Contact Us', url: '/contact' },
          },
        },
      ],
    },
    {
      title: 'About Us',
      slug: 'about',
      isHome: false,
      draftBlocks: [
        {
          id: 'about-story',
          type: 'rich_text',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: {
            content:
              '<h1>About CITC Foundation</h1><p>[Placeholder: Add official founding story, registration details, and vision.]</p>',
            maxWidth: 'narrow',
          },
        },
        {
          id: 'about-team',
          type: 'team',
          version: 1,
          hidden: false,
          settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Team & Trustees', group: 'ALL' },
        },
      ],
    },
    {
      title: 'Programs',
      slug: 'programs',
      isHome: false,
      draftBlocks: [
        {
          id: 'programs-list',
          type: 'programs_list',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Our Programs', limit: 24, showSummary: true },
        },
      ],
    },
    {
      title: 'News & Events',
      slug: 'news-events',
      isHome: false,
      draftBlocks: [
        {
          id: 'news-list',
          type: 'latest_news',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Latest News & Stories', categoryId: null, limit: 12 },
        },
        {
          id: 'events-list',
          type: 'upcoming_events',
          version: 1,
          hidden: false,
          settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Upcoming Events', limit: 12, includePast: true },
        },
      ],
    },
    {
      title: 'Get Involved',
      slug: 'get-involved',
      isHome: false,
      draftBlocks: [
        {
          id: 'volunteer-form',
          type: 'form',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: {
            formKey: 'volunteer',
            heading: 'Volunteer With CITC Foundation',
            intro: '[Placeholder: Share your interest and availability below.]',
          },
        },
      ],
    },
    {
      title: 'Donate',
      slug: 'donate',
      isHome: false,
      draftBlocks: [
        {
          id: 'donate-details',
          type: 'donate_details',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: {
            heading: 'Support Our Work',
            intro: '[Placeholder: Your contribution supports our community initiatives.]',
            showBank: true,
            showUpi: true,
            showQr: true,
            note: '',
          },
        },
        {
          id: 'donate-docs',
          type: 'downloads',
          version: 1,
          hidden: false,
          settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Reports & Certificates', category: 'ALL' },
        },
      ],
    },
    {
      title: 'Contact',
      slug: 'contact',
      isHome: false,
      draftBlocks: [
        {
          id: 'contact-form',
          type: 'form',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: {
            formKey: 'contact',
            heading: 'Contact Us',
            intro: '[Placeholder: Reach out to our team.]',
          },
        },
        {
          id: 'contact-map',
          type: 'map',
          version: 1,
          hidden: false,
          settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
          data: { heading: 'Office Address', address: '[Placeholder: Registered office address]' },
        },
      ],
    },
    {
      title: 'Privacy Policy',
      slug: 'privacy',
      isHome: false,
      draftBlocks: [
        {
          id: 'privacy-text',
          type: 'rich_text',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: {
            content: '<h1>Privacy Policy</h1><p>[Placeholder: Official privacy policy text.]</p>',
            maxWidth: 'narrow',
          },
        },
      ],
    },
    {
      title: 'Terms of Use',
      slug: 'terms',
      isHome: false,
      draftBlocks: [
        {
          id: 'terms-text',
          type: 'rich_text',
          version: 1,
          hidden: false,
          settings: { background: 'white', spacing: 'normal', alignment: 'left' },
          data: {
            content: '<h1>Terms of Use</h1><p>[Placeholder: Official terms of use text.]</p>',
            maxWidth: 'narrow',
          },
        },
      ],
    },
  ];

  const createdPages = new Map<string, string>();
  for (const p of defaultPages) {
    const row = await prisma.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        title: p.title,
        slug: p.slug,
        isHome: p.isHome,
        status: 'PUBLISHED',
        publishedAt: new Date(),
        draftBlocks: p.draftBlocks,
        publishedBlocks: p.draftBlocks,
      },
    });
    createdPages.set(p.slug, row.id);
  }

  // Seed default header menu only if empty
  const headerMenu = await prisma.menu.findUnique({ where: { key: 'header' }, include: { items: true } });
  if (headerMenu && headerMenu.items.length === 0) {
    const navSeeds = [
      { label: 'About', linkType: 'PAGE' as const, targetId: createdPages.get('about') ?? null, externalUrl: null },
      { label: 'Programs', linkType: 'PAGE' as const, targetId: createdPages.get('programs') ?? null, externalUrl: null },
      { label: 'Gallery', linkType: 'EXTERNAL' as const, targetId: null, externalUrl: '/gallery' },
      { label: 'News & Events', linkType: 'PAGE' as const, targetId: createdPages.get('news-events') ?? null, externalUrl: null },
      { label: 'Contact', linkType: 'PAGE' as const, targetId: createdPages.get('contact') ?? null, externalUrl: null },
    ];
    for (let i = 0; i < navSeeds.length; i++) {
      const item = navSeeds[i]!;
      await prisma.menuItem.create({
        data: {
          menuId: headerMenu.id,
          label: item.label,
          linkType: item.linkType,
          targetId: item.targetId,
          externalUrl: item.externalUrl,
          sortOrder: i,
        },
      });
    }
  }

  console.log('Seed completed idempotently.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
