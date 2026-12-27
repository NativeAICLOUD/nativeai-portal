/*
 * Spam-protection constants shared by the browser and the server.
 * Keep this file free of server-only imports.
 */

/**
 * Name of the hidden trap field. Deliberately meaningless: browsers and password managers
 * autofill by name ("website", "url", "company" …), and an autofilled trap would make a
 * real visitor look like a bot.
 */
export const HONEYPOT_FIELD = 'nc_extra_info';

/**
 * Routes whose handlers call checkBotId(). BotID only attaches its proof to requests listed
 * here, so a route missing from this list would see every visitor as a bot.
 * The level is pinned to the free Basic check on both sides (see verifyBot in guard.ts).
 */
export const BOTID_ROUTES = [
  '/api/contact',
  '/api/careers/apply',
  '/api/booking',
  '/api/auth/otp/send',
  '/api/register',
  '/api/comment',
  '/api/blog',
  '/api/voice-agent',
].map((path) => ({ path, method: 'POST', advancedOptions: { checkLevel: 'basic' as const } }));
