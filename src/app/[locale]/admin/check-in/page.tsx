'use client';

import { useState, useEffect } from 'react';
import QRScanner from '@/components/admin/QRScanner';
import { CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { Link } from '@/i18n/routing';
import AdminGuard from '@/components/admin/AdminGuard';
import { supabase } from '@/lib/supabase';

import { useSearchParams } from 'next/navigation';

interface EventData {
  id: string;
  title: string;
  date: string | null;
}

export default function CheckInPage() {
  const searchParams = useSearchParams();
  const initialEventId = searchParams.get('eventId');

  const [events, setEvents] = useState<EventData[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId || '');
  
  const [stats, setStats] = useState({ totalSold: 0, scannedCount: 0 });

  const [scanResult, setScanResult] = useState<'idle' | 'loading' | 'valid' | 'invalid'>('idle');
  const [scannedData, setScannedData] = useState<string>('');
  const [scannedCategory, setScannedCategory] = useState<string>('');

  useEffect(() => {
    const fetchEvents = async () => {
      const { data } = await supabase
        .from('events')
        .select('id, title, date')
        .order('date', { ascending: false });
      
      setEvents(data || []);
      if (data && data.length > 0 && !initialEventId) {
        setSelectedEventId(data[0].id);
      }
    };
    fetchEvents();
  }, [initialEventId]);

  useEffect(() => {
    if (!selectedEventId) return;
    fetchStats();
  }, [selectedEventId]);

  const fetchStats = async () => {
    try {
      const res = await fetch(`/api/admin/check-in?eventId=${selectedEventId}`);
      if (res.ok) {
        const data = await res.json();
        setStats({ totalSold: data.totalSold || 0, scannedCount: data.scannedCount || 0 });
      }
    } catch (e) {
      console.error('Error fetching stats', e);
    }
  };

  const playBeep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {
      console.error('Audio error', e);
    }
  };

  const playBuzz = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      
      // Quick double buzz effect
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + 0.2);
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      console.error('Audio error', e);
    }
  };

  const formatScannedTime = (isoString: string) => {
    const d = new Date(isoString);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (diffSec < 60) return `${timeStr} (${diffSec} seconds ago)`;
    if (diffMin === 1) return `${timeStr} (1 minute ago)`;
    return `${timeStr} (${diffMin} minutes ago)`;
  };

  const handleScanSuccess = async (decodedText: string) => {
    if (scanResult !== 'idle' || !selectedEventId) return;
    
    setScanResult('loading');
    setScannedData('');
    
    try {
      const res = await fetch('/api/admin/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrCode: decodedText, eventId: selectedEventId })
      });
      
      const data = await res.json();
      
      if (res.ok && data.valid) {
        playBeep();
        setScanResult('valid');
        setScannedData(`${data.buyerName}`);
        setScannedCategory(data.category);
        fetchStats(); // Update stats
      } else {
        playBuzz();
        setScanResult('invalid');
        if (data.scannedAt) {
          setScannedData(`${data.message}`);
          setScannedCategory(`Scanned at: ${formatScannedTime(data.scannedAt)}`);
        } else {
          setScannedData(data.message || 'Invalid Ticket');
          setScannedCategory('Code not found, already scanned, or wrong event.');
        }
      }
    } catch (error) {
      playBuzz();
      console.error('Check-in error', error);
      setScanResult('invalid');
      setScannedData('Network error verifying ticket');
      setScannedCategory('');
    }
  };

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    if (scanResult === 'valid') {
      timeout = setTimeout(() => {
        resetScanner();
      }, 3000);
    }
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [scanResult]);

  const handleScanError = (error: unknown) => {
    // ignore
  };

  const resetScanner = () => {
    setScanResult('idle');
    setScannedData('');
    setScannedCategory('');
  };

  return (
    <AdminGuard>
      <main className="min-h-screen bg-heat-black pb-24 pt-20">
        <div className="container mx-auto px-4 max-w-lg">
          
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-widest text-white uppercase">
                Door Check-in
              </h1>
              <p className="text-heat-chrome text-xs">Scan Tickets & Guestlist</p>
            </div>
            <Link 
              href="/admin"
              className="text-heat-chrome hover:text-white text-xs border border-heat-chrome-dark px-3 py-1.5 rounded-sm"
            >
              Dashboard
            </Link>
          </div>

          <div className="mb-6">
            <select 
              value={selectedEventId} 
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="w-full bg-heat-anthracite border border-heat-chrome-dark p-3 text-white outline-none rounded-sm font-bold tracking-wider uppercase text-sm"
            >
              <option value="" disabled>Select Event to Scan</option>
              {events.map(e => (
                <option key={e.id} value={e.id}>
                  {e.title} {e.date ? `(${new Date(e.date).toLocaleDateString()})` : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedEventId && (
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-heat-anthracite border border-heat-chrome-dark p-4 rounded-sm text-center">
                <p className="text-heat-chrome text-xs uppercase tracking-wider mb-1">Checked In</p>
                <p className="text-white text-3xl font-bold font-display">{stats.scannedCount}</p>
              </div>
              <div className="bg-heat-anthracite border border-heat-chrome-dark p-4 rounded-sm text-center">
                <p className="text-heat-chrome text-xs uppercase tracking-wider mb-1">Total Sold</p>
                <p className="text-white text-3xl font-bold font-display">{stats.totalSold}</p>
              </div>
            </div>
          )}

          {selectedEventId && (
            <div className="space-y-6">
              <div className="relative bg-heat-anthracite p-4 border border-heat-chrome-dark rounded-sm">
                
                <div className={`transition-opacity duration-300 ${scanResult !== 'idle' ? 'opacity-20 pointer-events-none' : 'opacity-100'}`}>
                  <p className="text-heat-chrome-light text-center text-sm mb-2">Align the QR code within the frame</p>
                  <QRScanner 
                    onScanSuccess={handleScanSuccess} 
                    onScanError={handleScanError} 
                    paused={scanResult !== 'idle'}
                  />
                </div>

                {scanResult === 'loading' && (
                   <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 bg-heat-black/80 rounded-sm backdrop-blur-sm">
                      <div className="w-12 h-12 border-4 border-heat-chrome border-t-white rounded-full animate-spin"></div>
                      <p className="mt-4 text-white uppercase tracking-widest text-sm font-bold">Verifying...</p>
                   </div>
                )}

                {scanResult === 'valid' && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 bg-green-950/90 rounded-sm backdrop-blur-sm text-center animate-in fade-in zoom-in duration-300">
                    <CheckCircle2 className="w-20 h-20 text-green-500 mb-4" />
                    <h2 className="font-display text-2xl font-bold text-green-500 uppercase tracking-widest mb-1">
                      Valid Entry
                    </h2>
                    <p className="text-white text-lg font-bold mb-1">{scannedData}</p>
                    <p className="text-green-500/80 text-sm mb-6">{scannedCategory}</p>
                    
                    <button 
                      onClick={resetScanner}
                      className="w-full max-w-xs py-3 bg-green-500 text-black font-bold uppercase tracking-wider text-sm hover:bg-green-400 transition-colors flex items-center justify-center gap-2 rounded-sm"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Next Scan
                    </button>
                  </div>
                )}

                {scanResult === 'invalid' && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 bg-red-950/90 rounded-sm backdrop-blur-sm text-center animate-in fade-in zoom-in duration-300">
                    <XCircle className="w-20 h-20 text-red-500 mb-4" />
                    <h2 className="font-display text-2xl font-bold text-red-500 uppercase tracking-widest mb-1">
                      Invalid Ticket
                    </h2>
                    <p className="text-white text-sm mb-1">{scannedData}</p>
                    <p className="text-red-500/80 text-xs mb-6 font-bold">{scannedCategory}</p>
                    
                    <button 
                      onClick={resetScanner}
                      className="w-full max-w-xs py-3 border border-red-500 text-red-500 font-bold uppercase tracking-wider text-sm hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2 rounded-sm"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Try Again
                    </button>
                  </div>
                )}
              </div>
              
              <div className="p-4 bg-heat-anthracite/30 border border-heat-chrome-dark rounded-sm">
                <h3 className="text-white font-bold text-sm uppercase tracking-wider mb-2">Manual Entry</h3>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    id="manual-ticket-id"
                    placeholder="Ticket ID (e.g. HEAT-123)"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleScanSuccess(e.currentTarget.value);
                      }
                    }}
                    className="w-full bg-heat-black border border-heat-chrome-dark p-3 text-white focus:outline-none focus:border-heat-chrome"
                  />
                  <button 
                    onClick={() => {
                      const input = document.getElementById('manual-ticket-id') as HTMLInputElement;
                      if (input && input.value) {
                        handleScanSuccess(input.value);
                      }
                    }}
                    className="bg-heat-chrome text-heat-black font-bold uppercase tracking-wider text-xs px-4 rounded-sm"
                  >
                    Check
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </AdminGuard>
  );
}
