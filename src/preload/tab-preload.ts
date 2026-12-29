/// <reference lib="dom" />
import { webFrame } from 'electron';

interface RiftTabOverrides {
  platform?: string;
  hardwareConcurrency?: number;
  timezone?: string;
  locale?: string;
  userAgent?: string;
  noise?: boolean;
  seed?: number;
}

function readOverrides(): RiftTabOverrides | null {
  const prefix = '--rift-overrides=';
  const arg = process.argv.find((item) => item.startsWith(prefix));
  if (!arg) return null;
  try {
    return JSON.parse(decodeURIComponent(arg.slice(prefix.length))) as RiftTabOverrides;
  } catch {
    return null;
  }
}

function define(target: object, key: string, value: unknown): void {
  try {
    Object.defineProperty(target, key, { get: () => value, configurable: true });
  } catch {
    // Some properties refuse redefinition. Skip them quietly.
  }
}

function offsetForTimezone(timezone: string): number | null {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'shortOffset' });
    const part = formatter.formatToParts(new Date()).find((item) => item.type === 'timeZoneName');
    if (!part) return null;
    const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(part.value);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    const hours = Number(match[2]);
    const minutes = Number(match[3] ?? '0');
    return -sign * (hours * 60 + minutes);
  } catch {
    return null;
  }
}

function applyOverrides(): void {
  const overrides = readOverrides();
  if (!overrides) return;

  if (overrides.userAgent) {
    define(navigator, 'userAgent', overrides.userAgent);
    try {
      Object.defineProperty(navigator, 'appVersion', {
        get: () => overrides.userAgent!.replace(/^Mozilla\//, ''),
        configurable: true
      });
    } catch {
      // Ignore.
    }
  }

  if (overrides.platform && overrides.platform.toLowerCase() !== 'auto') {
    define(navigator, 'platform', overrides.platform);
  }

  if (overrides.hardwareConcurrency && overrides.hardwareConcurrency > 0) {
    define(navigator, 'hardwareConcurrency', overrides.hardwareConcurrency);
  }

  if (overrides.locale && overrides.locale.toLowerCase() !== 'auto') {
    const locale = overrides.locale;
    define(navigator, 'language', locale);
    define(navigator, 'languages', [locale]);
  }

  if (overrides.timezone && overrides.timezone.toLowerCase() !== 'auto') {
    const timezone = overrides.timezone;
    const offset = offsetForTimezone(timezone);
    if (offset !== null) {
      const originalGetTimezoneOffset = Date.prototype.getTimezoneOffset;
      Date.prototype.getTimezoneOffset = () => offset;
      void originalGetTimezoneOffset;
      const originalResolved = Intl.DateTimeFormat.prototype.resolvedOptions;
      Intl.DateTimeFormat.prototype.resolvedOptions = function patched(this: Intl.DateTimeFormat) {
        const options = originalResolved.call(this);
        try {
          options.timeZone = timezone;
        } catch {
          // Ignore read-only option objects.
        }
        return options;
      };
    }
  }

  if (overrides.noise) {
    let state = (overrides.seed ?? Date.now()) >>> 0 || 1;
    const next = (): number => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967295;
    };

    const wrapCanvas = (prototype: HTMLCanvasElement | { prototype?: unknown }, key: string): void => {
      const proto = (prototype as { prototype?: Record<string, unknown> }).prototype;
      if (!proto) return;
      const original = proto[key];
      if (typeof original !== 'function') return;
      proto[key] = function patched(this: unknown, ...args: unknown[]) {
        const result = (original as (...a: unknown[]) => unknown).apply(this, args);
        return result;
      };
    };
    void wrapCanvas;

    try {
      const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function patched(
        this: CanvasRenderingContext2D,
        ...args: [number, number, number, number]
      ) {
        const data = originalGetImageData.apply(this, args);
        try {
          if (data.data.length >= 8) {
            const offset = Math.floor(next() * (data.data.length / 4)) * 4;
            data.data[offset] = Math.max(0, Math.min(255, data.data[offset] + (next() > 0.5 ? 1 : -1)));
          }
        } catch {
          // Never break the page.
        }
        return data;
      };
      const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function patched(this: HTMLCanvasElement, ...args: unknown[]) {
        try {
          const context = this.getContext('2d');
          if (context && this.width > 0 && this.height > 0) {
            const pixel = context.getImageData(0, 0, 1, 1);
            pixel.data[0] = Math.max(0, Math.min(255, pixel.data[0] + (next() > 0.5 ? 1 : -1)));
            context.putImageData(pixel, 0, 0);
          }
        } catch {
          // Tainted canvases and WebGL canvases throw here. Ignore.
        }
        return (originalToDataURL as (...a: unknown[]) => string).apply(this, args);
      };
    } catch {
      // Canvas API missing. Ignore.
    }

    try {
      const patchParameter = (name: 'WebGLRenderingContext' | 'WebGL2RenderingContext'): void => {
        const ctor = (window as unknown as Record<string, { prototype?: Record<string, unknown> } | undefined>)[name];
        const proto = ctor?.prototype;
        if (!proto || typeof proto.getParameter !== 'function') return;
        const original = proto.getParameter as (this: unknown, parameter: number) => unknown;
        proto.getParameter = function patched(this: unknown, parameter: number) {
          if (parameter === 0x9245) return 'Rift Renderer';
          if (parameter === 0x9246) return 'Rift';
          return original.call(this, parameter);
        };
      };
      patchParameter('WebGLRenderingContext');
      patchParameter('WebGL2RenderingContext');
    } catch {
      // Ignore.
    }
  }
}

void webFrame;
applyOverrides();
