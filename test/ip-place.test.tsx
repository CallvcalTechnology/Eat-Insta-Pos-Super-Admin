// Where a sign-up or a store registration came from, by its IP (Sonu, 2026-12-18).

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GeoCredit, IpPlaceText } from '@/components/geo/ip-place';
import { countryName, placeText } from '@/lib/format';

describe('a place from an IP', () => {
  it('reads as city, state, country, once each', () => {
    expect(placeText({ city: 'Bengaluru', region: 'Karnataka', country: 'IN' })).toBe('Bengaluru, Karnataka, India');
    expect(placeText({ city: 'Delhi', region: 'Delhi', country: 'IN' })).toBe('Delhi, India');
    expect(placeText({ city: null, region: null, country: 'AE' })).toBe('United Arab Emirates');
    expect(placeText({ city: null, region: null, country: null })).toBe('Unknown place');
    expect(placeText(null)).toBe('—');
    expect(countryName('in')).toBe('India');
    expect(countryName(null)).toBeNull();
  });

  it('shows the place with its IP, or a dash when nothing was recorded, and credits DB-IP', () => {
    render(
      <div>
        <IpPlaceText place={{ ip: '49.36.10.1', country: 'IN', region: 'Maharashtra', city: 'Navi Mumbai' }} />
        <IpPlaceText place={null} />
        <GeoCredit />
      </div>,
    );
    expect(screen.getByText('Navi Mumbai, Maharashtra, India')).toBeInTheDocument();
    expect(screen.getByText('49.36.10.1')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'IP Geolocation by DB-IP' })).toHaveAttribute('href', 'https://db-ip.com');
  });
});
