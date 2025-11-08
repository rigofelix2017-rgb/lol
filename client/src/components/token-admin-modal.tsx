import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useTippingContract } from '@/lib/tipping-contract';
import { Token, tokenManager } from '@/lib/token-config';
import { Plus, Trash2, Shield, ShieldCheck, ExternalLink, Coins } from 'lucide-react';

interface TokenAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlayerAddress: string;
}

export function TokenAdminModal({ 
  isOpen, 
  onClose, 
  currentPlayerAddress
}: TokenAdminModalProps) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [allowedTokens, setAllowedTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const { contract: tippingContract, isInitialized, isConnected } = useTippingContract();
  
  // Add token form state
  const [newTokenAddress, setNewTokenAddress] = useState('');
  const [newTokenSymbol, setNewTokenSymbol] = useState('');
  const [newTokenName, setNewTokenName] = useState('');
  const [newTokenDecimals, setNewTokenDecimals] = useState('18');
  
  // Admin management state
  const [newAdminAddress, setNewAdminAddress] = useState('');
  
  const { toast } = useToast();

  const loadAdminData = async () => {
    if (!currentPlayerAddress) return;
    
    if (!isInitialized || !isConnected) {
      toast({
        title: 'Wallet Not Connected',
        description: 'Please connect your wallet to access admin features.',
        variant: 'destructive',
      });
      return;
    }
    
    setLoading(true);
    try {
      // Check if current user is admin
      const adminStatus = await tippingContract.isAdmin(currentPlayerAddress);
      setIsAdmin(adminStatus);
      
      if (adminStatus) {
        // Load allowed tokens from contract
        await tippingContract.syncTokenAllowlist();
        const tokens = tokenManager.getAllTokens();
        setAllowedTokens(tokens);
      }
    } catch (error) {
      console.error('Failed to load admin data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load admin data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAdminData();
    }
  }, [isOpen, currentPlayerAddress]);

  const handleAddToken = async () => {
    if (!newTokenAddress || !newTokenSymbol || !newTokenName || !newTokenDecimals) {
      toast({
        title: 'Invalid Input',
        description: 'Please fill in all token fields',
        variant: 'destructive',
      });
      return;
    }

    const decimals = parseInt(newTokenDecimals);
    if (isNaN(decimals) || decimals < 0 || decimals > 18) {
      toast({
        title: 'Invalid Decimals',
        description: 'Decimals must be a number between 0 and 18',
        variant: 'destructive',
      });
      return;
    }

    setProcessing(true);
    try {
      const token: Token = {
        address: newTokenAddress,
        symbol: newTokenSymbol,
        name: newTokenName,
        decimals,
        chainId: 8453, // Base mainnet
        isNative: false
      };

      const txHash = await tippingContract.addToken(token);
      
      toast({
        title: '🎉 Token Added!',
        description: `${newTokenSymbol} has been added to the allowlist. TX: ${txHash.slice(0, 10)}...`,
      });

      // Clear form and refresh data
      setNewTokenAddress('');
      setNewTokenSymbol('');
      setNewTokenName('');
      setNewTokenDecimals('18');
      await loadAdminData();
      
    } catch (error: any) {
      console.error('Add token failed:', error);
      toast({
        title: 'Add Token Failed',
        description: error.message || 'Failed to add token to allowlist',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleRemoveToken = async (tokenAddress: string) => {
    setProcessing(true);
    try {
      const txHash = await tippingContract.removeToken(tokenAddress);
      
      toast({
        title: '🗑️ Token Removed!',
        description: `Token has been removed from allowlist. TX: ${txHash.slice(0, 10)}...`,
      });

      await loadAdminData();
      
    } catch (error: any) {
      console.error('Remove token failed:', error);
      toast({
        title: 'Remove Token Failed',
        description: error.message || 'Failed to remove token from allowlist',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleAddAdmin = async () => {
    if (!newAdminAddress) {
      toast({
        title: 'Invalid Input',
        description: 'Please enter an admin address',
        variant: 'destructive',
      });
      return;
    }

    setProcessing(true);
    try {
      const txHash = await tippingContract.addAdmin(newAdminAddress);
      
      toast({
        title: '👑 Admin Added!',
        description: `New admin added successfully. TX: ${txHash.slice(0, 10)}...`,
      });

      setNewAdminAddress('');
      
    } catch (error: any) {
      console.error('Add admin failed:', error);
      toast({
        title: 'Add Admin Failed',
        description: error.message || 'Failed to add admin',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const openTransaction = (txHash: string) => {
    window.open(`https://sepolia.basescan.org/tx/${txHash}`, '_blank');
  };

  if (!isOpen) return null;

  if (loading) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-[600px] bg-retro-black border-2 border-retro-green text-retro-green font-mono">
          <div className="flex items-center justify-center py-8">
            <div className="text-retro-cyan">Loading admin data...</div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!isAdmin) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-[400px] bg-retro-black border-2 border-retro-green text-retro-green font-mono">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-retro-green flex items-center gap-2">
              🚫 ACCESS DENIED
            </DialogTitle>
          </DialogHeader>
          <div className="text-center py-6">
            <Shield className="w-16 h-16 mx-auto mb-4 text-retro-cyan" />
            <p className="text-retro-cyan mb-4">
              You do not have admin permissions to access token management.
            </p>
            <Button
              onClick={onClose}
              className="bg-retro-black border-2 border-retro-green text-retro-green hover:bg-retro-green hover:text-retro-black font-mono font-bold"
              data-testid="button-close-admin-denied"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] bg-retro-black border-2 border-retro-green text-retro-green font-mono max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-retro-green flex items-center gap-2">
            <ShieldCheck className="w-6 h-6" />
            🎛️ TOKEN ADMIN PANEL
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="tokens" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-retro-black border border-retro-green">
            <TabsTrigger 
              value="tokens" 
              className="text-retro-green data-[state=active]:bg-retro-green data-[state=active]:text-retro-black"
              data-testid="tab-token-management"
            >
              Token Management
            </TabsTrigger>
            <TabsTrigger 
              value="admins" 
              className="text-retro-green data-[state=active]:bg-retro-green data-[state=active]:text-retro-black"
              data-testid="tab-admin-management"
            >
              Admin Management
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tokens" className="space-y-4">
            {/* Add Token Section */}
            <Card className="bg-retro-black border-retro-green">
              <CardHeader>
                <CardTitle className="text-retro-cyan flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  Add New Token
                </CardTitle>
                <CardDescription className="text-retro-cyan">
                  Add a new ERC20 token to the allowlist
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="token-address" className="text-retro-cyan">Token Address</Label>
                    <Input
                      id="token-address"
                      value={newTokenAddress}
                      onChange={(e) => setNewTokenAddress(e.target.value)}
                      placeholder="0x..."
                      className="bg-retro-black border-retro-green text-retro-green"
                      data-testid="input-token-address"
                    />
                  </div>
                  <div>
                    <Label htmlFor="token-symbol" className="text-retro-cyan">Symbol</Label>
                    <Input
                      id="token-symbol"
                      value={newTokenSymbol}
                      onChange={(e) => setNewTokenSymbol(e.target.value.toUpperCase())}
                      placeholder="USDC"
                      className="bg-retro-black border-retro-green text-retro-green"
                      data-testid="input-token-symbol"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="token-name" className="text-retro-cyan">Name</Label>
                    <Input
                      id="token-name"
                      value={newTokenName}
                      onChange={(e) => setNewTokenName(e.target.value)}
                      placeholder="USD Coin"
                      className="bg-retro-black border-retro-green text-retro-green"
                      data-testid="input-token-name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="token-decimals" className="text-retro-cyan">Decimals</Label>
                    <Input
                      id="token-decimals"
                      value={newTokenDecimals}
                      onChange={(e) => setNewTokenDecimals(e.target.value)}
                      placeholder="18"
                      type="number"
                      min="0"
                      max="18"
                      className="bg-retro-black border-retro-green text-retro-green"
                      data-testid="input-token-decimals"
                    />
                  </div>
                </div>
                <Button
                  onClick={handleAddToken}
                  disabled={processing}
                  className="w-full bg-retro-green text-retro-black hover:bg-retro-cyan font-mono font-bold"
                  data-testid="button-add-token"
                >
                  {processing ? 'Adding Token...' : 'Add Token'}
                </Button>
              </CardContent>
            </Card>

            {/* Current Tokens List */}
            <Card className="bg-retro-black border-retro-green">
              <CardHeader>
                <CardTitle className="text-retro-cyan flex items-center gap-2">
                  <Coins className="w-5 h-5" />
                  Allowed Tokens ({allowedTokens.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {allowedTokens.length === 0 ? (
                  <div className="text-center py-6 text-retro-cyan">
                    No tokens in allowlist yet. Add some tokens above!
                  </div>
                ) : (
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2">
                      {allowedTokens.map((token, index) => (
                        <div key={token.address} className="flex items-center justify-between p-3 border border-retro-green rounded">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-retro-green">{token.symbol}</span>
                              <span className="text-retro-cyan">{token.name}</span>
                              {token.isNative && (
                                <span className="text-xs bg-retro-green text-retro-black px-2 py-1 rounded">
                                  NATIVE
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-retro-cyan">
                              {token.address} • {token.decimals} decimals
                            </div>
                          </div>
                          {!token.isNative && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveToken(token.address)}
                              disabled={processing}
                              className="text-red-400 hover:text-red-300"
                              data-testid={`button-remove-token-${index}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="admins" className="space-y-4">
            {/* Add Admin Section */}
            <Card className="bg-retro-black border-retro-green">
              <CardHeader>
                <CardTitle className="text-retro-cyan flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Add New Admin
                </CardTitle>
                <CardDescription className="text-retro-cyan">
                  Grant admin permissions to another wallet address
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="admin-address" className="text-retro-cyan">Admin Address</Label>
                  <Input
                    id="admin-address"
                    value={newAdminAddress}
                    onChange={(e) => setNewAdminAddress(e.target.value)}
                    placeholder="0x..."
                    className="bg-retro-black border-retro-green text-retro-green"
                    data-testid="input-admin-address"
                  />
                </div>
                <Button
                  onClick={handleAddAdmin}
                  disabled={processing}
                  className="w-full bg-retro-green text-retro-black hover:bg-retro-cyan font-mono font-bold"
                  data-testid="button-add-admin"
                >
                  {processing ? 'Adding Admin...' : 'Add Admin'}
                </Button>
              </CardContent>
            </Card>

            {/* Current Admin Info */}
            <Card className="bg-retro-black border-retro-green">
              <CardHeader>
                <CardTitle className="text-retro-cyan">Admin Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-4">
                  <ShieldCheck className="w-12 h-12 mx-auto mb-2 text-retro-green" />
                  <p className="text-retro-green font-bold">You are currently an admin</p>
                  <p className="text-xs text-retro-cyan mt-2">
                    You can manage tokens and add/remove other admins
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Close Button */}
        <div className="flex justify-end pt-4 border-t border-retro-green">
          <Button
            onClick={onClose}
            className="bg-retro-black border-2 border-retro-green text-retro-green hover:bg-retro-green hover:text-retro-black font-mono font-bold"
            data-testid="button-close-admin-modal"
          >
            Close Admin Panel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}