import { supabase } from './supabase'
import { Bond } from '@/types/bond'

export interface AIRecommendationCriteria {
  riskTolerance: 'conservative' | 'moderate' | 'aggressive'
  investmentAmount: number
  timeHorizon: number
  sectorPreference?: string
  currentHoldings?: string[]
}

export class AIRecommendationEngine {
  static async generateRecommendations(
    userId: string, 
    criteria: AIRecommendationCriteria
  ): Promise<Bond[]> {
    // 1. Get user's current portfolio
    const { data: userHoldings } = await supabase
      .from('holdings')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('user_id', userId)

    // 2. Get user's transaction history for behavior analysis
    const { data: transactions } = await supabase
      .from('transactions')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)

    // 3. Get available bonds
    const { data: bonds } = await supabase
      .from('bonds')
      .select('*')
      .order('current_price', { ascending: true })

    if (!bonds) return []

    // 4. Apply AI filtering logic
    let filteredBonds = this.applyRiskFilter(bonds, criteria.riskTolerance)
    filteredBonds = this.applySectorFilter(filteredBonds, criteria.sectorPreference)
    filteredBonds = this.applyTimeHorizonFilter(filteredBonds, criteria.timeHorizon)
    filteredBonds = this.applyDiversificationFilter(filteredBonds, userHoldings || [])
    filteredBonds = this.applyBehavioralFilter(filteredBonds, transactions || [])

    // 5. Score and rank bonds
    const scoredBonds = filteredBonds.map(bond => ({
      ...bond,
      aiScore: this.calculateAIScore(bond, criteria, userHoldings || [], transactions || [])
    }))

