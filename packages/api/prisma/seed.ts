// StockPilot API - Database Seed Script

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create sample stocks
  const stocks = await Promise.all([
    prisma.stock.upsert({
      where: { symbol: 'AAPL' },
      update: {},
      create: {
        symbol: 'AAPL',
        name: 'Apple Inc.',
        exchange: 'NASDAQ',
        sector: 'Technology',
        industry: 'Consumer Electronics',
        isActive: true
      }
    }),
    prisma.stock.upsert({
      where: { symbol: 'NVDA' },
      update: {},
      create: {
        symbol: 'NVDA',
        name: 'NVIDIA Corporation',
        exchange: 'NASDAQ',
        sector: 'Technology',
        industry: 'Semiconductors',
        isActive: true
      }
    }),
    prisma.stock.upsert({
      where: { symbol: 'TSSI' },
      update: {},
      create: {
        symbol: 'TSSI',
        name: 'TSS, Inc.',
        exchange: 'NASDAQ',
        sector: 'Technology',
        industry: 'IT Services',
        isActive: true
      }
    }),
    prisma.stock.upsert({
      where: { symbol: 'LUNR' },
      update: {},
      create: {
        symbol: 'LUNR',
        name: 'Intuitive Machines, Inc.',
        exchange: 'NASDAQ',
        sector: 'Industrials',
        industry: 'Aerospace & Defense',
        isActive: true
      }
    }),
    prisma.stock.upsert({
      where: { symbol: 'RDW' },
      update: {},
      create: {
        symbol: 'RDW',
        name: 'Redwire Corporation',
        exchange: 'NYSE',
        sector: 'Industrials',
        industry: 'Aerospace & Defense',
        isActive: true
      }
    })
  ]);

  console.log(`✅ Created ${stocks.length} stocks`);

  // Create scheduled tasks
  const tasks = await Promise.all([
    prisma.scheduledTask.upsert({
      where: { name: 'price-update' },
      update: {},
      create: {
        name: 'price-update',
        cron: '*/5 * * * 1-5',
        handler: 'updatePrices',
        isActive: true
      }
    }),
    prisma.scheduledTask.upsert({
      where: { name: 'daily-recommendations' },
      update: {},
      create: {
        name: 'daily-recommendations',
        cron: '0 8 * * 1-5',
        handler: 'generateRecommendations',
        isActive: true
      }
    }),
    prisma.scheduledTask.upsert({
      where: { name: 'insider-trades' },
      update: {},
      create: {
        name: 'insider-trades',
        cron: '0 9 * * *',
        handler: 'fetchInsiderTrades',
        isActive: true
      }
    })
  ]);

  console.log(`✅ Created ${tasks.length} scheduled tasks`);

  // Create sample daily recommendation
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const recommendation = await prisma.dailyRecommendation.upsert({
    where: { date: today },
    update: {},
    create: {
      date: today,
      summary: 'Market shows mixed signals. Tech sector remains strong while energy faces headwinds.',
      stocks: [
        {
          symbol: 'NVDA',
          name: 'NVIDIA Corporation',
          currentPrice: 175.50,
          suggestedAction: 'buy',
          riskLevel: 'medium',
          reasons: [
            'Strong AI demand continues',
            'Next-gen chip launches imminent',
            'Institutional accumulation'
          ]
        },
        {
          symbol: 'AAPL',
          name: 'Apple Inc.',
          currentPrice: 185.20,
          suggestedAction: 'hold',
          riskLevel: 'low',
          reasons: [
            'Stable revenue streams',
            'Services growth continues',
            'Awaiting new product cycle'
          ]
        },
        {
          symbol: 'LUNR',
          name: 'Intuitive Machines',
          currentPrice: 12.50,
          suggestedAction: 'watch',
          riskLevel: 'high',
          reasons: [
            'Recent acquisition completed',
            'LVT contract pending',
            'High volatility expected'
          ]
        }
      ],
      generatedAt: new Date()
    }
  });

  console.log('✅ Created sample recommendation');

  console.log('\n✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
