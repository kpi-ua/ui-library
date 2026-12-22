import type { BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint } from 'better-auth/api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAuth, type CreateAuthOptions } from './index';

const BASE_URL = 'http://localhost:3000';
const MINUTE = 60;
const HOUR = 60 * MINUTE;

const testOptions = {
  secret: 'test-secret-that-is-at-least-32-characters-long',
  providerId: 'test-id',
  sessionLifetimeSeconds: 4 * HOUR,
  errorURL: '/login-failed',
  oidc: {
    clientId: 'client',
    authorizationUrl: 'https://id.example.com/authorize',
    tokenUrl: 'https://id.example.com/token',
  },
  exchangeCode: async () => ({ accessToken: 'provider-token' }),
  getUserInfo: async () => ({ id: '1', email: '1@example.invalid', emailVerified: true, name: 'Test' }),
} satisfies CreateAuthOptions<Record<never, never>>;

const createTestAuth = (options: Partial<CreateAuthOptions<Record<never, never>>> = {}) =>
  createAuth({ ...testOptions, ...options });

type Auth = ReturnType<typeof createTestAuth>;

/** Keeps cookies like a browser, `Max-Age` included. */
const createBrowser = (auth: Auth) => {
  const jar = new Map<string, { value: string; expiresAt: number }>();

  const request = async (path: string, body?: object) => {
    const cookie = [...jar]
      .filter(([, { expiresAt }]) => expiresAt > Date.now())
      .map(([name, { value }]) => `${name}=${value}`)
      .join('; ');
    const response = await auth.handler(
      new Request(new URL(path, BASE_URL), {
        method: body ? 'POST' : 'GET',
        headers: { cookie, origin: BASE_URL, 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
      }),
    );
    const written = response.headers.getSetCookie();

    for (const header of written) {
      const [pair = ''] = header.split(';');
      const separator = pair.indexOf('=');
      const maxAge = /max-age=(\d+)/i.exec(header)?.[1];

      jar.set(pair.slice(0, separator), {
        value: pair.slice(separator + 1),
        expiresAt: maxAge === undefined ? Infinity : Date.now() + Number(maxAge) * 1000,
      });
    }

    return { response, written };
  };

  const signIn = async () => {
    const { response } = await request('/api/auth/sign-in/social', { provider: 'test-id', callbackURL: '/' });
    const { url } = (await response.json()) as { url: string };
    const state = new URL(url).searchParams.get('state');

    return request(`/api/auth/callback/test-id?code=code&state=${state}`);
  };

  const getSession = async () => {
    const { response, written } = await request('/api/auth/get-session');

    return { status: response.status, session: await response.json(), written };
  };

  return { cookieNames: () => [...jar.keys()], getSession, signIn };
};

const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

beforeEach(() => {
  vi.stubEnv('BETTER_AUTH_URL', BASE_URL);
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('createAuth defaults', () => {
  it('keeps the session for its whole lifetime without rewriting the cookie', async () => {
    const browser = createBrowser(createTestAuth());
    await browser.signIn();

    wait(4 * HOUR - MINUTE);
    const { session, written } = await browser.getSession();
    expect(session?.user.name).toBe('Test');
    expect(written).toEqual([]);

    wait(2 * MINUTE);
    expect((await browser.getSession()).session).toBeNull();
  });

  it('stores the provider tokens in the account cookie', async () => {
    const browser = createBrowser(createTestAuth());
    await browser.signIn();

    expect(browser.cookieNames()).toContain('better-auth.account_data');
  });
});

describe('sessionIdleSeconds', () => {
  it('ends a session that was idle for longer', async () => {
    const browser = createBrowser(createTestAuth({ sessionIdleSeconds: HOUR }));
    await browser.signIn();

    wait(HOUR + MINUTE);
    expect((await browser.getSession()).session).toBeNull();
  });

  it('rewrites the cookie only after the touch interval', async () => {
    const browser = createBrowser(createTestAuth({ sessionIdleSeconds: HOUR }));
    await browser.signIn();

    wait(4 * MINUTE);
    expect((await browser.getSession()).written).toEqual([]);

    wait(2 * MINUTE);
    expect((await browser.getSession()).written).not.toEqual([]);
  });

  it('keeps an active session, but not past its absolute lifetime', async () => {
    const browser = createBrowser(createTestAuth({ sessionIdleSeconds: HOUR }));
    await browser.signIn();

    for (let elapsed = 0; elapsed < 3.5 * HOUR; elapsed += 30 * MINUTE) {
      wait(30 * MINUTE);
      expect((await browser.getSession()).session).not.toBeNull();
    }

    wait(31 * MINUTE);
    expect((await browser.getSession()).session).toBeNull();
  });

  it('refuses a touch interval that would never refresh the session', () => {
    expect(() => createTestAuth({ sessionIdleSeconds: 60, sessionTouchIntervalSeconds: 60 })).toThrow(
      'sessionTouchIntervalSeconds',
    );
  });
});

describe('Better Auth settings', () => {
  it('keeps the provider tokens out of the cookies when storeAccountCookie is false', async () => {
    const browser = createBrowser(createTestAuth({ storeAccountCookie: false }));
    await browser.signIn();

    expect((await browser.getSession()).session).not.toBeNull();
    expect(browser.cookieNames().filter((name) => name.includes('account_data'))).toEqual([]);
  });

  it('passes on the cookie prefix', async () => {
    const browser = createBrowser(createTestAuth({ advanced: { cookiePrefix: 'ecampus' } }));
    await browser.signIn();

    expect(browser.cookieNames()).toContain('ecampus.session_data');
  });

  it('keeps the endpoints of the plugins in the type of auth.api', async () => {
    const ping = {
      id: 'ping',
      endpoints: { ping: createAuthEndpoint('/ping', { method: 'GET' }, async () => 'pong') },
    } satisfies BetterAuthPlugin;
    const { api } = createAuth({ ...testOptions, plugins: [ping] });

    expect(await api.ping()).toBe('pong');
  });

  it('passes on the rate limit', async () => {
    const limited = createBrowser(createTestAuth({ rateLimit: { enabled: true, max: 1 } }));
    const exempt = createBrowser(
      createTestAuth({ rateLimit: { enabled: true, max: 1, customRules: { '/get-session': false } } }),
    );

    await limited.getSession();
    await exempt.getSession();

    expect((await limited.getSession()).status).toBe(429);
    expect((await exempt.getSession()).status).toBe(200);
  });
});
