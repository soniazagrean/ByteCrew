import { PrismaService } from '../../database/prisma.service';
import { ScraperEngineService } from './scraper-engine.service';

async function main(): Promise<void> {
  const prisma = new PrismaService();

  try {
    await prisma.$connect();

    const scraper = new ScraperEngineService(prisma);

    const results = await scraper.scrapeAll();

    console.table(results);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Scraping failed:', error);
  process.exitCode = 1;
});