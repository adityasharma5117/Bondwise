import { supabase } from './supabase'

export class FractionalOwnershipManager {
  static async createFractionalHolding(params: {
    userId: string
    bondId: string
    totalAmount: number
    minimumUnit: number
  }) {
    const { data: bond } = await supabase
      .from('bonds')
      .select('*')
      .eq('id', params.bondId)
      .single()

    if (!bond) throw new Error('Bond not found')

    // Calculate fractional units
    const fractionalUnits = params.totalAmount / bond.current_price
    const minimumUnits = params.minimumUnit / bond.current_price

    if (fractionalUnits < minimumUnits) {
      throw new Error(`Minimum investment of ₹${params.minimumUnit} required`)
    }

    // Create fractional holding record
    const { data: holding, error } = await supabase
      .from('holdings')
      .insert({
        user_id: params.userId,
        bond_id: params.bondId,
        units: fractionalUnits,
        average_cost: bond.current_price,
        is_fractional: true
      })
      .select()
      .single()

    if (error) throw error

    // Create custody record for fractional ownership
    await supabase
      .from('custody_records')
      .insert({
        holding_id: holding.id,
        total_units: fractionalUnits,
        custodian: 'BondWise Custody',
        custody_type: 'fractional',
        created_at: new Date().toISOString()
      })

    return holding
  }

  static async aggregateFractionalHoldings(bondId: string) {
    // Get all fractional holdings for a bond
    const { data: holdings } = await supabase
      .from('holdings')
      .select('*')
      .eq('bond_id', bondId)
      .eq('is_fractional', true)

    if (!holdings) return []

    // Group by user and calculate total fractional ownership
    const aggregatedHoldings = holdings.reduce((acc, holding) => {
      if (!acc[holding.user_id]) {
        acc[holding.user_id] = {
          user_id: holding.user_id,
          total_units: 0,
          total_value: 0
        }
      }
      acc[holding.user_id].total_units += holding.units
      acc[holding.user_id].total_value += holding.units * holding.average_cost
      return acc
    }, {})

    return Object.values(aggregatedHoldings)
  }

  static async calculateFractionalReturns(holdingId: string) {
    const { data: holding } = await supabase
      .from('holdings')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('id', holdingId)
      .single()

    if (!holding) throw new Error('Holding not found')

    const currentValue = holding.units * holding.bond.current_price
    const investedAmount = holding.units * holding.average_cost
    const unrealizedGain = currentValue - investedAmount
    const unrealizedGainPercentage = (unrealizedGain / investedAmount) * 100

    // Calculate coupon payments (fractional)
    const annualCoupon = (holding.units * holding.bond.face_value * holding.bond.coupon_rate) / 100
    const daysSincePurchase = Math.floor(
      (new Date().getTime() - new Date(holding.created_at).getTime()) / (1000 * 60 * 60 * 24)
    )
    const accruedCoupon = (annualCoupon * daysSincePurchase) / 365

    return {
      currentValue,
      investedAmount,
      unrealizedGain,
      unrealizedGainPercentage,
      annualCoupon,
      accruedCoupon,
      totalReturn: unrealizedGain + accruedCoupon
    }
  }

  static async getFractionalHoldings(userId: string) {
    const { data: holdings } = await supabase
      .from('holdings')
      .select(`
        *,
        bond: bonds(*),
        custody_records: custody_records(*)
      `)
      .eq('user_id', userId)
      .eq('is_fractional', true)

    return holdings || []
  }

  static async calculatePortfolioValue(userId: string) {
    const holdings = await this.getFractionalHoldings(userId)
    
    let totalValue = 0
    let totalInvested = 0
    let totalUnrealizedGain = 0

    for (const holding of holdings) {
      const currentValue = holding.units * holding.bond.current_price
      const investedAmount = holding.units * holding.average_cost
      const unrealizedGain = currentValue - investedAmount

      totalValue += currentValue
      totalInvested += investedAmount
      totalUnrealizedGain += unrealizedGain
    }

    return {
      totalValue,
      totalInvested,
      totalUnrealizedGain,
      totalUnrealizedGainPercentage: totalInvested > 0 ? (totalUnrealizedGain / totalInvested) * 100 : 0
    }
  }

  static async getFractionalOwnershipPercentage(userId: string, bondId: string) {
    // Get user's fractional holding
    const { data: userHolding } = await supabase
      .from('holdings')
      .select('units')
      .eq('user_id', userId)
      .eq('bond_id', bondId)
      .eq('is_fractional', true)
      .single()

    if (!userHolding) return 0

    // Get total outstanding units for the bond
    const { data: totalHoldings } = await supabase
      .from('holdings')
      .select('units')
      .eq('bond_id', bondId)
      .eq('is_fractional', true)

    if (!totalHoldings || totalHoldings.length === 0) return 0

    const totalUnits = totalHoldings.reduce((sum, holding) => sum + holding.units, 0)
    
    return totalUnits > 0 ? (userHolding.units / totalUnits) * 100 : 0
  }
}
