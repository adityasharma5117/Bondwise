import { supabase } from './supabase'

export class PriceFeedManager {
  static async updateBondPrices() {
    // This would integrate with real market data providers
    // For now, we'll simulate price updates
    
    const { data: bonds } = await supabase
      .from('bonds')
      .select('*')

    if (!bonds) return

    for (const bond of bonds) {
      // Simulate price movement
      const priceChange = (Math.random() - 0.5) * 0.02 // ±1% change
      const newPrice = bond.current_price * (1 + priceChange)
      
      // Update bond price
      await supabase
        .from('bonds')
        .update({ 
          current_price: newPrice,
          last_updated: new Date().toISOString()
        })
        .eq('id', bond.id)

      // Record price history
      await supabase
        .from('price_history')
        .insert({
          bond_id: bond.id,
          price: newPrice,
          timestamp: new Date().toISOString()
        })
    }
  }

  static async getPriceHistory(bondId: string, days: number = 30) {
    const { data: history } = await supabase
      .from('price_history')
      .select('*')
      .eq('bond_id', bondId)
      .gte('timestamp', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString())
      .order('timestamp', { ascending: true })

    return history || []
  }

  static async getCurrentPrices() {
    const { data: bonds } = await supabase
      .from('bonds')
      .select('*')
      .order('last_updated', { ascending: false })

    return bonds || []
  }

  static async subscribeToPriceUpdates(callback: (bond: any) => void) {
    try {
      // Check if Supabase is available
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://placeholder.supabase.co') {
        console.warn('Supabase not configured. Real-time updates disabled.');
        return { unsubscribe: () => {} };
      }

      // Set up real-time subscription for price updates
      const subscription = supabase
        .channel('bond-prices')
        .on('postgres_changes', 
          { 
            event: 'UPDATE', 
            schema: 'public', 
            table: 'bonds' 
          }, 
          (payload) => {
            callback(payload.new)
          }
        )
        .subscribe()

      return subscription
    } catch (error) {
      console.error('Error setting up price subscription:', error);
      return { unsubscribe: () => {} };
    }
  }

  static async simulateMarketData() {
    // This function simulates market data updates
    // In production, this would connect to real market data feeds
    
    const { data: bonds } = await supabase
      .from('bonds')
      .select('*')

    if (!bonds) return

    const updates = bonds.map(bond => {
      // Simulate realistic price movements
      const volatility = 0.01 // 1% daily volatility
      const trend = Math.random() > 0.5 ? 1 : -1 // Random trend
      const priceChange = (Math.random() * volatility * trend)
      const newPrice = Math.max(100, bond.current_price * (1 + priceChange)) // Minimum price of ₹100

      return {
        id: bond.id,
        current_price: newPrice,
        last_updated: new Date().toISOString()
      }
    })

    // Batch update all prices
    for (const update of updates) {
      await supabase
        .from('bonds')
        .update({ 
          current_price: update.current_price,
          last_updated: update.last_updated
        })
        .eq('id', update.id)

      // Record price history
      await supabase
        .from('price_history')
        .insert({
          bond_id: update.id,
          price: update.current_price,
          timestamp: update.last_updated
        })
    }

    return updates
  }

  static async getMarketSummary() {
    const { data: bonds } = await supabase
      .from('bonds')
      .select('*')

    if (!bonds) return null

    const totalBonds = bonds.length
    const avgPrice = bonds.reduce((sum, bond) => sum + bond.current_price, 0) / totalBonds
    const totalVolume = bonds.reduce((sum, bond) => sum + (bond.current_price * 1000), 0) // Simulated volume

    const sectorBreakdown = bonds.reduce((acc, bond) => {
      acc[bond.sector] = (acc[bond.sector] || 0) + 1
      return acc
    }, {})

    const ratingBreakdown = bonds.reduce((acc, bond) => {
      acc[bond.credit_rating] = (acc[bond.credit_rating] || 0) + 1
      return acc
    }, {})

    return {
      totalBonds,
      avgPrice,
      totalVolume,
      sectorBreakdown,
      ratingBreakdown,
      lastUpdated: new Date().toISOString()
    }
  }
}
