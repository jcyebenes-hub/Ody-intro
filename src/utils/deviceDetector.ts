import { useState, useEffect } from 'react';

export type DeviceType = 'tv' | 'mobile' | 'tablet' | 'desktop';

export interface DeviceInfo {
  deviceType: DeviceType;
  isMobile: boolean;
  isTablet: boolean;
  isTvBox: boolean;
  isDesktop: boolean;
  isTouch: boolean;
  screenOrientation: 'portrait' | 'landscape';
}

/**
 * Detects whether the current device is a TV Box / Smart TV, Mobile Phone, Tablet, or Desktop PC.
 */
export function detectDevice(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {
      deviceType: 'tv',
      isMobile: false,
      isTablet: false,
      isTvBox: true,
      isDesktop: false,
      isTouch: false,
      screenOrientation: 'landscape',
    };
  }

  const ua = (navigator.userAgent || navigator.vendor || '').toLowerCase();
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isLandscape = width > height;

  // TV & TV Box Keywords in User Agent
  const tvKeywords = [
    'smart-tv',
    'smarttv',
    'appletv',
    'googletv',
    'android tv',
    'androidtv',
    'mibox',
    'shield',
    'aftt',
    'aftm',
    'aftb',
    'firetv',
    'firestick',
    'tizen',
    'web0s',
    'webos',
    'netcast',
    'hbbtv',
    'bravia',
    'crkey',
    'roku',
    'viera',
    'boxee',
    'kylo',
    'dunehd',
    'pov_tv',
  ];

  const isTvUserAgent = tvKeywords.some((kw) => ua.includes(kw));

  // Touch screen capability
  const isTouch =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches;

  // Mobile Phones (iOS, Android mobile, or narrow screen with touch)
  const isMobileUserAgent =
    /android(?!.*tv)|iphone|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);

  const isMobileScreen = width < 768;
  const isTabletScreen = width >= 768 && width <= 1024 && isTouch;

  const isMobile = isMobileUserAgent || (isTouch && isMobileScreen) || (isTouch && !isLandscape && width < 900);
  const isTablet = !isMobile && (isTabletScreen || /ipad|tablet/i.test(ua));
  const isTv = isTvUserAgent || (!isMobile && !isTablet && (width >= 1280 || /tv/i.test(ua)));
  const isDesktop = !isTv && !isMobile && !isTablet;

  const deviceType: DeviceType = isTv ? 'tv' : isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop';

  return {
    deviceType,
    isMobile,
    isTablet,
    isTvBox: isTv,
    isDesktop,
    isTouch,
    screenOrientation: isLandscape ? 'landscape' : 'portrait',
  };
}

/**
 * React Hook that monitors device type and window resize dynamically
 */
export function useDeviceType() {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>(() => detectDevice());

  useEffect(() => {
    const handleResize = () => {
      setDeviceInfo(detectDevice());
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return deviceInfo;
}
