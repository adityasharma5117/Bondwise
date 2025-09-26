import { supabase } from './supabase'
import { Bond } from '@/types/bond'

export interface TradeOrder {
  bondId: string
  type: 'buy' | 'sell'
  quantity: number
  orderType: 'market' | 'limit'
  limitPrice?: number
}

export class TradingEngine {
  static async placeOrder(order: TradeOrder, userId: string) {
    // 1. Validate order
    const validation = await this.validateOrder(order, userId)
    if (!validation.valid) {
      throw new Error(validation.error)
    }

    // 2. Create order record
    const { data: orderRecord, error } = await supabase
      .from('orders')
      .insert({
        user_id: userId,
        bond_id: order.bondId,
        type: order.type,
        quantity: order.quantity,
        price: order.limitPrice,
        order_type: order.orderType,
        status: 'pending'
      })
      .select()
      .single()

    if (error) throw error

    // 3. Process order based on type
    if (order.orderType === 'market') {
      return await this.executeMarketOrder(orderRecord.id)
    } else {
      return await this.placeLimitOrder(orderRecord.id)
    }
  }

  static async validateOrder(order: TradeOrder, userId: string): Promise<{ valid: boolean; error?: string }> {
    // Check if user exists
    const { data: user } = await supabase
      .from('users')
      .select('wallet_balance')
      .eq('id', userId)
      .single()

    if (!user) {
      return { valid: false, error: 'User not found' }
    }

    // Check if bond exists
    const { data: bond } = await supabase
      .from('bonds')
      .select('*')
      .eq('id', order.bondId)
      .single()

    if (!bond) {
      return { valid: false, error: 'Bond not found' }
    }

    // For buy orders, check balance
    if (order.type === 'buy') {
      const totalCost = order.quantity * (order.limitPrice || bond.current_price)
      if (user.wallet_balance < totalCost) {
        return { valid: false, error: 'Insufficient balance' }
      }
    }

    // For sell orders, check holdings
    if (order.type === 'sell') {
      const { data: holding } = await supabase
        .from('holdings')
        .select('units')
        .eq('user_id', userId)
        .eq('bond_id', order.bondId)
        .single()

      if (!holding || holding.units < order.quantity) {
        return { valid: false, error: 'Insufficient holdings' }
      }
    }

    return { valid: true }
  }

  static async executeMarketOrder(orderId: string) {
    // Get current market price and execute
    const { data: order } = await supabase
      .from('orders')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('id', orderId)
      .single()

    if (!order) throw new Error('Order not found')

    const currentPrice = order.bond.current_price
    const totalAmount = order.quantity * currentPrice

    // Check user balance for buy orders
    if (order.type === 'buy') {
      const { data: user } = await supabase
        .from('users')
        .select('wallet_balance')
        .eq('id', order.user_id)
        .single()

      if (!user || user.wallet_balance < totalAmount) {
        throw new Error('Insufficient balance')
      }
    }

    // Execute the trade
    return await this.executeTrade({
      orderId,
      price: currentPrice,
      quantity: order.quantity,
      type: order.type
    })
  }

  static async placeLimitOrder(orderId: string) {
    // For now, we'll just mark it as pending
    // In a real system, this would be added to an order book
    const { data: order } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single()

    return order
  }

  static async executeTrade(trade: {
    orderId: string
    price: number
    quantity: number
    type: 'buy' | 'sell'
  }) {
    const { data: order } = await supabase
      .from('orders')
      .select(`
        *,
        bond: bonds(*),
        user: users(*)
      `)
      .eq('id', trade.orderId)
      .single()

    if (!order) throw new Error('Order not found')

    const totalAmount = trade.price * trade.quantity
    const fees = totalAmount * 0.001 // 0.1% trading fee

    // Start transaction
    const { data: transaction, error: txError } = await supabase
      .from('transactions')
      .insert({
        user_id: order.user_id,
        bond_id: order.bond_id,
        order_id: order.id,
        type: trade.type,
        quantity: trade.quantity,
        price: trade.price,
        amount: totalAmount,
        fees: fees
      })
      .select()
      .single()

    if (txError) throw txError

    // Update user holdings
    await this.updateHoldings({
      userId: order.user_id,
      bondId: order.bond_id,
      quantity: trade.quantity,
      price: trade.price,
      type: trade.type
    })

    // Update user wallet balance
    const balanceChange = trade.type === 'buy' 
      ? -(totalAmount + fees) 
      : (totalAmount - fees)

    await supabase
      .from('users')
      .update({ 
        wallet_balance: supabase.raw(`wallet_balance + ${balanceChange}`)
      })
      .eq('id', order.user_id)

    // Update order status
    await supabase
      .from('orders')
      .update({ 
        status: 'filled',
        filled_at: new Date().toISOString()
      })
      .eq('id', order.id)

    return transaction
  }

  static async updateHoldings(params: {
    userId: string
    bondId: string
    quantity: number
    price: number
    type: 'buy' | 'sell'
  }) {
    const { data: existingHolding } = await supabase
      .from('holdings')
      .select('*')
      .eq('user_id', params.userId)
      .eq('bond_id', params.bondId)
      .single()

    if (existingHolding) {
      if (params.type === 'buy') {
        // Add to existing holding
        const newUnits = existingHolding.units + params.quantity
        const newAverageCost = (
          (existingHolding.units * existingHolding.average_cost) + 
          (params.quantity * params.price)
        ) / newUnits

        await supabase
          .from('holdings')
          .update({
            units: newUnits,
            average_cost: newAverageCost
          })
          .eq('id', existingHolding.id)
      } else {
        // Reduce existing holding
        const newUnits = existingHolding.units - params.quantity
        if (newUnits <= 0) {
          await supabase
            .from('holdings')
            .delete()
            .eq('id', existingHolding.id)
        } else {
          await supabase
            .from('holdings')
            .update({ units: newUnits })
            .eq('id', existingHolding.id)
        }
      }
    } else if (params.type === 'buy') {
      // Create new holding
      await supabase
        .from('holdings')
        .insert({
          user_id: params.userId,
          bond_id: params.bondId,
          units: params.quantity,
          average_cost: params.price
        })
    }
  }

  static async getUserHoldings(userId: string) {
    const { data: holdings } = await supabase
      .from('holdings')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('user_id', userId)

    return holdings || []
  }

  static async getUserOrders(userId: string) {
    const { data: orders } = await supabase
      .from('orders')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    return orders || []
  }

  static async getUserTransactions(userId: string) {
    const { data: transactions } = await supabase
      .from('transactions')
      .select(`
        *,
        bond: bonds(*)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    return transactions || []
  }
}
