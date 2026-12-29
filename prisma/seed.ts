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
        primary: '#14213D',
        cream: '#FFFFFF',
        pink: '#F5A9C0',
        butter: '#FFE494',
        coral: '#F98E75',
        orange: '#F59A55',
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
        wordmark: 'CITC',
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
  const newHomeBlocks = [
    {
      id: 'home-headline',
      type: 'headline_banner',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'compact', alignment: 'center' },
      data: { headline: '[Placeholder: WHERE COMPASSION MEETS ACTION]' },
    },
    {
      id: 'home-campaign-hero',
      type: 'campaign_hero',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'compact', alignment: 'left' },
      data: {
        heading: '[Placeholder: EVERY CONTRIBUTION]',
        highlightedPart: '[Placeholder: CREATES CHANGE]',
        text: '[Placeholder: Short description of CITC Foundation’s featured community appeal.]',
        mediaId: null,
        campaignSlug: '',
        cardTitle: '[Placeholder: Featured Appeal]',
        amounts: [
          { amount: 500, label: '₹500' },
          { amount: 1000, label: '₹1,000' },
          { amount: 2500, label: '₹2,500' },
          { amount: 5000, label: '₹5,000' },
        ],
        allowCustomAmount: true,
        buttonLabel: 'Donate Now',
      },
    },
    {
      id: 'home-current-campaigns',
      type: 'current_campaigns',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'normal', alignment: 'left' },
      data: { heading: 'Current campaigns', limit: 3, pickedCampaignIds: [] },
    },
    {
      id: 'home-giving-mosaic',
      type: 'giving_mosaic',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'normal', alignment: 'center' },
      data: {
        heading: '[Placeholder: Giving With Purpose]',
        items: [
          {
            kind: 'card',
            icon: 'shield',
            title: '[Placeholder: Transparent Stewardship]',
            text: '[Placeholder: Describe how funds are managed responsibly.]',
            buttonLabel: 'Donate',
            buttonUrl: '/donate',
            mediaId: null,
          },
          {
            kind: 'card',
            icon: 'hand',
            title: '[Placeholder: Community Education]',
            text: '[Placeholder: Describe education and skill-building initiatives.]',
            buttonLabel: 'Our Programs',
            buttonUrl: '/programs',
            mediaId: null,
          },
          {
            kind: 'card',
            icon: 'users',
            title: '[Placeholder: Volunteer Support]',
            text: '[Placeholder: Invite community members to get involved.]',
            buttonLabel: 'Volunteer',
            buttonUrl: '/get-involved',
            mediaId: null,
          },
        ],
      },
    },
    {
      id: 'home-our-impact',
      type: 'our_impact',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'normal', alignment: 'center' },
      data: {
        heading: 'Our Impact',
        stats: [
          { icon: 'users', figure: '[Placeholder]', description: 'Verified figure to be added', tint: 'pink' },
          { icon: 'heart', figure: '[Placeholder]', description: 'Verified figure to be added', tint: 'mint' },
          { icon: 'hand', figure: '[Placeholder]', description: 'Verified figure to be added', tint: 'lavender' },
          { icon: 'sparkles', figure: '[Placeholder]', description: 'Verified figure to be added', tint: 'rose' },
        ],
        reportLabel: 'See our latest Annual Report',
        reportUrl: '/donate',
      },
    },
    {
      id: 'home-action-tiles',
      type: 'action_tiles',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'normal', alignment: 'center' },
      data: {
        heading: 'What would you like to do today?',
        tiles: [
          { title: '[Placeholder: Support Education]', description: '[Placeholder: Expandable details]', buttonLabel: 'Learn More', buttonUrl: '/programs', mediaId: null },
          { title: '[Placeholder: Volunteer With Us]', description: '[Placeholder: Expandable details]', buttonLabel: 'Get Involved', buttonUrl: '/get-involved', mediaId: null },
          { title: '[Placeholder: Donate Today]', description: '[Placeholder: Expandable details]', buttonLabel: 'Donate Now', buttonUrl: '/donate', mediaId: null },
        ],
      },
    },
    {
      id: 'home-partners',
      type: 'partner_logos',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'normal', alignment: 'center' },
      data: { heading: 'Our Partners', limit: 12 },
    },
    {
      id: 'home-latest-news',
      type: 'latest_news',
      version: 1,
      hidden: false,
      settings: { background: 'cream', spacing: 'normal', alignment: 'center' },
      data: { heading: 'Latest news and updates', categoryId: null, limit: 3 },
    },
  ];

  // Safe home update: if unedited (version === 1), update both draft & published; if edited, save to draft only
  const existingHome = await prisma.page.findUnique({ where: { slug: 'home' } });
  if (existingHome) {
    if (existingHome.version === 1) {
      await prisma.page.update({
        where: { id: existingHome.id },
        data: { draftBlocks: newHomeBlocks, publishedBlocks: newHomeBlocks },
      });
    } else {
      await prisma.page.update({
        where: { id: existingHome.id },
        data: { draftBlocks: newHomeBlocks },
      });
    }
  }

  const defaultPages = [
    {
      title: 'Home',
      slug: 'home',
      isHome: true,
      draftBlocks: newHomeBlocks,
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
      { label: 'Home', linkType: 'PAGE' as const, targetId: createdPages.get('home') ?? null, externalUrl: null },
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

  const footerMenu = await prisma.menu.findUnique({ where: { key: 'footer' }, include: { items: true } });
  if (footerMenu && footerMenu.items.length === 0) {
    const footerSeeds = [
      { label: 'Home', linkType: 'PAGE' as const, targetId: createdPages.get('home') ?? null, externalUrl: null },
      { label: 'Programs', linkType: 'PAGE' as const, targetId: createdPages.get('programs') ?? null, externalUrl: null },
      { label: 'Get Involved', linkType: 'PAGE' as const, targetId: createdPages.get('get-involved') ?? null, externalUrl: null },
      { label: 'Donate', linkType: 'PAGE' as const, targetId: createdPages.get('donate') ?? null, externalUrl: null },
      { label: 'About', linkType: 'PAGE' as const, targetId: createdPages.get('about') ?? null, externalUrl: null },
      { label: 'Gallery', linkType: 'EXTERNAL' as const, targetId: null, externalUrl: '/gallery' },
      { label: 'Contact', linkType: 'PAGE' as const, targetId: createdPages.get('contact') ?? null, externalUrl: null },
    ];
    for (let i = 0; i < footerSeeds.length; i++) {
      const item = footerSeeds[i]!;
      await prisma.menuItem.create({
        data: {
          menuId: footerMenu.id,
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
