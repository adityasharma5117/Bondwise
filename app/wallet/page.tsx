"use client";
import { Bond } from '@/types/bond';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useWallet } from '@/contexts/WalletContext';
import { Navigation } from '@/components/Navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, Wallet, PieChart } from 'lucide-react';

export default function WalletPage() {
  const { wallet, refreshWallet } = useWallet();
  const { user } = useAuth();
  const [portfolioValue, setPortfolioValue] = useState(0);
  const [totalReturn, setTotalReturn] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      refreshWallet();
    }
  }, [user, refreshWallet]);

  useEffect(() => {
    // Calculate portfolio metrics
    const currentValue = wallet.holdings.reduce((sum, holding) => {
      return sum + (holding.units * holding.bond.currentPrice);
    }, 0);
    
    const investedAmount = wallet.holdings.reduce((sum, holding) => {
      return sum + (holding.units * holding.average_cost);
    }, 0);

    setPortfolioValue(currentValue);
    setTotalReturn(currentValue - investedAmount);
    setIsLoading(false);
  }, [wallet]);

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navigation />
        <div className="pt-24 pb-8 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Please Login</h1>
            <p className="text-gray-600 mb-6">You need to be logged in to view your wallet.</p>
            <Link href="/auth">
              <Button>Login / Sign Up</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      
      <div className="pt-24 pb-8 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">My Wallet</h1>
            <p className="text-lg text-gray-600">
              Track your bond investments and portfolio performance
            </p>
          </div>

          {/* Portfolio Summary */}
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Available Balance</CardTitle>
                <Wallet className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">₹{wallet.balance.toLocaleString('en-IN')}</div>
                <p className="text-xs text-muted-foreground">
                  Ready for investment
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Portfolio Value</CardTitle>
                <PieChart className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">₹{portfolioValue.toLocaleString('en-IN')}</div>
                <p className="text-xs text-muted-foreground">
                  Current market value
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Return</CardTitle>
                {totalReturn >= 0 ? (
                  <TrendingUp className="h-4 w-4 text-green-600" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-600" />
                )}
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${totalReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  ₹{totalReturn.toLocaleString('en-IN')}
                </div>
                <p className="text-xs text-muted-foreground">
                  {totalReturn >= 0 ? 'Profit' : 'Loss'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Bond Holdings */}
          <Card>
            <CardHeader>
              <CardTitle>Bond Holdings</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="text-gray-600 mt-2">Loading holdings...</p>
                </div>
              ) : wallet.holdings.length === 0 ? (
                <div className="text-center py-8">
                  <PieChart className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No bonds held yet</h3>
                  <p className="text-gray-600 mb-4">Start building your bond portfolio by investing in bonds.</p>
                  <Link href="/marketplace">
                    <Button>Explore Bonds</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {wallet.holdings.map((holding) => {
                    const currentValue = holding.units * holding.bond.currentPrice;
                    const investedAmount = holding.units * holding.average_cost;
                    const gainLoss = currentValue - investedAmount;
                    const gainLossPercentage = (gainLoss / investedAmount) * 100;

                    return (
                      <div key={holding.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3">
                            <div>
                              <h4 className="font-semibold text-gray-900">{holding.bond.issuer}</h4>
                              <p className="text-sm text-gray-500">{holding.bond.isin}</p>
                            </div>
                            <Badge variant="outline">{holding.bond.sector}</Badge>
                            <Badge className={
                              holding.bond.creditRating.startsWith('AAA') ? 'bg-green-100 text-green-800' :
                              holding.bond.creditRating.startsWith('AA') ? 'bg-blue-100 text-blue-800' :
                              'bg-yellow-100 text-yellow-800'
                            }>
                              {holding.bond.creditRating}
                            </Badge>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-sm text-gray-600">
                            {holding.units.toFixed(4)} units
                          </div>
                          <div className="font-semibold">
                            ₹{currentValue.toLocaleString('en-IN')}
                          </div>
                          <div className={`text-sm ${gainLoss >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {gainLoss >= 0 ? '+' : ''}₹{gainLoss.toLocaleString('en-IN')} ({gainLossPercentage.toFixed(2)}%)
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="mt-8 text-center">
            <Link href="/marketplace">
              <Button variant="outline">
                Back to Marketplace
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
