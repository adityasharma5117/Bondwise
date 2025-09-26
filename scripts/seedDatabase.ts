import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const mockBonds = [
  {
    isin: "IN0001HDFC23",
    name: "HDFC Bank Bond",
    issuer: "HDFC Bank",
    coupon_rate: 7.25,
    face_value: 1000,
    current_price: 980,
    credit_rating: "AAA",
    maturity_date: new Date("2030-03-15"),
    sector: "Banking"
  },
  {
    isin: "IN0002RELI24",
    name: "Reliance Industries Bond",
    issuer: "Reliance Industries",
    coupon_rate: 8.1,
    face_value: 1000,
    current_price: 1025,
    credit_rating: "AA+",
    maturity_date: new Date("2028-11-01"),
    sector: "Energy"
  },
  {
    isin: "IN0003INFY25",
    name: "Infosys Limited Bond",
    issuer: "Infosys Limited",
    coupon_rate: 6.8,
    face_value: 1000,
    current_price: 995,
    credit_rating: "AA+",
    maturity_date: new Date("2029-08-20"),
    sector: "Technology"
  },
  {
    isin: "IN0004TATA26",
    name: "Tata Steel Bond",
    issuer: "Tata Steel",
    coupon_rate: 8.5,
    face_value: 1000,
    current_price: 1010,
    credit_rating: "AA",
    maturity_date: new Date("2027-12-10"),
    sector: "Steel"
  },
  {
    isin: "IN0005ICICI27",
    name: "ICICI Bank Bond",
    issuer: "ICICI Bank",
    coupon_rate: 7.4,
    face_value: 1000,
    current_price: 985,
    credit_rating: "AAA",
    maturity_date: new Date("2031-05-25"),
    sector: "Banking"
  },
  {
    isin: "IN0006MAHINDRA28",
    name: "Mahindra Finance Bond",
    issuer: "Mahindra Finance",
    coupon_rate: 9.2,
    face_value: 1000,
    current_price: 1040,
    credit_rating: "AA-",
    maturity_date: new Date("2026-09-15"),
    sector: "Financial Services"
  },
  {
    isin: 'INE535H07CG4',
    name: 'SMFG India Credit Company Ltd #4',
    issuer: 'SMFG India Credit Company',
    coupon_rate: 8.3,
    face_value: 1000,
    current_price: 980,
    credit_rating: 'ICRA AA+',
    maturity_date: new Date('2025-09-30'),
    sector: 'Financial Services'
  },
  {
    isin: 'INE1234567890',
    name: 'Example Bond #1',
    issuer: 'Example Issuer',
    coupon_rate: 7.0,
    face_value: 1000,
    current_price: 950,
    credit_rating: 'CRISIL AAA',
    maturity_date: new Date('2026-12-31'),
    sector: 'Technology'
  }
]

async function main() {
  console.log('🌱 Seeding database...')

  // Clear existing data
  await prisma.custodyRecord.deleteMany()
  await prisma.priceHistory.deleteMany()
  await prisma.transaction.deleteMany()
  await prisma.order.deleteMany()
  await prisma.holding.deleteMany()
  await prisma.portfolio.deleteMany()
  await prisma.bond.deleteMany()
  await prisma.user.deleteMany()

  console.log('🗑️ Cleared existing data')

  // Create bonds
  for (const bondData of mockBonds) {
    const bond = await prisma.bond.create({
      data: bondData
    })
    console.log(`✅ Created bond: ${bond.name}`)

    // Create initial price history
    await prisma.priceHistory.create({
      data: {
        bond_id: bond.id,
        price: bondData.current_price,
        timestamp: new Date()
      }
    })
  }

  console.log('🎉 Database seeded successfully!')
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
