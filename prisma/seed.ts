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
