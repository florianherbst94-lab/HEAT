'use client';

import { useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (error: unknown) => void;
  paused: boolean;
}

export default function QRScanner({ onScanSuccess, onScanError, paused }: QRScannerProps) {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    // Initialize scanner only on the client side
    if (!scannerRef.current) {
      scannerRef.current = new Html5QrcodeScanner(
        "qr-reader",
        { 
          fps: 10, 
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
          showTorchButtonIfSupported: true,
          videoConstraints: {
            facingMode: "environment"
          }
        },
        /* verbose= */ false
      );

      scannerRef.current.render(
        (decodedText) => {
          onScanSuccess(decodedText);
        },
        (error) => {
          if (onScanError) {
            onScanError(error);
          }
        }
      );
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
        scannerRef.current = null;
      }
    };
  }, [onScanSuccess, onScanError]);

  useEffect(() => {
    if (!scannerRef.current) return;
    try {
      const state = scannerRef.current.getState();
      if (paused && state === 2 /* SCANNING */) {
        scannerRef.current.pause(false);
      } else if (!paused && state === 3 /* PAUSED */) {
        scannerRef.current.resume();
      }
    } catch (e) {
      console.error('Scanner pause/resume error:', e);
    }
  }, [paused]);

  return (
    <div className="w-full max-w-md mx-auto overflow-hidden rounded-sm border border-heat-chrome-dark">
      <div id="qr-reader" className="w-full bg-heat-black" />
      <style jsx global>{`
        /* Overriding html5-qrcode default styles for a dark theme look */
        #qr-reader {
          border: none !important;
        }
        #qr-reader__scan_region {
          background-color: #0c0c0c !important;
        }
        #qr-reader__dashboard_section_csr span,
        #qr-reader__dashboard_section_swaplink {
          color: #a8a8a8 !important;
        }
        #qr-reader button {
          background-color: #1a1a1a !important;
          color: #ffffff !important;
          border: 1px solid #333333 !important;
          padding: 8px 16px !important;
          border-radius: 2px !important;
          cursor: pointer !important;
          margin: 4px !important;
          font-family: inherit !important;
          text-transform: uppercase !important;
          font-size: 12px !important;
          letter-spacing: 0.05em !important;
        }
        #qr-reader button:hover {
          background-color: #333333 !important;
        }
      `}</style>
    </div>
  );
}
