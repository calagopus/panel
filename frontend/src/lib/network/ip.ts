import { z } from 'zod';

const hexChars = '0123456789ABCDEFabcdef';

export function isFullyHex(hex: string): boolean {
  for (const char of hex) {
    if (!hexChars.includes(char)) return false;
  }

  return true;
}

export function isIP(ip: string, type: 'v4' | 'v6' | 'v6 | v4' = 'v6 | v4'): 'v4' | 'v6' | false {
  if (type !== 'v6' && z.ipv4().safeParse(ip).success) return 'v4';

  // `location.hostname` and `URL.hostname` wrap IPv6 literals in brackets
  if (type !== 'v4' && z.ipv6().safeParse(ip.replace(/^\[(.*)\]$/, '$1')).success) return 'v6';

  return false;
}

interface ResolvedPorts {
  resolved: number[];
  toRemove: string[];
}

export function isValidPort(port: string): boolean {
  const int = Number(port);
  return Number.isFinite(int) && Number.isInteger(int) && int >= 1 && int <= 65535;
}

export function resolvePorts(ports: string[]): ResolvedPorts {
  const resolved = new Set<number>();
  const toRemove: string[] = [];

  for (const range of ports) {
    if (isValidPort(range)) {
      resolved.add(Number(range));
      continue;
    }

    const [start, end, ...rest] = range.split('-');
    if (rest.length > 0 || !isValidPort(start) || !isValidPort(end) || Number(start) > Number(end)) {
      toRemove.push(range);
      continue;
    }

    for (let i = Number(start); i <= Number(end); i++) {
      resolved.add(i);
    }
  }

  return { resolved: Array.from(resolved), toRemove };
}

export function formatPortRanges(ports: number[]): string[] {
  const sorted = Array.from(new Set(ports)).sort((a, b) => a - b);
  const ranges: string[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    while (i + 1 < sorted.length && sorted[i + 1] === sorted[i] + 1) i++;

    ranges.push(start === sorted[i] ? String(start) : `${start}-${sorted[i]}`);
  }

  return ranges;
}

function ipv6Bytes(address: string): number[] {
  const [head, tail] = address.split('::');

  const expand = (groups: string[]): number[] => {
    const bytes: number[] = [];

    for (const group of groups) {
      if (group.includes('.')) {
        bytes.push(...group.split('.').map(Number));
      } else {
        const int = parseInt(group, 16);
        bytes.push(int >> 8, int & 0xff);
      }
    }

    return bytes;
  };

  const headBytes = expand(head ? head.split(':') : []);
  const tailBytes = expand(tail ? tail.split(':') : []);

  return [
    ...headBytes,
    ...Array.from<number>({ length: 16 - headBytes.length - tailBytes.length }).fill(0),
    ...tailBytes,
  ];
}

function hasZeroedHostBits(bytes: number[], length: number): boolean {
  for (let i = 0; i < bytes.length; i++) {
    const networkBits = i * 8;

    if (networkBits >= length) {
      if (bytes[i] !== 0) return false;
    } else if (networkBits + 8 > length) {
      if ((bytes[i] & (0xff >> (length - networkBits))) !== 0) return false;
    }
  }

  return true;
}

export function isNetwork(value: string): boolean {
  const [address, prefix, ...rest] = value.split('/');
  if (rest.length > 0) return false;

  const family = z.ipv4().safeParse(address).success ? 'v4' : z.ipv6().safeParse(address).success ? 'v6' : null;
  if (!family) return false;
  if (prefix === undefined) return true;

  if (!/^\d+$/.test(prefix)) return false;

  const length = Number(prefix);
  if (length > (family === 'v4' ? 32 : 128)) return false;

  return hasZeroedHostBits(family === 'v4' ? address.split('.').map(Number) : ipv6Bytes(address), length);
}
