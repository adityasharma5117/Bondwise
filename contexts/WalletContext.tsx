"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';
import { Bond } from '@/types/bond';
import { TradingEngine } from '@/lib/trading';
import { useAuth } from './AuthContext';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

interface Holding {
  id: string;
  bond: Bond;
  units: number;
  average_cost: number;
  is_fractional: boolean;
}

interface Wallet {
  balance: number;
  holdings: Holding[];
  isLoading: boolean;
}

interface WalletContextType {
  wallet: Wallet;
  buyBond: (bond: Bond, units: number) => Promise<void>;
  sellBond: (bond: Bond, units: number) => Promise<void>;
  refreshWallet: () => Promise<void>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

const initialWallet: Wallet = {
  balance: 100000,
  holdings: [],
  isLoading: false,
};

export const WalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [wallet, setWallet] = useState<Wallet>(initialWallet);
  const { user } = useAuth();

  const refreshWallet = async () => {
    if (!user) return;

    setWallet(prev => ({ ...prev, isLoading: true }));

    try {
      // Check if Supabase is available
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://placeholder.supabase.co') {
        console.warn('Supabase not configured. Using mock wallet data.');
        setWallet({
          balance: 100000,
          holdings: [],
          isLoading: false
        });
        return;
      }

      // Get user's current balance and holdings from database
      const { data: userData } = await supabase
        .from('users')
        .select('wallet_balance')
        .eq('id', user.id)
        .single();

      const holdings = await TradingEngine.getUserHoldings(user.id);

      setWallet({
        balance: userData?.wallet_balance || 100000,
        holdings: holdings.map(h => ({
          id: h.id,
          bond: {
            isin: h.bond.isin,
            name: h.bond.name,
            issuer: h.bond.issuer,
            couponRate: h.bond.coupon_rate,
            faceValue: h.bond.face_value,
            currentPrice: h.bond.current_price,
            creditRating: h.bond.credit_rating,
            maturityDate: new Date(h.bond.maturity_date),
            sector: h.bond.sector
          },
          units: h.units,
          average_cost: h.average_cost,
          is_fractional: h.is_fractional
        })),
        isLoading: false
      });
    } catch (error) {
      console.error('Error refreshing wallet:', error);
      // Fallback to mock data
      setWallet({
        balance: 100000,
        holdings: [],
        isLoading: false
      });
    }
  };

  useEffect(() => {
    if (user) {
      refreshWallet();
    }
  }, [user]);

  const buyBond = async (bond: Bond, units: number) => {
    if (!user) {
      toast.error('Please login to trade bonds');
      return;
    }

    try {
      setWallet(prev => ({ ...prev, isLoading: true }));

      // Check if Supabase is available
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://placeholder.supabase.co') {
        // Mock trading for development
        const cost = bond.currentPrice * units;
        if (wallet.balance < cost) {
          toast.error('Insufficient balance');
          setWallet(prev => ({ ...prev, isLoading: false }));
          return;
        }

        // Simulate successful purchase
        setWallet(prev => ({
          ...prev,
          balance: prev.balance - cost,
          holdings: [...prev.holdings, {
            id: Date.now().toString(),
            bond,
            units,
            average_cost: bond.currentPrice,
            is_fractional: true
          }],
          isLoading: false
        }));

        toast.success(`Successfully purchased ${units} units of ${bond.issuer} bond (Mock mode)`);
        return;
      }

      // Convert Bond type to database format
      const bondData = {
        bondId: bond.isin, // Using ISIN as ID for now
        type: 'buy' as const,
        quantity: units,
        orderType: 'market' as const
      };

      await TradingEngine.placeOrder(bondData, user.id);
      toast.success(`Successfully purchased ${units} units of ${bond.issuer} bond`);
      
      // Refresh wallet data
      await refreshWallet();
    } catch (error) {
      console.error('Error buying bond:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to buy bond');
      setWallet(prev => ({ ...prev, isLoading: false }));
    }
  };

  const sellBond = async (bond: Bond, units: number) => {
    if (!user) {
      toast.error('Please login to trade bonds');
      return;
    }

    try {
      setWallet(prev => ({ ...prev, isLoading: true }));

      // Check if Supabase is available
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://placeholder.supabase.co') {
        // Mock trading for development
        const existingHolding = wallet.holdings.find(h => h.bond.isin === bond.isin);
        if (!existingHolding || existingHolding.units < units) {
          toast.error('Insufficient holdings');
          setWallet(prev => ({ ...prev, isLoading: false }));
          return;
        }

        const proceeds = bond.currentPrice * units;
        
        // Simulate successful sale
        setWallet(prev => ({
          ...prev,
          balance: prev.balance + proceeds,
          holdings: existingHolding.units === units
            ? prev.holdings.filter(h => h.bond.isin !== bond.isin)
            : prev.holdings.map(h => 
                h.bond.isin === bond.isin 
                  ? { ...h, units: h.units - units }
                  : h
              ),
          isLoading: false
        }));

        toast.success(`Successfully sold ${units} units of ${bond.issuer} bond (Mock mode)`);
        return;
      }

      // Convert Bond type to database format
      const bondData = {
        bondId: bond.isin, // Using ISIN as ID for now
        type: 'sell' as const,
        quantity: units,
        orderType: 'market' as const
      };

      await TradingEngine.placeOrder(bondData, user.id);
      toast.success(`Successfully sold ${units} units of ${bond.issuer} bond`);
      
      // Refresh wallet data
      await refreshWallet();
    } catch (error) {
      console.error('Error selling bond:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to sell bond');
      setWallet(prev => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <WalletContext.Provider value={{ wallet, buyBond, sellBond, refreshWallet }}>
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = () => {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}
