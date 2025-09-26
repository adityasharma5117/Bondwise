'use client';

import { useState, useEffect } from 'react';
import { Navigation } from '@/components/Navigation';
import { BondCard } from '@/components/BondCard';
import { BondFilters } from '@/components/BondFilters';
import { mockBonds } from '@/lib/mockData';
import { Bond } from '@/types/bond';
import { simulateWebSocket } from '@/lib/websocket';
import { useWallet } from '@/contexts/WalletContext';
import { supabase } from '@/lib/supabase';
import { PriceFeedManager } from '@/lib/priceFeeds';

export default function Marketplace() {
  const [bonds, setBonds] = useState<Bond[]>(mockBonds);
  const [filteredBonds, setFilteredBonds] = useState<Bond[]>(mockBonds);
  const [filters, setFilters] = useState({
    sector: 'all',
    rating: 'all',
    minYield: 0,
    maxYield: 15
  });
  const [isLoading, setIsLoading] = useState(true);
  const { buyBond, sellBond } = useWallet();

  useEffect(() => {
    // Load bonds from database
    const loadBonds = async () => {
      try {
        const { data: dbBonds, error } = await supabase
          .from('bonds')
          .select('*')
          .order('current_price', { ascending: true });

        if (error) {
          console.error('Error loading bonds:', error);
          // Fallback to mock data
          setBonds(mockBonds);
          setFilteredBonds(mockBonds);
        } else if (dbBonds && dbBonds.length > 0) {
          // Convert database format to Bond type
          const convertedBonds: Bond[] = dbBonds.map(bond => ({
            isin: bond.isin,
            name: bond.name,
            issuer: bond.issuer,
            couponRate: bond.coupon_rate,
            faceValue: bond.face_value,
            currentPrice: bond.current_price,
            creditRating: bond.credit_rating,
            maturityDate: new Date(bond.maturity_date),
            sector: bond.sector,
            lastUpdated: new Date(bond.last_updated)
          }));
          
          setBonds(convertedBonds);
          setFilteredBonds(convertedBonds);
        } else {
          // No bonds in database, use mock data
          setBonds(mockBonds);
          setFilteredBonds(mockBonds);
        }
      } catch (error) {
        console.error('Error loading bonds:', error);
        setBonds(mockBonds);
        setFilteredBonds(mockBonds);
      } finally {
        setIsLoading(false);
      }
    };

    loadBonds();

    // Set up real-time price updates
    let subscription: any = null;
    
    try {
      subscription = PriceFeedManager.subscribeToPriceUpdates((updatedBond) => {
        setBonds(prevBonds => 
          prevBonds.map(bond => 
            bond.isin === updatedBond.isin ? { 
              ...bond, 
              currentPrice: updatedBond.current_price,
              lastUpdated: new Date(updatedBond.last_updated)
            } : bond
          )
        );
      });
    } catch (error) {
      console.warn('Real-time price updates not available:', error);
    }

    // Simulate price updates every 30 seconds
    const priceUpdateInterval = setInterval(async () => {
      try {
        await PriceFeedManager.simulateMarketData();
      } catch (error) {
        console.error('Error updating prices:', error);
      }
    }, 30000);

    return () => {
      if (subscription && typeof subscription.unsubscribe === 'function') {
        subscription.unsubscribe();
      }
      clearInterval(priceUpdateInterval);
    };
  }, []);

  useEffect(() => {
    let filtered = bonds;
    
    if (filters.sector && filters.sector !== 'all') {
      filtered = filtered.filter(bond => bond.sector === filters.sector);
    }
    
    if (filters.rating && filters.rating !== 'all') {
      filtered = filtered.filter(bond => bond.creditRating === filters.rating);
    }
    
    const yieldToMaturity = (bond: Bond) => {
      const yearsToMaturity = new Date(bond.maturityDate).getFullYear() - new Date().getFullYear();
      return ((bond.faceValue - bond.currentPrice) / bond.currentPrice) * (1 / yearsToMaturity) * 100 + bond.couponRate;
    };
    
    filtered = filtered.filter(bond => {
      const yield_ = yieldToMaturity(bond);
      return yield_ >= filters.minYield && yield_ <= filters.maxYield;
    });
    
    setFilteredBonds(filtered);
  }, [bonds, filters]);

  const handleBuy = (bond: Bond, fraction: number) => {
    buyBond(bond, fraction);
  };

  const handleSell = (bond: Bond, fraction: number) => {
    sellBond(bond, fraction);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      
      <div className="pt-24 pb-8 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Bond Marketplace</h1>
            <p className="text-lg text-gray-600">
              Discover and trade bonds with real-time pricing and fractional investment options
            </p>
          </div>

          <div className="grid lg:grid-cols-4 gap-8">
            <div className="lg:col-span-1">
              <BondFilters filters={filters} setFilters={setFilters} />
            </div>
            
            <div className="lg:col-span-3">
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  Showing {filteredBonds.length} of {bonds.length} bonds
                </p>
                <div className="flex items-center space-x-2">
                  <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-sm text-gray-600">Live Prices</span>
                </div>
              </div>
              
              <div className="grid md:grid-cols-2 gap-6">
                {filteredBonds.map((bond) => (
                  <BondCard key={bond.isin} bond={bond} onBuy={handleBuy} onSell={handleSell} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}