    // 6. Return top recommendations
    return scoredBonds
      .sort((a, b) => b.aiScore - a.aiScore)
      .slice(0, 5)
      .map(({ aiScore, ...bond }) => bond)
  }

  private static applyRiskFilter(bonds: any[], riskTolerance: string): any[] {
    switch (riskTolerance) {
      case 'conservative':
        return bonds.filter(bond => bond.credit_rating.startsWith('AAA'))
      case 'moderate':
        return bonds.filter(bond => 
          bond.credit_rating.startsWith('AA') || bond.credit_rating.startsWith('AAA')
        )
      case 'aggressive':
        return bonds
      default:
        return bonds
    }
  }

  private static applySectorFilter(bonds: any[], sectorPreference?: string): any[] {
    if (!sectorPreference || sectorPreference === 'all') return bonds
    return bonds.filter(bond => bond.sector === sectorPreference)
  }

  private static applyTimeHorizonFilter(bonds: any[], timeHorizon: number): any[] {
    const targetYear = new Date().getFullYear() + timeHorizon
    return bonds.filter(bond => {
      const maturityYear = new Date(bond.maturity_date).getFullYear()
      return Math.abs(maturityYear - targetYear) <= 2
    })
  }

  private static applyDiversificationFilter(bonds: any[], holdings: any[]): any[] {
    const ownedSectors = new Set(holdings.map(h => h.bond.sector))
    const ownedIssuers = new Set(holdings.map(h => h.bond.issuer))
    
    return bonds.filter(bond => 
      !ownedIssuers.has(bond.issuer) && 
      !ownedSectors.has(bond.sector)
    )
  }

  private static applyBehavioralFilter(bonds: any[], transactions: any[]): any[] {
    // Analyze user's past preferences
    const preferredSectors = this.analyzeSectorPreferences(transactions)
    const preferredRatings = this.analyzeRatingPreferences(transactions)
    
    return bonds.filter(bond => 
      preferredSectors.includes(bond.sector) || 
      preferredRatings.includes(bond.credit_rating)
    )
  }

  private static calculateAIScore(
    bond: any, 
    criteria: AIRecommendationCriteria, 
    holdings: any[], 
    transactions: any[]
  ): number {
    let score = 0

    // Yield score (40% weight)
    const ytm = this.calculateYTM(bond)
    score += (ytm / 15) * 40 // Normalize to 15% max yield

    // Risk score (30% weight)
    const riskScore = this.getRiskScore(bond.credit_rating)
    score += riskScore * 30

    // Diversification score (20% weight)
    const diversificationScore = this.getDiversificationScore(bond, holdings)
    score += diversificationScore * 20

    // Behavioral score (10% weight)
    const behavioralScore = this.getBehavioralScore(bond, transactions)
    score += behavioralScore * 10

    return Math.min(100, Math.max(0, score))
  }

  private static calculateYTM(bond: any): number {
    const yearsToMaturity = (new Date(bond.maturity_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24 * 365)
    return ((bond.face_value - bond.current_price) / bond.current_price) * (1 / yearsToMaturity) * 100 + bond.coupon_rate
  }

  private static getRiskScore(rating: string): number {
    const riskScores = {
      'AAA': 100,
      'AA+': 90,
      'AA': 80,
      'AA-': 70,
      'A+': 60,
      'A': 50,
      'A-': 40,
      'BBB+': 30,
      'BBB': 20,
      'BBB-': 10
    }
    return riskScores[rating] || 0
  }

  private static getDiversificationScore(bond: any, holdings: any[]): number {
    const ownedSectors = new Set(holdings.map(h => h.bond.sector))
    const ownedIssuers = new Set(holdings.map(h => h.bond.issuer))
    
    let score = 100
    if (ownedSectors.has(bond.sector)) score -= 30
    if (ownedIssuers.has(bond.issuer)) score -= 50
    
    return Math.max(0, score)
  }

  private static getBehavioralScore(bond: any, transactions: any[]): number {
    // Analyze user's past trading behavior
    const sectorCount = transactions.filter(t => t.bond.sector === bond.sector).length
    const ratingCount = transactions.filter(t => t.bond.credit_rating === bond.credit_rating).length
    
    return Math.min(100, (sectorCount + ratingCount) * 10)
  }

  private static analyzeSectorPreferences(transactions: any[]): string[] {
    const sectorCounts = transactions.reduce((acc, t) => {
      acc[t.bond.sector] = (acc[t.bond.sector] || 0) + 1
      return acc
    }, {})
    
    return Object.keys(sectorCounts)
      .sort((a, b) => sectorCounts[b] - sectorCounts[a])
      .slice(0, 3)
  }

  private static analyzeRatingPreferences(transactions: any[]): string[] {
    const ratingCounts = transactions.reduce((acc, t) => {
      acc[t.bond.credit_rating] = (acc[t.bond.credit_rating] || 0) + 1
      return acc
    }, {})
    
    return Object.keys(ratingCounts)
      .sort((a, b) => ratingCounts[b] - ratingCounts[a])
      .slice(0, 2)
  }
}

// Fallback function for when Supabase is not available
export function generateRecommendations(criteria: AIRecommendationCriteria): Bond[] {
  // This will be used as fallback when database is not available
  const mockBonds = [
    {
      id: '1',
      isin: 'IN0001HDFC23',
      name: 'HDFC Bank Bond',
      issuer: 'HDFC Bank',
      coupon_rate: 7.25,
      face_value: 1000,
      current_price: 980,
      credit_rating: 'AAA',
      maturity_date: new Date('2030-03-15'),
      sector: 'Banking'
    },
    {
      id: '2',
      isin: 'IN0002RELI24',
      name: 'Reliance Industries Bond',
      issuer: 'Reliance Industries',
      coupon_rate: 8.1,
      face_value: 1000,
      current_price: 1025,
      credit_rating: 'AA+',
      maturity_date: new Date('2028-11-01'),
      sector: 'Energy'
    }
  ]

  let filteredBonds = [...mockBonds]
  
  // Apply basic filtering
  switch (criteria.riskTolerance) {
    case 'conservative':
      filteredBonds = filteredBonds.filter(bond => 
        bond.credit_rating.startsWith('AAA')
      )
      break
    case 'moderate':
      filteredBonds = filteredBonds.filter(bond => 
        bond.credit_rating.startsWith('AA')
      )
      break
  }
  
  return filteredBonds.slice(0, 3)
}

export const mockUserPreferences: AIRecommendationCriteria = {
  riskTolerance: 'conservative',
  investmentAmount: 50000,
  timeHorizon: 3,
  sectorPreference: 'Banking'
}